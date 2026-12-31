// 오무엘 금융: 잔액 카드와 정산 대기, 이번 주에 번 돈, 시급, 저축 목표, 한 달의 기록
import { h, s, icon, figure, calm } from './dom.js';
import { go, bar, pic, title, tag, table } from './shop.js';
import { product } from '../gear.js';
import * as S from '../store.js';
import { won, payFor, HOURLY } from '../game.js';
import { priceOf } from '../shelf.js';
import { themeOf } from '../themes.js';
import { timeText } from '../shop.js';
import { dayKey, addDays, spell, fullDate, weekday, WEEKDAYS } from '../time.js';
import { monthsOf, monthOf, weekOf, mondayFor, firstWeek, secondsFor } from '../ledger.js';

const fade = el => { if (!calm()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); };
/** 잔액이 늘어난 뒤 처음 보일 때는 앞의 숫자에서부터 올라간다 */
let last = null;
function climb(el, have) {
  const from = last; last = have;
  el.replaceChildren(...figure(won(have)));
  if (from === null || from >= have || calm()) return;
  const t0 = performance.now(), step = now => { const k = Math.min(1, Math.max(0, (now - t0) / 900)); el.replaceChildren(...figure(won(Math.round(have - (have - from) * (1 - k) ** 4)))); if (k < 1 && have === last) requestAnimationFrame(step); };
  step(t0); requestAnimationFrame(step);
}
/** 심벌을 깎은 홈 */
const groove = () => s('svg', { viewBox: '0 0 340 214', preserveAspectRatio: 'xMaxYMid slice', class: 'om-groove', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => s('circle', { cx: 292, cy: 40, r: 16 + i * 9.5 })));

/** 잔액 카드. 악기점에서는 낮게, 금융에서는 카드 크기로. 정산하지 않은 연습은 기다리는 돈으로 보이고, 누르면 정산한다. */
export function wallet(app, { full = false } = {}) {
  const wait = h('div', { class: 'om-wait' }), sum = h('b'), time = h('small'), have = h('span', { class: 'figure' });
  const face = [groove(), h('span', { class: 'name' }, '오무엘 금융'), have];
  climb(have, S.balance(app.state));
  wait.append(h('span', {}, '정산 대기 ', time), sum, h('button', { onclick: () => app.practice.settle() }, '정산'));
  const el = h('section', { class: `om-money${full ? ' full' : ''}`, 'aria-label': '잔액' }, full ? h('div', { class: 'om-card' }, face) : h('button', { class: 'om-card', onclick: () => app.go('omuel', { name: 'bank' }) }, face), wait);
  const draw = () => { const sec = app.practice.total; wait.hidden = sec < 1; sum.textContent = won(payFor(sec)); time.textContent = spell(sec); };
  draw();
  return { el, draw };
}

/** 월요일부터 이레. 막대를 누르면 그날의 돈이 위에 적힌다. */
function weekChart(app) {
  const { state } = app, at = app.page, this_ = mondayFor(dayKey()), first = firstWeek(state), el = h('section', { class: 'bank-week' });
  at.week ??= this_;
  const span = monday => { const [a, b] = [monday, addDays(monday, 6)].map(d => d.split('-').map(Number)); return `${a[1]}월 ${a[2]}일–${b[1] === a[1] ? '' : `${b[1]}월 `}${b[2]}일`; };
  let picked = null;
  // 연습 중에는 1초마다 다시 적는다. 누르던 단추가 사라지지 않게 틀은 두고 속만 바꾼다.
  const step = (n, name) => h('button', { class: 'iconbtn', 'aria-label': name, onclick: () => { at.week = addDays(at.week, n * 7); picked = null; draw(); fade(el); } }, icon(n < 0 ? 'back' : 'next', 20)), old = step(-1, '지난주'), next = step(1, '다음 주');
  const name = h('h2'), sum = h('p', { class: 'figure' }), note = h('p', { class: 'om-note' }), key = h('p', { class: 'key' }), days = WEEKDAYS.map((_, i) => h('button', { onclick: () => { picked = picked === i ? null : i; draw(); } }));
  el.append(h('div', { class: 'top' }, name, old, next), sum, note, h('div', { class: 'bank-bars', role: 'group', 'aria-label': '하루마다 번 돈' }, days), key);
  function draw() {
    const week = weekOf(state, at.week, at.week === this_ ? app.practice.elapsed : 0), top = Math.max(1, ...week.days.map(d => d.got + d.wait)), one = picked === null ? null : week.days[picked];
    const seconds = S.runsOf(state).reduce((n, r) => (one ? r.day === one.day : r.day >= at.week && r.day <= addDays(at.week, 6)) ? n + r.seconds : n, 0);
    const now = one ? one.got + one.wait : week.got + week.wait;
    name.textContent = one ? fullDate(one.day) : at.week === this_ ? '이번 주' : span(at.week);
    old.disabled = at.week <= first; next.disabled = at.week >= this_;
    sum.replaceChildren(...figure(won(now))); note.textContent = seconds >= 1 ? `연습 ${spell(seconds)}` : now ? '연습 외 입금' : '연습 기록 없음';
    week.days.forEach((d, i) => {
      const b = days[i], label = WEEKDAYS[weekday(d.day)], kids = [d.wait > 0 && h('i', { class: 'wait', style: { height: `${d.wait / top * 100}%` } }), d.got > 0 && h('i', { style: { height: `${d.got / top * 100}%` } })].filter(Boolean);
      b.className = d.day === dayKey() ? 'today' : ''; b.disabled = d.day > dayKey(); b.setAttribute('aria-pressed', String(picked === i)); b.setAttribute('aria-label', `${label}요일 ${won(d.got + d.wait)}`);
      b.replaceChildren(h('span', { class: 'bar' }, kids), h('small', {}, label));
    });
    key.hidden = !week.wait; key.replaceChildren(h('span', {}, '받은 돈 ', won(week.got)), h('span', { class: 'wait' }, '정산 대기 ', won(week.wait)));
  }
  draw();
  return { el, draw };
}

