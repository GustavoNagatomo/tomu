/* Motor financeiro: projeção mensal, totais, tetos e validação de backup */
(function (g) {
  'use strict';
  const FP = g.FP;

  FP.TYPES = {
    income: { store: 'incomes', label: 'Entrada', short: 'Entradas', color: 'var(--accent-income)', tint: 'var(--accent-income-bg)' },
    fixed: { store: 'fixedExpenses', label: 'Gasto Fixo', short: 'Fixos', color: 'var(--accent-fixed)', tint: 'var(--accent-fixed-bg)' },
    sub: { store: 'subscriptions', label: 'Assinatura', short: 'Assinaturas', color: 'var(--accent-sub)', tint: 'var(--accent-sub-bg)' },
    inst: { store: 'installments', label: 'Parcelamento', short: 'Parcelamentos', color: 'var(--accent-install)', tint: 'var(--accent-install-bg)' },
    var: { store: 'variableExpenses', label: 'Gasto Variável', short: 'Variáveis', color: 'var(--accent-variable)', tint: 'var(--accent-variable-bg)' },
    inv: { store: 'investments', label: 'Investimento', short: 'Investimentos', color: 'var(--accent-invest)', tint: 'var(--accent-invest-bg)' }
  };
  FP.EXPENSE_TYPES = ['fixed', 'sub', 'inst', 'var'];
  FP.CATS = {
    income: ['Salário', 'Vale', 'Extras', '13º', 'Férias', 'Outros'],
    fixed: ['Moradia', 'Contas', 'Transporte', 'Saúde', 'Educação', 'Outros'],
    sub: ['Streaming', 'Software', 'Academia', 'Serviços', 'Outros'],
    inst: ['Compras', 'Eletrônicos', 'Casa', 'Saúde', 'Educação', 'Outros'],
    var: ['Mercado', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros'],
    inv: ['Reserva de Emergência', 'Renda Fixa', 'Ações/FIIs', 'Outros']
  };
  FP.MEIOS = ['Pix', 'Débito', 'Dinheiro', 'Cartão', 'Transferência', 'Boleto'];
  FP.expenseCategories = (data) => {
    const set = new Set();
    FP.EXPENSE_TYPES.forEach((t) => FP.CATS[t].forEach((c) => set.add(c)));
    (data && data.categoryLimits || []).forEach((l) => set.add(l.categoria));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  };

  FP.statusNames = (type) => (type === 'income' ? ['Recebido', 'Previsto'] : ['Pago', 'Pendente']);
  const isPaid = (s) => s === 'Pago' || s === 'Recebido';

  /* Lista de ocorrências de um mês YYYY-MM (lançamentos + projeções) */
  FP.occurrences = function (data, ym) {
    const out = [];
    const st = new Map((data.monthlyStatuses || []).map((s) => [s.key, s]));
    const Y = +ym.slice(0, 4), M = +ym.slice(5, 7);
    const dayIn = (d) => FP.fmtYMD(Y, M, Math.min(d, FP.lastDay(Y, M)));
    const stat = (type, id, def) => { const s = st.get(type + ':' + id + ':' + ym); return s ? s.status : def; };
    const push = (o) => { o.key = o.type + ':' + o.id + ':' + ym; o.paid = isPaid(o.status); out.push(o); };

    (data.incomes || []).forEach((i) => {
      const start = FP.ymOf(i.data);
      const p = FP.parseYMD(i.data);
      if (!p) return;
      if (i.frequencia === 'mensal') {
        if (ym < start || (i.ativoAteMes && ym > i.ativoAteMes)) return;
        push({ type: 'income', id: i.id, nome: i.nome, categoria: i.categoria, date: dayIn(p.d), cents: i.valorCents,
          status: stat('income', i.id, ym === start ? i.status : 'Previsto'), obs: i.observacao, projected: ym !== start, recurring: true, tag: 'Mensal' });
      } else if (start === ym) {
        push({ type: 'income', id: i.id, nome: i.nome, categoria: i.categoria, date: i.data, cents: i.valorCents,
          status: i.status, obs: i.observacao, projected: false, recurring: false, tag: 'Eventual' });
      }
    });

    (data.fixedExpenses || []).forEach((f) => {
      const start = FP.ymOf(f.dataInicio);
      if (!FP.parseYMD(f.dataInicio)) return;
      const end = f.encerradoEmMes || (f.ativo === false ? start : null);
      if (ym < start || (end && ym > end)) return;
      push({ type: 'fixed', id: f.id, nome: f.nome, categoria: f.categoria, date: dayIn(f.diaVencimento), cents: f.valorCents,
        status: stat('fixed', f.id, 'Pendente'), meio: f.meioPagamento, obs: f.observacao, projected: ym !== start, recurring: true, tag: 'Mensal' });
    });

    (data.subscriptions || []).forEach((s) => {
      const p = FP.parseYMD(s.dataInicio);
      if (!p) return;
      const start = FP.ymOf(s.dataInicio);
      const end = s.estado === 'Cancelada' ? (s.canceladaEmMes || start) : null;
      if (ym < start || (end && ym > end)) return;
      if (s.ciclo === 'anual' && +ym.slice(5, 7) !== p.m) return;
      push({ type: 'sub', id: s.id, nome: s.nome, categoria: s.categoria, date: dayIn(s.diaCobranca), cents: s.valorCents,
        status: stat('sub', s.id, 'Pendente'), meio: s.meioPagamento, obs: s.observacao, projected: ym !== start, recurring: true,
        tag: (s.ciclo === 'anual' ? 'Anual' : 'Mensal') + (s.estado === 'Cancelada' ? ' · Cancelada' : '') });
    });

    (data.installments || []).forEach((n) => {
      const p = FP.parseYMD(n.dataPrimeiraParcela);
      if (!p) return;
      const from = n.parcelaInicial || 1;
      const off = FP.ymIdx(ym) - FP.ymIdx(FP.ymOf(n.dataPrimeiraParcela));
      if (off < 0 || off > n.totalParcelas - from) return;
      const k = from + off;
      push({ type: 'inst', id: n.id, nome: n.nome, categoria: n.categoria, date: dayIn(p.d), cents: n.valorParcelaCents,
        status: stat('inst', n.id, 'Pendente'), meio: n.meioPagamento, obs: n.observacao, projected: off > 0, recurring: true,
        label: FP.pad(k) + '/' + FP.pad(n.totalParcelas),
        tag: 'Quitado em ' + FP.fmtYM(FP.addMonths(FP.ymOf(n.dataPrimeiraParcela), n.totalParcelas - from)) });
    });

    (data.variableExpenses || []).forEach((v) => {
      if (FP.ymOf(v.data) !== ym || !FP.parseYMD(v.data)) return;
      push({ type: 'var', id: v.id, nome: v.nome, categoria: v.categoria, date: v.data, cents: v.valorCents,
        status: v.status, meio: v.meioPagamento, obs: v.observacao, projected: false, recurring: false });
    });

    (data.investments || []).forEach((v) => {
      if (FP.ymOf(v.data) !== ym || !FP.parseYMD(v.data)) return;
      push({ type: 'inv', id: v.id, nome: v.nome, categoria: v.categoria, date: v.data, cents: v.valorCents,
        status: v.tipoMovimentacao, tipoMov: v.tipoMovimentacao, liquidez: v.liquidez, inst: v.instituicao, obs: v.observacao,
        projected: false, recurring: false });
    });

    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.nome.localeCompare(b.nome, 'pt-BR')));
    return out;
  };

  /* Patrimônio acumulado até o mês ym (Aportes + Rendimentos - Resgates) */
  FP.patrimonio = function (data, ym, liq) {
    let t = 0;
    (data.investments || []).forEach((v) => {
      if (FP.ymOf(v.data) > ym) return;
      if (liq && liq !== 'todos' && v.liquidez !== liq) return;
      if (v.tipoMovimentacao === 'Resgate') t -= v.valorCents; else t += v.valorCents;
    });
    return t;
  };

  FP.summary = function (data, ym, occ) {
    occ = occ || FP.occurrences(data, ym);
    const r = { entradas: 0, recebido: 0, previsto: 0, blocos: { fixed: 0, sub: 0, inst: 0, var: 0 }, saidas: 0, pago: 0, pendente: 0,
      pendCount: 0, aportes: 0, resgates: 0, rendimentos: 0 };
    occ.forEach((o) => {
      if (o.type === 'income') { r.entradas += o.cents; if (o.paid) r.recebido += o.cents; else r.previsto += o.cents; }
      else if (o.type === 'inv') {
        if (o.tipoMov === 'Aporte') r.aportes += o.cents;
        else if (o.tipoMov === 'Resgate') r.resgates += o.cents;
        else r.rendimentos += o.cents;
      } else {
        r.blocos[o.type] += o.cents; r.saidas += o.cents;
        if (o.paid) r.pago += o.cents; else { r.pendente += o.cents; r.pendCount++; }
      }
    });
    r.saldo = r.entradas - r.saidas - r.aportes + r.resgates;
    r.patrimonio = FP.patrimonio(data, ym, 'todos');
    r.patCurto = FP.patrimonio(data, ym, 'Curto prazo');
    r.patLongo = FP.patrimonio(data, ym, 'Longo prazo');
    return r;
  };

  FP.categoryTotals = function (occ) {
    const m = new Map();
    occ.forEach((o) => { if (FP.EXPENSE_TYPES.includes(o.type)) m.set(o.categoria, (m.get(o.categoria) || 0) + o.cents); });
    return m;
  };

  FP.limitsMap = (data) => new Map((data.categoryLimits || []).map((l) => [l.categoria, l.limitCents]));
  FP.limitState = function (spent, limit) {
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    if (pct >= 100) return { cls: 'danger', pct, label: 'EXCEDIDO · +' + FP.fmtMoney(spent - limit) };
    if (pct >= 80) return { cls: 'warn', pct, label: 'ATENÇÃO · ' + Math.floor(pct) + '%' };
    return { cls: 'ok', pct, label: Math.floor(pct) + '%' };
  };

  /* ---------- Validação estrita do backup ---------- */
  const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
  const isCents = (v) => Number.isSafeInteger(v) && v > 0;
  const isDate = (v) => !!FP.parseYMD(v);
  const oneOf = (list) => (v) => list.includes(v);
  const optYM = (v) => v == null || v === '' || FP.isYM(v);
  const optStr = (v) => v == null || typeof v === 'string';
  const intIn = (a, b) => (v) => Number.isInteger(v) && v >= a && v <= b;
  const RULES = {
    incomes: { id: isStr, nome: isStr, categoria: isStr, data: isDate, valorCents: isCents, frequencia: oneOf(['mensal', 'eventual']),
      status: oneOf(['Recebido', 'Previsto']), ativoAteMes: optYM, observacao: optStr },
    fixedExpenses: { ativo: (v) => v === undefined || typeof v === 'boolean', id: isStr, nome: isStr, categoria: isStr, dataInicio: isDate, diaVencimento: intIn(1, 31), valorCents: isCents,
      encerradoEmMes: optYM, meioPagamento: optStr, observacao: optStr },
    subscriptions: { id: isStr, nome: isStr, categoria: isStr, dataInicio: isDate, diaCobranca: intIn(1, 31), valorCents: isCents,
      ciclo: oneOf(['mensal', 'anual']), estado: oneOf(['Ativa', 'Cancelada']), canceladaEmMes: optYM, meioPagamento: optStr, observacao: optStr },
    installments: { id: isStr, nome: isStr, categoria: isStr, dataPrimeiraParcela: isDate, valorParcelaCents: isCents,
      totalParcelas: intIn(1, 120), meioPagamento: optStr, observacao: optStr },
    variableExpenses: { id: isStr, nome: isStr, categoria: isStr, data: isDate, valorCents: isCents, status: oneOf(['Pago', 'Pendente']),
      meioPagamento: optStr, observacao: optStr },
    investments: { id: isStr, nome: isStr, categoria: isStr, data: isDate, valorCents: isCents,
      tipoMovimentacao: oneOf(['Aporte', 'Resgate', 'Rendimento']), liquidez: oneOf(['Curto prazo', 'Longo prazo']), instituicao: optStr, observacao: optStr },
    monthlyStatuses: { key: isStr, entityType: oneOf(['income', 'fixed', 'sub', 'inst']), entityId: isStr, month: FP.isYM,
      status: oneOf(['Pago', 'Pendente', 'Recebido', 'Previsto']) },
    categoryLimits: { categoria: isStr, limitCents: isCents }
  };
  FP.validateBackup = function (obj) {
    const fail = (m) => ({ ok: false, error: m });
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return fail('O arquivo não contém um backup válido.');
    if (obj.app !== 'controle-financas-pessoais') return fail('Este arquivo não é um backup do 富む tomu (campo "app" incorreto).');
    if (obj.schemaVersion !== 1) return fail('Versão de backup não suportada (esperado schemaVersion 1).');
    if (!obj.data || typeof obj.data !== 'object') return fail('Backup sem o bloco "data".');
    const clean = {};
    for (const store of FP.STORE_NAMES) {
      const arr = obj.data[store];
      if (!Array.isArray(arr)) return fail('Backup incompleto: falta a lista "' + store + '".');
      const rules = RULES[store];
      const keyField = store === 'monthlyStatuses' ? 'key' : store === 'categoryLimits' ? 'categoria' : 'id';
      const seen = new Set();
      for (let i = 0; i < arr.length; i++) {
        const rec = arr[i];
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return fail('Registro inválido em "' + store + '" (posição ' + (i + 1) + ').');
        for (const f in rules) {
          if (!rules[f](rec[f])) return fail('Campo inválido "' + f + '" em "' + store + '" (registro ' + (i + 1) + ').');
        }
        if (store === 'monthlyStatuses' && rec.key !== rec.entityType + ':' + rec.entityId + ':' + rec.month)
          return fail('Campo inválido "key" em "monthlyStatuses" (registro ' + (i + 1) + ').');
        if (store === 'installments' && rec.parcelaInicial != null && !intIn(1, rec.totalParcelas)(rec.parcelaInicial))
          return fail('Campo inválido "parcelaInicial" em "installments" (registro ' + (i + 1) + ').');
        if (seen.has(rec[keyField])) return fail('Identificador duplicado em "' + store + '" (registro ' + (i + 1) + ').');
        seen.add(rec[keyField]);
      }
      clean[store] = arr;
    }
    return { ok: true, data: clean, counts: {
      entradas: clean.incomes.length,
      saidas: clean.fixedExpenses.length + clean.subscriptions.length + clean.installments.length + clean.variableExpenses.length,
      investimentos: clean.investments.length, tetos: clean.categoryLimits.length } };
  };

  FP.buildBackup = (data) => ({ app: 'controle-financas-pessoais', schemaVersion: 1, exportedAt: new Date().toISOString(), data });
})(window);
