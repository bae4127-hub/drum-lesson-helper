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
  today: 'M5 7h14M5 12h14M5 17h8',
  metro: 'M9 3h6l4 18H5zM6 16h12M12 16l5-9',
  learn: 'M12 6.5C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20',
  play: 'M8 5l11 7-11 7z',
  playroom: 'M4 6h9l3 3h4M4 6v5h7M8 11v10M11 11v10M8 21h3',
  ask: 'M9 9.500a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 18h.01', turn: 'M4 12a8 4 0 1 0 8-4M9 5l3 3-3 3', tilt: 'M6 16a7 7 0 0 1 12 0M6 16l-1-4M6 16l4-1M18 16l1-4M18 16l-4-1',
  drums: 'M4 10c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5-3.6 3.5-8 3.5S4 12 4 10zM4 10v7c0 2 3.6 3.5 8 3.5s8-1.500 8-3.5v-7M3 3l7 5M21 3l-7 5',
  omuel: 'M4 10l1.500-5h13L20 10M5.500 12.500V20h13v-7.500M4 10c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M10 20v-4.500h4V20',
  stop: 'M7 7h10v10H7z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  menu: 'M4 7h16M4 12h16M4 17h16', grip: 'M5 9h14M5 15h14',
  more: 'M5.500 12h.01M12 12h.01M18.500 12h.01', mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  cart: 'M3 4h2.500l2.200 11h10.300l2-8H6.500M9.500 19.500h.01M16.500 19.500h.01', truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 18.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM17.500 18.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9M8 6l8 4', next: 'M9 5l7 7-7 7', phone: 'M8 3h8v18H8zM11 18h2', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500', back: 'M15 5l-7 7 7 7', up: 'M5 15l7-7 7 7', find: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.300 15.300L20 20',
  undo: 'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3', redo: 'M15 6l5 5-5 5M20 11H10a5 5 0 0 0 0 10h3', pen: 'M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3', erase: 'M9 6h11v12H9l-6-6zM12 9.500l5 5M17 9.500l-5 5', plus: 'M12 5v14M5 12h14',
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

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLOW = 'cubic-bezier(.4, 0, .3, 1)';
/** 화면을 바꾼다. 앞 화면이 서서히 사라지며 새 화면이 드러난다. 두 화면의 같은 부분은 깜박이지 않는다(plus-lighter).
    shift는 새 화면에서 스크롤이 달라진 만큼, 사라지는 화면을 제자리에 붙들어 둔다. */
export function swap(box, next, { ms = 340, shift = 0 } = {}) {
  const old = box.firstElementChild;
  if (old === next) return; // 보관함처럼 한 화면 안에서 이어지는 움직임
  for (const el of box.querySelectorAll(':scope > .leaving')) el.remove();
  if (!old || calm()) return box.replaceChildren(next);
  old.classList.add('leaving');
  old.inert = true;
  old.style.top = `${shift}px`;
  for (const el of [old, ...old.querySelectorAll('[id]')]) el.removeAttribute('id');
  box.prepend(next);
  const time = { duration: ms, easing: SLOW };
  next.classList.add('coming');
  next.animate([{ opacity: 0 }, { opacity: 1 }], time).finished.catch(() => {}).then(() => next.classList.remove('coming'));
  old.animate([{ opacity: 1 }, { opacity: 0 }], { ...time, fill: 'forwards' }).finished.catch(() => {}).then(() => old.remove());
}

/** 누른 자리에 옅은 빛이 남았다가 서서히 사라진다. 악기, 다이얼, 악보처럼 바로 반응해야 하는 곳은 뺀다. */
export function softTouch() {
  addEventListener('pointerdown', e => {
    const el = e.target.closest?.('button, a, label.line, summary');
    if (!el || el.disabled || calm() || el.closest('.gl, .wheel, .bars, [data-instant]')) return;
    const glow = a => `inset 0 0 0 100vmax color-mix(in srgb, currentColor ${a}%, transparent)`;
    el.animate([{ boxShadow: glow(0) }, { boxShadow: glow(13), offset: .16 }, { boxShadow: glow(0) }], { duration: 720, easing: 'ease-out' });
  }, { passive: true });
}

/** 아래에서 올라오는 창. build(close)가 내용을 만든다. */
export function sheet(title, build, { onclose, dismiss = true } = {}) {
  const box = h('dialog', { class: 'sheet', 'aria-label': title });
  let closed = false;
  // 브라우저의 close 신호는 한 박자 늦게 온다. 뒤 화면이 바로 바뀌도록 직접 정리한다.
  const finish = () => {
    if (closed) return;
    closed = true;
    for (const id of ['flash', 'toast']) { const el = document.getElementById(id); if (box.contains(el)) document.body.append(el); }
    if (!calm() && box.firstChild) { // 창은 바로 닫고, 보이던 모습만 남겨 서서히 내려 보낸다
      const ghost = h('div', { class: `${box.className} ghost`, 'aria-hidden': 'true' }), y = box.scrollTop;
      ghost.inert = true;
      ghost.append(...box.childNodes);
      for (const el of ghost.querySelectorAll('[id]')) el.removeAttribute('id');
      document.body.append(ghost);
      ghost.scrollTop = y;
      ghost.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 28px' }], { duration: 300, easing: SLOW, fill: 'forwards' }).finished.catch(() => {}).then(() => ghost.remove());
    }
    box.remove();
    onclose?.();
  };
  const close = () => { if (box.open) box.close(); finish(); };
  box.append(h('div', { class: 'sheet-body' }, h('h2', {}, title), h('button', { class: 'iconbtn shut', 'aria-label': '닫기', onclick: () => close() }, icon('close', 22)), build(close)));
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
    h('button', { class: 'btn danger', onclick: () => { close(); run(); } }, yes),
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

/** 얇은 줄로 나뉘는 한 줄. 누르면 다음 화면이 열린다. */
export const line = (label, value, onclick, { lead = null, cls = '' } = {}) =>
  h('button', { type: 'button', class: `line ${cls}`, onclick }, lead, h('span', { class: 'what' }, label), value !== null && value !== undefined && value !== '' && h('span', { class: 'value' }, value), icon('next', 18));

/** 한 줄에 하나씩 적는 칸. 한글을 조합하는 중에 누른 Enter는 넘기지 않는다. */
export function writeLine(placeholder, onadd, { maxlength = 60, label = placeholder } = {}) {
  const input = h('input', { placeholder, maxlength, 'aria-label': label, enterkeyhint: 'done', autocomplete: 'off', onkeydown: noIme });
  return h('form', { class: 'write', onsubmit: e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    onadd(text);
  } }, input);
}
export const noIme = e => { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault(); };

/** 숫자는 크게, 단위는 작게: 48시간 20분, 1,234,000원 */
export const figure = text => String(text).split(/([\d,.:]+)/).filter(Boolean).map(t => (/\d/.test(t) ? h('b', {}, t) : h('i', {}, t)));

/** 뒤로 가기와 제목이 있는 화면 위쪽 */
export const head = (app, title, ...tools) => h('header', { class: 'hero top' },
  h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back')), h('h1', {}, title), tools);
