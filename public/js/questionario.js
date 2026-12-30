import { h, avisar, progresso, formatarData, formatarMomento } from './ui.js';
import { carregarCliente, montarFormulario, contar, respondida, dispensada, valores } from './perguntas.js';
import * as db from './db.js';

const ATRASO_SALVAR = 800;

export async function telaQuestionario(id, gerencia) {
  const dados = await carregarCliente(id);
  if (!dados) return h('p', { class: 'vazio' }, 'Cliente não encontrado.');
  const { cliente } = dados;
  const { secoes, perguntas } = montarFormulario(dados.linhas);
  const personalizar = h('a', { class: 'botao secundario', href: `#/cliente/${id}/perguntas` }, 'Personalizar perguntas');
  if (!perguntas.length) return h('div', { class: 'vazio' }, h('p', {}, 'Todas as perguntas deste cliente estão ocultas.'), gerencia && personalizar);

  const { respostas: r, ...situacao } = cliente.questionario;
  const concluido = () => Boolean(situacao.dt_conclusao);
  const somenteLeitura = () => !gerencia || concluido();

  // Retoma na primeira seção que ainda tem pergunta em aberto.
  let secao = Math.max(0, secoes.findIndex((s) => contar(s.perguntas, r) < s.perguntas.length));
  let cartoes = [];

  // --- Salvamento automático -------------------------------------------------
  // Só as respostas alteradas são enviadas, para que duas pessoas possam
  // responder perguntas diferentes do mesmo cliente ao mesmo tempo.
  let pendentes = {};
  let timer;
  let emAndamento = Promise.resolve(true);
  const status = h('span', { class: 'status-salvo', role: 'status' });
  const temPendencia = () => Object.keys(pendentes).length > 0;

  function mudar(col, valor) {
    r[col] = valor;
    pendentes[col] = typeof valor === 'string' ? valor.trim() || null : valor;
    mostrarStatus('Salvando…');
    clearTimeout(timer);
    timer = setTimeout(salvar, ATRASO_SALVAR);
    sincronizar();
  }

  function salvar() {
    clearTimeout(timer);
    emAndamento = emAndamento.then(async () => {
      if (!temPendencia()) return true;
      const lote = pendentes;
      pendentes = {};
      try {
        await db.salvarRespostas(id, lote);
        if (!temPendencia()) mostrarStatus('Tudo salvo');
        return true;
      } catch (e) {
        pendentes = { ...lote, ...pendentes }; // o que foi digitado depois prevalece
        mostrarStatus(`Não salvo. ${db.mensagem(e)}`, true);
        return false;
      }
    });
    return emAndamento;
  }

  function mostrarStatus(texto, erro = false) {
    status.className = erro ? 'status-salvo erro' : 'status-salvo';
    status.replaceChildren(texto, ...(erro ? [' ', h('button', { type: 'button', class: 'link', onclick: salvar }, 'Tentar de novo')] : []));
  }

  // --- Uma pergunta ----------------------------------------------------------
  function cartao(p) {
    const nome = `p${p.n}`;
    const idTitulo = `${nome}-titulo`;
    const corpo = h('fieldset', { 'aria-labelledby': idTitulo });
    const dispensa = h('p', { class: 'suave' }, p.motivo ?? '');
    const limpar = h('button', { type: 'button', class: 'link limpar', onclick: () => { entradas.forEach((e) => { e.checked = false; }); mudar(p.col, null); } }, 'Limpar');
    let entradas = [];

    if (p.tipo === 'texto') {
      corpo.append(h('textarea', { rows: 3, value: valores(p, r).join(''), 'aria-labelledby': idTitulo, oninput: (e) => mudar(p.col, e.target.value) }));
    } else {
      const multi = p.tipo === 'multi';
      const marcadas = valores(p, r);
      const opcoes = p.nenhum ? [...p.opcoes, p.nenhum] : p.opcoes;
      // Respostas dadas antes de as opções mudarem continuam visíveis.
      const antigas = marcadas.filter((v) => !opcoes.includes(v));
      entradas = [...opcoes, ...antigas].map((o) => h('input', {
        type: multi ? 'checkbox' : 'radio', name: nome, value: o,
        checked: marcadas.includes(o),
        onchange: (ev) => {
          if (!multi) return mudar(p.col, o);
          // A opção "Nenhum" e as demais se excluem.
          if (ev.target.checked) entradas.forEach((e) => { if ((e.value === p.nenhum) !== (o === p.nenhum)) e.checked = false; });
          const marcadas = entradas.filter((e) => e.checked).map((e) => e.value);
          mudar(p.col, marcadas.length ? marcadas : null);
        },
      }));
      corpo.append(h('div', { class: 'opcoes' }, entradas.map((e) => h('label', { class: 'opcao' }, e,
        h('span', {}, e.value, antigas.includes(e.value) && h('small', {}, ' (opção antiga)'))))));
    }

    if (p.obs) {
      const col = p.colObs;
      corpo.append(h('label', { class: 'campo obs' },
        h('span', {}, p.rotuloObs ? `Observação: ${p.rotuloObs}` : 'Observação'),
        h('textarea', { rows: 2, value: r[col] ?? '', oninput: (e) => mudar(col, e.target.value) })));
    }

    const el = h('article', { class: 'pergunta', id: `pergunta-${p.n}` },
      h('header', {}, h('span', { class: 'numero' }, String(p.n)),
        h('h3', { id: idTitulo }, p.titulo, p.tipo === 'multi' && h('small', {}, 'Selecione um ou mais'),
          p.extra && h('small', {}, 'Pergunta específica deste cliente')), limpar),
      dispensa, corpo);

    return {
      el,
      sincronizar() {
        const fora = dispensada(p, r);
        el.classList.toggle('respondida', respondida(p, r));
        dispensa.hidden = !fora;
        corpo.hidden = fora;
        corpo.disabled = somenteLeitura();
        limpar.hidden = somenteLeitura() || fora || p.tipo === 'texto' || !respondida(p, r);
      },
    };
  }

  // --- Estrutura da tela -----------------------------------------------------
  const total = h('div', { class: 'total' });
  const indice = h('nav', { class: 'indice', 'aria-label': 'Seções do questionário' });
  const conteudo = h('div', { class: 'perguntas' });
  const faixa = h('div', { class: 'faixa' });

  const botoesIndice = secoes.map((s, i) => {
    const conta = h('span', { class: 'num' });
    const b = h('button', { type: 'button', onclick: () => irPara(i) }, h('span', {}, s.titulo), conta);
    return { b, conta, s };
  });
  indice.append(...botoesIndice.map((x) => x.b));

  function sincronizar() {
    cartoes.forEach((c) => c.sincronizar());
    total.replaceChildren(progresso(contar(perguntas, r), perguntas.length));
    botoesIndice.forEach(({ b, conta, s }, i) => {
      const feitas = contar(s.perguntas, r);
      conta.textContent = `${feitas}/${s.perguntas.length}`;
      b.classList.toggle('completa', feitas === s.perguntas.length);
      if (i === secao) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    personalizar.hidden = somenteLeitura();
    faixa.hidden = !concluido();
    if (concluido()) {
      faixa.replaceChildren(h('span', {}, `Questionário concluído em ${formatarMomento(situacao.dt_conclusao)}.`),
        gerencia ? h('button', { type: 'button', class: 'botao secundario', onclick: reabrir }, 'Reabrir para edição') : '');
    }
  }

  function mostrarSecao() {
    const s = secoes[secao];
    const ultima = secao === secoes.length - 1;
    cartoes = s.perguntas.map(cartao);
    conteudo.replaceChildren(
      h('h2', { tabIndex: -1 }, s.titulo),
      ...cartoes.map((c) => c.el),
      h('div', { class: 'acoes' },
        secao > 0 && h('button', { type: 'button', class: 'botao secundario', onclick: () => irPara(secao - 1) }, 'Anterior'),
        !ultima && h('button', { type: 'button', class: 'botao', onclick: () => irPara(secao + 1) }, 'Próxima seção'),
        ultima && !somenteLeitura() && h('button', { type: 'button', class: 'botao', onclick: concluir }, 'Concluir questionário'),
        h('a', { class: 'botao secundario direita', href: '#/clientes' }, somenteLeitura() ? 'Voltar aos clientes' : 'Salvar e sair')));
    sincronizar();
  }

  function irPara(i) {
    salvar();
    secao = i;
    mostrarSecao();
    window.scrollTo(0, 0);
    conteudo.querySelector('h2').focus({ preventScroll: true });
  }

  async function concluir() {
    const faltam = perguntas.filter((p) => !respondida(p, r));
    if (faltam.length) {
      avisar(`Falta responder: ${faltam.map((p) => p.n).join(', ')}.`, true);
      const i = secoes.findIndex((s) => s.perguntas.includes(faltam[0]));
      if (i !== secao) irPara(i);
      document.getElementById(`pergunta-${faltam[0].n}`).scrollIntoView({ block: 'center' });
      return;
    }
    if (await salvar()) await marcarConclusao(new Date().toISOString(), 'Questionário concluído.');
  }

  const reabrir = () => marcarConclusao(null, 'Questionário reaberto para edição.');

  async function marcarConclusao(valor, texto) {
    try {
      await db.marcarConclusao(id, valor);
      situacao.dt_conclusao = valor;
      mostrarStatus('');
      mostrarSecao();
      window.scrollTo(0, 0);
      avisar(texto);
    } catch (e) {
      avisar(db.mensagem(e), true);
    }
  }

  if (situacao.dt_atualizacao) {
    mostrarStatus(`Última alteração em ${formatarMomento(situacao.dt_atualizacao)}${situacao.atualizado_por ? ` por ${situacao.atualizado_por}` : ''}`);
  }
  mostrarSecao();

  const tela = h('section', {},
    h('div', { class: 'cabecalho-cliente' },
      h('div', {},
        h('h1', {}, cliente.nm_cliente),
        h('p', { class: 'suave' }, `${cliente.fl_cliente} · ${cliente.resp_cliente} · Início ${formatarData(cliente.dt_cliente)} · Fim previsto entre ${formatarData(cliente.dtfimmin_cliente)} e ${formatarData(cliente.dtfimmax_cliente)}`)),
      h('div', { class: 'cabecalho-lado' }, total, status, personalizar)),
    faixa,
    h('div', { class: 'questionario' }, indice, conteudo));

  // Usados pelo roteador para não perder nada ao trocar de tela.
  tela.aoSair = salvar;
  tela.temPendencia = temPendencia;
  return tela;
}
