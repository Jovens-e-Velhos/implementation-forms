import { h, avisar, campo } from './ui.js';
import * as db from './db.js';
import { campoNovaSenha } from './senha.js';

export const PERFIS = {
  administrador: { nome: 'Administrador', descricao: 'Cadastra e edita clientes, questionários e usuários.' },
  visualizador: { nome: 'Visualizador', descricao: 'Vê clientes e questionários, sem alterar nada.' },
};

const SENHAS = {
  convite: { nome: 'Enviar convite por e-mail', descricao: 'A pessoa recebe um código e cria a própria senha.' },
  manual: { nome: 'Definir a senha agora', descricao: 'Você informa a senha à pessoa. Nenhum e-mail é enviado.' },
};

// Grupo de opções em que só uma pode ser marcada.
function escolha(titulo, name, opcoes, marcada, onchange) {
  const inputs = Object.keys(opcoes).map((value) => h('input', { type: 'radio', name, value, checked: value === marcada, onchange }));
  return {
    valor: () => inputs.find((i) => i.checked).value,
    el: h('fieldset', {}, h('legend', {}, titulo), h('div', { class: 'perfis' }, inputs.map((input) => {
      const { nome, descricao } = opcoes[input.value];
      return h('label', { class: 'opcao perfil' }, input, h('span', {}, h('strong', {}, nome), h('small', {}, descricao)));
    }))),
  };
}

export async function telaUsuarios(eu) {
  const usuarios = await db.listarUsuarios();
  return h('section', {},
    h('div', { class: 'titulo-pagina' }, h('h1', {}, 'Usuários'),
      h('a', { class: 'botao', href: '#/usuario/novo' }, 'Novo usuário')),
    h('div', { class: 'tabela' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Nome', 'E-mail', 'Perfil', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, usuarios.map((u) => h('tr', {},
        h('td', {}, h('strong', {}, u.nm_usuario), u.id_usuario === eu.id_usuario && ' (você)'),
        h('td', {}, u.email_usuario),
        h('td', {}, h('span', { class: `selo ${u.perfil_usuario === 'administrador' ? 'admin' : ''}` }, PERFIS[u.perfil_usuario].nome)),
        h('td', {}, h('a', { href: `#/usuario/${u.id_usuario}`, 'aria-label': `Editar ${u.nm_usuario}` }, 'Editar'))))))),
    h('p', { class: 'suave nota' }, 'Se o convite não chegar ou o código vencer, a pessoa pode usar "Esqueci a senha" na tela de login.'));
}

// Sem `id`, cadastra um usuário novo.
export async function telaUsuario(id, eu) {
  const u = id ? await db.buscarUsuario(id) : { nm_usuario: '', email_usuario: '', perfil_usuario: 'visualizador' };
  if (!u) return h('p', { class: 'vazio' }, 'Usuário não encontrado.');

  const nome = h('input', { required: true, maxLength: 150, value: u.nm_usuario });
  const email = h('input', { type: 'email', required: true, disabled: Boolean(id), autocomplete: 'off', value: u.email_usuario });
  const perfil = escolha('Perfil', 'perfil', PERFIS, u.perfil_usuario);
  // Fica visível para o administrador conseguir conferir e repassar.
  const senha = campoNovaSenha('Senha', { type: 'text', autocomplete: 'off', spellcheck: false });
  const comoSenha = escolha('Senha', 'senha', SENHAS, 'convite', () => mostrarCampoSenha());
  function mostrarCampoSenha() {
    senha.el.hidden = senha.input.disabled = comoSenha.valor() === 'convite';
    if (!senha.el.hidden) senha.input.focus();
  }
  mostrarCampoSenha();
  const erro = h('p', { class: 'erro-form', role: 'alert' });
  const salvar = h('button', { class: 'botao', type: 'submit' }, id ? 'Salvar alterações' : 'Criar usuário');

  async function enviar(ev) {
    ev.preventDefault();
    erro.textContent = '';
    const dados = { nm_usuario: nome.value.trim(), perfil_usuario: perfil.valor() };
    if (!dados.nm_usuario) {
      erro.textContent = 'Preencha o nome.';
      return;
    }
    const deixaDeSerAdmin = id === eu.id_usuario && dados.perfil_usuario !== 'administrador';
    if (deixaDeSerAdmin && !confirm('Você deixará de ser administrador e só outro administrador poderá desfazer isso. Continuar?')) return;
    salvar.disabled = true;
    try {
      if (id) {
        await db.editarUsuario(id, dados);
        avisar('Usuário atualizado.');
      } else {
        const manual = comoSenha.valor() === 'manual';
        const endereco = email.value.trim();
        await db.criarUsuario({ ...dados, email_usuario: endereco, ...(manual && { senha: senha.input.value }) });
        avisar(manual ? 'Usuário criado. Informe a senha à pessoa.' : `Usuário criado. Convite enviado para ${endereco}.`);
      }
      location.hash = deixaDeSerAdmin ? '#/clientes' : '#/usuarios';
    } catch (e) {
      erro.textContent = db.mensagem(e);
      salvar.disabled = false;
    }
  }

  return h('section', { class: 'estreita' },
    h('div', { class: 'titulo-pagina' }, h('h1', {}, id ? 'Editar usuário' : 'Novo usuário')),
    h('form', { class: 'painel', onsubmit: enviar },
      campo('Nome', nome),
      campo('E-mail', email, id
        ? 'O e-mail é usado no login e só muda no painel do Supabase.'
        : 'Confira com atenção: é nele que a pessoa recebe os códigos para entrar.'),
      perfil.el,
      !id && comoSenha.el,
      !id && senha.el,
      erro,
      h('div', { class: 'acoes' }, salvar, h('a', { class: 'botao secundario', href: '#/usuarios' }, 'Cancelar'))));
}
