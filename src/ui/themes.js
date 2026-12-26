// 테마: 누르면 앱 전체가 그 색으로 바뀌어 보이고, 사야 계속 쓸 수 있다.
import { h, icon, toast, head } from './dom.js';
import { THEMES, GROUPS, themeOf, colorsOf, paintTheme } from '../themes.js';
import { won } from '../game.js';
import * as S from '../store.js';

export function themesPage(app) {
  const { state } = app, now = themeOf(state.theme).id;
  let picked = app.trying ?? now;
  app.leave = () => { app.trying = null; paintTheme(state.theme); };
  const bar = h('div', { class: 'buybar' }), rows = new Map();
  const has = t => S.hasTheme(state, t.id);
  const pick = id => { picked = id; app.trying = id === now ? null : id; paintTheme(id); draw(); };
  const wear = t => { S.wearTheme(state, t.id); app.trying = null; app.save(); app.render(); };
  function draw() {
    for (const [id, el] of rows) el.setAttribute('aria-pressed', String(id === picked));
    const t = themeOf(picked), short = t.price - S.balance(state);
    bar.hidden = picked === now;
    if (bar.hidden) return;
    bar.replaceChildren(has(t) ? h('button', { class: 'btn primary', onclick: () => wear(t) }, '이 테마 쓰기')
      : short > 0 ? h('span', { class: 'short' }, h('b', {}, won(short)), ' 모자라')
        : h('button', { class: 'btn primary', onclick: () => { if (S.buyTheme(state, t.id)) { wear(t); toast(`${t.name} 테마를 샀어.`); } } }, `${won(t.price)}에 사기`));
  }
  const sample = t => { // 이 테마의 색으로 그린 작은 화면
    const c = colorsOf(t);
    return h('span', { class: 'theme-pic', 'aria-hidden': 'true', style: { background: c.bg } }, h('i', { style: { background: c.hero, color: c['on-hero'] } }, h('b', {}, '30')),
      h('i', { style: { background: c.surface } }), h('i', { style: { background: c.accent } }), h('i', { style: { background: c.gold } }));
  };
  const row = t => { const el = h('button', { class: 'line theme-line', onclick: () => pick(t.id) }, sample(t), h('span', { class: 'what' }, t.name), t.id === now ? icon('check', 20) : !has(t) && h('span', { class: 'value' }, won(t.price))); rows.set(t.id, el); return h('li', {}, el); };
  const shown = THEMES.filter(t => !t.old || has(t));
  const page = h('div', { class: 'page themes' }, head(app, '테마'),
    GROUPS.map(([id, name]) => { const list = shown.filter(t => t.group === id); return list.length > 0 && h('section', {}, name && h('h3', {}, name), h('ul', { class: 'lines' }, list.map(row))); }), bar);
  draw();
  return page;
}
