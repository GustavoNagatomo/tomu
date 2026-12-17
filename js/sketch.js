/* Traço à mão: entorta de leve os desenhos. O desvio depende só da posição do ponto,
   então o mesmo desenho sai sempre igual e as formas vizinhas continuam encaixadas. */
(function (g) {
  'use strict';
  const FP = g.FP, { sin, cos, ceil, hypot } = Math;

  // a = desvio máximo, p = tamanho da onda
  const warp = (x, y, a, p) => {
    const u = x / p, v = y / p;
    return [x + a * 0.5 * (sin(v * 6.1 + u * 1.7 + 1.3) + sin(v * 2.7 - u * 4.1 + 4)), y + a * 0.5 * (sin(u * 5.3 - v * 1.9 + 0.6) + sin(u * 2.3 + v * 3.7 + 2.2))];
  };
  const join = (pts, a, p, closed) => 'M' + pts.map(([x, y]) => warp(x, y, a, p).map((n) => +n.toFixed(2)).join(' ')).join('L') + (closed ? 'z' : '');

  /* Linha ou polígono por pontos: os cantos ficam no lugar certo (usado nos gráficos) */
  FP.roughPoly = function (pts, closed, a, p) {
    const all = closed ? pts.concat([pts[0]]) : pts, out = [all[0]];
    for (let i = 1; i < all.length; i++) {
      const [x0, y0] = all[i - 1], [x1, y1] = all[i], n = Math.max(1, ceil(hypot(x1 - x0, y1 - y0) / 5));
      for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
    }
    return join(out, a || 0.8, p || 34, closed);
  };
  FP.roughRect = (x, y, w, h, a, p) => FP.roughPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, a, p);
  /* Fatia de anel, ângulos em radianos a partir do topo */
  FP.roughArc = function (cx, cy, r1, r2, from, to) {
    const n = Math.max(2, ceil((to - from) / 0.08)), at = (r, i) => { const t = from + ((to - from) * i) / n; return [cx + r * sin(t), cy - r * cos(t)]; };
    const o = [], b = [];
    for (let i = 0; i <= n; i++) { o.push(at(r2, i)); b.unshift(at(r1, i)); }
    return FP.roughPoly(o.concat(b), true, 1.3, 46);
  };

  /* Qualquer traçado SVG (cada trecho depois do primeiro começa com M maiúsculo). Guarda o resultado */
  const memo = new Map(), probe = FP.s('path');
  FP.rough = function (d, a, p, step) {
    const key = [d, a, p, step].join('|');
    if (!memo.has(key)) {
      memo.set(key, d.split(/(?=M)/).map((part) => {
        probe.setAttribute('d', part);
        const len = probe.getTotalLength();
        if (len < 1) return part; // pontinho
        const n = ceil(len / (step || 1.3)), pts = [];
        for (let i = 0; i <= n; i++) { const q = probe.getPointAtLength((len * i) / n); pts.push([q.x, q.y]); }
        return join(pts, a || 0.45, p || 14, /z\s*$/i.test(part));
      }).join(''));
    }
    return memo.get(key);
  };

  /* Desenho da tela vazia: caderno, lápis e moedas */
  FP.emptyDoodle = function () {
    const R = (d, fill, w, stroke) => {
      const r = FP.rough(d, 1.5, 60, 2.5);
      return [fill && FP.s('path', { d: r, fill, transform: 'translate(2.5 2)' }), FP.s('path', { d: r, fill: 'none', stroke: stroke || '#272724', 'stroke-width': w || 2 })];
    };
    const coin = (x, y) => [R('M' + (x - 15) + ' ' + y + 'v7c0 4 6.5 7 15 7s15-3 15-7v-7', '#E3AE45'), R('M' + (x - 15) + ' ' + y + 'c0-4 6.5-7 15-7s15 3 15 7-6.5 7-15 7-15-3-15-7z', '#F2CD7C')];
    return FP.s('svg', { viewBox: '0 0 260 170', class: 'doodle', 'aria-hidden': 'true', focusable: 'false', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      R('M34 52V142C66 133 100 134 122 146C144 134 178 133 210 142V52z', '#45938F'),
      R('M122 54C102 41 68 39 42 46V132C68 124 102 126 122 138z', '#FAF9F4'),
      R('M122 54C142 41 176 39 202 46V132C176 124 142 126 122 138z', '#FAF9F4'),
      R('M54 62C72 58 92 60 109 67M54 78C72 74 92 76 109 83M54 94C72 90 92 92 109 99M54 110C66 107 78 108 88 111', null, 1.6, '#B9B5A6'),
      R('M139 116V98h11v16z', '#C9523F', 1.8), R('M157 113V86h11v26z', '#E3AE45', 1.8), R('M175 112V72h11v40z', '#5A9467', 1.8),
      R('M136 82C148 80 160 72 170 58M161 59l9.5-2 1.5 10', null, 2.2, '#C9523F'),
      R('M218 34l11 7-38 62-12.5 7 1.5-14z', '#F2CD7C'), R('M180 96l11 7-12.5 7z', '#FAF9F4', 1.6), R('M218 34l5-8 11 7-5 8z', '#CF7389'),
      coin(226, 146), coin(223, 135), coin(228, 124),
      R('M30 16v14M23 23h14M92 10l3 9M112 8l-2 9M244 70l9-3M245 82l9 3', null, 2, '#8F342B'));
  };
})(window);
