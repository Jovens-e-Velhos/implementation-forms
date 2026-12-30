import { h, campo } from './ui.js';

// As mesmas exigências precisam estar ligadas no Supabase, que é quem de fato
// recusa a senha (LEIAME, etapa 3). A lista de símbolos é a que ele aceita.
const REGRAS = [
  ['8 caracteres ou mais', /.{8}/],
  ['Uma letra maiúscula', /[A-Z]/],
  ['Uma letra minúscula', /[a-z]/],
  ['Um número', /[0-9]/],
  ['Um caractere especial (ex.: ! @ # $ %)', /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/],
];

// Campo de senha nova, com a lista de exigências marcada durante a digitação.
export function campoNovaSenha(rotulo, props = {}) {
  const input = h('input', { type: 'password', required: true, autocomplete: 'new-password', 'aria-describedby': 'regras-senha', ...props });
  const regras = REGRAS.map(([texto, re]) => ({ texto, re, el: h('li', {}, texto) }));
  const conferir = () => {
    const faltam = regras.filter(({ re, el }) => !el.classList.toggle('ok', re.test(input.value)));
    input.setCustomValidity(faltam.length ? `Falta na senha: ${faltam.map((r) => r.texto.toLowerCase()).join('; ')}.` : '');
  };
  input.addEventListener('input', conferir);
  conferir();
  return { input, el: h('div', {}, campo(rotulo, input), h('ul', { class: 'regras', id: 'regras-senha' }, regras.map((r) => r.el))) };
}
