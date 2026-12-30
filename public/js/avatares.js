import { h } from './ui.js';

// Desenhos próprios, um por perfil, nas cores da marca. As luzes se movem pelo
// estilo.css (.luz e .varredura).
const METAL = `<defs>
  <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#CDD0D3"/><stop offset="1" stop-color="#83878D"/></linearGradient>
  <linearGradient id="chumbo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#83878D"/><stop offset="1" stop-color="#2F3135"/></linearGradient>
  <linearGradient id="visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C64801"/><stop offset=".5" stop-color="#E18735"/><stop offset="1" stop-color="#C64801"/></linearGradient>
</defs>`;

const DESENHOS = {
  // Máscara com visor aceso: quem comanda.
  administrador: `
    <rect width="64" height="64" fill="#002664"/>
    <path d="M4 64L14 55H50L60 64Z" fill="#0A34A1"/>
    <path d="M14 20L22 9H42L50 20L48 28H16Z" fill="url(#metal)"/>
    <path d="M27 9H37L35 21H29Z" fill="#4B87E0"/>
    <path d="M7 24L16 18L20 40L14 47L8 42Z" fill="#4B87E0"/><path d="M57 24L48 18L44 40L50 47L56 42Z" fill="#0A34A1"/>
    <path d="M13 21L32 25L51 21L49 38L32 43L15 38Z" fill="#2F3135"/>
    <path d="M15.5 24L32 27.5L48.5 24L47 36L32 40L17 36Z" fill="url(#visor)"/>
    <path class="luz" d="M20 30L32 32.5L44 30" fill="none" stroke="#FFCA0C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="varredura" d="M20 30L32 32.5L44 30" pathLength="1" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
    <path d="M15 40L32 45L49 40L46 51L38 59H26L18 51Z" fill="url(#chumbo)"/>
    <path d="M26 50L38 50L36 59H28Z" fill="#CDD0D3"/>
    <path d="M20 45L24 49.5M44 45L40 49.5M30 53.5H34M30.5 56H33.5" stroke="#2F3135" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="10" cy="33" r="6" fill="url(#chumbo)"/><circle cx="54" cy="33" r="6" fill="url(#chumbo)"/>
    <circle cx="10" cy="33" r="2.5" fill="#CDD0D3"/><circle cx="54" cy="33" r="2.5" fill="#83878D"/>`,
  // Robô sereno com luzes na testa: quem observa.
  visualizador: `
    <rect width="64" height="64" fill="#BCDBEC"/>
    <path d="M4 64Q10 55 22 54H42Q54 55 60 64Z" fill="#C64801"/>
    <path d="M24 46H40V60H24Z" fill="#2F3135"/><path d="M28 48V60M32 48V60M36 48V60" stroke="#83878D" stroke-width="1.6"/>
    <path d="M32 4C48 4 55 15 54 28L51 38L45 42H19L13 38L10 28C9 15 16 4 32 4Z" fill="url(#metal)"/>
    <path d="M13 38L19 42H45L51 38L46 48L38 53H26L18 48Z" fill="url(#chumbo)"/>
    <path d="M32 4V9M10 28L17 30M54 28L47 30" stroke="#83878D" stroke-width="1.2"/>
    <g stroke="#2F3135" stroke-width="1"><circle class="luz" cx="27" cy="13" r="2.6"/><circle class="luz" cx="37" cy="13" r="2.6"/><circle class="luz" cx="22" cy="20.5" r="2.6"/><circle class="luz" cx="32" cy="20.5" r="2.6"/><circle class="luz" cx="42" cy="20.5" r="2.6"/><circle class="luz" cx="27" cy="28" r="2.6"/><circle class="luz" cx="37" cy="28" r="2.6"/></g>
    <path d="M18 37L27 35M46 37L37 35" stroke="#2F3135" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M25 41L32 38.5L39 41L37 53L32 56L27 53Z" fill="#FFCA0C"/><path d="M32 38.5L39 41L37 53L32 56Z" fill="#E18735"/>
    <path d="M28.5 47.5H35.5" stroke="#2F3135" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="9.5" cy="32" r="6.5" fill="url(#chumbo)"/><circle cx="54.5" cy="32" r="6.5" fill="url(#chumbo)"/>
    <circle cx="9.5" cy="32" r="3" fill="#CDD0D3"/><circle cx="54.5" cy="32" r="3" fill="#CDD0D3"/>`,
};

export const avatar = (perfil) => h('span', {
  class: 'avatar',
  'aria-hidden': 'true',
  innerHTML: `<svg viewBox="0 0 64 64">${METAL}${DESENHOS[perfil]}</svg>`,
});

// Porta com uma seta saindo.
export const iconeSair = () => h('span', {
  class: 'icone-sair',
  'aria-hidden': 'true',
  innerHTML: '<svg viewBox="0 0 24 24"><path d="M13 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h7"/><path class="seta" d="M10 12h10m-4-4 4 4-4 4"/></svg>',
});
