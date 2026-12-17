/* Ícones coloridos das categorias: desenhos em SVG na grade 24x24, sem arquivos de imagem.
   Cada forma vira duas camadas: a tinta, um pouco fora do lugar, e o contorno torto por cima (sketch.js) */
(function (g) {
  'use strict';
  const FP = g.FP;
  const INK = '#272724', CREAM = '#FFFDF7', RED = '#D1705F', GREEN = '#73B07E', BLUE = '#6396C6', GOLD = '#EBBE68',
    PURPLE = '#9680C4', TEAL = '#5CB3AD', ORANGE = '#E39D5C', PINK = '#D98BA4', BROWN = '#B08A63', GRAY = '#A9A698';
  const dot = (x, y, r) => 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0z';

  // categoria: [cor do fundo, [traçado, preenchimento, cor da linha], ...]
  const ICONS = {
    // Saídas
    'Moradia': [RED, ['M5 10.5V20h14v-9.5', CREAM], ['M2.5 11.8 12 3.8l9.5 8z', RED], ['M10 20v-5h4v5z', GOLD]],
    'Casa': [TEAL, ['M16 4.5h2.6v5H16z', BROWN], ['M5 10.5V20h14v-9.5', CREAM], ['M2.5 11.8 12 3.8l9.5 8z', TEAL], ['M9.3 14h5.4v3.8H9.3zM12 14v3.8', GOLD]],
    'Contas': [GOLD, ['M5.5 3h13v18l-2.2-1.6-2.1 1.6-2.2-1.6L9.8 21l-2.1-1.6L5.5 21z', CREAM], ['M13 5.5 8.8 11.4h2.9L10.8 16l4.5-6.2h-3z', GOLD]],
    'Transporte': [BLUE, ['M2.8 16.5v-4l2.4-1L7.4 7h8.4l3 4.5 2.4 1v4z', BLUE], ['M8.6 9h2.6v2.6H7.3zM13.2 9h1.6l1.7 2.6h-3.3z', CREAM], [dot(7.5, 16.5, 2.1), CREAM], [dot(16.5, 16.5, 2.1), CREAM]],
    'Saúde': [RED, ['M12 20.5C5.2 15.8 3 12.2 3 8.9A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 1.9c0 3.3-2.2 6.9-9 11.6z', RED], ['M12 9.2v5.6M9.2 12h5.6', 'none', CREAM]],
    'Educação': [PURPLE, ['M6.5 11v5.2c3 2.5 8 2.5 11 0V11', GOLD], ['M2 9.6 12 5l10 4.6-10 4.6z', PURPLE], ['M21 10.2v5.6', 'none']],
    'Streaming': [RED, ['M12 17v3M8.3 20.2h7.4', 'none'], ['M3 5h18v12H3z', RED], ['M10 8v6l5.2-3z', CREAM]],
    'Software': [BLUE, ['M3 4.5h18v15H3z', CREAM], ['M3 4.5h18v4H3z', BLUE], ['m9.8 11.6-2.4 2.4 2.4 2.4M14.2 11.6l2.4 2.4-2.4 2.4', 'none']],
    'Academia': [ORANGE, ['M8 12h8', 'none'], ['M4.9 6.5h3.3v11H4.9zM15.8 6.5h3.3v11h-3.3z', ORANGE], ['M2.4 9.3h2.5v5.4H2.4zM19.1 9.3h2.5v5.4h-2.5z', GRAY]],
    'Serviços': [TEAL, ['M20.6 7.2a5 5 0 0 1-6.6 6l-6.4 6.4a2.3 2.3 0 0 1-3.2-3.2L10.8 10a5 5 0 0 1 6-6.6l-2.9 3 .6 3 3 .6z', TEAL]],
    'Compras': [PINK, ['M5 8h14l1 12.5H4z', PINK], ['M8.5 11V7.2a3.5 3.5 0 0 1 7 0V11', 'none']],
    'Eletrônicos': [BLUE, ['M4.8 4.8h14.4v10.4H4.8z', BLUE], ['m2.5 19 2.3-3.8h14.4l2.3 3.8z', GRAY]],
    'Mercado': [GREEN, ['M5.4 7h15.4l-2 8H7.3z', GREEN], ['M2.3 4h2.4l2.8 11.2h11', 'none'], [dot(9, 18.9, 1.6), GOLD], [dot(16.8, 18.9, 1.6), GOLD]],
    'Alimentação': [ORANGE, ['M4.5 16h15v1.2a2.8 2.8 0 0 1-2.8 2.8H7.3a2.8 2.8 0 0 1-2.8-2.8z', ORANGE], ['M3.8 13.3h16.4V16H3.8z', BROWN], ['M3 10.8h18v2.5H3z', GREEN], ['M4 10.8C4 6.9 7.5 4.5 12 4.5s8 2.4 8 6.3z', ORANGE]],
    'Lazer': [PURPLE, ['M7 7.5h10a5 5 0 0 1 4.9 6l-.7 3a2.4 2.4 0 0 1-4.2 1L15.4 15H8.6L7 17.5a2.4 2.4 0 0 1-4.2-1l-.7-3a5 5 0 0 1 4.9-6z', PURPLE], ['M8 9.6v3.4M6.3 11.3h3.4', 'none', CREAM], ['M15 12.4h.01M17.4 10.2h.01', 'none', GOLD, 2.6]],
    // Entradas
    'Salário': [GREEN, ['M2.5 6.5h19v11h-19z', GREEN], [dot(12, 12, 2.9), CREAM], ['M5.6 12h.01M18.4 12h.01', 'none', CREAM, 2.2]],
    'Vale': [ORANGE, ['M3 6.5h18V10a2 2 0 0 0 0 4v3.5H3V14a2 2 0 0 0 0-4z', ORANGE], ['M14.8 8.6v1.2M14.8 11.4v1.2M14.8 14.2v1.2', 'none', CREAM]],
    'Extras': [GOLD, ['m12 3.3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9z', GOLD]],
    '13º': [RED, ['M4.5 11h15v9.2h-15z', RED], ['M3 7.5h18V11H3z', RED], ['M10.6 7.5h2.8v12.7h-2.8z', GOLD], ['M12 7.5C9 7.5 6.8 6 7.8 4.2S11.4 4.2 12 7.5c.6-3.3 3.2-5.1 4.2-3.3S15 7.5 12 7.5z', GOLD]],
    'Férias': [TEAL, ['M12 12.5v8M5 20.7h14', 'none'], ['M3 12.5a9 8.5 0 0 1 18 0z', ORANGE], ['M8.4 12.5C8.4 9 10 5.6 12 4c2 1.6 3.6 5 3.6 8.5z', CREAM]],
    // Investimentos
    'Reserva de Emergência': [BLUE, ['M12 3l8 2.8v5.7c0 4.6-3.2 7.8-8 9.5-4.8-1.7-8-4.9-8-9.5V5.8z', BLUE], ['m8.5 11.8 2.5 2.5 4.6-4.8', 'none', CREAM, 2]],
    'Renda Fixa': [GOLD, ['M5 7c0-1.7 3-3 7-3s7 1.3 7 3v10c0 1.7-3 3-7 3s-7-1.3-7-3z', GOLD], ['M5 7c0 1.7 3 3 7 3s7-1.3 7-3M5 12c0 1.7 3 3 7 3s7-1.3 7-3', 'none']],
    'Ações/FIIs': [GREEN, ['M3.8 15h3.6v5.5H3.8z', GOLD], ['M10.2 12h3.6v8.5h-3.6z', BLUE], ['M16.6 9h3.6v11.5h-3.6z', GREEN], ['M3.8 10.5 8.5 6.5l3 1.5 6-4.5M14.6 3.2h3.2v3.1', 'none']],
    'Outros': [BROWN, ['m4 7.8 8-4 8 4v8.9l-8 4.2-8-4.2z', BROWN], ['m4 7.8 8 4.2 8-4.2-8-4z', GOLD], ['M12 12v8.9', 'none']]
  };
  FP.CAT_ICONS = Object.keys(ICONS);
  // manchas de tinta do fundo
  const BLOBS = ['M9 1.5C15 .5 23 1 28 3.5 31.5 8 31.5 16 30.5 23 29 29.5 22 31 15 31 8 31 2 29 1.2 22 .5 15 1 5 9 1.5z', 'M6 2.5C13 .8 21 .6 26.5 2 31 5 31.3 12 31.2 18 31 26 28 30 21 30.8 13 31.6 5 31 2 26 .3 19 .5 7 6 2.5z', 'M11 1C19 .4 27 2 30 7 32 14 31 22 28.5 27.5 24 31.5 14 31.5 8 30.5 2 28 .6 21 .8 14 1.2 6 4 1.8 11 1z'];

  /* Cor da categoria: a barra do gráfico usa a mesma do ícone */
  FP.catColor = (cat) => ICONS[Object.prototype.hasOwnProperty.call(ICONS, cat) ? cat : 'Outros'][0];

  /* Categoria que não está na lista (backup antigo ou editado) usa o desenho de "Outros" */
  FP.catIcon = function (cat, attrs) {
    if (!Object.prototype.hasOwnProperty.call(ICONS, cat)) cat = 'Outros';
    const def = ICONS[cat], n = FP.CAT_ICONS.indexOf(cat);
    return FP.s('svg', Object.assign({ viewBox: '0 0 32 32', class: 'cat-ic', 'aria-hidden': 'true', focusable: 'false' }, attrs),
      FP.s('path', { d: BLOBS[n % 3], fill: def[0], 'fill-opacity': '.26' }),
      FP.s('g', { transform: 'translate(4 4) rotate(' + [-3, 2, 0, 3, -2][n % 5] + ' 12 12)', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' },
        def.slice(1).map(([d, fill, stroke, w]) => {
          const r = FP.rough(d);
          return [fill !== 'none' && FP.s('path', { d: r, fill, transform: 'translate(.7 .6)' }), FP.s('path', { d: r, fill: 'none', stroke: stroke || INK, 'stroke-width': w || 1.5 })];
        })));
  };
  /* Prepara os desenhos aos poucos, com o app parado, para o formulário abrir sem espera */
  const idle = g.requestIdleCallback || ((fn) => setTimeout(fn, 60));
  const left = FP.CAT_ICONS.slice();
  const warm = () => { if (left.length) { FP.catIcon(left.pop()); idle(warm); } };
  g.addEventListener('load', () => setTimeout(warm, 400));
})(window);
