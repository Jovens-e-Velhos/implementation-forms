import { h, avisar, campo } from './ui.js';
import * as db from './db.js';

export const PERFIS = {
  administrador: { nome: 'Administrador', descricao: 'Cadastra e edita clientes, questionários e usuários.' },
  visualizador: { nome: 'Visualizador', descricao: 'Vê clientes e questionários, sem alterar nada.' },
};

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
    h('p', { class: 'suave nota' }, 'No primeiro acesso, a pessoa clica em "Esqueci a senha" na tela de login e cria a própria senha.'));
}

// Sem `id`, cadastra um usuário novo.
export async function telaUsuario(id, eu) {
  const u = id ? await db.buscarUsuario(id) : { nm_usuario: '', email_usuario: '', perfil_usuario: 'visualizador' };
  if (!u) return h('p', { class: 'vazio' }, 'Usuário não encontrado.');

  const nome = h('input', { required: true, maxLength: 150, value: u.nm_usuario });
  const email = h('input', { type: 'email', required: true, disabled: Boolean(id), autocomplete: 'off', value: u.email_usuario });
  const perfis = Object.entries(PERFIS).map(([valor, p]) => {
    const input = h('input', { type: 'radio', name: 'perfil', value: valor, checked: u.perfil_usuario === valor });
    return { input, el: h('label', { class: 'opcao perfil' }, input, h('span', {}, h('strong', {}, p.nome), h('small', {}, p.descricao))) };
  });
  const erro = h('p', { class: 'erro-form', role: 'alert' });
  const salvar = h('button', { class: 'botao', type: 'submit' }, id ? 'Salvar alterações' : 'Criar usuário');

  async function enviar(ev) {
    ev.preventDefault();
    erro.textContent = '';
    const dados = { nm_usuario: nome.value.trim(), perfil_usuario: perfis.find((p) => p.input.checked).input.value };
    if (!dados.nm_usuario) {
      erro.textContent = 'Preencha o nome.';
      return;
    }
    const deixaDeSerAdmin = id === eu.id_usuario && dados.perfil_usuario !== 'administrador';
    if (deixaDeSerAdmin && !confirm('Você deixará de ser administrador e só outro administrador poderá desfazer isso. Continuar?')) return;
    salvar.disabled = true;
    try {
      if (id) await db.editarUsuario(id, dados);
      else await db.criarUsuario({ ...dados, email_usuario: email.value.trim() });
      avisar(id ? 'Usuário atualizado.' : 'Usuário criado. Peça que a pessoa crie a senha em "Esqueci a senha".');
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
      h('fieldset', {}, h('legend', {}, 'Perfil'), h('div', { class: 'perfis' }, perfis.map((p) => p.el))),
      erro,
      h('div', { class: 'acoes' }, salvar, h('a', { class: 'botao secundario', href: '#/usuarios' }, 'Cancelar'))));
}
