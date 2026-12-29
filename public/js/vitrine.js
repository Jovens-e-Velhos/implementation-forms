import { h } from './ui.js';
import { TRACADO } from './logo.js';

// Logo animado da tela de login. Um ciclo de 20 s, em repetição:
//   1. um ponto de luz percorre e desenha o contorno, como uma rota;
//   2. mar: a água sobe e enche as letras enquanto um navio atravessa;
//   3. estrada: um caminhão passa e pinta o logo de branco atrás de si;
//   4. ar: um avião cruza o céu e o brilho dele corre pelas letras.
// Aqui fica só o desenho; os tempos estão em estilo.css, seção "Vitrine".
// As cores são da paleta oficial, mas animar o logo é uma exceção ao manual de
// identidade da DSV, que pede o logo sem efeitos nem outros elementos.

const AZUL = '#002664';

// Cada onda mede 120; a repetição lateral anda exatamente uma onda.
const ONDA = `M-960 0q30 -11 60 0t60 0${'t60 0'.repeat(38)}V1600H-960Z`;

const conteineres = ['#4B87E0', '#FFFFFF', '#E18735', '#BCDBEC', '#FFCA0C'];
const pilha = [[52, 2], [76, 3], [100, 3], [124, 2], [148, 3]].map(([x, n], c) =>
  Array.from({ length: n }, (_, l) => `<rect x="${x}" y="${-33 - l * 12}" width="22" height="10" fill="${conteineres[(c + l * 3) % 5]}"/>`).join('')).join('');

const roda = (x) => `<circle cx="${x}" cy="300" r="9" fill="#2F3135" stroke="#fff" stroke-width="3"/>`;

const CENA = `
<svg viewBox="0 0 738 228" role="img" aria-label="DSV">
  <defs>
    <clipPath id="letras"><path d="${TRACADO}"/></clipPath>
    <linearGradient id="agua" gradientUnits="userSpaceOnUse" x1="0" y1="-10" x2="0" y2="260">
      <stop offset="0" stop-color="#4B87E0"/><stop offset="1" stop-color="#0A34A1"/>
    </linearGradient>
    <linearGradient id="luz"><stop offset="0" stop-color="#4B87E0" stop-opacity="0"/><stop offset=".6" stop-color="#4B87E0"/><stop offset="1" stop-color="#4B87E0" stop-opacity="0"/></linearGradient>
    <linearGradient id="rastro"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient>
  </defs>

  <g class="v mar-aberto"><path class="onda lenta" d="${ONDA}"/></g>
  <g class="v nuvens">
    <path d="M40 -60a16 16 0 0 1 6 -31a24 24 0 0 1 45 -6a19 19 0 0 1 27 37z"/>
    <path d="M560 -95a13 13 0 0 1 5 -25a20 20 0 0 1 37 -5a16 16 0 0 1 22 30z"/>
  </g>

  <g class="v interior" clip-path="url(#letras)">
    <g class="v mar-letras"><path class="onda" d="${ONDA}" fill="url(#agua)"/></g>
    <rect class="v com-caminhao tinta" x="-1500" y="0" width="1512" height="228" fill="#fff"/>
    <g class="v com-aviao brilho"><rect x="-190" y="-10" width="220" height="250" fill="url(#luz)"/></g>
  </g>
  <path class="v rota" d="${TRACADO}" pathLength="1"/>
  <path class="v faisca" d="${TRACADO}" pathLength="1"/>

  <g class="v navio"><g class="balanco"><g transform="scale(1.4)">
    ${pilha}
    <path d="M14 -22V-62h26v40z" fill="#fff"/><path d="M18 -56h18v6h-18z" fill="${AZUL}"/>
    <path d="M4 -22H214L196 14H18Q8 14 4 -22Z" fill="#fff"/><path d="M8 2H202L196 14H18Q11 14 8 2Z" fill="#BCDBEC"/>
  </g></g></g>

  <path class="v estrada" d="M-900 310H1640"/>
  <g class="v com-caminhao caminhao">
    <rect x="0" y="238" width="138" height="54" fill="#fff"/>
    <path d="${TRACADO}" transform="translate(36 254) scale(.09)" fill="${AZUL}"/>
    <path d="M144 292V250h26q6 0 8 5l9 19v18z" fill="#4B87E0"/><path d="M160 256h9l8 17h-17z" fill="${AZUL}"/>
    <path d="M4 290H188v5H4z" fill="#CDD0D3"/>
    ${roda(24)}${roda(46)}${roda(122)}${roda(168)}
  </g>

  <g class="v aviao">
    <rect x="-330" y="-2" width="330" height="4" fill="url(#rastro)"/>
    <path d="M0 -6L-14 -36H2L24 -8H92Q116 -6 122 3Q112 12 92 12H16Q2 10 0 -6Z" fill="#fff"/>
    <path d="M62 4H42L14 36H28Z" fill="#4B87E0"/><path d="M100 -4h9l6 5h-15z" fill="${AZUL}"/>
  </g>
</svg>`;

export function vitrine() {
  const el = h('section', { class: 'vitrine', innerHTML: CENA });
  const pausa = h('button', {
    type: 'button', class: 'pausa',
    onclick: () => { pausa.textContent = el.classList.toggle('pausada') ? 'Reproduzir' : 'Pausar'; },
  }, 'Pausar');
  el.append(pausa);
  return el;
}
