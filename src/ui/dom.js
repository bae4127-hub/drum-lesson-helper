// 화면을 만드는 작은 도구. 입력한 글은 항상 글자로만 넣는다(HTML로 해석하지 않음).
const SVG = 'http://www.w3.org/2000/svg';

function fill(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false));
  return el;
}
export const h = (tag, props, ...kids) => fill(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => fill(document.createElementNS(SVG, tag), props, kids);

const ICONS = {
  today: 'M5 4h14v16H5zM8.5 9.5l1.5 1.5 3-3M8.5 15.5l1.5 1.5 3-3M15 10h1.5M15 16h1.5',
  lessons: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  metro: 'M9 3h6l4 18H5zM6 16h12M12 16l5-9',
  studio: 'M4 10c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5-3.6 3.5-8 3.5S4 12 4 10zM4 10v7c0 2 3.6 3.5 8 3.5s8-1.500 8-3.5v-7M3 3l7 5M21 3l-7 5',
  edit: 'M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4',
  play: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  learn: 'M12 6.5C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20',
  timer: 'M12 8v5l3 2M9 3h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', color: 'M4 5h4v14H4zM10 9h4v10h-4zM16 13h4v6h-4z', flash: 'M13 3L5 14h6l-1 7 8-11h-6z',
  vibrate: 'M8 4h8v16H8zM4.500 8v8M1.800 10v4M19.500 8v8M22.200 10v4', stage: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', close: 'M6 6l12 12M18 6L6 18', star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z',
  phone: 'M8 3h8v18H8zM11 18h2',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7.500', back: 'M15 5l-7 7 7 7',
};
export const icon = (name, size = 24) =>
  s('svg', { viewBox: '0 0 24 24', width: size, height: size, class: name === 'play' || name === 'stop' ? 'icon solid' : 'icon', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));

let toastTimer;
export function toast(text, action) {
  const el = document.getElementById('toast');
  el.replaceChildren(h('span', {}, text), action ? h('button', { onclick: () => { el.classList.remove('on'); action.run(); } }, action.label) : '');
  // 열린 시트 위에서도 보이도록 가장 위 시트 안으로 옮긴다.
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(el);
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), action ? 6000 : 3500);
}

/** 아래에서 올라오는 창. build(close)가 내용을 만든다. */
export function sheet(title, build, { onclose, dismiss = true } = {}) {
  const box = h('dialog', { class: 'sheet', 'aria-label': title });
  let closed = false;
  // 브라우저의 close 신호는 한 박자 늦게 온다. 뒤 화면이 바로 바뀌도록 직접 정리한다.
  const finish = () => {
    if (closed) return;
    closed = true;
    const t = document.getElementById('toast');
    if (box.contains(t)) document.body.append(t);
    box.remove();
    onclose?.();
  };
  const close = () => { if (box.open) box.close(); finish(); };
  box.append(h('div', { class: 'sheet-body' }, h('h2', {}, title), build(close)));
  box.addEventListener('click', e => { if (dismiss && e.target === box) close(); });
  box.addEventListener('cancel', e => { if (!dismiss) e.preventDefault(); });
  box.addEventListener('close', finish);
  document.body.append(box);
  box.showModal();
  return close;
}

export function ask(title, text, yes, run) {
  sheet(title, close => [
    h('p', {}, text),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => close() }, '취소'),
      h('button', { class: 'btn danger', onclick: () => { close(); run(); } }, yes)),
  ]);
}

export const field = (label, input, hint) =>
  h('label', { class: 'field' }, h('span', {}, label), input, hint && h('small', {}, hint));

export function stepper(label, value, { min, max, step = 1, unit = '', onchange }) {
  let v = value;
  const out = h('output', {}, `${v}${unit}`);
  const move = d => { v = Math.min(max, Math.max(min, v + d)); out.textContent = `${v}${unit}`; onchange(v); };
  return h('div', { class: 'stepper', role: 'group', 'aria-label': label },
    h('span', {}, label),
    h('button', { type: 'button', 'aria-label': `${label} 줄이기`, onclick: () => move(-step) }, '−'), out,
    h('button', { type: 'button', 'aria-label': `${label} 늘리기`, onclick: () => move(step) }, '+'));
}

export const toggle = (label, on, onchange) =>
  h('label', { class: 'toggle' }, h('span', {}, label), h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: e => onchange(e.target.checked) }));

export const choices = (label, items, selected, onpick) =>
  h('div', { class: 'choices', role: 'group', 'aria-label': label }, items.map(it =>
    h('button', { type: 'button', 'aria-pressed': String(it.id === selected), onclick: e => {
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      onpick(it.id);
    } }, it.name)));
