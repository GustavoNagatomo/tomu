/* Utilidades: dinheiro (centavos), datas (parse manual, sem fuso), DOM */
(function (g) {
  'use strict';
  const FP = (g.FP = g.FP || {});

  FP.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ---------- Dinheiro ---------- */
  // "1.234,56" -> 123456 | "1234.56" -> 123456 | "50" -> 5000 | inválido -> null
  FP.parseMoney = function (input) {
    let s = String(input == null ? '' : input).trim().replace(/R\$/gi, '').replace(/\s/g, '');
    if (!s || !/^[\d.,]+$/.test(s)) return null;
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    let dec = -1;
    if (lc >= 0 && ld >= 0) dec = Math.max(lc, ld);
    else if (lc >= 0) dec = lc;
    else if (ld >= 0) dec = (s.indexOf('.') === ld && s.length - ld - 1 <= 2) ? ld : -1;
    let intp = s, frac = '';
    if (dec >= 0) { intp = s.slice(0, dec); frac = s.slice(dec + 1); }
    intp = intp.replace(/[.,]/g, '');
    if (frac.length > 2 || /[.,]/.test(frac)) return null;
    if (!intp && !frac) return null;
    const c = parseInt(intp || '0', 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
    return Number.isSafeInteger(c) ? c : null;
  };
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brlC = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
  FP.fmtMoney = (c) => brl.format((Number.isFinite(c) ? c : 0) / 100).replace(/ /g, ' ');
  FP.fmtCompact = (c) => brlC.format((Number.isFinite(c) ? c : 0) / 100).replace(/ /g, ' ');
  FP.centsToInput = (c) => (c / 100).toFixed(2).replace('.', ',');

  /* ---------- Datas (YYYY-MM-DD / YYYY-MM) sem usar new Date(string) ---------- */
  const pad = (n, l) => String(n).padStart(l || 2, '0');
  FP.pad = pad;
  FP.lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  FP.fmtYMD = (y, m, d) => pad(y, 4) + '-' + pad(m) + '-' + pad(d);
  FP.parseYMD = function (s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > FP.lastDay(y, mo)) return null;
    return { y, m: mo, d };
  };
  FP.isYM = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));
  FP.ymOf = (s) => String(s).slice(0, 7);
  FP.ymIdx = (ym) => { const [y, m] = ym.split('-').map(Number); return y * 12 + m - 1; };
  FP.addMonths = (ym, n) => {
    const i = FP.ymIdx(ym) + n;
    return pad(Math.floor(i / 12), 4) + '-' + pad((i % 12) + 1);
  };
  FP.fmtDate = (s) => { const p = FP.parseYMD(s); return p ? pad(p.d) + '/' + pad(p.m) + '/' + pad(p.y, 4) : '—'; };
  FP.fmtYM = (ym) => ym.slice(5, 7) + '/' + ym.slice(0, 4);
  FP.todayYMD = () => { const d = new Date(); return FP.fmtYMD(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  FP.todayYM = () => FP.todayYMD().slice(0, 7);
  const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
  FP.monthLabel = (ym) => MESES[+ym.slice(5, 7) - 1] + ' / ' + ym.slice(0, 4);
  FP.monthShort = (ym) => MESES[+ym.slice(5, 7) - 1].slice(0, 3) + '/' + ym.slice(2, 4);

  /* ---------- DOM seguro (sem innerHTML) ---------- */
  FP.h = function (tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((c) => {
      if (c == null || c === false) return;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    return e;
  };
  FP.s = function (tag, attrs, ...kids) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v);
    }
    kids.flat(Infinity).forEach((c) => { if (c) e.append(c); });
    return e;
  };
  FP.safeNum = (n) => (Number.isFinite(n) ? n : 0);
})(window);
