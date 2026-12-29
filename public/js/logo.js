import { h } from './ui.js';

// Logo da DSV em vetor, redesenhado a partir da imagem oficial. Pelo manual de
// identidade: só azul DSV sobre branco ou branco sobre azul DSV, sem efeitos,
// sem distorção e com uma área livre em volta igual à altura do "D".
export const TRACADO = 'M18 7H150C188 7 218 20 233 43C244 20 265 7 291 7H460C497 7 523 20 536 47L588 157Q591 163 594 157L661 17Q666 7 676 7H722Q735 7 729 20L638 207Q631 221 617 221H568Q553 221 546 208L480 75C474 60 463 54 445 54H324C312 54 305 62 305 72S312 90 324 90H411C450 90 473 117 473 155S450 221 411 221H299Q282 221 282 204V182Q282 174 290 174H384C396 174 402 166 402 156S396 138 384 138H296C280 138 266 134 255 127C253 183 212 221 150 221H16Q7 221 7 212V99Q7 90 16 90H60Q78 90 78 108V168Q78 174 84 174H126C162 174 185 150 185 114S162 54 126 54H15Q7 54 7 46V22Q7 7 18 7Z';

export const logo = () => h('span', {
  class: 'logo',
  innerHTML: `<svg viewBox="7 7 724 214" role="img" aria-label="DSV"><path d="${TRACADO}" fill="#002664"/></svg>`,
});
