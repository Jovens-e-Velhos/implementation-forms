import { h, avisar, campo, escolha } from './ui.js';
import { avatar } from './avatares.js';
import * as db from './db.js';
import { campoNovaSenha } from './senha.js';

export const PERFIS = {
  administrador: { nome: 'Administrador', descricao: 'Faz tudo o que o manager faz e define quem é administrador. A conta não pode ser excluída.' },
  manager: { nome: 'Manager', descricao: 'Cadastra, edita e exclui clientes e usuários, exceto administradores.' },
  visualizador: { nome: 'Visualizador', descricao: 'Vê clientes e questionários, sem alterar nada.' },
};

const SENHAS = {
  convite: { nome: 'Enviar convite por e-mail', descricao: 'A pessoa recebe um código e cria a própria senha.' },
  manual: { nome: 'Definir a senha agora', descricao: 'Você informa a senha à pessoa. Nenhum e-mail é enviado.' },
};

// As mesmas regras estão no banco (supabase/manager.sql), que é quem as garante.
const podeEditar = (eu, u) => eu.admin || u.perfil_usuario !== 'administrador';
const podeExcluir = (eu, u) => u.perfil_usuario !== 'administrador' && u.id_usuario !== eu.id_usuario;

export async function telaUsuarios(eu) {
  const usuarios = await db.listarUsuarios();

  async function excluir(u, ev) {
    if (!confirm(`Excluir a conta de ${u.nm_usuario} (${u.email_usuario})?\n\nA pessoa perde o acesso na hora. Os clientes e as respostas continuam no sistema. Não é possível desfazer.`)) return;
    const botao = ev.currentTarget;
    const linha = botao.closest('tr');
    botao.disabled = true;
    try {
      await db.excluirUsuario(u.id_usuario);
      linha.remove();
      avisar(`A conta de ${u.nm_usuario} foi excluída.`);
    } catch (e) {
      avisar(db.mensagem(e), true);
      botao.disabled = false;
    }
  }

  return h('section', {},
    h('div', { class: 'titulo-pagina' }, h('h1', {}, 'Usuários'),
      h('a', { class: 'botao', href: '#/usuario/novo' }, 'Novo usuário')),
    h('div', { class: 'tabela' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Nome', 'E-mail', 'Perfil', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, usuarios.map((u) => h('tr', {},
        h('td', {}, h('span', { class: 'com-avatar' }, avatar(u.perfil_usuario),
          h('span', {}, h('strong', {}, u.nm_usuario), u.id_usuario === eu.id_usuario && ' (você)'))),
        h('td', {}, u.email_usuario),
        h('td', {}, h('span', { class: `selo ${u.perfil_usuario}` }, PERFIS[u.perfil_usuario].nome)),
        h('td', {}, h('span', { class: 'links' },
          podeEditar(eu, u) && h('a', { href: `#/usuario/${u.id_usuario}`, 'aria-label': `Editar ${u.nm_usuario}` }, 'Editar'),
          podeExcluir(eu, u) && h('button', { type: 'button', class: 'link', 'aria-label': `Excluir ${u.nm_usuario}`, onclick: (ev) => excluir(u, ev) }, 'Excluir')))))))),
    h('p', { class: 'suave nota' }, 'Se o convite não chegar ou o código vencer, a pessoa pode usar "Esqueci a senha" na tela de login.'));
}

// Sem `id`, cadastra um usuário novo.
export async function telaUsuario(id, eu) {
  const u = id ? await db.buscarUsuario(id) : { nm_usuario: '', email_usuario: '', perfil_usuario: 'visualizador' };
  if (!u) return h('p', { class: 'vazio' }, 'Usuário não encontrado.');
  if (!podeEditar(eu, u)) return h('p', { class: 'vazio' }, 'Só um administrador pode alterar a conta de outro administrador.');

  const nome = h('input', { required: true, maxLength: 150, value: u.nm_usuario });
  const email = h('input', { type: 'email', required: true, disabled: Boolean(id), autocomplete: 'off', value: u.email_usuario });
  const { administrador, ...semAdmin } = PERFIS;
  const perfil = escolha('Perfil', 'perfil', eu.admin ? PERFIS : semAdmin, u.perfil_usuario);
  // Fica visível para quem cria a conta conseguir conferir e repassar.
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
    // O próprio perfil só pode ser rebaixado: ninguém consegue se promover.
    const rebaixa = id === eu.id_usuario && dados.perfil_usuario !== eu.perfil_usuario;
    if (rebaixa && !confirm(`Você deixará de ser ${PERFIS[eu.perfil_usuario].nome} e não poderá desfazer isso sozinho. Continuar?`)) return;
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
      location.hash = rebaixa && dados.perfil_usuario === 'visualizador' ? '#/clientes' : '#/usuarios';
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
