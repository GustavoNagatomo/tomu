/* Camada IndexedDB: financas_pessoais_db v1 */
(function (g) {
  'use strict';
  const FP = g.FP;
  const DB_NAME = 'financas_pessoais_db';
  const DB_VERSION = 1;
  const STORES = {
    incomes: { key: 'id', idx: [['by_date', 'data'], ['by_category', 'categoria']] },
    fixedExpenses: { key: 'id', idx: [['by_start', 'dataInicio'], ['by_category', 'categoria']] },
    subscriptions: { key: 'id', idx: [['by_start', 'dataInicio'], ['by_state', 'estado']] },
    installments: { key: 'id', idx: [['by_start', 'dataPrimeiraParcela'], ['by_category', 'categoria']] },
    variableExpenses: { key: 'id', idx: [['by_date', 'data'], ['by_category', 'categoria']] },
    investments: { key: 'id', idx: [['by_date', 'data'], ['by_type', 'tipoMovimentacao'], ['by_liquidity', 'liquidez']] },
    monthlyStatuses: { key: 'key', idx: [['by_month', 'month'], ['by_entity', 'entityId']] },
    categoryLimits: { key: 'categoria', idx: [] }
  };
  FP.STORE_NAMES = Object.keys(STORES);

  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!g.indexedDB) return reject(new Error('IndexedDB indisponível neste navegador.'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name in STORES) {
          if (db.objectStoreNames.contains(name)) continue;
          const st = db.createObjectStore(name, { keyPath: STORES[name].key });
          STORES[name].idx.forEach(([n, p]) => st.createIndex(n, p));
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Falha ao abrir o banco local.'));
      req.onblocked = () => reject(new Error('Banco bloqueado por outra aba aberta.'));
    });
    return dbp;
  }
  const done = (tx) => new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('Transação abortada.'));
  });
  const reqp = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  FP.db = {
    open,
    async loadAll() {
      const db = await open();
      const tx = db.transaction(FP.STORE_NAMES, 'readonly');
      const out = {};
      await Promise.all(FP.STORE_NAMES.map(async (n) => { out[n] = await reqp(tx.objectStore(n).getAll()); }));
      return out;
    },
    async put(store, obj) {
      const db = await open();
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(obj);
      await done(tx);
    },
    async del(store, key) {
      const db = await open();
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      await done(tx);
    },
    // Remove cadastro-mestre e seus status mensais em uma única transação
    async removeEntity(store, type, id) {
      const db = await open();
      const tx = db.transaction([store, 'monthlyStatuses'], 'readwrite');
      tx.objectStore(store).delete(id);
      const ms = tx.objectStore('monthlyStatuses');
      const cur = ms.index('by_entity').openCursor(IDBKeyRange.only(id));
      cur.onsuccess = () => { const c = cur.result; if (c) { if (c.value.entityType === type) c.delete(); c.continue(); } };
      await done(tx);
    },
    // Substitui tudo em uma única transação (restauração de backup)
    async replaceAll(data) {
      const db = await open();
      const tx = db.transaction(FP.STORE_NAMES, 'readwrite');
      FP.STORE_NAMES.forEach((n) => {
        const st = tx.objectStore(n);
        st.clear();
        (data[n] || []).forEach((r) => st.put(r));
      });
      await done(tx);
    }
  };
})(window);
