// Cria elementos do DOM. Textos entram sempre como nó de texto, nunca como
// HTML, então dados digitados pelos usuários não podem injetar código.
export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...filhos.flat().filter((f) => f != null && f !== false));
  return el;
}

let timerAviso;
export function avisar(texto, erro = false) {
  const el = document.getElementById('aviso');
  el.textContent = texto;
  el.className = erro ? 'visivel erro' : 'visivel';
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => { el.className = ''; }, erro ? 7000 : 3500);
}

// Datas trafegam como 'AAAA-MM-DD'; tratá-las em UTC evita trocar de dia
// por causa do fuso horário.
export const formatarData = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');

export function somarSemanas(iso, semanas) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + semanas * 7);
  return d.toISOString().slice(0, 10);
}

export const formatarMomento = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function campo(rotulo, input, dica) {
  return h('label', { class: 'campo' }, h('span', {}, rotulo), input, dica && h('small', {}, dica));
}

// Grupo de opções em que só uma pode ser marcada. `opcoes` associa cada valor a
// { nome, descricao }.
export function escolha(titulo, name, opcoes, marcada, onchange) {
  const inputs = Object.keys(opcoes).map((value) => h('input', { type: 'radio', name, value, checked: value === marcada, onchange }));
  return {
    valor: () => inputs.find((i) => i.checked).value,
    el: h('fieldset', {}, h('legend', {}, titulo), h('div', { class: 'perfis' }, inputs.map((input) => {
      const { nome, descricao } = opcoes[input.value];
      return h('label', { class: 'opcao perfil' }, input, h('span', {}, h('strong', {}, nome), h('small', {}, descricao)));
    }))),
  };
}

// Barra de progresso com texto, usada na lista e no questionário.
export function progresso(feitas, total) {
  const barra = h('span', { class: 'barra' }, h('span'));
  barra.firstChild.style.width = `${(feitas / total) * 100}%`;
  return h('span', { class: 'progresso' }, barra, h('span', { class: 'num' }, `${feitas}/${total}`));
}
