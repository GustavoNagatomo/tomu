/* Senhas: bloqueio da tela do app e criptografia do arquivo de backup (Web Crypto, nada sai do aparelho) */
(function (g) {
  'use strict';
  const FP = g.FP;
  const subtle = g.crypto && g.crypto.subtle;
  const LOCK = 'financas-senha';
  const APP = 'controle-financas-pessoais';
  const enc = new TextEncoder();
  const AAD = enc.encode('tomu-backup-v1');
  const LOCK_ITER = 200000, FILE_ITER = 600000;
  const MAX_FAILS = 5, WAIT_MS = 30000;

  const toB64 = (buf) => {
    const u = new Uint8Array(buf); let s = '';
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  };
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const random = (n) => g.crypto.getRandomValues(new Uint8Array(n));
  // NFC: a mesma senha com acento funciona em teclados diferentes
  const material = (pw, use) => subtle.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, [use]);
  const params = (salt, iterations) => ({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations });
  const hashPw = async (pw, salt, iter) => toB64(await subtle.deriveBits(params(salt, iter), await material(pw, 'deriveBits'), 256));
  const fileKey = async (pw, salt, iter, use) =>
    subtle.deriveKey(params(salt, iter), await material(pw, 'deriveKey'), { name: 'AES-GCM', length: 256 }, false, [use]);

  function readLock() {
    try {
      const l = JSON.parse(localStorage.getItem(LOCK));
      return l && typeof l.salt === 'string' && typeof l.hash === 'string' && Number.isInteger(l.iter) ? l : null;
    } catch (e) { return null; }
  }
  const writeLock = (l) => localStorage.setItem(LOCK, JSON.stringify(l));

  FP.sec = {
    available: !!subtle,
    MIN_APP: 4, MIN_FILE: 8,
    /* ---------- Senha do app: guarda só um resumo com sal, nunca a senha ---------- */
    hasLock: () => !!readLock(),
    async setLock(pw) {
      const salt = random(16);
      writeLock({ v: 1, iter: LOCK_ITER, salt: toB64(salt), hash: await hashPw(pw, salt, LOCK_ITER), fails: 0, until: 0 });
    },
    removeLock: () => localStorage.removeItem(LOCK),
    // tempo de espera depois de 5 erros; o limite cobre relógio do aparelho alterado
    waitMs() { const l = readLock(); return l ? Math.min(WAIT_MS, Math.max(0, (l.until || 0) - Date.now())) : 0; },
    async checkLock(pw) {
      const l = readLock();
      if (!l) return true;
      if (FP.sec.waitMs() > 0) return false;
      const ok = (await hashPw(pw, fromB64(l.salt), l.iter)) === l.hash;
      const fails = ok ? 0 : (l.fails || 0) + 1;
      writeLock(Object.assign(l, { fails, until: fails >= MAX_FAILS ? Date.now() + WAIT_MS : 0 }));
      return ok;
    },
    /* ---------- Arquivo de backup: AES-GCM com chave derivada da senha ---------- */
    isEncrypted: (o) => !!o && typeof o === 'object' && o.app === APP && o.format === 'encrypted',
    async encrypt(obj, pw) {
      const salt = random(16), iv = random(12);
      const key = await fileKey(pw, salt, FILE_ITER, 'encrypt');
      const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, enc.encode(JSON.stringify(obj)));
      return { app: APP, format: 'encrypted', encVersion: 1, exportedAt: obj.exportedAt,
        kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: FILE_ITER, salt: toB64(salt) },
        cipher: { name: 'AES-GCM', iv: toB64(iv) }, data: toB64(ct) };
    },
    // devolve o conteúdo; null = senha errada ou arquivo alterado; lança erro se o formato não serve
    async decrypt(o, pw) {
      const bad = new Error('Arquivo protegido incompleto ou de uma versão não suportada.');
      let salt, iv, ct;
      const it = o.kdf && o.kdf.iterations;
      if (o.encVersion !== 1 || !Number.isInteger(it) || it < 100000 || it > 5000000) throw bad;
      try { salt = fromB64(o.kdf.salt); iv = fromB64(o.cipher.iv); ct = fromB64(o.data); } catch (e) { throw bad; }
      if (salt.length !== 16 || iv.length !== 12 || ct.length < 17) throw bad;
      const key = await fileKey(pw, salt, it, 'decrypt');
      let plain;
      try { plain = await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, ct); } catch (e) { return null; }
      try { return JSON.parse(new TextDecoder().decode(plain)); } catch (e) { throw bad; }
    }
  };
})(window);
