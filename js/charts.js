/* Gráficos nativos em SVG (sem bibliotecas) */
(function (g) {
  'use strict';
  const FP = g.FP;
  const { h, s, fmtMoney, fmtCompact } = FP;
  // barra pintada com marcador: tinta um pouco fora do lugar e contorno à mão por cima
  const bar = (x, y, w, hgt, color, ...kids) => {
    const d = FP.roughRect(x, y, w, hgt);
    return s('g', null, s('path', { d, style: 'fill:' + color, transform: 'translate(1 .8)' }), s('path', { d, class: 'ink' }), kids);
  };
  const line = (x1, y1, x2, y2, cls) => s('path', { d: FP.roughPoly([[x1, y1], [x2, y2]], false, 1, 60), class: cls });

  function svgRoot(w, hgt, label) {
    return s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, class: 'chart-svg', role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet' });
  }
  function emptyChart(msg) { return h('div', { class: 'chart-empty', text: msg }); }

  /* 1. Saídas por tipo: anel com tracinhos radiais + legenda tabular */
  FP.chartByType = function (sum) {
    const keys = ['fixed', 'sub', 'inst', 'var'];
    const total = FP.safeNum(sum.saidas);
    if (total <= 0) return emptyChart('Sem saídas registradas neste mês');
    const svg = svgRoot(220, 220, 'Distribuição das saídas por tipo');
    for (let i = 0; i < 24; i++) { // raiozinhos em volta
      const a = (i / 24) * 2 * Math.PI + 0.05 * Math.sin(i * 5), r2 = i % 2 ? 99 : 104;
      svg.append(s('line', { x1: 110 + 93 * Math.cos(a), y1: 110 + 93 * Math.sin(a), x2: 110 + r2 * Math.cos(a), y2: 110 + r2 * Math.sin(a), class: 'tick' }));
    }
    let acc = 0;
    keys.forEach((k) => {
      const v = sum.blocos[k];
      if (v <= 0) return;
      const ang = (v / total) * 2 * Math.PI, d = FP.roughArc(110, 110, 54, 82, acc, acc + ang);
      svg.append(s('g', null, s('path', { d, style: 'fill:' + FP.TYPES[k].color, transform: 'translate(1.5 1)' }), s('path', { d, class: 'ink' }),
        s('title', { text: FP.TYPES[k].short + ': ' + fmtMoney(v) })));
      acc += ang;
    });
    svg.append(s('text', { x: 110, y: 104, class: 'c-small', 'text-anchor': 'middle', text: 'SAÍDAS' }));
    svg.append(s('text', { x: 110, y: 124, class: 'c-big', 'text-anchor': 'middle', text: fmtCompact(total) }));
    const legend = h('table', { class: 'legend' }, h('tbody', null, keys.map((k) => h('tr', null,
      h('td', null, h('span', { class: 'sw', style: 'background:' + FP.TYPES[k].color }), FP.TYPES[k].short),
      h('td', { class: 'num', text: Math.round((sum.blocos[k] / total) * 100) + '%' }),
      h('td', { class: 'num', text: fmtMoney(sum.blocos[k]) })))));
    return h('div', { class: 'chart-donut' }, svg, legend);
  };

  /* 2. Saídas por categoria: ícone, barra horizontal e, se houver, marca de teto */
  FP.chartByCategory = function (occ, limits) {
    const m = FP.categoryTotals(occ);
    const rows = Array.from(m.entries()).filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]);
    if (!rows.length) return emptyChart('Sem saídas por categoria neste mês');
    const W = 360, rowH = 40, top = 4, barX = 44, barW = W - barX - 8;
    const max = Math.max(...rows.map(([c, v]) => Math.max(v, limits.get(c) || 0)), 1);
    const svg = svgRoot(W, top + rows.length * rowH + 4, 'Saídas por categoria');
    rows.forEach(([cat, v], i) => {
      const y = top + i * rowH, lim = limits.get(cat);
      const stt = lim ? FP.limitState(v, lim) : null;
      const color = stt && stt.cls === 'danger' ? 'var(--state-danger)' : stt && stt.cls === 'warn' ? 'var(--state-warn)' : 'var(--accent-expense)';
      svg.append(FP.catIcon(cat, { x: 4, y, width: 30, height: 30 }));
      svg.append(s('text', { x: barX, y: y + 11, class: 'c-label', text: cat.toUpperCase() }));
      svg.append(s('text', { x: barX + barW, y: y + 11, class: 'c-label', 'text-anchor': 'end', text: fmtMoney(v) + (lim ? ' / ' + fmtMoney(lim) : '') }));
      svg.append(line(barX, y + 27, barX + barW, y + 27, 'grid'));
      svg.append(bar(barX, y + 17, Math.max(2, (v / max) * barW), 10, color));
      if (lim) svg.append(s('rect', { x: barX + (lim / max) * barW - 1, y: y + 13, width: 2.5, height: 17, rx: 1, style: 'fill:var(--ink-primary)' }, s('title', { text: 'Teto: ' + fmtMoney(lim) })));
    });
    return svg;
  };

  /* 3. Comparativo mensal: 6 meses (3 antes + atual + 2 depois) */
  FP.chartMonthly = function (data, ym) {
    const months = [-3, -2, -1, 0, 1, 2].map((n) => FP.addMonths(ym, n));
    const todayYm = FP.todayYM();
    const rows = months.map((m) => { const sm = FP.summary(data, m); return { m, e: sm.entradas, s: sm.saidas, i: sm.aportes, proj: m > todayYm }; });
    const max = Math.max(...rows.map((r) => Math.max(r.e, r.s, r.i)));
    if (!(max > 0)) return emptyChart('Sem movimentações neste período');
    const W = 360, H = 230, L = 72, R = 8, T = 18, B = 38;
    const gw = (W - L - R) / rows.length, bw = Math.min(18, gw / 3 - 3), ch = H - T - B;
    const svg = svgRoot(W, H, 'Comparativo mensal de entradas, saídas e investido');
    const defs = s('defs');
    [['income', '--accent-income'], ['expense', '--accent-expense'], ['invest', '--accent-invest']].forEach(([id, v]) => {
      defs.append(s('pattern', { id: 'hatch-' + id, width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        s('rect', { width: 5, height: 5, style: 'fill:var(--bg-surface)' }), s('line', { x1: 0, y1: 0, x2: 0, y2: 5, style: 'stroke:var(' + v + ');stroke-width:2' })));
    });
    svg.append(defs);
    [0, 0.5, 1].forEach((f) => {
      const y = T + ch - f * ch;
      svg.append(line(L, y, W - R, y, 'grid'));
      if (f > 0) svg.append(s('text', { x: 4, y: y - 3, class: 'c-tiny', text: fmtCompact(max * f) }));
    });
    rows.forEach((r, i) => {
      const gx = L + i * gw + (gw - 3 * bw - 4) / 2;
      [['e', 'income', r.e, 'Entradas'], ['s', 'expense', r.s, 'Saídas'], ['i', 'invest', r.i, 'Investido']].forEach(([, id, v, name], j) => {
        const bh = Math.max(v > 0 ? 2 : 0, (v / max) * ch);
        const x = gx + j * (bw + 2);
        const color = id === 'income' ? '--accent-income' : id === 'expense' ? '--accent-expense' : '--accent-invest';
        if (!bh) return;
        const tip = s('title', { text: name + ' ' + FP.fmtYM(r.m) + (r.proj ? ' (projeção)' : '') + ': ' + fmtMoney(v) });
        svg.append(r.proj
          ? s('path', { d: FP.roughRect(x, T + ch - bh, bw, bh), style: 'fill:url(#hatch-' + id + ');stroke:var(' + color + ');stroke-width:1.2;stroke-dasharray:4 2.5' }, tip)
          : bar(x, T + ch - bh, bw, bh, 'var(' + color + ')', tip));
      });
      const cx = L + i * gw + gw / 2;
      svg.append(s('text', { x: cx, y: H - 20, class: 'c-label' + (r.m === ym ? ' strong' : ''), 'text-anchor': 'middle', text: FP.monthShort(r.m) }));
      if (r.proj) svg.append(s('text', { x: cx, y: H - 7, class: 'c-tiny', 'text-anchor': 'middle', text: 'PROJ.' }));
    });
    svg.append(line(L, T + ch, W - R, T + ch, 'axis'));
    const legend = h('div', { class: 'legend-row' },
      [['Entradas', 'var(--accent-income)'], ['Saídas', 'var(--accent-expense)'], ['Investido', 'var(--accent-invest)']].map(([n, c]) => h('span', null, h('i', { class: 'sw', style: 'background:' + c }), n)),
      h('span', null, h('i', { class: 'sw hatched' }), 'Projeção'));
    return h('div', null, svg, legend);
  };

  /* 4. Evolução do patrimônio investido (degraus) */
  FP.chartPatrimony = function (data, ym, liq) {
    const n = 12;
    const months = Array.from({ length: n }, (_, i) => FP.addMonths(ym, i - (n - 1)));
    const vals = months.map((m) => FP.patrimonio(data, m, liq));
    const has = (data.investments || []).some((v) => liq === 'todos' || v.liquidez === liq);
    if (!has) return emptyChart('Sem investimentos registrados');
    const W = 360, H = 210, L = 8, R = 8, T = 22, B = 30;
    const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
    const span = max - min || 1;
    const x = (i) => (n === 1 ? W / 2 : L + 70 + (i * (W - L - R - 70)) / (n - 1));
    const y = (v) => T + (1 - (v - min) / span) * (H - T - B);
    const svg = svgRoot(W, H, 'Evolução do patrimônio investido');
    [min, (min + max) / 2, max].forEach((v) => {
      svg.append(line(L, y(v), W - R, y(v), 'grid'));
      svg.append(s('text', { x: L, y: y(v) - 3, class: 'c-tiny', text: fmtCompact(v) }));
    });
    const pts = [[x(0), y(vals[0])]];
    for (let i = 1; i < n; i++) pts.push([x(i), y(vals[i - 1])], [x(i), y(vals[i])]);
    svg.append(s('path', { d: FP.roughPoly(pts), class: 'step-line' }));
    vals.forEach((v, i) => {
      if (i === 0 || v !== vals[i - 1]) svg.append(s('circle', { cx: x(i), cy: y(v), r: i === n - 1 ? 4 : 2.5, class: 'dot' }, s('title', { text: FP.fmtYM(months[i]) + ': ' + fmtMoney(v) })));
    });
    svg.append(s('text', { x: W - R, y: Math.max(12, y(vals[n - 1]) - 8), class: 'c-label strong', 'text-anchor': 'end', text: fmtMoney(vals[n - 1]) }));
    [0, 5, 11].forEach((i) => svg.append(s('text', { x: i === 11 ? W - R : x(i), y: H - 10, class: 'c-tiny', 'text-anchor': i === 11 ? 'end' : 'middle', text: FP.monthShort(months[i]) })));
    return svg;
  };
})(window);
