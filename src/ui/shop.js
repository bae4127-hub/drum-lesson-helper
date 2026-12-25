// 악기점: 종류 → 상품 → 장바구니 → 결제 → 배송 조회 → 상자 열기
import { h, s, icon, toast, sheet, field, ask, line, head, figure } from './dom.js';
import { facts } from './drums.js';
import { productStage } from './stage.js';
import { unlock, stroke } from '../audio.js';
import * as S from '../store.js';
import { won } from '../game.js';
import { PRODUCTS, KINDS, PART_OF, product, kindName, isDrum, inches, sizesOf, headsFor, firstChoice, priceOf, fromPrice, shopPhoto, specOf, toneOf } from '../gear.js';
import { STORE, COURIER, REQUESTS, STAGE_NAMES, orderName, waybill, trackOf, etaText, promise, timeText, dayText } from '../shop.js';

const go = (app, name, more) => app.go('drums', { name, ...more });
const photo = (i, cls = 'shot') => { const p = product(i.id); return p ? h('img', { src: shopPhoto(p, i.finish), alt: '', class: cls, loading: 'lazy' }) : icon('box', 26); };
const nameOf = i => { const p = product(i.id), more = p && [i.size && `${i.size}″`, p.finishes?.find(x => x.id === i.finish)?.name, product(i.head)?.name].filter(Boolean).join(' · '); return p ? [h('small', {}, p.brand), h('span', {}, p.name), more && h('small', {}, more)] : h('span', {}, '앱 색'); };

/** 헤드의 소리는 그 크기의 북에 끼워서 들려준다. */
function hear(p, headId) {
  const part = p.kind === 'head' ? (p.sizes[22] ? 'kick' : p.sizes[12] ? 'tom1' : 'snare') : PART_OF[p.kind];
  return unlock().then(() => stroke({ part, art: 'tap', force: 1, tone: p.kind === 'head' ? toneOf({}, p) : toneOf(p, product(headId)) })).catch(() => toast('소리를 불러오지 못했어. 인터넷을 확인하고 다시 눌러 줘.'));
}
const tools = app => {
  const n = app.state.cart.length;
  return [h('button', { class: 'iconbtn', 'aria-label': '주문한 것', onclick: () => go(app, 'orders') }, icon('truck', 23)),
    h('button', { class: 'iconbtn cartbtn', 'aria-label': `장바구니${n ? ` ${n}개` : ''}`, onclick: () => go(app, 'cart') }, icon('cart', 23), n > 0 && h('i', { class: 'dot' }, String(n)))];
};

// ── 종류와 상품 목록 ──────────────────────────────────
export function shopPage(app) {
  return h('div', { class: 'page shop' }, head(app, '악기점', tools(app)), parcelLines(app),
    h('ul', { class: 'goods three' }, KINDS.map(k => {
      const list = PRODUCTS.filter(p => p.kind === k.id);
      return h('li', {}, h('button', { onclick: () => go(app, 'goods', { id: k.id }) }, h('span', { class: 'pic' }, photo({ id: list[Math.min(list.length - 1, 1)].id }, '')), h('span', {}, k.name), h('small', {}, `${list.length}`)));
    })));
}

const SORTS = { low: ['낮은 가격순', (a, b) => fromPrice(a) - fromPrice(b)], high: ['높은 가격순', (a, b) => fromPrice(b) - fromPrice(a)], brand: ['브랜드순', (a, b) => a.brand.localeCompare(b.brand) || fromPrice(a) - fromPrice(b)] };
let sort = 'low';
export function goodsPage(app) {
  const kind = KINDS.some(k => k.id === app.page.id) ? app.page.id : 'snare', list = PRODUCTS.filter(p => p.kind === kind).sort(SORTS[sort][1]);
  const by = h('select', { 'aria-label': '정렬', class: 'sort', onchange: e => { sort = e.target.value; app.render(); } }, Object.entries(SORTS).map(([id, [name]]) => h('option', { value: id }, name)));
  by.value = sort;
  return h('div', { class: 'page shop' }, head(app, kindName(kind), tools(app)),
    h('div', { class: 'sorting' }, h('span', { class: 'sub' }, `${list.length}개`), by),
    h('ul', { class: 'goods' }, list.map(p => h('li', {}, h('button', { onclick: () => go(app, 'item', { id: p.id }) },
      h('span', { class: 'pic' }, photo({ id: p.id }, '')), h('small', {}, p.brand), h('span', {}, p.name), h('small', {}, p.size ?? sizesOf(p).map(n => `${n}″`).join(' ')),
      h('span', { class: 'cost' }, `${won(fromPrice(p))}${p.sizes && new Set(Object.values(p.sizes)).size > 1 ? '부터' : ''}`))))));
}

