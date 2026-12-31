// 돌려서 고르는 숫자. 가운데 숫자를 누르면 직접 적을 수 있다.
import { h, calm, noIme } from './dom.js';

const ROW = 68;
/** 눈금에 없는 값도 제자리에 끼워 넣는다. */
export const notches = (values, value) => [...new Set([...values, value])].sort((a, b) => a - b);

export function wheel(label, { values, value, max, unit }) {
  let list = [], at = value;
  const rows = h('div', { class: 'metro-rows', role: 'spinbutton', tabindex: 0, 'aria-label': label });
  const input = h('input', { class: 'metro-typed', inputmode: 'numeric', enterkeyhint: 'done', autocomplete: 'off', maxlength: String(max).length, 'aria-label': `${label} 입력`, hidden: true });
  const el = h('div', { class: 'metro-wheel' }, rows, input, h('span', { class: 'metro-unit', 'aria-hidden': 'true' }, unit));
  const say = () => { rows.setAttribute('aria-valuenow', at); rows.setAttribute('aria-valuetext', `${at}${unit}`); };
  /** 가운데에서 멀수록 작고 옅게 */
  const shape = () => { const y = rows.scrollTop / ROW; [...rows.children].forEach((b, i) => { const far = Math.min(2, Math.abs(i - y)); b.style.transform = `scale(${1 - .5 * Math.min(1, far)})`; b.style.opacity = 1 - .62 * Math.min(1, far) - .38 * Math.max(0, far - 1); }); };
  function place(v, soft = false) { rows.scrollTo({ top: list.indexOf(v) * ROW, behavior: soft && !calm() ? 'smooth' : 'instant' }); shape(); }
  function fill(v) {
    at = v; list = notches(values, v); say();
    rows.replaceChildren(...list.map(n => h('span', { onclick: () => (n === at ? type() : place(n, true)) }, n)));
    place(v);
  }
  function type() { input.hidden = false; el.dataset.typing = ''; input.value = at; input.focus(); input.select(); }
  function typed() {
    if (input.hidden) return;
    const n = Number(input.value.replace(/\D/g, ''));
    input.hidden = true; delete el.dataset.typing;
    fill(n ? Math.min(max, n) : at);
  }
  rows.addEventListener('scroll', () => { shape(); const v = list[Math.round(rows.scrollTop / ROW)]; if (v !== undefined && v !== at) { at = v; say(); } });
  rows.addEventListener('keydown', e => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); place(list[Math.min(list.length - 1, Math.max(0, list.indexOf(at) + d))]); }
    else if (e.key === 'Enter' || /^\d$/.test(e.key)) { type(); if (e.key === 'Enter') e.preventDefault(); }
  });
  input.addEventListener('blur', typed);
  input.addEventListener('keydown', e => { noIme(e); if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); typed(); rows.focus(); } });
  return { el, show: () => fill(at), get value() { typed(); return at; } };
}
