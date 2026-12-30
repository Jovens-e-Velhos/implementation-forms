import { h, campo } from './ui.js';
import * as db from './db.js';
import { vitrine } from './vitrine.js';
import { campoNovaSenha } from './senha.js';

const ESPERA_REENVIO = 60; // o Supabase recusa um novo código antes disso
const DIGITOS_CODIGO = 6; // quadradinhos mostrados; aumentam se o código for maior

// `convidado`: abre direto na criação da primeira senha (link do convite).
export function telaLogin(aoEntrar, convidado) {
  const painel = h('div', { class: 'login-painel' });
  // O formulário vem antes no HTML para ser o primeiro na navegação por teclado.
  const caixa = h('main', { class: 'login com-vitrine' }, painel, vitrine());
  if (convidado) mostrarNovaSenha('', 'invite');
  else mostrarSenha();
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

  // Um único campo, invisível, por cima dos quadradinhos: assim colar o código,
  // o preenchimento automático e o leitor de tela continuam funcionando.
  function campoCodigo() {
    const caixas = h('span', { class: 'caixas', 'aria-hidden': 'true' });
    const input = h('input', {
      inputMode: 'numeric', autocomplete: 'one-time-code',
      required: true, pattern: '[0-9]{6,10}', title: 'Digite todos os números do código recebido',
    });
    const desenhar = () => {
      const valor = input.value.replace(/\D/g, '').slice(0, 10);
      if (valor !== input.value) input.value = valor;
      const total = Math.max(DIGITOS_CODIGO, valor.length);
      const atual = Math.min(valor.length, total - 1);
      caixas.replaceChildren(...Array.from({ length: total }, (_, i) => h('span', { class: i === atual && 'atual' }, valor[i])));
    };
    const irAoFim = () => input.setSelectionRange(input.value.length, input.value.length);
    input.addEventListener('input', desenhar);
    input.addEventListener('click', irAoFim);
    desenhar();
    return { input, el: h('span', { class: 'codigo' }, caixas, input) };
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
      formulario([campo('Código', codigo.el)], 'Entrar', async () => {
        await db.confirmarCodigo(email, codigo.input.value);
        await aoEntrar();
      }, acoesCodigo(() => db.enviarCodigo(email), link('Usar outro e-mail', () => mostrarSenha(email)))));
    codigo.input.focus();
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

  // tipo 'recovery': código do "Esqueci a senha", com o e-mail já informado.
  // tipo 'invite': código do convite; a pessoa ainda vai informar o e-mail.
  function mostrarNovaSenha(emailInicial, tipo = 'recovery') {
    const convite = tipo === 'invite';
    const email = campoEmail(emailInicial);
    const codigo = campoCodigo();
    const nova = campoNovaSenha(convite ? 'Senha' : 'Nova senha');
    const repetir = h('input', { type: 'password', required: true, autocomplete: 'new-password' });
    const conferir = () => repetir.setCustomValidity(repetir.value === nova.input.value ? '' : 'As senhas não são iguais.');
    nova.input.addEventListener('input', conferir);
    repetir.addEventListener('input', conferir);
    let trocar, emailDaTroca;

    const extras = convite
      ? h('div', { class: 'login-acoes' },
        link('O código venceu', () => mostrarEsqueci(email.value.trim())),
        link('Já tenho senha', () => mostrarSenha(email.value.trim())))
      : acoesCodigo(() => db.pedirNovaSenha(emailInicial), link('Voltar ao login', () => mostrarSenha(emailInicial)));

    // Não revela se o e-mail tem ou não cadastro.
    montar(convite ? 'Crie sua senha' : 'Criar nova senha',
      convite ? 'Informe o e-mail em que recebeu o convite e o código que está nele.' : `Se ${emailInicial} tiver cadastro, o código chegará em instantes.`,
      formulario([
        convite && campo('E-mail', email),
        campo('Código', codigo.el),
        nova.el,
        campo('Repita a senha', repetir),
      ], convite ? 'Criar senha' : 'Salvar nova senha', async () => {
        const endereco = email.value.trim().toLowerCase();
        if (endereco !== emailDaTroca) {
          trocar = db.trocaDeSenha(endereco, tipo);
          emailDaTroca = endereco;
        }
        await trocar(codigo.input.value, nova.input.value);
        if (convite) history.replaceState(null, '', location.pathname);
        mostrarSenha(endereco, convite ? 'Senha criada. Agora entre com ela.' : 'Senha alterada. Entre com a nova senha.');
      }, extras));
    (convite ? email : codigo.input).focus();
  }
}
