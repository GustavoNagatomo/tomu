/* Planilha CSV: ponto e vírgula, vírgula decimal e UTF-8 com BOM (abre direto no Excel em português) */
(function (g) {
  'use strict';
  const FP = g.FP;
  const HEAD = ['Data', 'Tipo', 'Nome', 'Categoria', 'Valor', 'Efeito no saldo', 'Status', 'Parcela', 'Repetição', 'Meio de pagamento', 'Instituição', 'Liquidez', 'Observação'];

  // texto que começa com = + - @ seria executado como fórmula pela planilha: o apóstrofo impede
  const text = (v) => {
    let s = String(v == null ? '' : v);
    if (/^\s*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const money = (c) => (c < 0 ? '-' : '') + FP.centsToInput(Math.abs(c));
  // mesma conta do Saldo livre: entradas − saídas − aportes + resgates (rendimento não entra)
  const effect = (o) => {
    if (o.type === 'income') return o.cents;
    if (o.type !== 'inv') return -o.cents;
    return o.tipoMov === 'Aporte' ? -o.cents : o.tipoMov === 'Resgate' ? o.cents : 0;
  };

  FP.csvMonths = function (data, period, ym) {
    const range = (a, b) => { const r = []; for (let m = a; m <= b; m = FP.addMonths(m, 1)) r.push(m); return r; };
    if (period === 'mes') return [ym];
    if (period === 'ano') return range(ym.slice(0, 4) + '-01', ym.slice(0, 4) + '-12');
    let first = null;
    Object.values(FP.TYPES).forEach((t) => (data[t.store] || []).forEach((r) => {
      const d = r.data || r.dataInicio || r.dataPrimeiraParcela;
      if (FP.parseYMD(d) && (!first || FP.ymOf(d) < first)) first = FP.ymOf(d);
    }));
    return first ? range(first, FP.todayYM()) : [];
  };

  FP.buildCsv = function (data, months) {
    const rows = [];
    months.forEach((ym) => FP.occurrences(data, ym).forEach((o) => rows.push([
      FP.fmtDate(o.date), FP.TYPES[o.type].label, text(o.nome), text(o.categoria), money(o.cents), money(effect(o)), text(o.status),
      o.label ? text('Parcela ' + o.label) : '', o.type === 'inst' ? '' : text(o.tag),
      text(o.meio), text(o.inst), text(o.liquidez), text(o.obs)])));
    return { count: rows.length, text: '﻿' + [HEAD].concat(rows).map((r) => r.join(';')).join('\r\n') + '\r\n' };
  };
})(window);
