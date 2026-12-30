import { h, avisar, campo, escolha } from './ui.js';
import * as db from './db.js';
import { agrupar, montarFormulario, carregarCliente, chave } from './perguntas.js';

const TIPOS = {
  opcao: { nome: 'Uma escolha', descricao: 'A pessoa marca só uma das respostas.' },
  multi: { nome: 'Várias escolhas', descricao: 'A pessoa pode marcar mais de uma resposta.' },
  texto: { nome: 'Texto livre', descricao: 'A pessoa escreve a resposta.' },
};
const SITUACOES = {
  sim: { nome: 'Visível', descricao: 'Aparece no questionário deste cliente.' },
  nao: { nome: 'Oculta', descricao: 'Sai do questionário deste cliente. Se já tiver resposta, ela fica guardada.' },
};
const NOVA_SECAO = '\n'; // valor que nenhum nome de seção pode ter

const CAMPOS = ['nm_secao', 'ds_pergunta', 'tipo_pergunta', 'opcoes', 'opcao_nenhum', 'tem_observacao', 'rotulo_observacao', 'ativa'];

// O que diferencia a pergunta do modelo padrão. Mudar só a ordem não conta.
function diferenca(linha, padrao) {
  if (linha.id_cliente == null) return '';
  if (linha.padrao_id == null) return 'Só deste cliente';
  const original = padrao.find((l) => l.id_pergunta === linha.padrao_id);
  return CAMPOS.some((c) => JSON.stringify(linha[c]) !== JSON.stringify(original[c])) ? 'Alterada' : '';
}

// Explica por que não dá para personalizar, ou devolve null se der.
function impedimento(dados) {
  if (!dados) return h('p', { class: 'vazio' }, 'Cliente não encontrado.');
  if (!dados.cliente.questionario.dt_conclusao) return null;
  return h('div', { class: 'vazio' },
    h('p', {}, 'O questionário deste cliente já foi concluído. Para mudar as perguntas, reabra-o para edição.'),
    h('a', { href: `#/cliente/${dados.cliente.id_cliente}` }, 'Ir para o questionário'));
}

