import { h, campo } from './ui.js';
import * as db from './db.js';

const ESPERA_REENVIO = 60; // o Supabase recusa um novo código antes disso

export function telaLogin(aoEntrar) {
  const caixa = h('main', { class: 'login' });
  mostrarSenha();
  return caixa;

  function montar(titulo, texto, ...conteudo) {
    caixa.replaceChildren(h('div', { class: 'login-caixa' },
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

  function mostrarSenha(emailInicial = '') {
    const email = h('input', { type: 'email', required: true, autocomplete: 'username', value: emailInicial });
    const senha = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
    montar('Entrar', 'Depois da senha, enviaremos um código para o seu e-mail.',
      formulario([campo('E-mail', email), campo('Senha', senha)], 'Continuar', async () => {
        const endereco = email.value.trim().toLowerCase();
        await db.entrarComSenha(endereco, senha.value);
        mostrarCodigo(endereco);
      }));
    (emailInicial ? senha : email).focus();
  }

  function mostrarCodigo(email) {
    const codigo = h('input', {
      class: 'codigo', inputMode: 'numeric', autocomplete: 'one-time-code',
      required: true, pattern: '\\s*[0-9]{6,10}\\s*', title: 'Somente os números do código recebido',
    });
    const reenviar = h('button', { type: 'button', class: 'link' });
    const voltar = h('button', { type: 'button', class: 'link', onclick: () => mostrarSenha(email) }, 'Usar outro e-mail');
    const status = h('p', { class: 'suave', role: 'status' });

    reenviar.addEventListener('click', async () => {
      reenviar.disabled = true;
      try {
        await db.enviarCodigo(email);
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

    montar('Confirme seu e-mail', `Digite o código enviado para ${email}.`,
      formulario([campo('Código', codigo)], 'Entrar', async () => {
        await db.confirmarCodigo(email, codigo.value.trim());
        await aoEntrar();
      }, [h('div', { class: 'login-acoes' }, reenviar, voltar), status]));
    contagem();
    codigo.focus();
  }
}
