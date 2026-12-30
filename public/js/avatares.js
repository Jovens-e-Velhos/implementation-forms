import { h } from './ui.js';

// Desenhos próprios, um por perfil, só com os azuis da marca e branco. As luzes
// se movem pelo estilo.css (.luz e .varredura).
const DESENHOS = {
  // Robô com luzes na testa.
  administrador: `
    <rect width="64" height="64" fill="#002664"/>
    <path d="M12 27V39M52 27V39" stroke="#4B87E0" stroke-width="5" stroke-linecap="round"/>
    <path d="M32 11C44 11 50 19 50 30C50 42 43 54 32 54C21 54 14 42 14 30C14 19 20 11 32 11Z" fill="#fff"/>
    <g><circle class="luz" cx="24" cy="21" r="2.4"/><circle class="luz" cx="32" cy="21" r="2.4"/><circle class="luz" cx="40" cy="21" r="2.4"/><circle class="luz" cx="28" cy="28" r="2.4"/><circle class="luz" cx="36" cy="28" r="2.4"/></g>
    <path d="M20.5 36.5H27.5M36.5 36.5H43.5" stroke="#002664" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M26.5 42H37.5L35 54H29Z" fill="#4B87E0"/>`,
  // Máscara com visor.
  visualizador: `
    <rect width="64" height="64" fill="#BCDBEC"/>
    <path d="M12 27V39M52 27V39" stroke="#4B87E0" stroke-width="5" stroke-linecap="round"/>
    <path d="M22 11H42L50 21V41L39 54H25L14 41V21Z" fill="#002664"/>
    <path d="M29 11H35V20H29Z" fill="#4B87E0"/>
    <path d="M18 25L32 28L46 25V35L32 39L18 35Z" fill="#fff"/>
    <path d="M22 30.5L32 33L42 30.5" fill="none" stroke="#BCDBEC" stroke-width="3.4" stroke-linejoin="round"/>
    <path class="varredura" d="M22 30.5L32 33L42 30.5" pathLength="1" fill="none" stroke="#4B87E0" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M28 46H36" stroke="#4B87E0" stroke-width="2.6" stroke-linecap="round"/>`,
};

export const avatar = (perfil) => h('span', {
  class: 'avatar',
  'aria-hidden': 'true',
  innerHTML: `<svg viewBox="0 0 64 64">${DESENHOS[perfil]}</svg>`,
});

// Porta com uma seta saindo.
export const iconeSair = () => h('span', {
  class: 'icone-sair',
  'aria-hidden': 'true',
  innerHTML: '<svg viewBox="0 0 24 24"><path d="M13 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h7"/><path class="seta" d="M10 12h10m-4-4 4 4-4 4"/></svg>',
});
