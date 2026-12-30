import { h, avisar, campo, progresso, formatarData, somarSemanas } from './ui.js';
import { linhasDoCliente, montarFormulario, contar } from './perguntas.js';
import * as db from './db.js';

function situacao(cliente) {
  if (cliente.questionario.dt_conclusao) return 'Concluído';
  return cliente.questionario.dt_atualizacao ? 'Em preenchimento' : 'Não iniciado';
}

const CLASSE = { 'Concluído': 'ok', 'Em preenchimento': 'andamento', 'Não iniciado': '' };

const semAcento = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export async function telaLista(gerencia) {
  const [clientes, padrao] = await Promise.all([db.listarClientes(), db.listarModelo()]);
  const topo = h('div', { class: 'titulo-pagina' },
    h('h1', {}, 'Clientes'),
    gerencia && h('a', { class: 'botao', href: '#/novo' }, 'Cadastrar cliente'));

  if (!clientes.length) {
    return h('section', {}, topo, h('div', { class: 'vazio' },
      h('p', {}, 'Nenhum cliente cadastrado ainda.'),
      gerencia && h('p', { class: 'suave' }, 'Cadastre o primeiro para começar o mapeamento.')));
  }

  const busca = h('input', { type: 'search', placeholder: 'Buscar por cliente, filial ou responsável', 'aria-label': 'Buscar', oninput: filtrar });
  const filtro = h('select', { 'aria-label': 'Situação', onchange: filtrar },
    h('option', { value: '' }, 'Todas as situações'),
    Object.keys(CLASSE).map((s) => h('option', { value: s }, s)));
  const corpo = h('tbody');
  const nenhum = h('p', { class: 'vazio', hidden: true }, 'Nenhum cliente corresponde à busca.');

  const linhas = clientes.map((c) => {
    const s = situacao(c);
    const { perguntas } = montarFormulario(linhasDoCliente(padrao, c));
    return {
      s,
      texto: semAcento(`${c.nm_cliente} ${c.fl_cliente} ${c.resp_cliente}`),
      el: h('tr', {},
        h('td', {}, h('a', { class: 'nome', href: `#/cliente/${c.id_cliente}` }, c.nm_cliente)),
        h('td', {}, c.fl_cliente),
        h('td', {}, c.resp_cliente),
        h('td', { class: 'num' }, formatarData(c.dt_cliente)),
        h('td', { class: 'num' }, formatarData(c.dtfimmin_cliente)),
        h('td', { class: 'num' }, formatarData(c.dtfimmax_cliente)),
        h('td', {}, progresso(contar(perguntas, c.questionario.respostas), perguntas.length)),
        h('td', {}, h('span', { class: `selo ${CLASSE[s]}` }, s)),
        gerencia && h('td', {}, h('span', { class: 'links' },
          h('a', { href: `#/cliente/${c.id_cliente}/editar`, 'aria-label': `Editar cadastro de ${c.nm_cliente}` }, 'Editar'),
          h('a', { href: `#/cliente/${c.id_cliente}/excluir`, 'aria-label': `Excluir ${c.nm_cliente}` }, 'Excluir')))),
    };
  });

  function filtrar() {
    const termo = semAcento(busca.value.trim());
    const visiveis = linhas.filter((l) => l.texto.includes(termo) && (!filtro.value || l.s === filtro.value));
    corpo.replaceChildren(...visiveis.map((l) => l.el));
    nenhum.hidden = visiveis.length > 0;
  }
  filtrar();

  return h('section', {}, topo,
    h('div', { class: 'filtros' }, busca, filtro),
    h('div', { class: 'tabela' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Cliente', 'Filial', 'Responsável', 'Início', 'Fim mín.', 'Fim máx.', 'Respostas', 'Situação', ...(gerencia ? [''] : [])].map((t) => h('th', { scope: 'col' }, t)))),
      corpo), nenhum));
}