/** 사려고 모으는 악기 하나. 남은 돈은 연습 시간으로도 적는다. */
function goal(app) {
  const p = product(app.state.wish), have = Math.max(0, S.balance(app.state));
  if (!p) return null;
  const price = priceOf(p).price, left = price - have;
  return h('section', {}, title('저축 목표'), h('button', { class: 'bank-goal', onclick: () => go(app, 'item', { id: p.id }) }, pic(p),
    h('span', { class: 'what' }, h('small', {}, p.brand), h('b', {}, p.name), tag(priceOf(p))),
    h('span', { class: 'meter', role: 'progressbar', 'aria-label': '모은 돈', 'aria-valuemin': 0, 'aria-valuemax': price, 'aria-valuenow': Math.min(have, price) }, h('i', { style: { width: `${Math.min(1, have / price) * 100}%` } })),
    h('span', { class: 'left' }, left > 0 ? [h('span', {}, h('small', {}, '남은 돈'), h('b', {}, won(left))), h('span', {}, h('small', {}, '연습'), h('b', {}, spell(secondsFor(left, HOURLY) + 59)))] : [h('span', {}, h('small', {}, '구매 뒤 잔액'), h('b', {}, won(-left)))])));
}

const WAYS = [[null, '전체'], ['in', '입금'], ['out', '출금']], SIGN = { work: 'metro', task: 'check', gift: 'box', shed: 'gear', firm: 'drums', etc: 'pen' };
/** 기록 앞의 그림: 산 것은 그 물건, 테마는 그 색, 나머지는 뜻 그림 */
function face(state, e) {
  const order = e.order && state.orders.find(o => o.id === e.order), p = order && product(order.items[0].id);
  if (p) return pic(p, { finish: order.items[0].finish });
  if (e.kind === 'theme') return h('span', { class: 'om-sign', style: { background: themeOf(e.id.slice(6))?.light?.hero } });
  return h('span', { class: 'om-sign' }, icon(SIGN[e.kind] ?? 'cart', 20));
}
function ledger(app) {
  if (!app.state.ledger.length) return null;
  const { state } = app, at = app.page, months = monthsOf(state), el = h('section', { class: 'bank-ledger' });
  if (!months.includes(at.month)) at.month = months[0];
  const name = m => { const [y, n] = m.split('-').map(Number); return y === new Date().getFullYear() ? `${n}월` : `${y}년 ${n}월`; };
  function draw() {
    const i = months.indexOf(at.month), { came, went, days } = monthOf(state, at.month, at.way), step = (n, label) => h('button', { class: 'iconbtn', 'aria-label': label, disabled: !months[i + n], onclick: () => { at.month = months[i + n]; at.open = null; draw(); fade(el); } }, icon(n > 0 ? 'back' : 'next', 20));
    const row = e => {
      const open = at.open === e.id, order = e.order && state.orders.find(o => o.id === e.order);
      return h('li', { class: open ? 'open' : '' }, h('button', { 'aria-expanded': String(open), 'data-id': e.id, onclick: () => { at.open = open ? null : e.id; draw(); el.querySelector(`[data-id="${CSS.escape(e.id)}"]`)?.focus({ preventScroll: true }); } }, face(state, e), h('span', { class: 'what' }, h('b', {}, e.title), e.sub && h('small', {}, e.sub)),
        h('span', { class: `sum${e.amount > 0 ? ' in' : ''}` }, `${e.amount < 0 ? '−' : '+'}${won(Math.abs(e.amount))}`)),
      open && h('div', { class: 'more' }, table([['시각', timeText(e.at ?? 0)], ['잔액', won(e.left)]], 'bill'), order && h('button', { class: 'btn', onclick: () => go(app, 'order', { id: order.id }) }, '주문 내역')));
    };
    el.replaceChildren(h('div', { class: 'top' }, h('h2', {}, name(at.month)), step(1, '지난달'), step(-1, '다음 달')),
      h('dl', { class: 'sums' }, h('div', {}, h('dt', {}, '입금'), h('dd', {}, won(came))), h('div', {}, h('dt', {}, '출금'), h('dd', {}, won(went)))),
      came && went ? h('div', { class: 'om-chips', role: 'group', 'aria-label': '거르기' }, WAYS.map(([id, label]) => h('button', { 'aria-pressed': String((at.way ?? null) === id), onclick: () => { at.way = id; draw(); } }, label))) : '',
      ...(days.length ? days.map(([day, list]) => h('div', {}, h('h3', {}, fullDate(day)), h('ul', {}, list.map(row)))) : [h('p', { class: 'om-none' }, '거래 없음')]));
  }
  draw();
  return el;
}

export function bankPage(app) {
  const card = wallet(app, { full: true }), week = weekChart(app), going = app.practice.running;
  app.live = { tick() { card.draw(); week.draw(); } };
  return h('div', { class: 'page om bank' }, bar(app, 'bank'), card.el, week.el,
    h('section', {}, title('시급', going ? '연습 중' : null), h('dl', { class: 'bank-wage' }, [['1초', `${(HOURLY / 3600).toFixed(1)}원`], ['10분', won(payFor(600))], ['1시간', won(HOURLY)]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))),
    goal(app), ledger(app));
}