// ── 상품 하나 ─────────────────────────────────────────
const picks = new Map(); // 고르던 색과 헤드는 화면을 다시 그려도 남는다
export function itemPage(app) {
  const { state } = app, p = product(app.page.id);
  if (!p) return shopPage(app);
  const pick = picks.get(p.id) ?? picks.set(p.id, firstChoice(p)).get(p.id), heads = headsFor(p);
  const view = productStage(p, { ...pick, head: product(pick.head) }), still = h('img', { alt: '' });
  const price = h('p', { class: 'figure price' }), body = h('div', { class: 'lines' }), spec = h('div'), bar = h('div', { class: 'buybar' });
  const owned = S.ownedCount(state, p.id), coming = S.comingOrder(state, p.id), when = promise([p.id]);
  const change = patch => { Object.assign(pick, patch); view?.show({ ...pick, head: product(pick.head) }); draw(); };
  const headSheet = () => sheet('헤드', close => {
    const row = (id, name, sound, cost, img) => h('button', { class: 'line gearline', 'aria-pressed': String(pick.head === id), onclick: () => { change({ head: id }); close(); hear(p, id); } }, img, h('span', { class: 'what' }, name, sound && h('small', {}, sound)), h('span', { class: 'value' }, cost), pick.head === id && icon('check', 20));
    return h('div', { class: 'lines' }, row(null, '기본 헤드', '', '', null), heads.map(x => row(x.id, `${x.brand} ${x.name}`, x.sound, `+${won(x.sizes[inches(p)])}`, photo({ id: x.id }))));
  });
  const swatches = p.finishes?.length > 1 && h('div', { class: 'swatches', role: 'group', 'aria-label': '색' }, p.finishes.map(x => h('button', { 'aria-label': x.name, 'data-id': x.id, onclick: () => change({ finish: x.id }) }, h('i', { style: { background: x.color } }))));
  const sizes = p.sizes && h('div', { class: 'choices', role: 'group', 'aria-label': '크기' }, sizesOf(p).map(n => h('button', { 'data-id': n, onclick: () => change({ size: n }) }, `${n}″`)));
  function draw() {
    const cost = priceOf(pick), have = S.balance(state), { total } = S.bill([pick]), short = total - have, inCart = S.inCart(state, pick);
    price.replaceChildren(...figure(won(cost)));
    still.src = shopPhoto(p, pick.finish);
    for (const b of swatches ? swatches.children : []) b.setAttribute('aria-pressed', String(b.dataset.id === pick.finish));
    for (const b of sizes ? sizes.children : []) b.setAttribute('aria-pressed', String(Number(b.dataset.id) === pick.size));
    body.replaceChildren(...[heads.length > 0 && line('헤드', product(pick.head)?.name ?? '기본 헤드', headSheet),
      h('button', { class: 'line', onclick: () => hear(p, pick.head) }, h('span', { class: 'what' }, '소리 듣기'), icon('play', 18)),
      coming ? line('주문한 것', etaText(coming), () => go(app, 'order', { id: coming.id })) : owned > 0 && h('div', { class: 'line' }, h('span', { class: 'what' }, '가지고 있는 것'), h('span', { class: 'value' }, `${owned}개`))].filter(Boolean));
    spec.replaceChildren(facts([['도착', `${when.day}`], ['배송비', total > cost ? won(total - cost) : '무료'], ...specOf(p, pick)]));
    bar.replaceChildren(...(short > 0
      ? [h('span', { class: 'short' }, h('b', {}, won(short)), ' 모자라'), h('button', { class: 'btn', 'aria-pressed': String(state.wish === p.id), onclick: () => { state.wish = state.wish === p.id ? null : p.id; app.save(); draw(); } }, state.wish === p.id ? '모으는 중' : '모으기')]
      : [h('button', { class: 'btn', onclick: () => { if (inCart) return go(app, 'cart'); S.addToCart(state, pick); app.save(); app.render(); } }, inCart ? '장바구니 보기' : '담기'), h('button', { class: 'btn primary', onclick: () => { S.addToCart(state, pick); app.save(); go(app, 'cart'); } }, '구매')]));
  }
  draw();
  return h('div', { class: 'page shop' }, head(app, kindName(p.kind), tools(app)),
    h('div', { class: 'display' }, view?.el ?? still),
    h('div', { class: 'product' }, h('small', {}, p.brand), h('h2', {}, p.name), price), swatches, sizes, body, spec,
    h('a', { class: 'btn quiet', href: p.url, target: '_blank', rel: 'noopener noreferrer' }, `${p.brand} 제품 정보`), bar);
}

