// 오무엘 택배사: 도착한 상자는 누르면 바로 뜯고, 오는 것은 지나온 길만 적는다. 언제 오는지는 어디에도 적지 않는다.
import { h, icon, toast, ask } from './dom.js';
import { go, bar, top, pic, title, table, unbox, hear, itemLine, paidTag, billTable } from './shop.js';
import { unboxPage } from './unbox.js';
import * as S from '../store.js';
import { won } from '../game.js';
import { product } from '../gear.js';
import { COURIER, orderName, waybill, trackOf, stageText, timeText, dayText } from '../shop.js';
import { packsOf, cartonOf } from '../packs.js';

// ── 상자 ──────────────────────────────────────────────
/** 그려 둔 여섯 상자의 실제 크기(m): 폭, 깊이, 높이. 뒤의 둘은 그림에서 상자의 위와 아래가 놓인 자리(0~1) */
const BOXES = { long: [.285, .48, .13, .2, .79], slip: [.435, .435, .126, .24, .75], flat: [.6, .6, .157, .25, .75], small: [.285, .245, .22, .12, .87], cube: [.476, .476, .365, .13, .87], big: [.68, .68, .6, .11, .89] };
/** 주문한 것이 담길 상자: 모양이 가장 가까운 그림과 실제 너비(대각선, m) */
function boxOf(order) {
  const packs = packsOf(order.items);
  if (!packs.length) return { id: 'small', wide: .37 };
  const { w, d, h: tall } = cartonOf(packs), far = ([a, b, c]) => Math.abs(Math.log(a / Math.min(w, d))) + Math.abs(Math.log(b / Math.max(w, d))) + Math.abs(Math.log(c / tall));
  return { id: Object.keys(BOXES).sort((a, b) => far(BOXES[a]) - far(BOXES[b]))[0], wide: Math.hypot(w, d) };
}
/** 함께 놓인 상자끼리는 실제 크기의 비율을 지킨다. 가장 큰 것이 자리를 채운다 */
const widest = orders => Math.max(...orders.map(o => boxOf(o).wide));
const scaleOf = (order, most) => { const { id, wide } = boxOf(order), k = Math.max(.5, wide / most) * 1.12; return { id, k, tall: (BOXES[id][4] - BOXES[id][3]) * k }; };
export const boxPic = (order, most = boxOf(order).wide) => { const { id, k, tall } = scaleOf(order, most); return h('span', { class: 'way-pic', style: { '--k': k, '--b': BOXES[id][4], '--tall': tall } }, h('img', { src: `img/shop/box-${id}.webp`, alt: '', width: 440, height: 440, draggable: 'false', decoding: 'async' })); };
/** 도착한 상자들. 누르면 바로 뜯는다. */
export const porch = (app, list, cls = '') => { const most = widest(list); return h('ul', { class: `way-porch ${cls}` }, list.map(o => h('li', {}, h('button', { 'aria-label': `${orderName(o)} 상자 열기`, onclick: () => unbox(app, o) }, boxPic(o, most), h('span', { class: 'name' }, orderName(o)))))); };

/** 지나온 길. 아직 가지 않은 곳은 적지 않는다. */
const trail = (t, { rest = false } = {}) => h('ol', { class: `way-trail${rest ? ' rest' : ''}` }, [...t.past].reverse().slice(rest ? 1 : 0).map(x => h('li', {}, h('b', {}, x.name), h('span', {}, x.place), x.at && h('time', {}, `${dayText(x.at)} ${timeText(x.at)}`))));
const whenOf = t => `${dayText(t.last.at)} ${timeText(t.last.at)}`;
const page = (...kids) => h('div', { class: 'page om way' }, kids);

let refresh = null;
/** 다음 소식이 있을 때 다시 그린다. 그때가 언제인지는 보여 주지 않는다. */
function wake(app, orders, at = orders.map(o => trackOf(o).next).filter(Boolean)) {
  clearTimeout(refresh);
  const { page } = app;
  if (at.length) refresh = setTimeout(() => { if (app.tab === 'omuel' && app.page === page && !document.querySelector('dialog[open]')) app.render(); }, Math.min(2 ** 31 - 1, Math.min(...at) - Date.now() + 500));
}

