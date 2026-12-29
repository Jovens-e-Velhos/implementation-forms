import { h, avisar } from './ui.js';
import * as db from './db.js';
import { telaLogin } from './login.js';
import { telaLista, telaCadastro } from './clientes.js';
import { telaQuestionario } from './questionario.js';

const raiz = document.getElementById('app');
let conteudo = null; // <main> da área logada; nulo na tela de login
let telaAtual = null;
let hashAtual = '';
let navegacao = 0;

const ROTAS = [
  [/^#\/clientes$/, () => telaLista(), 'clientes'],
  [/^#\/novo$/, () => telaCadastro(), 'novo'],
  [/^#\/cliente\/(\d+)$/, (id) => telaQuestionario(id), 'clientes'],
  [/^#\/cliente\/(\d+)\/editar$/, (id) => telaCadastro(id), 'clientes'],
];

async function iniciar() {
  if (!db.configurado) {
    raiz.replaceChildren(h('main', { class: 'login' }, h('div', { class: 'login-caixa' },
      h('h1', {}, 'Falta configurar o Supabase'),
      h('p', {}, 'Preencha a URL e a chave pública do projeto no arquivo public/config.js. O passo a passo está no LEIAME.md.'))));
    return;
  }
  try {
    const usuario = await db.usuarioAtual();
    if (usuario) await mostrarSistema(usuario);
    else mostrarLogin();
  } catch (e) {
    raiz.replaceChildren(h('main', { class: 'login' }, h('div', { class: 'login-caixa' },
      h('h1', {}, 'Não foi possível abrir o sistema'), h('p', {}, db.mensagem(e)),
      h('button', { class: 'botao', onclick: () => location.reload() }, 'Tentar de novo'))));
  }
}

function mostrarLogin() {
  conteudo = null;
  telaAtual = null;
  raiz.replaceChildren(telaLogin(iniciar));
  raiz.querySelector('input').focus();
}

async function mostrarSistema(usuario) {
  conteudo = h('main', { class: 'pagina' });
  raiz.replaceChildren(
    h('header', { class: 'topo' },
      h('a', { class: 'marca', href: '#/clientes' }, 'Mapeamento de Implementação'),
      h('nav', { 'aria-label': 'Menu principal' },
        h('a', { href: '#/clientes', 'data-menu': 'clientes' }, 'Clientes'),
        h('a', { href: '#/novo', 'data-menu': 'novo' }, 'Cadastrar cliente')),
      h('span', { class: 'usuario' }, usuario.email),
      h('button', { type: 'button', class: 'link', onclick: encerrar }, 'Sair')),
    conteudo);
  await navegar();
}

async function encerrar() {
  if (!(await podeSair())) return;
  await db.sair();
  mostrarLogin();
}

// Salva o que estiver pendente antes de deixar a tela. Se não conseguir, a
// pessoa decide entre ficar e tentar de novo ou sair perdendo o que falta.
async function podeSair() {
  if (!telaAtual?.aoSair || (await telaAtual.aoSair())) return true;
  return confirm('Algumas respostas não foram salvas. Sair mesmo assim e perdê-las?');
}

async function navegar() {
  if (!conteudo) return;
  const rota = ROTAS.find(([re]) => re.test(location.hash));
  if (!rota) {
    location.replace('#/clientes');
    return;
  }
  const destino = location.hash;
  const vez = ++navegacao;
  if (!(await podeSair())) {
    history.replaceState(null, '', hashAtual);
    return;
  }
  if (vez !== navegacao) return;

  telaAtual = null;
  hashAtual = destino;
  const [re, criar, menu] = rota;
  document.querySelectorAll('[data-menu]').forEach((a) => {
    if (a.dataset.menu === menu) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  conteudo.replaceChildren(h('p', { class: 'carregando' }, 'Carregando…'));

  let tela;
  try {
    // Com a sessão vencida o banco devolveria uma lista vazia, sem erro.
    if (!(await db.usuarioAtual())) {
      mostrarLogin();
      avisar('Sua sessão terminou. Entre novamente.', true);
      return;
    }
    tela = await criar(...destino.match(re).slice(1));
  } catch (e) {
    avisar(db.mensagem(e), true);
    tela = h('div', { class: 'vazio' }, h('p', {}, db.mensagem(e)),
      h('button', { class: 'botao', onclick: navegar }, 'Tentar de novo'));
  }
  if (vez !== navegacao) return; // outra navegação começou enquanto carregava
  telaAtual = tela;
  conteudo?.replaceChildren(tela);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', navegar);
window.addEventListener('beforeunload', (ev) => {
  if (telaAtual?.temPendencia?.()) ev.preventDefault();
});

iniciar();