// ── 장바구니와 결제 ───────────────────────────────────
export function cartPage(app) {
  const { state } = app, { items, sum, fee, total } = S.bill(state.cart), have = S.balance(state);
  if (!items.length) return h('div', { class: 'page shop' }, head(app, '장바구니'), h('h2', { class: 'ask' }, '아직 담은 게 없어.'), h('button', { class: 'btn', onclick: () => go(app, 'shop') }, '악기점 가기'));
  const request = h('select', {}, REQUESTS.map(r => h('option', {}, r))), when = promise(items.map(i => i.id));
  return h('div', { class: 'page shop' }, head(app, '장바구니'),
    h('ul', { class: 'lines' }, items.map(i => h('li', { class: 'line gearline' }, photo(i), h('span', { class: 'what' }, nameOf(i)), h('span', { class: 'value' }, won(i.price)),
      h('button', { class: 'iconbtn', 'aria-label': `${product(i.id).name} 빼기`, onclick: () => { S.dropFromCart(state, i); app.save(); app.render(); } }, icon('close', 18))))),
    field('배송 요청', request),
    h('dl', { class: 'facts' }, [['도착', when.day], ['상품', won(sum)], ['배송비', fee ? won(fee) : '무료'], ['결제 금액', won(total), 'total'], [have >= total ? '결제하고 남는 돈' : '모자라는 돈', won(Math.abs(have - total))]].map(([k, v, cls]) => h('div', { class: cls }, h('dt', {}, k), h('dd', {}, v)))),
    have >= total && h('div', { class: 'buybar' }, h('button', { class: 'btn primary', onclick: e => {
      e.currentTarget.disabled = true;
      const order = S.placeOrder(state, items, request.value);
      if (!order) return toast('결제하지 못했어. 통장을 확인해 줘.');
      app.save();
      app.go('drums', { name: 'orders' }); go(app, 'order', { id: order.id });
    } }, `${won(total)} 결제`)));
}

// ── 주문과 배송 ───────────────────────────────────────
const statusOf = o => (o.canceledAt ? '취소' : o.openedAt ? '받음' : trackOf(o).arrived ? '도착' : trackOf(o).last.name);
export function ordersPage(app) {
  const all = [...app.state.orders].reverse();
  return h('div', { class: 'page shop' }, head(app, '주문한 것'),
    all.length ? h('ul', { class: 'lines' }, all.map(o => h('li', {}, line([h('small', {}, dayText(o.at)), h('span', {}, orderName(o))], statusOf(o), () => go(app, 'order', { id: o.id }), { lead: photo(o.items[0]), cls: 'gearline' }))))
      : h('h2', { class: 'ask' }, '아직 주문한 게 없어.'));
}