export function courierPage(app) {
  const { state } = app, open = [...S.openOrders(state)].reverse(), here = open.filter(o => trackOf(o).arrived), way = open.filter(o => !here.includes(o)), old = state.orders.filter(o => o.openedAt).sort((a, b) => b.openedAt - a.openedAt);
  wake(app, way);
  return page(bar(app, 'courier'),
    here.length > 0 && h('section', {}, title('도착', `${here.length}개`), porch(app, here, here.length === 1 ? 'one' : '')),
    way.map(o => { const t = trackOf(o); return h('section', { class: 'way-run' }, h('button', { class: 'now', onclick: () => go(app, 'order', { id: o.id }) }, h('span', { class: 'what' }, h('small', {}, orderName(o)), h('b', {}, t.last.name), h('span', {}, t.last.place), h('small', {}, whenOf(t))), boxPic(o)), t.past.length > 1 && trail(t, { rest: true }), h('p', { class: 'way-bill' }, `운송장 ${waybill(o)}`)); }),
    !open.length && h('p', { class: 'om-none way-none' }, '오는 택배 없음'),
    old.length > 0 && h('section', {}, title('받은 택배', `상품 ${old.reduce((n, o) => n + o.items.length, 0)}개`), h('ul', { class: 'way-shelf' }, old.flatMap(o => o.items.map(i => [o, i])).map(([o, i]) => h('li', {}, h('button', { onclick: () => go(app, 'order', { id: o.id }) }, pic(product(i.id), { finish: i.finish }), h('span', { class: 'name' }, product(i.id)?.name ?? '앱 색'), h('small', {}, dayText(o.openedAt))))))));
}

/** 주문 하나: 결제한 자리이자 배송을 보는 자리. 방금 산 것은 여기서 되돌린다. */
export function orderPage(app) {
  const { state } = app, o = state.orders.find(x => x.id === app.page.id);
  if (!o) return courierPage(app);
  const t = trackOf(o), live = !o.canceledAt && !o.openedAt, undo = S.canUndo(o), state_ = o.canceledAt ? '취소' : o.openedAt ? '받음' : stageText(o);
  if (live && t.arrived && !o.told) { o.told = true; app.save(); }
  wake(app, live ? [o] : [], [live && t.next, undo && o.at + S.UNDO_MINUTES * 60000].filter(Boolean));
  return page(top(app, '주문'),
    h('section', { class: 'way-now' }, !o.canceledAt && boxPic(o), h('h2', {}, state_), h('p', {}, o.canceledAt ? dayText(o.canceledAt) : o.openedAt ? dayText(o.openedAt) : t.arrived ? t.last.place : `${t.last.place} · ${whenOf(t)}`),
      (live && t.arrived || undo) && h('div', { class: 'acts' }, live && t.arrived && h('button', { class: 'btn primary', onclick: () => unbox(app, o) }, '상자 열기'),
        undo && h('button', { class: 'btn', onclick: () => { if (!S.undoOrder(state, o.id)) return toast('되돌리기 불가'); app.save(); app.back(); toast(`${won(o.total)} 환불`); } }, icon('undo', 18), '구매 되돌리기'))),
    h('ul', { class: 'om-items' }, o.items.map(i => h('li', {}, h('button', { disabled: !product(i.id), onclick: () => go(app, 'item', { id: i.id }) }, itemLine(i, !o.demo && paidTag(i)))))),
    !o.canceledAt && h('section', {}, title('배송'), trail(t)),
    h('section', {}, title('결제'), table([...(o.demo ? [['결제 금액', '예시']] : billTable(o.items, o.fee, o.total)), ['주문', dayText(o.at)], !o.canceledAt && !t.canCancel && ['운송장', `${COURIER} ${waybill(o)}`], ['배송 요청', o.request]], 'bill')),
    live && t.canCancel && !undo && h('button', { class: 'btn quiet danger', onclick: () => ask('주문 취소', `${won(o.total)} 환불`, '주문 취소', () => { const ok = S.cancelOrder(state, o.id); app.save(); app.render(); if (!ok) toast('집화 뒤라 취소 불가'); }) }, '주문 취소'));
}

function openPage(app) {
  const o = S.arrivedOrders(app.state).find(x => x.id === app.page.id);
  return o ? unboxPage(app, o, hear) : orderPage(app);
}
export const COURIER_PAGES = { courier: courierPage, order: orderPage, unbox: openPage };
