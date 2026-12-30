import { h, campo } from './ui.js';
import * as db from './db.js';
import { vitrine } from './vitrine.js';

const ESPERA_REENVIO = 60; // o Supabase recusa um novo código antes disso

// As mesmas exigências precisam estar ligadas no Supabase, que é quem de fato
// recusa a senha (LEIAME, etapa 3). A lista de símbolos é a que ele aceita.
const REGRAS_SENHA = [
  ['8 caracteres ou mais', /.{8}/],
  ['Uma letra maiúscula', /[A-Z]/],
  ['Uma letra minúscula', /[a-z]/],
  ['Um número', /[0-9]/],
  ['Um caractere especial (ex.: ! @ # $ %)', /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/],
];

export function telaLogin(aoEntrar) {
  const painel = h('div', { class: 'login-painel' });
  // O formulário vem antes no HTML para ser o primeiro na navegação por teclado.
  const caixa = h('main', { class: 'login com-vitrine' }, painel, vitrine());
  mostrarSenha();
  return caixa;

  function montar(titulo, texto, ...conteudo) {
    painel.replaceChildren(h('div', { class: 'login-caixa' },
      h('p', { class: 'marca' }, 'Mapeamento de Implementação'),
      h('h1', {}, titulo), h('p', { class: 'suave' }, texto), ...conteudo));
  }

  // Bloqueia o botão durante o envio e mostra o erro no próprio formulário.
  function formulario(campos, rotulo, acao, extras = []) {
    const erro = h('p', { class: 'erro-form', role: 'alert' });
    const botao = h('button', { class: 'botao', type: 'submit' }, rotulo);
    return h('form', {
      onsubmit: async (ev) => {
        ev.preventDefault();
        erro.textContent = '';
        botao.disabled = true;
        try {
          await acao();
        } catch (e) {
          erro.textContent = db.mensagem(e);
        } finally {
          botao.disabled = false;
        }
      },
    }, campos, erro, botao, extras);
  }

  function campoEmail(valor) {
    return h('input', { type: 'email', required: true, autocomplete: 'username', value: valor });
  }

  function campoCodigo() {
    return h('input', {
      class: 'codigo', inputMode: 'numeric', autocomplete: 'one-time-code',
      required: true, pattern: '\\s*[0-9]{6,10}\\s*', title: 'Somente os números do código recebido',
    });
  }

  function link(rotulo, onclick) {
    return h('button', { type: 'button', class: 'link', onclick }, rotulo);
  }

  // Links abaixo de um formulário com código: reenviar (com espera) e voltar.
  function acoesCodigo(enviar, voltar) {
    const status = h('p', { class: 'suave', role: 'status' });
    const reenviar = link('', async () => {
      reenviar.disabled = true;
      try {
        await enviar();
        status.textContent = 'Novo código enviado. Use sempre o mais recente.';
        contagem();
      } catch (e) {
        status.textContent = db.mensagem(e);
        reenviar.disabled = false;
      }
    });
    function contagem(resta = ESPERA_REENVIO) {
      reenviar.disabled = resta > 0;
      reenviar.textContent = resta > 0 ? `Reenviar código em ${resta}s` : 'Reenviar código';
      if (resta > 0) setTimeout(() => reenviar.isConnected && contagem(resta - 1), 1000);
    }
    contagem();
    return [h('div', { class: 'login-acoes' }, reenviar, voltar), status];
  }

  // --- Entrada ---------------------------------------------------------------

  function mostrarSenha(emailInicial = '', sucesso = '') {
    const email = campoEmail(emailInicial);
    const senha = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
    montar('Bem-vindo!',
      'Para acessar o sistema, você precisa ter um cadastro. Se ainda não tiver, solicite à equipe responsável a criação da sua conta.',
      sucesso && h('p', { class: 'sucesso', role: 'status' }, sucesso),
      formulario([
        campo('E-mail', email),
        campo('Senha', senha, 'Em seguida, enviaremos um código para o seu e-mail.'),
      ], 'Continuar', async () => {
        const endereco = email.value.trim().toLowerCase();
        await db.entrarComSenha(endereco, senha.value);
        mostrarCodigo(endereco);
      }, h('div', { class: 'login-acoes' }, link('Esqueci a senha', () => mostrarEsqueci(email.value.trim())))));
    if (sucesso) {
      senha.focus(); // acabou de trocar a senha: o e-mail já está certo
    } else {
      email.focus();
      email.select();
    }
  }

  function mostrarCodigo(email) {
    const codigo = campoCodigo();
    montar('Confirme seu e-mail', `Digite o código enviado para ${email}.`,
      formulario([campo('Código', codigo)], 'Entrar', async () => {
        await db.confirmarCodigo(email, codigo.value.trim());
        await aoEntrar();
      }, acoesCodigo(() => db.enviarCodigo(email), link('Usar outro e-mail', () => mostrarSenha(email)))));
    codigo.focus();
  }

  // --- Esqueci a senha -------------------------------------------------------

  function mostrarEsqueci(emailInicial) {
    const email = campoEmail(emailInicial);
    montar('Esqueci a senha', 'Informe seu e-mail para receber um código e criar uma nova senha.',
      formulario([campo('E-mail', email)], 'Enviar código', async () => {
        const endereco = email.value.trim().toLowerCase();
        await db.pedirNovaSenha(endereco);
        mostrarNovaSenha(endereco);
      }, h('div', { class: 'login-acoes' }, link('Voltar ao login', () => mostrarSenha(email.value.trim())))));
    email.focus();
    email.select();
  }

  function mostrarNovaSenha(email) {
    const codigo = campoCodigo();
    const nova = h('input', { type: 'password', required: true, autocomplete: 'new-password', 'aria-describedby': 'regras-senha' });
    const regras = REGRAS_SENHA.map(([texto, re]) => ({ texto, re, el: h('li', {}, texto) }));
    const repetir = h('input', { type: 'password', required: true, autocomplete: 'new-password' });
    const conferir = () => {
      const faltam = regras.filter(({ re, el }) => !el.classList.toggle('ok', re.test(nova.value)));
      nova.setCustomValidity(faltam.length ? `Falta na senha: ${faltam.map((r) => r.texto.toLowerCase()).join('; ')}.` : '');
      repetir.setCustomValidity(repetir.value === nova.value ? '' : 'As senhas não são iguais.');
    };
    conferir();
    nova.addEventListener('input', conferir);
    repetir.addEventListener('input', conferir);
    const trocar = db.trocaDeSenha(email);

    // Não revela se o e-mail tem ou não cadastro.
    montar('Criar nova senha', `Se ${email} tiver cadastro, o código chegará em instantes.`,
      formulario([
        campo('Código', codigo),
        h('div', {}, campo('Nova senha', nova), h('ul', { class: 'regras', id: 'regras-senha' }, regras.map((r) => r.el))),
        campo('Repita a nova senha', repetir),
      ], 'Salvar nova senha', async () => {
        await trocar(codigo.value.trim(), nova.value);
        mostrarSenha(email, 'Senha alterada. Entre com a nova senha.');
      }, acoesCodigo(() => db.pedirNovaSenha(email), link('Voltar ao login', () => mostrarSenha(email)))));
    codigo.focus();
  }
}
