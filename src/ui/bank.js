// 통장: 연습해서 번 돈이 쌓이는 모습, 다음 목표, 들어오고 나간 기록
import { h, s, line, sheet, head, figure } from './dom.js';
import { facts } from './drums.js';
import { product, fromPrice } from '../gear.js';
import * as S from '../store.js';
import { won, dayWage, hourlyWage, notesOf, WORK_MINUTES, WORK_HOURS, PAID_MINUTES } from '../game.js';
import { dayKey, shortDate } from '../time.js';

const SHOW = 60; // 한 번에 보여 주는 기록 수
const LOOK = {
  50000: { name: '5만원', top: '#f2c95c', edge: '#c9992b', ink: '#5a3d00' }, 10000: { name: '1만원', top: '#8fcb9b', edge: '#58966a', ink: '#0f4423' },
  5000: { name: '5천원', top: '#eda38c', edge: '#bd6e57', ink: '#5f2010' }, 1000: { name: '1천원', top: '#9dc0ea', edge: '#6489b8', ink: '#143a6b' },
};
const MAX_LAYERS = 22, LAYER = 3;

/** 앱에서만 쓰는 지폐 그림. 진짜 돈처럼 보이지 않게 숫자와 드럼만 그린다. */
function stack(value, n, x, floor) {
  const c = LOOK[value], layers = Math.min(n, MAX_LAYERS), y = floor - layers * LAYER;
  return s('g', { transform: `translate(${x} 0)` },
    n > 0 && [
      s('ellipse', { cx: 38, cy: floor + 1, rx: 42, ry: 5, class: 'shade' }),
      Array.from({ length: layers }, (_, i) => s('rect', { x: (i * 7) % 3 - 1, y: floor - (i + 1) * LAYER, width: 76, height: LAYER, rx: 0.8, fill: i % 2 ? c.edge : c.top, stroke: c.edge, 'stroke-width': 0.4 })),
      s('path', { d: `M0 ${y}L9 ${y - 24}H67L76 ${y}Z`, fill: c.top, stroke: c.edge }),
      s('path', { d: `M5 ${y - 3}L12 ${y - 21}H64L71 ${y - 3}Z`, fill: 'none', stroke: c.edge, 'stroke-width': 0.7 }),
      s('ellipse', { cx: 57, cy: y - 12, rx: 7.5, ry: 4.5, fill: '#fff', 'fill-opacity': 0.6, stroke: c.edge, 'stroke-width': 1.4 }),
      s('text', { x: 28, y: y - 7.5, class: 'worth', fill: c.ink }, c.name.replace('원', '')),
    ],
    s('text', { x: 38, y: floor + 20, class: 'sheets' }, n ? `${n.toLocaleString()}장` : ''));
}
function coins(kinds, x, floor) {
  let y = floor;
  return s('g', { transform: `translate(${x} 0)` }, kinds.flatMap(([value, n]) => Array.from({ length: n }, () => {
    y -= 3.4;
    const [top, edge] = value === 10 ? ['#dd9a6c', '#a4623a'] : ['#e3e7ee', '#8e97a8'], rx = value === 500 ? 15 : value === 100 ? 13.5 : 12;
    return [s('ellipse', { cx: 16, cy: y + 3, rx, ry: 4.6, fill: edge }), s('ellipse', { cx: 16, cy: y, rx, ry: 4.6, fill: top, stroke: edge, 'stroke-width': 0.6 })];
  })), kinds.some(([, n]) => n) && s('text', { x: 16, y: floor + 20, class: 'sheets' }, '동전'));
}
export function moneyPile(amount) {
  const n = notesOf(amount), floor = 112;
  const tall = Math.max(8, ...Object.keys(LOOK).map(v => Math.min(n[v], MAX_LAYERS))), top = floor - tall * LAYER - 28;
  return s('svg', { viewBox: `0 ${top} 372 ${138 - top}`, class: 'pile', role: 'img', 'aria-label': `모은 돈 ${won(amount)}` },
    Object.keys(LOOK).map(Number).sort((a, b) => b - a).map((v, i) => stack(v, n[v], 4 + i * 83, floor)), coins([500, 100, 50, 10].map(v => [v, n[v]]), 337, floor));
}

/** 모으고 있는 악기까지 얼마나 왔는가 */
function wishLine(app) {
  const p = product(app.state.wish), have = Math.max(0, S.balance(app.state));
  if (!p) return null;
  const price = fromPrice(p);
  return h('button', { class: 'saving', onclick: () => app.go('drums', { name: 'item', id: p.id }) },
    h('span', {}, h('b', {}, p.name), h('small', {}, have >= price ? won(price) : `${won(price - have)} 남음`)),
    h('progress', { max: price, value: Math.min(have, price), 'aria-label': `${p.name} 값 ${won(price)} 가운데 ${won(Math.min(have, price))}` }));
}

export function bankPage(app) {
  const { state } = app, have = S.balance(state), today = dayKey();
  const month = state.ledger.filter(e => dayKey(e.at ?? 0).slice(0, 7) === today.slice(0, 7));
  const sum = sign => month.reduce((n, e) => (Math.sign(e.amount) === sign ? n + Math.abs(e.amount) : n), 0);
  const days = new Map();
  for (const e of [...state.ledger].reverse().slice(0, SHOW)) { const d = dayKey(e.at ?? 0); days.set(d, [...(days.get(d) ?? []), e]); }
  return h('div', { class: 'page bank' }, head(app, '통장'),
    h('section', { class: 'stack' }, h('p', { class: 'figure huge money' }, figure(won(have))), have > 0 && moneyPile(have)),
    wishLine(app),
    state.ledger.length > 0 && facts([['이번 달 번 돈', won(sum(1))], ['이번 달 쓴 돈', won(sum(-1))]]),
    h('div', { class: 'lines' }, line('어떻게 계산해?', '', () => sheet('연습 일당', () => facts([
      ['하루치 일', `연습 ${WORK_MINUTES}분`], ['최저임금', `${won(hourlyWage(today))} × ${WORK_HOURS}시간`], ['일당', won(dayWage(today))], ['하루 최대', `연습 ${PAID_MINUTES}분까지`]])))),
    h('div', { class: 'ledger' }, [...days].map(([d, list]) => h('section', {}, h('h3', {}, shortDate(d)), h('ul', { class: 'lines' }, list.map(e =>
      h('li', { class: 'line' }, h('span', { class: 'what' }, e.note || '적립'), h('span', { class: e.amount < 0 ? 'value' : 'value in' }, `${e.amount < 0 ? '−' : '+'}${won(Math.abs(e.amount))}`))))))),
    state.ledger.length > SHOW && h('p', { class: 'sub' }, `최근 ${SHOW}개`));
}