export async function telaPerguntas(idCliente) {
  const lista = h('div', { class: 'secoes' });
  const inicial = await carregarCliente(idCliente);
  const motivo = impedimento(inicial);
  if (motivo) return motivo;
  const { nm_cliente: nome } = inicial.cliente;
  desenhar(inicial);
  return h('section', {},
    h('p', {}, h('a', { href: `#/cliente/${idCliente}` }, '← Voltar ao questionário')),
    h('div', { class: 'titulo-pagina' }, h('h1', {}, `Perguntas de ${nome}`),
      h('a', { class: 'botao', href: `#/cliente/${idCliente}/pergunta/nova` }, 'Nova pergunta')),
    h('p', { class: 'destaque' }, `O que você mudar aqui vale só para ${nome}. O modelo padrão e os outros clientes não mudam.`),
    lista);

  function desenhar({ linhas, padrao }) {
    const numeros = new Map(montarFormulario(linhas).perguntas.map((p) => [p.id, p.n]));
    lista.replaceChildren(...agrupar(linhas).map(({ titulo, itens }) => h('section', {},
      h('h2', {}, titulo),
      h('div', { class: 'tabela' }, h('table', { class: 'tabela-perguntas' },
        h('thead', {}, h('tr', {}, ['Nº', 'Pergunta', 'Tipo', 'Ordem', ''].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, itens.map((l, i) => h('tr', { class: !l.ativa && 'oculta' },
          h('td', { class: 'num' }, String(numeros.get(chave(l)) ?? '–')),
          h('td', {}, h('strong', {}, l.ds_pergunta),
            !l.ativa && h('span', { class: 'selo' }, 'Oculta'),
            l.ativa && diferenca(l, padrao) && h('span', { class: 'selo andamento' }, diferenca(l, padrao)),
            l.opcoes.length > 0 && h('small', {}, [...l.opcoes, l.opcao_nenhum].filter(Boolean).join(' · '))),
          h('td', {}, TIPOS[l.tipo_pergunta].nome),
          h('td', { class: 'num' }, mover(l, itens[i - 1], 'cima'), mover(l, itens[i + 1], 'baixo')),
          h('td', {}, h('a', { href: `#/cliente/${idCliente}/pergunta/${chave(l)}`, 'aria-label': `Editar ${l.ds_pergunta}` }, 'Editar'))))))))));
  }

  function mover(linha, vizinha, sentido) {
    const id = `mover-${sentido}-${chave(linha)}`;
    return h('button', {
      type: 'button', class: 'mover', id, disabled: !vizinha, 'aria-label': `Mover para ${sentido}: ${linha.ds_pergunta}`,
      onclick: async () => {
        lista.querySelectorAll('.mover').forEach((b) => { b.disabled = true; });
        try {
          await db.trocarOrdem(idCliente, chave(linha), chave(vizinha));
        } catch (e) {
          avisar(db.mensagem(e), true);
        }
        await carregarCliente(idCliente).then(desenhar).catch((e) => avisar(db.mensagem(e), true));
        document.getElementById(id)?.focus();
      },
    }, sentido === 'cima' ? '↑' : '↓');
  }
}

// `id` é a chave da pergunta; sem ela, cria uma pergunta a mais para o cliente.
export async function telaPergunta(idCliente, id) {
  const dadosCliente = await carregarCliente(idCliente);
  const motivo = impedimento(dadosCliente);
  if (motivo) return motivo;
  const { cliente, linhas, padrao } = dadosCliente;
  const voltar = `#/cliente/${idCliente}/perguntas`;
  const p = id
    ? linhas.find((l) => chave(l) === id)
    : { nm_secao: '', ds_pergunta: '', tipo_pergunta: 'opcao', opcoes: [], ativa: true };
  if (!p) return h('p', { class: 'vazio' }, 'Pergunta não encontrada.');

  const secoes = agrupar(linhas).map((s) => s.titulo);
  const secao = h('select', { required: true, onchange: ajustar },
    !id && h('option', { value: '' }, 'Selecione'),
    secoes.map((s) => h('option', { value: s, selected: s === p.nm_secao }, s)),
    h('option', { value: NOVA_SECAO }, '+ Criar nova seção'));
  const novaSecao = h('input', { required: true, maxLength: 80 });
  const campoNovaSecao = campo('Nome da nova seção', novaSecao, 'Ela entra no fim do questionário.');

  const texto = h('textarea', { required: true, maxLength: 300, rows: 2, value: p.ds_pergunta });
  const tipo = escolha('Tipo de resposta', 'tipo', TIPOS, p.tipo_pergunta, ajustar);
  const opcoes = h('textarea', { required: true, rows: 6, value: p.opcoes.join('\n') });
  const campoOpcoes = campo('Respostas possíveis', opcoes, 'Escreva uma por linha, na ordem em que devem aparecer.');
  const nenhum = h('input', { maxLength: 100, value: p.opcao_nenhum ?? '' });
  const campoNenhum = campo('Resposta que desmarca as outras (opcional)', nenhum, 'Por exemplo: Nenhum.');
  const temObs = h('input', { type: 'checkbox', checked: p.tem_observacao, onchange: ajustar });
  const rotuloObs = h('input', { maxLength: 100, value: p.rotulo_observacao ?? '' });
  const campoRotulo = campo('Orientação para a observação (opcional)', rotuloObs, 'Por exemplo: SLA e documentos.');
  const situacao = escolha('Situação', 'situacao', SITUACOES, p.ativa ? 'sim' : 'nao');

  // Regras de dispensa ligadas a esta pergunta: dependem do texto da resposta.
  const nomeDe = (alvo) => `“${linhas.find((l) => chave(l) === alvo).ds_pergunta}”`;
  const regras = [
    p.dispensa_id && `Esta pergunta é dispensada quando ${nomeDe(p.dispensa_id)} é respondida com “${p.dispensa_resposta}”.`,
    ...linhas.filter((l) => id && l.dispensa_id === id)
      .map((l) => `A resposta “${l.dispensa_resposta}” dispensa a pergunta “${l.ds_pergunta}”. Se mudar esse texto, a dispensa deixa de funcionar.`),
  ].filter(Boolean);

  const erro = h('p', { class: 'erro-form', role: 'alert' });
  const salvar = h('button', { class: 'botao', type: 'submit' }, id ? 'Salvar alterações' : 'Adicionar pergunta');

  // Campos escondidos ficam desativados para não travar a validação.
  function mostrar(el, visivel) {
    el.hidden = !visivel;
    el.querySelector('input, textarea').disabled = !visivel;
  }
  function ajustar() {
    mostrar(campoNovaSecao, secao.value === NOVA_SECAO);
    mostrar(campoOpcoes, tipo.valor() !== 'texto');
    mostrar(campoNenhum, tipo.valor() === 'multi');
    mostrar(campoRotulo, temObs.checked);
  }
  ajustar();

  function lerDados() {
    const t = tipo.valor();
    const lista = t === 'texto' ? [] : opcoes.value.split('\n').map((o) => o.trim()).filter(Boolean);
    const exclusiva = (t === 'multi' && nenhum.value.trim()) || null;
    let nomeSecao = secao.value;
    if (nomeSecao === NOVA_SECAO) {
      const nome = novaSecao.value.trim();
      nomeSecao = secoes.find((s) => s.toLowerCase() === nome.toLowerCase()) ?? nome;
    }
    if (!nomeSecao) throw 'Informe a seção.';
    if (!texto.value.trim()) throw 'Escreva a pergunta.';
    if (t !== 'texto' && lista.length + (exclusiva ? 1 : 0) < 2) throw 'Informe pelo menos duas respostas possíveis, uma por linha.';
    if (t !== 'texto' && !lista.length) throw 'Informe as respostas possíveis, uma por linha.';
    const todas = [...lista, exclusiva].filter(Boolean).map((o) => o.toLowerCase());
    const repetida = todas.find((o, i) => todas.indexOf(o) !== i);
    if (repetida) throw `Há uma resposta repetida: “${repetida}”.`;
    return {
      nm_secao: nomeSecao,
      ds_pergunta: texto.value.trim().replace(/\s+/g, ' '),
      tipo_pergunta: t,
      opcoes: lista,
      opcao_nenhum: exclusiva,
      tem_observacao: temObs.checked,
      rotulo_observacao: (temObs.checked && rotuloObs.value.trim()) || null,
      ativa: !id || situacao.valor() === 'sim',
    };
  }

  async function enviar(ev) {
    ev.preventDefault();
    erro.textContent = '';
    let dados;
    try {
      dados = lerDados();
    } catch (motivo) {
      erro.textContent = motivo;
      return;
    }
    salvar.disabled = true;
    try {
      if (!id) {
        await db.criarPergunta({ ...dados, id_cliente: cliente.id_cliente, ordem: Math.max(0, ...linhas.map((l) => l.ordem)) + 1 });
      } else if (p.id_cliente != null) {
        await db.editarPergunta(p.id_pergunta, dados);
      } else {
        // Primeira mudança em uma pergunta do modelo: cria a versão do cliente.
        const { ordem, dispensa_id, dispensa_resposta } = p;
        await db.criarPergunta({ ...dados, id_cliente: cliente.id_cliente, padrao_id: id, ordem, dispensa_id, dispensa_resposta });
      }
      avisar(`Pergunta ${id ? 'atualizada' : 'adicionada'} só para ${cliente.nm_cliente}.`);
      location.hash = voltar;
    } catch (e) {
      erro.textContent = db.mensagem(e);
      salvar.disabled = false;
    }
  }

  async function restaurar() {
    if (!confirm('Voltar esta pergunta ao modelo padrão? As mudanças feitas nela para este cliente serão perdidas.')) return;
    try {
      await db.voltarAoPadrao(p.id_pergunta);
      avisar('A pergunta voltou ao modelo padrão.');
      location.hash = voltar;
    } catch (e) {
      erro.textContent = db.mensagem(e);
    }
  }

  return h('section', { class: 'estreita' },
    h('div', { class: 'titulo-pagina' }, h('h1', {}, id ? 'Editar pergunta' : 'Nova pergunta')),
    h('p', { class: 'destaque' }, `Vale só para ${cliente.nm_cliente}. O modelo padrão não muda.`),
    h('form', { class: 'painel', onsubmit: enviar },
      campo('Seção', secao), campoNovaSecao,
      campo('Pergunta', texto),
      regras.map((t) => h('p', { class: 'destaque' }, t)),
      tipo.el, campoOpcoes, campoNenhum,
      h('label', { class: 'opcao' }, temObs, h('span', {}, 'Incluir um campo de observação')), campoRotulo,
      id && situacao.el,
      id && h('p', { class: 'suave' }, 'Se a pergunta já foi respondida, a resposta é mantida, mesmo que você mude o tipo ou as opções.'),
      erro,
      h('div', { class: 'acoes' }, salvar, h('a', { class: 'botao secundario', href: voltar }, 'Cancelar'),
        id && diferenca(p, padrao) === 'Alterada' && h('button', { type: 'button', class: 'link direita', onclick: restaurar }, 'Voltar ao padrão'))));
}