let refresh = null;
export function orderPage(app) {
  const { state } = app, o = state.orders.find(x => x.id === app.page.id);
  if (!o) return ordersPage(app);
  const t = trackOf(o), live = !o.canceledAt && !o.openedAt;
  clearTimeout(refresh);
  if (live && t.next) refresh = setTimeout(() => { if (app.tab === 'drums' && app.page?.id === o.id && !document.querySelector('dialog[open]')) app.render(); }, Math.min(2 ** 31 - 1, t.next - Date.now() + 500));
  return h('div', { class: 'page shop' }, head(app, STORE),
    h('section', { class: 'stack' }, h('h2', { class: 'ask' }, o.canceledAt ? '취소한 주문' : t.arrived ? `${dayText(t.arrive)} 도착` : etaText(o)),
      !o.canceledAt && h('ol', { class: 'track', style: { '--at': t.stage / (STAGE_NAMES.length - 1) } }, STAGE_NAMES.map((name, i) => h('li', { class: i <= t.stage ? 'on' : '', 'aria-current': i === t.stage ? 'step' : null }, i === t.stage && h('i', {}, icon(i === 4 ? 'box' : 'truck', 18)), h('span', {}, name)))),
      live && t.arrived && h('button', { class: 'btn primary', onclick: () => unbox(app, o) }, '상자 열기')),
    h('ul', { class: 'lines' }, o.items.map(i => h('li', { class: 'line gearline' }, photo(i), h('span', { class: 'what' }, nameOf(i)), h('span', { class: 'value' }, won(i.price))))),
    facts([[o.canceledAt ? '돌려받은 돈' : '결제한 돈', won(o.total)], !o.canceledAt && ['운송장', !t.canCancel && `${COURIER} ${waybill(o)}`], ['배송 요청', o.request]]),
    !o.canceledAt && h('ol', { class: 'trail' }, [...t.past].reverse().map(x => h('li', {}, h('time', {}, dayText(x.at), h('br'), timeText(x.at)), h('div', {}, h('b', {}, x.name), h('span', {}, x.place))))),
    live && t.canCancel && h('button', { class: 'btn quiet danger', onclick: () => ask('주문을 취소할까?', `${won(o.total)}이 통장으로 돌아와.`, '주문 취소', () => {
      const ok = S.cancelOrder(state, o.id);
      app.save(); app.render();
      if (!ok) toast('벌써 택배로 보내서 취소할 수 없어.');
    }) }, '주문 취소'));
}

/** 오고 있는 택배 */
export function parcelLines(app) {
  const list = S.openOrders(app.state);
  return list.length > 0 && h('div', { class: 'lines' }, list.map(o => {
    const { arrived } = trackOf(o);
    return line([h('small', {}, arrived ? '도착했어' : etaText(o)), h('span', {}, orderName(o))], arrived ? '열기' : '', () => (arrived ? unbox(app, o) : go(app, 'order', { id: o.id })), { lead: icon(arrived ? 'box' : 'truck', 24), cls: 'gearline' });
  }));
}

