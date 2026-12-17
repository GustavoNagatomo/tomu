/* Interface: abas, painel mensal, listas, formulários, modais, backup */
(function (g) {
  'use strict';
  const FP = g.FP;
  const { h, fmtMoney } = FP;
  const $ = (sel) => document.querySelector(sel);

  const S = (FP.state = { data: null, ym: FP.todayYM(), tab: '001', filters: {}, liq: 'todos', open: null });
  // código, nome completo (computador), nome curto (menu de baixo), traço do ícone
  const TABS = [
    ['001', 'RESUMO', 'Resumo', 'M4 4h16v16H4z M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'],
    ['002', 'ENTRADAS', 'Entradas', 'M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4'],
    ['003', 'SAÍDAS', 'Saídas', 'M12 15V3 M7 8l5-5 5 5 M4 16v4h16v-4'],
    ['004', 'INVESTIMENTOS', 'Investir', 'M3 20h18 M5 20v-5h5v5 M10 15v-5h5v10 M15 10V5h5v15'],
    ['005', 'EVOLUÇÃO', 'Evolução', 'M4 4v16h16 M7 15l4-4 3 3 6-7']];

  async function reload() { S.data = await FP.db.loadAll(); }
  async function refresh() { await reload(); render(); }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function toast(msg, kind) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'toast show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 4200);
  }

  /* ---------- Modais próprios ---------- */
  const modalStack = [];
  function openModal(content, opts) {
    opts = opts || {};
    const prev = document.activeElement;
    const back = h('div', { class: 'modal-backdrop' });
    const box = h('div', { class: 'modal' + (opts.small ? ' small' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.label || 'Diálogo' }, content);
    back.append(box);
    back.addEventListener('mousedown', (e) => { if (e.target === back && !opts.locked) close(); });
    document.body.append(back);
    document.body.classList.add('modal-open');
    const entry = { close };
    modalStack.push(entry);
    function close(result) {
      const i = modalStack.indexOf(entry);
      if (i >= 0) modalStack.splice(i, 1);
      back.remove();
      if (!modalStack.length) document.body.classList.remove('modal-open');
      if (prev && prev.focus) prev.focus();
      if (opts.onClose) opts.onClose(result);
    }
    fitModals();
    const f = (opts.focus && box.querySelector(opts.focus)) || box.querySelector('input,select,textarea,button');
    if (f) f.focus();
    return { close, box };
  }
  // com o teclado do celular aberto, a janela ocupa só a parte visível da tela (o Salvar não fica escondido)
  const vv = g.visualViewport;
  function fitModals() {
    if (!vv) return;
    const zoomed = vv.scale > 1.05;
    document.querySelectorAll('.modal-backdrop').forEach((b) => {
      b.style.top = zoomed ? '' : vv.offsetTop + 'px';
      b.style.bottom = zoomed ? '' : 'auto';
      b.style.height = zoomed ? '' : vv.height + 'px';
    });
  }
  if (vv) { vv.addEventListener('resize', fitModals); vv.addEventListener('scroll', fitModals); }
  document.addEventListener('keydown', (e) => {
    if (locked) return; // com a tela de bloqueio aberta, as janelas de baixo não respondem
    if (e.key === 'Escape' && modalStack.length) modalStack[modalStack.length - 1].close();
    if (e.key === 'Tab' && modalStack.length) {
      const boxes = document.querySelectorAll('.modal');
      const box = boxes[boxes.length - 1];
      const els = Array.from(box.querySelectorAll('input,select,textarea,button,a[href]')).filter((x) => !x.disabled && x.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  function confirmDialog(o) {
    return new Promise((resolve) => {
      let m;
      const finish = (v) => { m.close(v); };
      m = openModal(h('div', { class: 'confirm' },
        h('h2', { class: 'modal-title', text: o.title }),
        h('p', { class: 'confirm-msg', text: o.message }),
        h('div', { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', text: o.cancelLabel || 'Cancelar', onclick: () => finish(false) }),
          h('button', { type: 'button', class: 'btn ' + (o.danger === false ? 'primary' : 'danger'), text: o.okLabel, onclick: () => finish(true) }))),
      { small: true, label: o.title, onClose: (r) => resolve(r === true) });
    });
  }

  /* ---------- Formulários ---------- */
  const optList = (arr) => arr.map((v) => ({ v, l: v }));
  const MEIO_OPTS = [{ v: '', l: 'Não informado' }].concat(optList(FP.MEIOS));
  const F = {
    income: [
      { n: 'nome', l: 'Nome', k: 'text', req: 1 },
      { n: 'categoria', l: 'Categoria', k: 'select', o: () => optList(FP.CATS.income) },
      { n: 'data', l: 'Data', k: 'date' },
      { n: 'valorCents', l: 'Valor (R$)', k: 'money' },
      { n: 'frequencia', l: 'Frequência', k: 'select', o: () => [{ v: 'eventual', l: 'Eventual' }, { v: 'mensal', l: 'Mensal (repete nos meses seguintes)' }] },
      { n: 'status', l: 'Status', k: 'select', o: () => optList(['Recebido', 'Previsto']) },
      { n: 'ativoAteMes', l: 'Repetir até (opcional)', k: 'month' },
      { n: 'observacao', l: 'Observação (opcional)', k: 'area' }],
    fixed: [
      { n: 'nome', l: 'Nome', k: 'text', req: 1 },
      { n: 'categoria', l: 'Categoria', k: 'select', o: () => optList(FP.CATS.fixed) },
      { n: 'dataInicio', l: 'Primeiro vencimento', k: 'date' },
      { n: 'valorCents', l: 'Valor (R$)', k: 'money' },
      { n: 'meioPagamento', l: 'Meio de pagamento (informativo)', k: 'select', o: () => MEIO_OPTS },
      { n: 'ativo', l: 'Situação', k: 'select', o: () => [{ v: 'sim', l: 'Ativo (repete todo mês)' }, { v: 'nao', l: 'Encerrado (mantém histórico)' }] },
      { n: 'observacao', l: 'Observação (opcional)', k: 'area' }],
    sub: [
      { n: 'nome', l: 'Nome', k: 'text', req: 1 },
      { n: 'categoria', l: 'Categoria', k: 'select', o: () => optList(FP.CATS.sub) },
      { n: 'dataInicio', l: 'Primeira cobrança', k: 'date' },
      { n: 'valorCents', l: 'Valor (R$)', k: 'money' },
      { n: 'ciclo', l: 'Ciclo', k: 'select', o: () => [{ v: 'mensal', l: 'Mensal' }, { v: 'anual', l: 'Anual' }] },
      { n: 'estado', l: 'Estado', k: 'select', o: () => optList(['Ativa', 'Cancelada']) },
      { n: 'meioPagamento', l: 'Meio de pagamento (informativo)', k: 'select', o: () => MEIO_OPTS },
      { n: 'observacao', l: 'Observação (opcional)', k: 'area' }],
    inst: [
      { n: 'nome', l: 'Nome', k: 'text', req: 1 },
      { n: 'categoria', l: 'Categoria', k: 'select', o: () => optList(FP.CATS.inst) },
      { n: 'dataPrimeiraParcela', l: 'Data da 1ª parcela (ou da parcela atual, se informada abaixo)', k: 'date' },
      { n: 'valorParcelaCents', l: 'Valor da parcela (R$)', k: 'money' },
      { n: 'totalParcelas', l: 'Total de parcelas (1 a 120)', k: 'int' },
      { n: 'parcelaInicial', l: 'Número da parcela nessa data (opcional, padrão 1)', k: 'int', opt: 1 },
      { n: 'meioPagamento', l: 'Meio de pagamento (informativo)', k: 'select', o: () => MEIO_OPTS },
      { n: 'observacao', l: 'Observação (opcional)', k: 'area' }],
    var: [
      { n: 'nome', l: 'Nome', k: 'text', req: 1 },
      { n: 'categoria', l: 'Categoria', k: 'select', o: () => optList(FP.CATS.var) },
      { n: 'data', l: 'Data', k: 'date' },
      { n: 'valorCents', l: 'Valor (R$)', k: 'money' },
      { n: 'meioPagamento', l: 'Meio de pagamento (informativo)', k: 'select', o: () => MEIO_OPTS },
      { n: 'status', l: 'Status', k: 'select', o: () => optList(['Pago', 'Pendente']) },
      { n: 'observacao', l: 'Observação (opcional)', k: 'area' }],
    inv: [
      { n: 'nome', l: 'Nome', k: 'text', req: 1 },
      { n: 'data', l: 'Data', k: 'date' },
      { n: 'categoria', l: 'Categoria', k: 'select', o: () => optList(FP.CATS.inv) },
      { n: 'valorCents', l: 'Valor (R$)', k: 'money' },
      { n: 'tipoMovimentacao', l: 'Movimentação', k: 'select', o: () => optList(['Aporte', 'Resgate', 'Rendimento']) },
      { n: 'liquidez', l: 'Liquidez', k: 'select', o: () => optList(['Curto prazo', 'Longo prazo']) },
      { n: 'instituicao', l: 'Instituição / corretora (opcional)', k: 'text', opt: 1 },
      { n: 'observacao', l: 'Observação (opcional)', k: 'area' }]
  };
  // Lançamento novo: estes campos aparecem de cara, na ordem; os outros ficam em "Mais detalhes"
  const QUICK = {
    var: ['valorCents', 'categoria'],
    income: ['valorCents', 'categoria'],
    inv: ['valorCents', 'categoria', 'tipoMovimentacao'],
    fixed: ['valorCents', 'nome', 'categoria', 'dataInicio'],
    sub: ['valorCents', 'nome', 'categoria', 'dataInicio', 'ciclo'],
    inst: ['valorParcelaCents', 'nome', 'categoria', 'totalParcelas', 'dataPrimeiraParcela', 'parcelaInicial']
  };
  const QUICK_TYPES = [['var', 'Gasto'], ['income', 'Entrada'], ['inv', 'Investir'], ['fixed', 'Gasto fixo'], ['sub', 'Assinatura'], ['inst', 'Parcelado']];
  const NAME_OPTIONAL = ['var', 'income', 'inv']; // sem nome, vale o nome da categoria
  const SAME = { valorCents: 'money', valorParcelaCents: 'money', data: 'date', dataInicio: 'date', dataPrimeiraParcela: 'date' };

  /* Botões de escolha única (radio nativo por baixo: funciona com setas e leitor de tela) */
  const typeSwatch = (t) => h('i', { class: 'sw', 'aria-hidden': 'true', style: 'background:' + FP.TYPES[t].color });
  function chipGroup(name, label, items, value, cls) {
    const radios = items.map(([v, l]) => {
      const r = h('input', { type: 'radio', name, value: v });
      r.checked = v === value;
      return [r, h('label', { class: 'chip', style: cls === 'types' ? '--tint:' + FP.TYPES[v].tint : null }, r, h('span', null, cls === 'cats' && FP.catIcon(v), cls === 'types' && typeSwatch(v), l))];
    });
    const box = h('div', { class: 'chips ' + (cls || ''), role: 'radiogroup', 'aria-label': label, id: name }, radios.map((x) => x[1]));
    return { box,
      get value() { const r = radios.find((x) => x[0].checked); return r ? r[0].value : ''; },
      focus() { (radios.find((x) => x[0].checked) || radios[0])[0].focus(); } };
  }
  const SELECT_DEFAULTS = { frequencia: 'eventual', status: null, ativo: 'sim', estado: 'Ativa' };

  function defaultDate() {
    const t = FP.todayYMD();
    return FP.ymOf(t) === S.ym ? t : S.ym + '-01';
  }

  function openForm(type, rec, opts) {
    opts = opts || {};
    const editing = !!rec;
    let curType = type;
    let m;
    const root = h('div', { class: 'form-root' });
    const title = h('h2', { class: 'modal-title' });
    const body = h('div');
    const carry = {}; // o que já foi digitado continua ao trocar o tipo
    root.append(title);
    if (!editing) {
      const types = chipGroup('f-type', 'Tipo de lançamento', QUICK_TYPES, curType, 'types');
      let touched = false;
      types.box.addEventListener('pointerdown', () => { touched = true; });
      types.box.addEventListener('keydown', () => { touched = false; });
      types.box.addEventListener('change', () => {
        curType = types.value; build();
        const money = body.querySelector('.money-big');
        if (touched && money && !money.value) money.focus();
      });
      root.append(types.box);
    }
    root.append(body);
    function build() {
      body.textContent = '';
      const def = editing ? F[curType] : F[curType].slice().sort((a, b) => {
        const q = QUICK[curType], ia = q.indexOf(a.n), ib = q.indexOf(b.n);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      const inputs = {};
      const errors = {};
      const form = h('form', { class: 'form', novalidate: 'novalidate' });
      const more = h('div', { class: 'more', id: 'f-more', hidden: true });
      const moreBtn = h('button', { type: 'button', class: 'more-btn', 'aria-expanded': 'false', 'aria-controls': 'f-more' });
      const showMore = (on) => { more.hidden = !on; moreBtn.setAttribute('aria-expanded', String(on)); paintMore(); };
      // o resumo mostra o que será salvo nos campos recolhidos
      const paintMore = () => {
        const bits = [];
        if (more.hidden) {
          if (inputs.data) bits.push(inputs.data.value === FP.todayYMD() ? 'hoje' : FP.fmtDate(inputs.data.value));
          if (inputs.status) bits.push(inputs.status.value.toLowerCase());
          if (curType === 'income' && inputs.frequencia.value === 'mensal') bits.push('todo mês');
        }
        moreBtn.textContent = '';
        moreBtn.append(h('span', { text: more.hidden ? 'Mais detalhes' : 'Menos detalhes' }), h('span', { class: 'more-sum', text: bits.join(' · ') }), h('span', { class: 'more-ic', 'aria-hidden': 'true', text: more.hidden ? '+' : '−' }));
      };
      moreBtn.addEventListener('click', () => showMore(more.hidden));
      def.forEach((fd) => {
        const id = 'f-' + fd.n;
        let val = rec ? rec[fd.n] : undefined;
        let input;
        const keep = SAME[fd.n] || fd.n;
        const quick = !editing && QUICK[curType].includes(fd.n);
        if (fd.k === 'select') {
          const optsL = fd.o();
          if (fd.n === 'ativo' && rec) val = rec.ativo === false ? 'nao' : 'sim';
          if (val == null) val = fd.n in SELECT_DEFAULTS && SELECT_DEFAULTS[fd.n] != null ? SELECT_DEFAULTS[fd.n]
            : (fd.n === 'status' ? FP.statusNames(curType)[curType === 'income' ? 0 : 1 - 1] : optsL[0].v);
          if (fd.n === 'status' && !rec) val = curType === 'income' ? 'Recebido' : 'Pago';
          if (fd.n === 'meioPagamento' && val == null) val = '';
          if (fd.n === 'status' && rec && curType === 'income' && rec.frequencia === 'mensal') {
            const oc = FP.occurrences(S.data, S.ym).find((o) => o.type === 'income' && o.id === rec.id);
            if (oc) val = oc.status;
          }
          if (quick) input = chipGroup(id, fd.l, optsL.map((o) => [o.v, o.l]), fd.n === 'categoria' ? '' : val, fd.n === 'categoria' ? 'cats' : '');
          else input = h('select', { id }, optsL.map((o) => h('option', { value: o.v, text: o.l, selected: String(o.v) === String(val == null ? '' : val) })));
        } else if (fd.k === 'area') {
          input = h('textarea', { id, rows: 2, maxlength: 300 }); input.value = val || '';
        } else if (fd.k === 'money') {
          input = h('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0,00', value: val ? FP.centsToInput(val) : '' });
        } else if (fd.k === 'date') {
          input = h('input', { id, type: 'date', value: val || defaultDate() });
        } else if (fd.k === 'month') {
          input = h('input', { id, type: 'month', value: val || '' });
        } else if (fd.k === 'int') {
          input = h('input', { id, type: 'text', inputmode: 'numeric', autocomplete: 'off', value: val != null ? String(val) : (fd.n === 'totalParcelas' ? '' : '') });
        } else {
          input = h('input', { id, type: 'text', maxlength: 80, autocomplete: 'off', value: val || '' });
        }
        if (!editing && fd.k !== 'select') {
          if (carry[keep]) input.value = carry[keep];
          input.addEventListener('input', () => { carry[keep] = input.value; });
          if (fd.k === 'money') input.classList.add('money-big', 'num');
        }
        inputs[fd.n] = input;
        errors[fd.n] = h('div', { class: 'field-error', id: id + '-err', role: 'alert' });
        const el = input.box || input;
        el.setAttribute('aria-describedby', id + '-err');
        const optional = fd.n === 'nome' && NAME_OPTIONAL.includes(curType);
        const label = optional ? 'Nome (opcional)' : fd.l;
        (editing || quick ? form : more).append(h('div', { class: 'field' }, input.box ? h('div', { class: 'field-l', text: label }) : h('label', { for: id, text: label }), el, errors[fd.n]));
      });
      const actions = h('div', { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => m.close() }),
        h('button', { type: 'submit', class: 'btn primary', text: editing ? 'Salvar alterações' : 'Salvar' }));
      if (more.childNodes.length) {
        form.append(moreBtn, more);
        more.addEventListener('change', paintMore);
        paintMore();
      }
      form.append(actions);
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        Object.values(errors).forEach((e) => { e.textContent = ''; });
        const out = {};
        let bad = null;
        const err = (n, msg) => { errors[n].textContent = msg; if (!bad) bad = n; };
        def.forEach((fd) => {
          let raw = inputs[fd.n].value.trim();
          if (fd.n === 'nome' && !raw && NAME_OPTIONAL.includes(curType)) raw = inputs.categoria.value;
          if (fd.n === 'nome' && !raw && NAME_OPTIONAL.includes(curType)) return; // o aviso fica na categoria
          if (fd.n === 'categoria' && !raw) err(fd.n, 'Escolha uma categoria.');
          else if (fd.k === 'money') {
            const c = FP.parseMoney(raw);
            if (c == null) err(fd.n, 'Informe um valor válido, ex.: 1.250,50');
            else if (c <= 0) err(fd.n, 'O valor deve ser maior que zero.');
            else out[fd.n] = c;
          } else if (fd.k === 'date') {
            if (!FP.parseYMD(raw)) err(fd.n, 'Informe uma data válida.'); else out[fd.n] = raw;
          } else if (fd.k === 'month') {
            if (raw && !FP.isYM(raw)) err(fd.n, 'Mês inválido.'); else if (raw) out[fd.n] = raw;
          } else if (fd.k === 'int') {
            if (!raw && fd.opt) return;
            if (!/^\d+$/.test(raw)) err(fd.n, 'Informe um número inteiro.'); else out[fd.n] = parseInt(raw, 10);
          } else if (fd.req && !raw) err(fd.n, 'Campo obrigatório.');
          else out[fd.n] = raw;
        });
        if (curType === 'inst' && !bad) {
          if (out.totalParcelas < 1 || out.totalParcelas > 120) err('totalParcelas', 'Use de 1 a 120 parcelas.');
          else if (out.parcelaInicial != null && (out.parcelaInicial < 1 || out.parcelaInicial > out.totalParcelas)) err('parcelaInicial', 'A parcela atual deve estar entre 1 e o total.');
        }
        if (curType === 'income' && out.ativoAteMes && out.data && out.ativoAteMes < FP.ymOf(out.data)) err('ativoAteMes', 'Deve ser igual ou posterior ao mês da data.');
        if (bad) {
          if (more.contains(inputs[bad].box || inputs[bad])) showMore(true);
          inputs[bad].focus();
          return;
        }
        if (curType === 'sub' && rec && rec.estado !== 'Cancelada' && out.estado === 'Cancelada') {
          const st0 = FP.ymOf(out.dataInicio);
          let last = S.ym < st0 ? st0 : S.ym;
          if (out.ciclo === 'anual') { const mm = st0.slice(5, 7); let yy = +last.slice(0, 4); if (last.slice(5, 7) < mm) yy--; const c = yy + '-' + mm; last = c < st0 ? st0 : c; }
          const okC = await confirmDialog({ title: 'Cancelar assinatura', cancelLabel: 'Manter ativa', okLabel: 'Cancelar assinatura',
            message: 'Cancelar "' + out.nome + '"? A última cobrança será em ' + FP.fmtYM(last) + ' e o histórico até lá é mantido. Nenhum mês seguinte será projetado.' });
          if (!okC) return;
        }
        const statusWrites = [];
        const rec2 = Object.assign({}, rec || {}, out);
        if (curType === 'income') {
          if (rec2.frequencia === 'eventual' || !out.ativoAteMes) delete rec2.ativoAteMes;
        }
        if (curType === 'income' && rec) {
          const ocIn = (dados, ym) => FP.occurrences(dados, ym).find((o) => o.type === 'income' && o.id === rec.id);
          const m0 = FP.ymOf(rec.data), m1 = FP.ymOf(out.data);
          if (out.frequencia === 'mensal') {
            if (rec.frequencia === 'mensal') rec2.status = rec.status;
            const depois = Object.assign({}, S.data, { incomes: [rec2] });
            // o Status do formulário vale para o mês aberto; se ele saiu da série por adiamento, vale para o novo início
            const alvo = ocIn(depois, S.ym) ? S.ym : m1 > S.ym ? m1 : null;
            // os meses inicial antigo e novo mantêm o status que já mostravam
            new Set([m0, m1]).forEach((m) => {
              if (m === alvo) return;
              const a = ocIn(S.data, m), d = ocIn(depois, m);
              if (a && d && a.status !== d.status) statusWrites.push([m, a.status]);
            });
            const oc = alvo && ocIn(depois, alvo);
            if (oc && oc.status !== out.status) statusWrites.push([alvo, out.status]);
          } else if (rec.frequencia === 'mensal' && m1 === m0 && m0 !== S.ym) {
            // virou eventual a partir de outro mês, sem mexer na data nem no Status: mantém o status do mês da data
            const oc0 = ocIn(S.data, m0), aberto = ocIn(S.data, S.ym);
            if (oc0 && aberto && out.status === aberto.status) rec2.status = oc0.status;
          }
        }
        rec2.id = rec ? rec.id : FP.uid();
        if (curType === 'fixed') {
          rec2.ativo = out.ativo !== 'nao';
          rec2.diaVencimento = FP.parseYMD(out.dataInicio).d;
          if (!rec2.ativo) { const base = (rec && rec.encerradoEmMes) || S.ym, st = FP.ymOf(out.dataInicio); rec2.encerradoEmMes = base < st ? st : base; }
          else delete rec2.encerradoEmMes;
        }
        if (curType === 'sub') {
          rec2.diaCobranca = FP.parseYMD(out.dataInicio).d;
          if (out.estado === 'Cancelada') { const base = (rec && rec.canceladaEmMes) || S.ym, st = FP.ymOf(out.dataInicio); rec2.canceladaEmMes = base < st ? st : base; }
          else delete rec2.canceladaEmMes;
        }
        if (curType === 'inst' && out.parcelaInicial == null) delete rec2.parcelaInicial;
        ['meioPagamento', 'observacao', 'instituicao'].forEach((k) => { if (rec2[k] === '') delete rec2[k]; });
        try {
          await FP.db.put(FP.TYPES[curType].store, rec2);
          for (const [mes, st] of statusWrites) await FP.db.put('monthlyStatuses', { key: 'income:' + rec2.id + ':' + mes, entityType: 'income', entityId: rec2.id, month: mes, status: st, paidAt: st === 'Recebido' ? new Date().toISOString() : null });
          m.close();
          const shifted = curType === 'inst' && rec && (rec.dataPrimeiraParcela !== rec2.dataPrimeiraParcela || (rec.parcelaInicial || 1) !== (rec2.parcelaInicial || 1));
          toast(shifted ? 'Alterações salvas. Atenção: o Pago/Pendente fica preso ao mês; confira as parcelas.' : editing ? 'Alterações salvas.' : savedMsg(curType, rec2), 'ok');
          if (!editing && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // pede ao navegador para não descartar os dados
          await refresh();
          if (editing) focusItem(rec2.id);
        } catch (e) { toast('Não foi possível salvar: ' + e.message, 'err'); }
      });
      title.textContent = editing ? 'EDITAR ' + FP.TYPES[curType].label.toUpperCase() : 'NOVO LANÇAMENTO';
      body.append(form);
    }
    build();
    m = openModal(root, { label: editing ? 'Editar lançamento' : 'Novo lançamento', focus: editing ? null : '.money-big' });
  }
  function savedMsg(type, r) {
    const ym = FP.ymOf(r.data || r.dataInicio || r.dataPrimeiraParcela);
    return 'Salvo: ' + r.nome + ', ' + fmtMoney(r.valorCents || r.valorParcelaCents) + (ym !== S.ym ? ' (em ' + FP.fmtYM(ym) + ')' : '');
  }
  // depois de redesenhar a lista, o foco volta para o mesmo lançamento
  function focusItem(id) {
    const b = Array.from(document.querySelectorAll('.item-open')).find((x) => x.getAttribute('data-id') === id);
    (b || $('#view')).focus({ preventScroll: !b });
  }

  async function deleteItem(o) {
    const planNote = o.type === 'inst' ? ' Isso remove o parcelamento inteiro, com todas as parcelas.' : o.recurring ? ' Isso remove o cadastro e todas as ocorrências dos outros meses.' : '';
    const ok = await confirmDialog({ title: 'Excluir lançamento', message: 'Excluir "' + o.nome + '"?' + planNote + ' Esta ação não pode ser desfeita.', okLabel: 'Confirmar exclusão' });
    if (!ok) return;
    try {
      await FP.db.removeEntity(FP.TYPES[o.type].store, o.type, o.id);
      toast('Lançamento excluído.', 'ok');
      await refresh();
      $('#view').focus({ preventScroll: true });
    } catch (e) { toast('Não foi possível excluir: ' + e.message, 'err'); }
  }

  async function toggleStatus(o) {
    const names = FP.statusNames(o.type);
    const next = o.paid ? names[1] : names[0];
    try {
      if (o.recurring) {
        await FP.db.put('monthlyStatuses', { key: o.key, entityType: o.type, entityId: o.id, month: S.ym, status: next, paidAt: o.paid ? null : new Date().toISOString() });
      } else {
        const store = FP.TYPES[o.type].store;
        const rec = S.data[store].find((r) => r.id === o.id);
        await FP.db.put(store, Object.assign({}, rec, { status: next }));
      }
      await refresh();
      const nb = Array.from(document.querySelectorAll('[data-key]')).find((x) => x.getAttribute('data-key') === o.key);
      if (nb) nb.focus();
    } catch (e) { toast('Não foi possível alterar o status: ' + e.message, 'err'); }
  }

  function editItem(o) {
    const rec = S.data[FP.TYPES[o.type].store].find((r) => r.id === o.id);
    if (rec) openForm(o.type, rec);
  }

  /* ---------- Componentes ---------- */
  let itemSeq = 0;
  function itemCard(o) {
    const T = FP.TYPES[o.type];
    const names = FP.statusNames(o.type);
    const meta = [o.categoria !== o.nome && o.categoria, FP.fmtDate(o.date).slice(0, 5), o.label && 'parc. ' + o.label,
      o.type === 'inv' ? o.tipoMov : h('span', { class: 'st ' + (o.paid ? 'on' : 'off'), text: o.paid ? names[0] : names[1] })].filter(Boolean);
    const info = [T.label, FP.fmtDate(o.date), o.liquidez, o.inst, o.meio, o.tag, o.projected && 'Projeção'].filter(Boolean).join(' · ');
    const detId = 'item-det-' + (++itemSeq);
    const det = h('div', { class: 'item-det', id: detId, hidden: S.open !== o.key },
      h('div', { class: 'item-info', text: info }),
      o.obs && h('div', { class: 'item-obs', text: o.obs }),
      h('div', { class: 'item-actions' },
        h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'Editar ' + o.nome, text: 'Editar', onclick: () => editItem(o) }),
        h('button', { type: 'button', class: 'btn ghost del', 'aria-label': 'Excluir ' + o.nome, text: 'Excluir', onclick: () => deleteItem(o) })));
    const open = h('button', { type: 'button', class: 'item-open', 'data-id': o.id, 'aria-expanded': String(S.open === o.key), 'aria-controls': detId },
      FP.catIcon(o.categoria),
      h('span', { class: 'item-main' },
        h('span', { class: 'item-title', text: o.nome }),
        h('span', { class: 'item-meta' }, meta.map((x) => (typeof x === 'string' ? h('span', { text: x }) : x)))),
      h('span', { class: 'item-amount num ' + (o.type === 'income' ? 'inc' : o.type === 'inv' ? 'inv' : 'exp'), text: fmtMoney(o.cents) }));
    open.addEventListener('click', () => {
      const on = det.hidden;
      document.querySelectorAll('.item-open[aria-expanded="true"]').forEach((b) => { b.setAttribute('aria-expanded', 'false'); document.getElementById(b.getAttribute('aria-controls')).hidden = true; });
      det.hidden = !on; open.setAttribute('aria-expanded', String(on));
      S.open = on ? o.key : null;
    });
    const check = o.type !== 'inv' && h('button', { type: 'button', 'data-key': o.key, class: 'check status ' + (o.paid ? 'on' : 'off'), 'aria-pressed': String(o.paid),
      'aria-label': names[0] + ': ' + o.nome, title: 'Marcar como ' + (o.paid ? names[1] : names[0]).toLowerCase(), onclick: () => toggleStatus(o) },
      h('span', { class: 'check-box', 'aria-hidden': 'true', text: o.paid ? '✓' : '' }));
    return h('li', { class: 'item' + (o.projected ? ' projected' : '') + (check ? '' : ' no-check'), style: '--bar:' + T.color }, check, open, det);
  }

  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /* Painel de lista com busca e filtros */
  function listPanel(types, key, occAll) {
    const f = (S.filters[key] = S.filters[key] || { q: '', cat: '', status: '', type: '', open: false, all: false });
    const base = occAll.filter((o) => types.includes(o.type));
    const cats = Array.from(new Set(base.map((o) => o.categoria))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (f.cat && !cats.includes(f.cat)) f.cat = '';
    const list = h('ul', { class: 'items' });
    const count = h('span', { class: 'list-count', 'aria-live': 'polite' });
    const moreBtn = h('button', { type: 'button', class: 'btn ghost wide', onclick: () => { f.all = true; paint(); const n = list.querySelectorAll('.item-open')[CUT]; if (n) n.focus(); } });
    const today = FP.todayYMD();
    const newest = (a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
    const CUT = 6; // no Resumo, mostra os primeiros e um botão para o resto
    function paint() {
      const q = norm(f.q.trim());
      const items = base.filter((o) => (!f.type || o.type === f.type) && (!f.cat || o.categoria === f.cat)
        && (!f.status || (f.status === 'ok' ? o.paid : !o.paid)) && (!q || norm(o.nome + ' ' + (o.obs || '') + ' ' + o.categoria).includes(q)));
      const filtering = !!(f.q.trim() || f.cat || f.status || f.type);
      const done = items.filter((o) => o.date <= today).sort(newest), next = items.filter((o) => o.date > today);
      const limit = key === 'resumo' && !f.all && !filtering && items.length > CUT + 1 ? CUT : Infinity;
      list.textContent = '';
      let n = 0;
      [['Até hoje, mais recentes primeiro', done], ['Próximos', next]].forEach(([title, arr]) => {
        if (!arr.length || n >= limit) return;
        if (done.length && next.length) list.append(h('li', { class: 'group', text: title }));
        arr.forEach((o) => { if (n++ < limit) list.append(itemCard(o)); });
      });
      if (!items.length) {
        if (base.length) list.append(h('li', { class: 'empty' }, h('p', { text: 'Nenhum lançamento corresponde aos filtros.' }), h('button', { type: 'button', class: 'btn', text: 'Limpar filtros', onclick: clear })));
        else list.append(h('li', { class: 'empty blank' }, FP.emptyDoodle(), h('p', { text: 'Nada lançado neste mês.' }), h('button', { type: 'button', class: 'btn primary', text: 'Fazer um lançamento', onclick: quickAdd })));
      }
      moreBtn.hidden = limit === Infinity;
      moreBtn.textContent = 'Ver todos (' + items.length + ')';
      count.textContent = filtering ? items.length + ' de ' + base.length : String(base.length);
      const nf = [f.q.trim(), f.cat, f.status, f.type].filter(Boolean).length;
      toggle.textContent = nf ? 'Filtros (' + nf + ')' : 'Filtrar';
      toggle.classList.toggle('on', nf > 0);
      toggle.hidden = !base.length;
    }
    function clear() { Object.assign(f, { q: '', cat: '', status: '', type: '' }); render(); $('#view').focus({ preventScroll: true }); }
    const toggle = h('button', { type: 'button', class: 'btn small', 'aria-expanded': String(f.open), 'aria-controls': 'filters-' + key });
    toggle.addEventListener('click', () => { f.open = !f.open; box.hidden = !f.open; toggle.setAttribute('aria-expanded', String(f.open)); });
    const search = h('input', { type: 'search', class: 'search', placeholder: 'Buscar por nome ou observação...', 'aria-label': 'Buscar', value: f.q });
    search.addEventListener('input', () => { f.q = search.value; paint(); });
    const catSel = h('select', { 'aria-label': 'Filtrar por categoria' }, h('option', { value: '', text: 'Todas as categorias' }), cats.map((c) => h('option', { value: c, text: c, selected: c === f.cat })));
    catSel.addEventListener('change', () => { f.cat = catSel.value; paint(); });
    const hasStatus = types.some((t) => t !== 'inv');
    const stSel = hasStatus && h('select', { 'aria-label': 'Filtrar por status' },
      [['', 'Todos os status'], ['ok', 'Pago / Recebido'], ['pend', 'Pendente / Previsto']].map(([v, l]) => h('option', { value: v, text: l, selected: v === f.status })));
    if (stSel) stSel.addEventListener('change', () => { f.status = stSel.value; paint(); });
    let pills = null;
    if (types.length > 1) {
      const defs = [['', 'Todos']].concat(types.map((t) => [t, FP.TYPES[t].short]));
      pills = h('div', { class: 'pills', role: 'group', 'aria-label': 'Filtrar por tipo' }, defs.map(([v, l]) => {
        const b = h('button', { type: 'button', class: 'pill' + (f.type === v ? ' on' : ''), 'aria-pressed': String(f.type === v) }, v && typeSwatch(v), l);
        b.addEventListener('click', () => { f.type = v; pills.querySelectorAll('.pill').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); paint(); });
        return b;
      }));
    }
    const box = h('div', { class: 'filter-box', id: 'filters-' + key, hidden: !f.open || !base.length }, pills, h('div', { class: 'filters' }, search, catSel, stSel));
    paint();
    return h('section', { class: 'panel list-panel' },
      h('div', { class: 'list-head' }, h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), 'LANÇAMENTOS', count), toggle),
      box, list, moreBtn);
  }

  function kpi(cls, title, value, sub, valCls) {
    return h('div', { class: 'kpi ' + cls },
      h('div', { class: 'kpi-title', text: title }),
      h('div', { class: 'kpi-value num ' + (valCls || ''), text: value }),
      h('div', { class: 'kpi-sub', text: sub }));
  }

  /* Tetos são opcionais e começam escondidos. Esconder não apaga os valores já definidos */
  const TETOS = 'financas-tetos';
  let showLimits = false;
  try { showLimits = localStorage.getItem(TETOS) === '1'; } catch (e) { /* sem armazenamento: começa escondido */ }
  function setShowLimits(on) {
    showLimits = on;
    try { if (on) localStorage.setItem(TETOS, '1'); else localStorage.removeItem(TETOS); } catch (e) { /* vale só até fechar */ }
  }

  function limitRows(occ) {
    const totals = FP.categoryTotals(occ);
    const lim = FP.limitsMap(S.data);
    const cats = Array.from(lim.keys()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return cats.map((c) => {
      const spent = totals.get(c) || 0, l = lim.get(c), ls = FP.limitState(spent, l);
      return h('div', { class: 'limit ' + ls.cls },
        h('div', { class: 'limit-head' }, h('span', { class: 'limit-cat' }, FP.catIcon(c), c.toUpperCase()), h('span', { class: 'num', text: fmtMoney(spent) + ' / ' + fmtMoney(l) })),
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.min(100, Math.round(ls.pct)), 'aria-label': 'Teto ' + c },
          h('div', { class: 'progress-fill', style: 'width:' + Math.min(100, ls.pct) + '%' })),
        h('div', { class: 'limit-state', text: ls.label }));
    });
  }

  /* ---------- Visões ---------- */
  function viewResumo(occ, sum) {
    const root = h('div', { class: 'view' });
    root.append(backupNotice() || '', h('div', { class: 'kpis' },
      kpi('income', 'ENTRADAS', fmtMoney(sum.entradas), 'Recebido ' + fmtMoney(sum.recebido) + ' · Previsto ' + fmtMoney(sum.previsto)),
      kpi('expense', 'SAÍDAS', fmtMoney(sum.saidas), 'Pago ' + fmtMoney(sum.pago) + ' · Pendente ' + fmtMoney(sum.pendente)),
      kpi('invest', 'INVESTIDO', fmtMoney(sum.aportes), sum.resgates || sum.rendimentos ? 'Resgates ' + fmtMoney(sum.resgates) + ' · Rend. ' + fmtMoney(sum.rendimentos) : 'Aportes do mês'),
      kpi('free', 'SALDO LIVRE', fmtMoney(sum.saldo), 'Entradas − Saídas − Aportes + Resgates', sum.saldo < 0 ? 'neg' : 'pos')));
    root.append(listPanel(['income', 'fixed', 'sub', 'inst', 'var', 'inv'], 'resumo', occ));
    const totalS = sum.saidas || 0;
    const pctPaid = totalS > 0 ? (sum.pago / totalS) * 100 : 0;
    root.append(h('section', { class: 'panel' },
      h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), 'PAGO VS. PENDENTE'),
      h('div', { class: 'split', role: 'img', 'aria-label': 'Saídas pagas ' + Math.round(pctPaid) + '%' }, h('div', { class: 'split-fill', style: 'width:' + pctPaid + '%' })),
      h('div', { class: 'split-legend' },
        h('span', null, h('b', { text: 'Pago ' }), h('span', { class: 'num', text: fmtMoney(sum.pago) })),
        h('span', null, h('b', { text: 'Pendente ' }), h('span', { class: 'num', text: fmtMoney(sum.pendente) }), ' · ' + sum.pendCount + ' item(ns)'))));
    const lr = showLimits ? limitRows(occ) : [];
    if (lr.length) root.append(h('section', { class: 'panel' },
      h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), 'TETOS POR CATEGORIA'),
      lr,
      h('button', { type: 'button', class: 'btn ghost', text: 'Editar tetos', onclick: () => { setTab('005'); $('#tetos').scrollIntoView({ block: 'center' }); } })));
    return root;
  }

  function viewEntradas(occ, sum) {
    return h('div', { class: 'view' },
      h('div', { class: 'strip' },
        h('div', null, h('span', { class: 'strip-l', text: 'TOTAL' }), h('b', { class: 'num', text: fmtMoney(sum.entradas) })),
        h('div', null, h('span', { class: 'strip-l', text: 'RECEBIDO' }), h('b', { class: 'num', text: fmtMoney(sum.recebido) })),
        h('div', null, h('span', { class: 'strip-l', text: 'PREVISTO' }), h('b', { class: 'num', text: fmtMoney(sum.previsto) }))),
      listPanel(['income'], 'entradas', occ));
  }

  function viewSaidas(occ, sum) {
    return h('div', { class: 'view' },
      h('div', { class: 'strip four' }, ['fixed', 'sub', 'inst', 'var'].map((k) =>
        h('div', { style: '--bar:' + FP.TYPES[k].color + ';--tint:' + FP.TYPES[k].tint }, h('span', { class: 'strip-l', text: FP.TYPES[k].short.toUpperCase() }), h('b', { class: 'num', text: fmtMoney(sum.blocos[k]) }))),
        h('div', { class: 'total' }, h('span', { class: 'strip-l', text: 'TOTAL' }), h('b', { class: 'num', text: fmtMoney(sum.saidas) }))),
      listPanel(['fixed', 'sub', 'inst', 'var'], 'saidas', occ));
  }

  function viewInvest(occ, sum) {
    return h('div', { class: 'view' },
      h('div', { class: 'strip four' },
        h('div', { class: 'total' }, h('span', { class: 'strip-l', text: 'PATRIMÔNIO ACUMULADO' }), h('b', { class: 'num', text: fmtMoney(sum.patrimonio) })),
        h('div', null, h('span', { class: 'strip-l', text: 'APORTES DO MÊS' }), h('b', { class: 'num', text: fmtMoney(sum.aportes) })),
        h('div', null, h('span', { class: 'strip-l', text: 'RENDIMENTOS' }), h('b', { class: 'num', text: fmtMoney(sum.rendimentos) })),
        h('div', null, h('span', { class: 'strip-l', text: 'RESGATES' }), h('b', { class: 'num', text: fmtMoney(sum.resgates) })),
        h('div', null, h('span', { class: 'strip-l', text: 'CURTO PRAZO' }), h('b', { class: 'num', text: fmtMoney(sum.patCurto) })),
        h('div', null, h('span', { class: 'strip-l', text: 'LONGO PRAZO' }), h('b', { class: 'num', text: fmtMoney(sum.patLongo) }))),
      listPanel(['inv'], 'invest', occ));
  }

  function viewEvolucao(occ, sum) {
    const root = h('div', { class: 'view' });
    const card = (title, body) => h('section', { class: 'panel chart-card' }, h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), title), body);
    const lim = FP.limitsMap(S.data);
    const liqPills = h('div', { class: 'pills', role: 'group', 'aria-label': 'Liquidez' }, [['todos', 'Todos'], ['Curto prazo', 'Curto prazo'], ['Longo prazo', 'Longo prazo']].map(([v, l]) =>
      h('button', { type: 'button', class: 'pill' + (S.liq === v ? ' on' : ''), 'aria-pressed': String(S.liq === v), text: l, onclick: () => { S.liq = v; render(); } })));
    root.append(h('div', { class: 'charts' },
      card('SAÍDAS POR TIPO', FP.chartByType(sum)),
      card('SAÍDAS POR CATEGORIA', FP.chartByCategory(occ, showLimits ? lim : new Map())),
      card('ENTRADAS VS. SAÍDAS VS. INVESTIDO', FP.chartMonthly(S.data, S.ym)),
      card('PATRIMÔNIO INVESTIDO', h('div', null, liqPills, FP.chartPatrimony(S.data, S.ym, S.liq)))));

    // Tetos
    const totals = FP.categoryTotals(occ);
    const limitEditor = () => FP.expenseCategories(S.data).map((c) => {
      const cur = lim.get(c);
      const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'sem teto', 'aria-label': 'Teto mensal de ' + c, value: cur ? FP.centsToInput(cur) : '' });
      const msg = h('div', { class: 'field-error', role: 'alert' });
      const save = async () => {
        const raw = input.value.trim();
        msg.textContent = '';
        try {
          if (!raw) { await FP.db.del('categoryLimits', c); toast('Teto removido: ' + c, 'ok'); }
          else {
            const v = FP.parseMoney(raw);
            if (v == null || v <= 0) { msg.textContent = 'Informe um valor maior que zero.'; input.focus(); return; }
            await FP.db.put('categoryLimits', { categoria: c, limitCents: v, updatedAt: new Date().toISOString() });
            toast('Teto salvo: ' + c, 'ok');
          }
          await refresh();
        } catch (e) { toast('Erro ao salvar teto: ' + e.message, 'err'); }
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
      return h('div', { class: 'limit-row' }, h('div', { class: 'limit-name' }, h('b', { class: 'limit-cat' }, FP.catIcon(c), c), h('span', { class: 'muted num', text: 'Gasto no mês: ' + fmtMoney(totals.get(c) || 0) })),
        input, h('button', { type: 'button', class: 'btn', text: 'Salvar', onclick: save }), msg);
    });
    const limitsPanel = h('section', { class: 'panel' }, h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), 'TETOS DE GASTOS (OPCIONAL)'),
      h('p', { class: 'muted', text: showLimits ? 'Defina o limite de gastos de cada categoria. Deixe em branco e salve para remover o teto. Esconder não apaga os valores.' : 'Um limite de gastos por mês para cada categoria.' }),
      h('button', { type: 'button', id: 'tetos', class: 'btn', 'aria-expanded': String(showLimits), text: showLimits ? 'Esconder tetos' : 'Usar tetos', onclick: () => { const y = $('#tetos').getBoundingClientRect().top; setShowLimits(!showLimits); render(); const b = $('#tetos'); b.focus({ preventScroll: true }); window.scrollBy(0, b.getBoundingClientRect().top - y); } }),
      showLimits && h('div', { class: 'limit-editor' }, limitEditor()));

    // Backup
    const fileIn = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', id: 'file-import', 'aria-label': 'Arquivo de backup JSON' });
    fileIn.addEventListener('change', () => importBackup(fileIn));
    root.append(h('section', { class: 'panel' }, h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), 'BACKUP E DADOS'),
      h('p', { class: 'muted', text: 'Seus dados ficam apenas neste aparelho. Faça backup para guardar uma cópia ou levar a outro aparelho, e importe para restaurar. A planilha serve para ver os lançamentos no Excel ou no Google Planilhas.' }),
      h('p', { class: 'backup-last', text: backupInfo().last ? 'Último backup neste aparelho: ' + FP.fmtDate(backupInfo().last) : 'Nenhum backup feito neste aparelho ainda.' }),
      h('div', { class: 'row-actions' },
        h('button', { type: 'button', class: 'btn primary', text: 'Fazer backup', onclick: exportBackup }),
        h('button', { type: 'button', class: 'btn', text: 'Importar backup', onclick: () => fileIn.click() }),
        h('button', { type: 'button', class: 'btn', text: 'Exportar planilha (CSV)', onclick: exportCsv }), fileIn)), lockPanel(), limitsPanel);
    return root;
  }

  /* Lembrete de backup: fica fora do banco, então não entra no arquivo exportado */
  const BK = 'financas-backup';
  function backupInfo() { try { return JSON.parse(localStorage.getItem(BK)) || {}; } catch (e) { return {}; } }
  function setBackupInfo(o) { try { localStorage.setItem(BK, JSON.stringify(Object.assign(backupInfo(), o))); } catch (e) { /* sem armazenamento: só não lembra */ } }
  function daysSince(s) {
    const a = FP.parseYMD(s), b = FP.parseYMD(FP.todayYMD());
    return a ? Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 864e5) : 0;
  }
  function backupNotice() {
    const total = Object.keys(FP.TYPES).reduce((t, k) => t + S.data[FP.TYPES[k].store].length, 0);
    if (!total) return null;
    const b = backupInfo();
    if (!b.last && !b.since) { b.since = FP.todayYMD(); setBackupInfo({ since: b.since }); }
    if (b.snooze && daysSince(b.snooze) < 7) return null;
    // avisa 30 dias depois do último backup; sem nenhum backup, também a partir de 10 cadastros
    if (daysSince(b.last || b.since) < 30 && (b.last || total < 10)) return null;
    return h('section', { class: 'notice', 'aria-label': 'Lembrete de backup' },
      h('p', null, h('b', { text: b.last ? 'Último backup há ' + daysSince(b.last) + ' dias. ' : 'Você ainda não fez backup. ' }), 'Seus dados só existem neste aparelho: guarde uma cópia na nuvem ou no computador.'),
      h('div', { class: 'row-actions' },
        h('button', { type: 'button', class: 'btn primary', text: 'Fazer backup', onclick: exportBackup }),
        h('button', { type: 'button', class: 'btn ghost', text: 'Lembrar depois', onclick: () => { setBackupInfo({ snooze: FP.todayYMD() }); render(); $('#view').focus({ preventScroll: true }); } })));
  }

  function download(name, type, content) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const focusView = () => $('#view').focus({ preventScroll: true });

  /* Janela com campos de senha. submit devolve a ação a executar depois de fechar, ou nada se houve erro */
  function pwDialog(o) {
    const inputs = {}, errors = {};
    let m, busy = false, closed = false;
    const form = h('form', { class: 'form', novalidate: 'novalidate' });
    o.fields.forEach(([id, label, ac]) => {
      inputs[id] = h('input', { id, type: 'password', autocomplete: ac, autocapitalize: 'off', spellcheck: 'false', maxlength: 128, 'aria-describedby': id + '-err' });
      errors[id] = h('div', { class: 'field-error', id: id + '-err', role: 'alert' });
      form.append(h('div', { class: 'field' }, h('label', { for: id, text: label }), inputs[id], errors[id]));
    });
    const ok = h('button', { type: 'submit', class: 'btn primary', text: o.ok });
    form.append(showPw(Object.values(inputs)));
    if (o.extra) form.append(h('button', { type: 'button', class: 'btn ghost wide', text: o.extra.label, onclick: () => { m.close(); o.extra.run(); } }));
    form.append(h('div', { class: 'modal-actions' }, h('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => m.close() }), ok));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (busy) return;
      const vals = {};
      Object.keys(inputs).forEach((k) => { vals[k] = inputs[k].value; errors[k].textContent = ''; });
      const err = (id, msg) => { errors[id].textContent = msg; inputs[id].focus(); inputs[id].select(); };
      busy = true; ok.disabled = true; ok.textContent = 'Aguarde…';
      let after = null;
      try { after = await o.submit(vals, err); } catch (e) { err(o.fields[0][0], e.message || 'Não foi possível concluir.'); }
      busy = false; ok.disabled = false; ok.textContent = o.ok;
      if (after && !closed) { m.close(); await after(); }
    });
    m = openModal(h('div', null, h('h2', { class: 'modal-title', text: o.title }), h('p', { class: 'muted pw-text', text: o.text }), form),
      { label: o.title, onClose: () => { closed = true; } });
  }
  function showPw(list) {
    const c = h('input', { type: 'checkbox' });
    c.addEventListener('change', () => list.forEach((i) => { i.type = c.checked ? 'text' : 'password'; }));
    return h('label', { class: 'show-pw' }, c, h('span', { text: 'Mostrar senha' }));
  }
  // confere senha nova e repetição; devolve true se pode seguir
  function newPwOk(vals, err, a, b, min) {
    if (vals[a].length < min || !vals[a].trim()) { err(a, 'Use pelo menos ' + min + ' caracteres.'); return false; }
    if (vals[a] !== vals[b]) { err(b, 'As duas senhas não são iguais.'); return false; }
    return true;
  }

  function saveBackupFile(obj, withPw) {
    download('backup-tomu-' + FP.todayYMD() + (withPw ? '-com-senha' : '') + '.json', 'application/json', JSON.stringify(obj, null, 2));
    setBackupInfo({ last: FP.todayYMD(), snooze: null });
    toast(withPw ? 'Backup com senha exportado. Guarde o arquivo fora deste aparelho.' : 'Backup exportado sem senha. Guarde em um lugar só seu, fora deste aparelho.', 'ok');
    render(); focusView();
  }
  function exportBackup() {
    const plain = () => saveBackupFile(FP.buildBackup(S.data), false);
    if (!FP.sec.available) { plain(); return; }
    pwDialog({ title: 'Fazer backup', ok: 'Exportar com senha',
      text: 'Crie uma senha para este arquivo. Ela será pedida na hora de restaurar. Se você esquecer, ninguém consegue abrir o arquivo: anote em um lugar seguro.',
      fields: [['b-pw', 'Senha do arquivo (8 ou mais caracteres)', 'new-password'], ['b-pw2', 'Repita a senha', 'new-password']],
      extra: { label: 'Exportar sem senha', run: plain },
      submit: async (v, err) => {
        if (!newPwOk(v, err, 'b-pw', 'b-pw2', FP.sec.MIN_FILE)) return null;
        const file = await FP.sec.encrypt(FP.buildBackup(S.data), v['b-pw']);
        return () => saveBackupFile(file, true);
      } });
  }

  async function importBackup(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    let parsed;
    try { parsed = JSON.parse(await file.text()); }
    catch (e) { toast('Arquivo inválido: não é um JSON legível. Nada foi alterado.', 'err'); return; }
    if (!FP.sec.isEncrypted(parsed)) { await restore(parsed); return; }
    if (!FP.sec.available) { toast('Este navegador não consegue abrir backup com senha. Nada foi alterado.', 'err'); return; }
    pwDialog({ title: 'Backup com senha', ok: 'Abrir backup', text: 'Digite a senha criada quando este arquivo foi exportado.',
      fields: [['r-pw', 'Senha do arquivo', 'off']],
      submit: async (v, err) => {
        if (!v['r-pw']) { err('r-pw', 'Digite a senha.'); return null; }
        const obj = await FP.sec.decrypt(parsed, v['r-pw']);
        if (!obj) { err('r-pw', 'Senha incorreta ou arquivo danificado. Nada foi alterado.'); return null; }
        return () => restore(obj);
      } });
  }
  async function restore(parsed) {
    const v = FP.validateBackup(parsed);
    if (!v.ok) { toast(v.error + ' Nada foi alterado.', 'err'); return; }
    const c = v.counts;
    const ok = await confirmDialog({ title: 'Restaurar backup', danger: false, okLabel: 'Restaurar backup',
      message: 'O arquivo contém ' + c.entradas + ' entrada(s), ' + c.saidas + ' cadastro(s) de saída, ' + c.investimentos + ' investimento(s) e ' + c.tetos + ' teto(s). A restauração SUBSTITUI todos os dados atuais deste aparelho.' });
    if (!ok) return;
    try { await FP.db.replaceAll(v.data); toast('Backup restaurado com sucesso.', 'ok'); await refresh(); }
    catch (e) { toast('Falha ao restaurar: ' + e.message + ' Seus dados atuais foram mantidos.', 'err'); }
  }

  function exportCsv() {
    let m;
    const year = S.ym.slice(0, 4);
    const per = chipGroup('c-per', 'Período', [['mes', FP.fmtYM(S.ym)], ['ano', 'Ano ' + year], ['tudo', 'Tudo até ' + FP.fmtYM(FP.todayYM())]], 'mes');
    const msg = h('div', { class: 'field-error', role: 'alert' });
    const form = h('form', { class: 'form' }, h('div', { class: 'field' }, per.box, msg),
      h('div', { class: 'modal-actions' }, h('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => m.close() }), h('button', { type: 'submit', class: 'btn primary', text: 'Baixar planilha' })));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const csv = FP.buildCsv(S.data, FP.csvMonths(S.data, per.value, S.ym));
      if (!csv.count) { msg.textContent = 'Não há lançamentos nesse período.'; return; }
      download('tomu-' + (per.value === 'mes' ? S.ym : per.value === 'ano' ? year : 'ate-' + FP.todayYM()) + '.csv', 'text/csv;charset=utf-8', csv.text);
      m.close();
      toast('Planilha exportada com ' + csv.count + ' lançamento(s).', 'ok');
    });
    m = openModal(h('div', null, h('h2', { class: 'modal-title', text: 'Exportar planilha (CSV)' }),
      h('p', { class: 'muted pw-text', text: 'Abre no Excel e no Google Planilhas. Meses futuros incluem o que está previsto. A planilha não tem senha e não serve para restaurar os dados: para isso, faça backup.' }), form), { label: 'Exportar planilha (CSV)' });
  }

  /* ---------- Senha do app ---------- */
  function lockPanel() {
    const on = FP.sec.hasLock();
    const b = (text, cls, fn) => h('button', { type: 'button', class: 'btn ' + cls, text, onclick: fn });
    const about = !FP.sec.available ? 'Este navegador não permite criar senha neste endereço.'
      : on ? 'O app pede a senha ao abrir e quando você volta depois de 2 minutos fora dele.'
        : 'Crie uma senha para que ninguém com o seu aparelho na mão veja os valores. Ela bloqueia a tela do app. O arquivo de backup tem a própria senha.';
    const acts = !FP.sec.available ? [] : on
      ? [b('Bloquear agora', 'primary', lock), b('Trocar senha', '', () => lockDialog(true)), b('Remover senha', '', removeLockDialog)]
      : [b('Criar senha', 'primary', () => lockDialog(false))];
    return h('section', { class: 'panel' }, h('h3', { class: 'panel-title' }, h('span', { class: 'sq' }), 'SENHA DO APP'),
      h('p', { class: 'muted', text: about }), h('div', { class: 'row-actions' }, acts));
  }
  async function currentOk(v, err) {
    if (await FP.sec.checkLock(v['l-old'])) return true;
    const w = FP.sec.waitMs();
    err('l-old', w ? 'Muitas tentativas. Espere ' + Math.ceil(w / 1000) + ' segundos.' : 'Senha atual incorreta.');
    return false;
  }
  function lockDialog(change) {
    pwDialog({ title: change ? 'Trocar senha' : 'Criar senha', ok: change ? 'Trocar senha' : 'Criar senha',
      text: 'Pode ser um código de números ou uma palavra. Não há como recuperar: se esquecer, será preciso apagar os dados deste aparelho e restaurar um backup.',
      fields: (change ? [['l-old', 'Senha atual', 'current-password']] : []).concat([['l-pw', 'Senha nova (4 ou mais caracteres)', 'new-password'], ['l-pw2', 'Repita a senha', 'new-password']]),
      submit: async (v, err) => {
        if (!newPwOk(v, err, 'l-pw', 'l-pw2', FP.sec.MIN_APP)) return null;
        if (change && !(await currentOk(v, err))) return null;
        return async () => {
          try { await FP.sec.setLock(v['l-pw']); toast(change ? 'Senha trocada.' : 'Senha criada. Faça também um backup, para o caso de esquecer.', 'ok'); }
          catch (e) { toast('Não foi possível guardar a senha neste navegador.', 'err'); }
          render(); focusView();
        };
      } });
  }
  function removeLockDialog() {
    pwDialog({ title: 'Remover senha', ok: 'Remover senha', text: 'O app vai abrir direto, sem pedir senha. Seus lançamentos não mudam.',
      fields: [['l-old', 'Senha atual', 'current-password']],
      submit: async (v, err) => (await currentOk(v, err)) ? () => { FP.sec.removeLock(); toast('Senha removida.', 'ok'); render(); focusView(); } : null });
  }

  /* Tela de bloqueio: cobre tudo sem fechar o que estava aberto, então um lançamento pela metade não se perde */
  let locked = false, hiddenAt = 0, focusBack = null;
  const AWAY_MS = 120000;
  function lock() {
    if (locked || !FP.sec.hasLock()) return;
    locked = true;
    focusBack = focusBack || document.activeElement;
    const box = h('div', { class: 'lock-box' });
    const screen = h('div', { class: 'lock', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'App bloqueado' }, box);
    let timer = null;
    const show = (form, input) => {
      box.textContent = '';
      box.append(h('img', { src: './icons/icon-192.png', alt: '', width: 72, height: 72 }),
        h('h1', { class: 'lock-name' }, h('span', { lang: 'ja', text: '富む' }), ' tomu'), form);
      input.focus();
    };
    const open = async () => {
      clearInterval(timer);
      screen.remove(); document.body.classList.remove('locked'); locked = false;
      if (S.data) render(); else await start();
      if (focusBack && focusBack.isConnected && focusBack !== document.body) focusBack.focus();
      else if (!modalStack.length) focusView();
      focusBack = null;
    };
    const ask = () => {
      const input = h('input', { id: 'lock-pw', type: 'password', autocomplete: 'current-password', autocapitalize: 'off', spellcheck: 'false', maxlength: 128, 'aria-describedby': 'lock-err' });
      const err = h('div', { class: 'field-error', id: 'lock-err', role: 'alert' });
      const btn = h('button', { type: 'submit', class: 'btn primary wide', text: 'Entrar' });
      const form = h('form', { class: 'form', novalidate: 'novalidate' },
        h('div', { class: 'field' }, h('label', { for: 'lock-pw', text: 'Senha' }), input, err), showPw([input]), btn,
        h('button', { type: 'button', class: 'btn ghost wide', text: 'Esqueci a senha', onclick: forgot }));
      const tick = () => {
        const w = FP.sec.waitMs();
        btn.disabled = w > 0;
        if (!w) clearInterval(timer);
        err.textContent = w ? 'Muitas tentativas. Tente de novo em ' + Math.ceil(w / 1000) + ' s.' : '';
      };
      const hold = () => { clearInterval(timer); if (FP.sec.waitMs() > 0) { timer = setInterval(tick, 500); tick(); } };
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (btn.disabled) return;
        if (!input.value) { err.textContent = 'Digite a senha.'; input.focus(); return; }
        btn.disabled = true; btn.textContent = 'Conferindo…'; err.textContent = '';
        let ok = false;
        try { ok = await FP.sec.checkLock(input.value); } catch (e) { /* trata como senha errada */ }
        if (ok) { await open(); return; }
        btn.disabled = false; btn.textContent = 'Entrar';
        err.textContent = 'Senha incorreta.'; input.focus(); input.select(); hold();
      });
      show(form, input); hold();
    };
    const forgot = () => {
      clearInterval(timer);
      const input = h('input', { id: 'lock-del', type: 'text', autocomplete: 'off', 'aria-describedby': 'lock-del-err' });
      const err = h('div', { class: 'field-error', id: 'lock-del-err', role: 'alert' });
      const form = h('form', { class: 'form', novalidate: 'novalidate' },
        h('p', { class: 'lock-text' }, 'Não dá para recuperar a senha. A saída é ', h('b', { text: 'apagar todos os lançamentos deste aparelho' }), ' e depois restaurar o seu último backup. Sem backup, os dados se perdem.'),
        h('div', { class: 'field' }, h('label', { for: 'lock-del', text: 'Digite APAGAR para confirmar' }), input, err),
        h('button', { type: 'button', class: 'btn primary wide', text: 'Voltar', onclick: ask }),
        h('button', { type: 'submit', class: 'btn danger wide', text: 'Apagar tudo e entrar' }));
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (input.value.trim().toUpperCase() !== 'APAGAR') { err.textContent = 'Digite a palavra APAGAR.'; input.focus(); return; }
        try { await FP.db.replaceAll({}); } catch (e) { err.textContent = 'Não foi possível apagar: ' + e.message; return; }
        FP.sec.removeLock();
        try { localStorage.removeItem(BK); } catch (e) { /* nada a limpar */ }
        setShowLimits(false);
        while (modalStack.length) modalStack[modalStack.length - 1].close();
        S.data = null; focusBack = null;
        await open();
        toast('Dados apagados e senha removida. Para restaurar, use Importar backup em Evolução.', 'ok');
      });
      show(form, input);
    };
    document.body.append(screen);
    document.body.classList.add('locked');
    ask();
  }
  // ao sair do app, esconde o conteúdo na hora (prévia de apps recentes); na volta, pede a senha se passaram 2 minutos
  document.addEventListener('visibilitychange', () => {
    const root = document.documentElement;
    if (document.hidden) {
      if (!FP.sec.hasLock()) return;
      hiddenAt = Date.now();
      if (!locked) focusBack = document.activeElement;
      root.classList.add('veil');
    } else if (root.classList.contains('veil')) {
      const away = Date.now() - hiddenAt;
      root.classList.remove('veil');
      if (away >= AWAY_MS || away < 0) lock();
      if (locked) { const i = $('.lock input'); if (i) i.focus(); return; }
      if (focusBack && focusBack.isConnected) focusBack.focus();
      focusBack = null;
    }
  });

  /* ---------- Render geral ---------- */
  function setTab(t) { S.tab = t; S.open = null; render(); window.scrollTo(0, 0); }
  function setMonth(ym) { S.ym = ym; S.open = null; Object.values(S.filters).forEach((f) => { f.all = false; }); render(); }

  function renderChrome() {
    $('#month-label').textContent = FP.monthLabel(S.ym);
    const today = FP.todayYM();
    $('#month-today').hidden = S.ym === today;
    $('#month-proj').hidden = S.ym <= today;
    const nav = $('#tabs');
    const focused = nav.contains(document.activeElement);
    nav.textContent = '';
    TABS.forEach(([code, label, short, icon]) => {
      const on = S.tab === code;
      const b = h('button', { type: 'button', role: 'tab', class: 'tab' + (on ? ' on' : ''), 'aria-selected': String(on), onclick: () => setTab(code) },
        FP.s('svg', { viewBox: '0 0 24 24', class: 'tab-ic', 'aria-hidden': 'true' }, FP.s('path', { d: FP.rough(icon) })),
        h('span', { class: 'tab-code', text: code }), h('span', { class: 'tab-label full', text: label }), h('span', { class: 'tab-label short', text: short }));
      nav.append(b);
      if (on && focused) b.focus({ preventScroll: true });
    });
  }

  function render() {
    if (!S.data) return;
    renderChrome();
    const occ = FP.occurrences(S.data, S.ym);
    const sum = FP.summary(S.data, S.ym, occ);
    const v = S.tab === '001' ? viewResumo(occ, sum) : S.tab === '002' ? viewEntradas(occ, sum) : S.tab === '003' ? viewSaidas(occ, sum)
      : S.tab === '004' ? viewInvest(occ, sum) : viewEvolucao(occ, sum);
    const view = $('#view');
    view.textContent = '';
    view.setAttribute('aria-label', TABS.find((t) => t[0] === S.tab)[1]);
    view.append(v);
  }

  function quickAdd() {
    const map = { '001': 'var', '002': 'income', '003': 'var', '004': 'inv', '005': 'var' };
    openForm(map[S.tab] || 'var', null);
  }

  async function start() {
    try {
      await reload();
      render();
    } catch (e) {
      $('#view').textContent = '';
      $('#view').append(h('div', { class: 'panel' }, h('p', { class: 'field-error', text: 'Não foi possível abrir o banco de dados local: ' + e.message })));
    }
  }

  async function init() {
    $('#month-prev').addEventListener('click', () => setMonth(FP.addMonths(S.ym, -1)));
    $('#month-next').addEventListener('click', () => setMonth(FP.addMonths(S.ym, 1)));
    $('#month-today').addEventListener('click', () => setMonth(FP.todayYM()));
    $('#fab').addEventListener('click', quickAdd);
    if (FP.sec.hasLock()) lock(); else await start();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }
  FP._test = { refresh, render, openForm, confirmDialog };
  document.addEventListener('DOMContentLoaded', init);
})(window);
