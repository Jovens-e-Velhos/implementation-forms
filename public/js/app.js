import { h, avisar } from './ui.js';
import * as db from './db.js';
import { logo } from './logo.js';
import { telaLogin } from './login.js';
import { telaLista, telaCadastro, telaExcluir } from './clientes.js';
import { telaQuestionario } from './questionario.js';
import { telaPerguntas, telaPergunta } from './formulario.js';
import { telaUsuarios, telaUsuario, PERFIS } from './usuarios.js';
import { avatar, iconeSair } from './avatares.js';

const NOVA_CONTA = '#/nova-conta'; // link do e-mail de convite
const raiz = document.getElementById('app');
// A animação está no index.html, para aparecer antes de os scripts carregarem.
const carregando = raiz.querySelector('.carregando').cloneNode(true);
let conteudo = null; // <main> da área logada; nulo na tela de login
let cabecalho = null;
let telaAtual = null;
let hashAtual = '';
let navegacao = 0;

// `gerencia: true` marca telas exclusivas de quem gerencia. Isto só organiza a
// navegação: quem impede a alteração é o banco (pasta supabase).
const ROTAS = [
  { re: /^#\/clientes$/, menu: 'clientes', criar: (eu) => telaLista(eu.gerencia) },
  { re: /^#\/novo$/, menu: 'novo', gerencia: true, criar: () => telaCadastro() },
  { re: /^#\/cliente\/(\d+)$/, menu: 'clientes', criar: (eu, id) => telaQuestionario(id, eu.gerencia) },
  { re: /^#\/cliente\/(\d+)\/editar$/, menu: 'clientes', gerencia: true, criar: (eu, id) => telaCadastro(id) },
  { re: /^#\/cliente\/(\d+)\/excluir$/, menu: 'clientes', gerencia: true, criar: (eu, id) => telaExcluir(id) },
  { re: /^#\/cliente\/(\d+)\/perguntas$/, menu: 'clientes', gerencia: true, criar: (eu, id) => telaPerguntas(id) },
  { re: /^#\/cliente\/(\d+)\/pergunta\/nova$/, menu: 'clientes', gerencia: true, criar: (eu, id) => telaPergunta(id) },
  { re: /^#\/cliente\/(\d+)\/pergunta\/(\d+)$/, menu: 'clientes', gerencia: true, criar: (eu, id, chave) => telaPergunta(id, Number(chave)) },
  { re: /^#\/usuarios$/, menu: 'usuarios', gerencia: true, criar: (eu) => telaUsuarios(eu) },
  { re: /^#\/usuario\/novo$/, menu: 'usuarios', gerencia: true, criar: (eu) => telaUsuario(null, eu) },
  { re: /^#\/usuario\/([0-9a-f-]{36})$/, menu: 'usuarios', gerencia: true, criar: (eu, id) => telaUsuario(id, eu) },
];

async function iniciar() {
  if (!db.configurado) {
    raiz.replaceChildren(h('main', { class: 'login' }, h('div', { class: 'login-caixa' },
      h('h1', {}, 'Falta configurar o Supabase'),
      h('p', {}, 'Preencha a URL e a chave pública do projeto no arquivo public/config.js. O passo a passo está no LEIAME.md.'))));
    return;
  }
  try {
    if (location.hash !== NOVA_CONTA && await db.usuarioAtual()) await mostrarSistema();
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
  raiz.replaceChildren(telaLogin(iniciar, location.hash === NOVA_CONTA));
  raiz.querySelector('input').focus();
}

async function mostrarSistema() {
  conteudo = h('main', { class: 'pagina' });
  cabecalho = h('header', { class: 'topo' });
  raiz.replaceChildren(cabecalho, conteudo);
  await navegar();
}

// Refeito a cada tela, para acompanhar mudanças de nome e de perfil.
function desenharCabecalho(eu, menuAtual) {
  const item = (menu, href, rotulo) => h('a', { href, 'aria-current': menu === menuAtual && 'page' }, rotulo);
  cabecalho.replaceChildren(
    logo(),
    h('a', { class: 'marca', href: '#/clientes' }, 'Mapeamento de Implementação'),
    h('nav', { 'aria-label': 'Menu principal' },
      item('clientes', '#/clientes', 'Clientes'),
      eu.gerencia ? item('novo', '#/novo', 'Cadastrar cliente') : '',
      eu.gerencia ? item('usuarios', '#/usuarios', 'Usuários') : ''),
    h('div', { class: 'conta' },
      h('span', { class: 'usuario', title: eu.email_usuario }, avatar(eu.perfil_usuario),
        h('span', {}, h('strong', {}, eu.nm_usuario), h('small', {}, PERFIS[eu.perfil_usuario].nome))),
      h('button', { type: 'button', class: 'sair', onclick: encerrar }, iconeSair(), 'Sair')));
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
  const rota = ROTAS.find(({ re }) => re.test(location.hash));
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
  conteudo.replaceChildren(carregando.cloneNode(true));

  let tela;
  try {
    // Com a sessão vencida o banco devolveria uma lista vazia, sem erro.
    const eu = await db.usuarioAtual();
    if (vez !== navegacao) return;
    if (!eu) {
      mostrarLogin();
      avisar('Sua sessão terminou. Entre novamente.', true);
      return;
    }
    desenharCabecalho(eu, rota.menu);
    if (rota.gerencia && !eu.gerencia) {
      avisar('Seu perfil não permite acessar essa tela.', true);
      location.replace('#/clientes');
      return;
    }
    tela = await rota.criar(eu, ...destino.match(rota.re).slice(1));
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

window.addEventListener('hashchange', () => (location.hash === NOVA_CONTA ? location.reload() : navegar()));
window.addEventListener('beforeunload', (ev) => {
  if (telaAtual?.temPendencia?.()) ev.preventDefault();
});

iniciar();