// ── 상자 열기 ─────────────────────────────────────────
function carton(app, o) {
  const bars = Array.from(waybill(o).replaceAll('-', '')).flatMap((c, i) => [Number(c) % 3 + 1, (Number(c) + i) % 2 + 1]);
  let x = 0;
  const back = s('svg', { viewBox: '0 0 300 250' }, s('ellipse', { cx: 150, cy: 236, rx: 132, ry: 11, class: 'shade' }), s('path', { d: 'M28 108L62 66H238L272 108Z', fill: '#5d3f22' }), s('path', { d: 'M62 66H238V100H62Z', fill: '#a97b4b' }), s('path', { d: 'M28 108L62 66V108Z', fill: '#8f6539' }), s('path', { d: 'M272 108L238 66V108Z', fill: '#8f6539' }));
  const front = s('svg', { viewBox: '0 0 300 250' },
    s('defs', {}, s('linearGradient', { id: 'card', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#d1a26c' }), s('stop', { offset: 1, 'stop-color': '#b58450' }))),
    s('path', { d: 'M28 108H272V234H28Z', fill: 'url(#card)', stroke: '#8a6034' }),
    Array.from({ length: 12 }, (_, i) => s('path', { d: `M28 ${118 + i * 10}H272`, stroke: '#8a6034', 'stroke-opacity': 0.1 })),
    s('path', { d: 'M138 108H162V140H138Z', fill: '#efe3c4', 'fill-opacity': 0.75, class: 'tape' }),
    s('g', { class: 'label', transform: 'translate(168 146)' }, s('rect', { width: 92, height: 74, rx: 2, fill: '#fdfdfb' }), s('rect', { width: 92, height: 13, rx: 2, fill: '#2338c8' }), s('text', { x: 6, y: 10, fill: '#fff', 'font-size': 8.5, 'font-weight': 700 }, COURIER),
      s('text', { x: 6, y: 25, 'font-size': 8, fill: '#222' }, `${(app.state.settings.name || '내').slice(0, 6)} 연습실`), s('text', { x: 6, y: 36, 'font-size': 6.5, fill: '#444' }, o.request),
      bars.map((w, i) => { const at = x; x += w; return i % 2 ? null : s('rect', { x: 6 + at * 1.5, y: 42, width: w * 1.5, height: 18, fill: '#1a1a1a' }); }), s('text', { x: 6, y: 69, 'font-size': 6.5, fill: '#222' }, waybill(o))),
    s('g', { fill: 'none', stroke: '#7a5229', 'stroke-width': 2, transform: 'translate(44 192)' }, s('path', { d: 'M4 0h14l-2 12a5 5 0 0 1-10 0zM11 17v10M5 27h12' }), s('path', { d: 'M38 28V6M31 12l7-8 7 8M54 28V6M47 12l7-8 7 8' })),
    s('path', { d: 'M28 108L62 66H150V108Z', fill: '#d9ac77', stroke: '#8a6034', class: 'lid left' }), s('path', { d: 'M272 108L238 66H150V108Z', fill: '#d3a570', stroke: '#8a6034', class: 'lid right' }),
    s('path', { d: 'M138 108V66H162V108Z', fill: '#efe3c4', 'fill-opacity': 0.85, class: 'tape' }));
  return { back, front };
}

export function unbox(app, order) {
  const { state } = app, art = carton(app, order), goods = h('div', { class: 'inside' }), box = h('div', { class: 'carton' }, art.back, goods, art.front), foot = h('div', { class: 'stack' });
  let opened = false;
  sheet('택배 상자', close => {
    foot.append(h('button', { class: 'btn primary', onclick: () => {
      const items = S.openParcel(state, order.id);
      if (!items) return close();
      opened = true;
      app.save();
      goods.append(...items.slice(0, 4).map((g, i, all) => { const img = photo(g, ''); img.loading = 'eager'; img.style.setProperty('--n', i); img.style.setProperty('--x', `${(i - (all.length - 1) / 2) * 58 / Math.max(1, all.length - 1)}%`); return img; }));
      box.classList.add('open');
      items.forEach((g, i) => setTimeout(() => { if (box.isConnected) hear(product(g.id), S.headOf(state, g)?.id); }, 900 + i * 420));
      const one = items.length === 1 && items[0];
      foot.replaceChildren(items.length ? h('ul', { class: 'lines', 'aria-live': 'polite' }, items.map(g => h('li', { class: 'line gearline' }, h('span', { class: 'what' }, nameOf(g))))) : '',
        h('button', { class: 'btn primary', onclick: () => { close(); if (one) go(app, 'gear', { id: one.uid }); else app.go('drums'); } }, '내 드럼에서 보기'));
      foot.querySelector('button').focus({ preventScroll: true });
    } }, '상자 열기'));
    return [box, foot];
  }, { onclose: () => { if (opened) app.render(); } });
}