export async function telaCadastro(id) {
  const atual = id ? await db.buscarCliente(id) : null;
  if (id && !atual) return h('p', { class: 'vazio' }, 'Cliente não encontrado.');

  const nome = h('input', { required: true, maxLength: 150, value: atual?.nm_cliente ?? '' });
  const filial = h('input', { required: true, maxLength: 100, value: atual?.fl_cliente ?? '' });
  const responsavel = h('input', { required: true, maxLength: 150, value: atual?.resp_cliente ?? '' });
  const inicio = h('input', { type: 'date', required: true, min: '2000-01-01', max: '2099-12-31', value: atual?.dt_cliente ?? '', oninput: calcular });
  const fimMin = h('output');
  const fimMax = h('output');
  const erro = h('p', { class: 'erro-form', role: 'alert' });
  const salvar = h('button', { class: 'botao', type: 'submit' }, atual ? 'Salvar alterações' : 'Cadastrar e iniciar questionário');

  // Só uma prévia: quem grava as duas datas é o banco, com a mesma regra.
  function calcular() {
    fimMin.textContent = formatarData(inicio.value && somarSemanas(inicio.value, 6));
    fimMax.textContent = formatarData(inicio.value && somarSemanas(inicio.value, 12));
  }
  calcular();

  async function enviar(ev) {
    ev.preventDefault();
    erro.textContent = '';
    const dados = {
      nm_cliente: nome.value.trim(),
      fl_cliente: filial.value.trim(),
      resp_cliente: responsavel.value.trim(),
      dt_cliente: inicio.value,
    };
    if (Object.values(dados).some((v) => !v)) {
      erro.textContent = 'Preencha todos os campos.';
      return;
    }
    salvar.disabled = true;
    try {
      if (atual) {
        await db.editarCliente(id, dados);
        location.hash = '#/clientes';
      } else {
        const novo = await db.cadastrarCliente(dados);
        location.hash = `#/cliente/${novo.id_cliente}`;
      }
    } catch (e) {
      erro.textContent = db.mensagem(e);
      salvar.disabled = false;
    }
  }

  return h('section', { class: 'estreita' },
    h('div', { class: 'titulo-pagina' }, h('h1', {}, atual ? 'Editar cadastro' : 'Cadastrar cliente')),
    h('form', { class: 'painel', onsubmit: enviar },
      campo('Nome', nome),
      h('div', { class: 'dupla' }, campo('Filial', filial), campo('Responsável', responsavel)),
      campo('Data de início', inicio),
      h('dl', { class: 'previsao' },
        h('div', {}, h('dt', {}, 'Data de fim (mín. prevista)'), h('dd', {}, fimMin), h('small', {}, 'Início + 6 semanas')),
        h('div', {}, h('dt', {}, 'Data de fim (máx. prevista)'), h('dd', {}, fimMax), h('small', {}, 'Início + 12 semanas'))),
      erro,
      h('div', { class: 'acoes' }, salvar, h('a', { class: 'botao secundario', href: '#/clientes' }, 'Cancelar'))));
}

// A exclusão é definitiva, por isso a pessoa precisa digitar o nome do cliente.
export async function telaExcluir(id) {
  const [cliente, padrao] = await Promise.all([db.buscarCliente(id), db.listarModelo()]);
  if (!cliente) return h('p', { class: 'vazio' }, 'Cliente não encontrado.');

  const { perguntas } = montarFormulario(linhasDoCliente(padrao, cliente));
  const normal = (s) => semAcento(s).trim().replace(/\s+/g, ' ');
  const confere = () => normal(nome.value) === normal(cliente.nm_cliente);
  const nome = h('input', { autocomplete: 'off', oninput: () => { botao.disabled = !confere(); } });
  const erro = h('p', { class: 'erro-form', role: 'alert' });
  const botao = h('button', { class: 'botao perigo', type: 'submit', disabled: true }, 'Excluir definitivamente');

  async function enviar(ev) {
    ev.preventDefault();
    if (!confere()) return;
    erro.textContent = '';
    botao.disabled = true;
    try {
      await db.excluirCliente(id);
      avisar(`${cliente.nm_cliente} foi excluído.`);
      location.hash = '#/clientes';
    } catch (e) {
      erro.textContent = db.mensagem(e);
      botao.disabled = false;
    }
  }

  return h('section', { class: 'estreita' },
    h('div', { class: 'titulo-pagina' }, h('h1', {}, 'Excluir cliente')),
    h('form', { class: 'painel', onsubmit: enviar },
      h('div', {},
        h('p', {}, h('strong', {}, cliente.nm_cliente)),
        h('p', { class: 'suave' }, `${cliente.fl_cliente} · ${cliente.resp_cliente} · Início ${formatarData(cliente.dt_cliente)}`),
        h('p', { class: 'suave' }, `${situacao(cliente)} · ${contar(perguntas, cliente.questionario.respostas)} de ${perguntas.length} respostas`)),
      h('p', { class: 'destaque' }, 'O cadastro, todas as respostas e as perguntas específicas deste cliente serão apagados. Não é possível desfazer.'),
      campo(`Para confirmar, digite o nome do cliente: ${cliente.nm_cliente}`, nome),
      erro,
      h('div', { class: 'acoes' }, botao, h('a', { class: 'botao secundario', href: '#/clientes' }, 'Cancelar'))));
}
