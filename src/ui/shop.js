// 악기점: 종류, 기획전, 세일, 브랜드, 찾기 → 상품 → 장바구니 → 결제. 무엇을 어떻게 진열할지는 shelf.js가 정한다. 첫 화면은 omuel.js
import { h, s, icon, toast, head, figure, noIme, calm } from './dom.js';
import { depthOf } from './nav.js';
import { productStage } from './stage.js';
import { unlock, stroke } from '../audio.js';
import * as S from '../store.js';
import { won, HOURLY } from '../game.js';
import { spell } from '../time.js';
import { PRODUCTS, PART_OF, product, kindName, isDrum, inches, sizesOf, firstChoice, shopPhoto, finishOf, specOf, toneOf } from '../gear.js';
import { costOf, REQUESTS, stageText } from '../shop.js';
import { SHELVES, shelfOf, storyOf, storyWith, storiesOf, tagOf, scaleIn, priceOf, cutOf, onSale, saleWeek, isNew, SORTS, sift, facetsOf, brands, byKind, search, placesOf, glanceOf, voiceOf, fitsOf, compareOf } from '../shelf.js';
import { aboutOf, photosOf } from '../about.js';
import { secondsFor } from '../ledger.js';

/** 안에서는 누를 때마다 한 단계 깊어져서, 뒤로 가면 언제나 보던 곳이 나온다. */
export const go = (app, name, more) => app.go('omuel', { name, ...more, ...(app.tab === 'omuel' && app.page && { deep: (depthOf('omuel', app.page) ?? 1) + 1 }) });
export const unbox = (app, order) => go(app, 'unbox', { id: order.id });

/** 헤드의 소리는 그 크기의 북에 끼워서 들려준다. */
const audible = p => p.kind === 'head' || p.kind in PART_OF;
export function hear(p, headId) {
  if (!audible(p)) return;
  const part = p.kind === 'head' ? (p.sizes[22] ? 'kick' : p.sizes[12] ? 'tom1' : 'snare') : PART_OF[p.kind];
  return unlock().then(() => stroke({ part, art: 'tap', force: 1, tone: p.kind === 'head' ? toneOf({}, p) : toneOf(p, product(headId)) })).catch(() => toast('소리 불러오기 실패. 인터넷 연결 확인 필요'));
}
export const playButton = (p, cls = '', headId = () => null) => audible(p) && h('button', { class: `om-play ${cls}`, 'aria-label': `${p.name} 소리`, onclick: () => hear(p, headId()) }, icon('play', 22));

// ── 조각 ──────────────────────────────────────────────
/** 상품 그림. scale은 같은 줄의 다른 것에 견준 크기 */
export const pic = (p, { finish = null, scale = 1 } = {}) => h('span', { class: 'om-pic' }, p ? h('img', { src: shopPhoto(p, finish), alt: '', width: 440, height: 440, loading: 'lazy', decoding: 'async', draggable: 'false', style: scale !== 1 && { '--k': scale } }) : icon('box', 24));
const itemPic = i => pic(product(i.id), { finish: i.finish });
/** 값표: 20% 528,800원 661,000원(줄 그음) */
export function tag(c, { big = false } = {}) {
  const cut = cutOf(c);
  return h('span', { class: `shop-cost${big ? ' big' : ''}` }, cut > 0 && h('b', { class: 'off' }, `${cut}%`), h('span', { class: big ? 'now figure' : 'now' }, big ? figure(won(c.price)) : won(c.price), c.from && '부터'),
    c.was > c.price && h('s', {}, h('span', { class: 'sr' }, '원래 '), won(c.was)));
}
const tints = p => p.finishes?.length > 1 && h('span', { class: 'shop-tints', 'aria-hidden': 'true' }, p.finishes.map(x => h('i', { style: { background: x.color } })));
/** size를 주면 그 크기의 헤드로 보여 주고, 누르면 그 크기가 골라져 있다. */
const card = (app, p, { scale = 1, size = null, finish = null, mixed = false } = {}) => h('li', {}, h('button', { class: 'shop-card', onclick: () => { if (size || finish) picks.set(p.id, { ...firstChoice(p), ...(size && { size }), ...(finish && { finish }) }); go(app, 'item', { id: p.id }); } },
  pic(p, { scale, finish }), h('small', { class: 'maker' }, p.brand, isNew(p) && h('em', {}, '신상품')), h('span', { class: 'name' }, p.name), h('small', {}, mixed ? `${kindName(p.kind)} · ${p.size ?? tagOf(p, size)}` : tagOf(p, size)), tag(size ? costOf({ id: p.id, size }) : priceOf(p)), tints(p)));
/** 이름이 같은 다른 종류(한 시리즈의 스네어와 톰)가 섞이면 종류를 적는다 */
const mix = list => new Set(list.map(p => p.kind)).size > 1;
const grid = (app, list) => { const scale = scaleIn(list), mixed = mix(list); return h('ul', { class: 'shop-grid' }, list.map(p => card(app, p, { scale: scale(p), mixed }))); };
/** 옆으로 넘기는 한 줄 */
export const rail = (app, list, { size = null, finish = () => null } = {}) => { const scale = size ? () => 1 : scaleIn(list), mixed = mix(list); return h('ul', { class: 'shop-rail' }, list.map(p => card(app, p, { size, finish: finish(p), scale: scale(p), mixed }))); };
/** 구역의 제목. run이 있으면 제목이 곧 그곳으로 가는 문 */
export const title = (name, note, run) => { const kids = [h('span', {}, h('b', {}, name), note && h('small', {}, note)), run && icon('next', 20)]; return h('h2', { class: 'om-h' }, run ? h('button', { onclick: run }, kids) : h('span', { class: 'flat' }, kids)); };
const table = (rows, cls = '') => h('dl', { class: `facts ${cls}` }, rows.filter(x => x?.[1]).map(([k, v, cls]) => h('div', { class: cls }, h('dt', {}, k), h('dd', {}, v))));

// ── 틀 ────────────────────────────────────────────────
const cartButton = app => {
  const n = app.state.cart.length;
  return h('button', { class: 'iconbtn shop-cart', 'aria-label': `장바구니${n ? ` ${n}개` : ''}`, onclick: () => go(app, 'cart') }, icon('cart', 23), n > 0 && h('i', {}, String(n)));
};
const findButton = app => h('button', { class: 'iconbtn', 'aria-label': '찾기', onclick: () => { go(app, 'find'); document.querySelector('#view > :not(.leaving) .shop-find input')?.focus({ preventScroll: true }); } }, icon('find', 22));
const backButton = app => h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back'));
export const top = (app, name, ...tools) => h('header', { class: 'om-top' }, backButton(app), typeof name === 'string' ? h('h1', {}, name) : name, tools);
const shopTop = (app, name = h('span', { class: 'gap' })) => top(app, name, findButton(app), cartButton(app));
/** 세 곳을 오가는 줄. 어디에 있든 같은 자리에 있다. */
export function bar(app, at) {
  const here = S.arrivedOrders(app.state).length, tab = (id, name, page, n = 0) => h('button', { 'aria-current': id === at ? 'page' : null, onclick: () => { if (id !== at) app.go('omuel', page); else scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' }); } }, name, n > 0 && h('i', {}, h('span', { class: 'sr' }, '도착 '), String(n)));
  return h('header', { class: 'om-bar' }, h('h1', { class: 'sr' }, '오무엘'), h('nav', { 'aria-label': '오무엘' }, tab('shop', '악기점', null), tab('bank', '금융', { name: 'bank' }), tab('courier', '택배사', { name: 'courier' }, here)), at === 'shop' && [findButton(app), cartButton(app)]);
}
const page = (...kids) => h('div', { class: 'page om shop' }, kids);

// ── 기획전 ────────────────────────────────────────────
const sumOf = lines => S.bill(lines).sum;
/** 기획전 사진. 글자는 사진 아래쪽의 빈 종이 위에 놓인다. */
export const storyPhoto = (story, { eager = false, cls = '' } = {}) => h('img', { class: cls, src: story.photo, alt: '', width: 1080, height: 1350, draggable: 'false', decoding: 'async', loading: eager ? 'eager' : 'lazy', fetchpriority: eager ? 'high' : null });
export const plate = (story, ...kids) => h('span', { class: `om-plate${story.light ? ' light' : ''}` }, kids);
export const storyTile = (app, story, cls = '') => h('button', { class: `om-story ${cls}`, onclick: () => go(app, 'story', { id: story.id }) }, storyPhoto(story), plate(story, h('b', {}, story.title), h('small', {}, story.note)));

function storyPage(app) {
  const story = storyOf(app.page.id);
  if (!story) return goodsPage(app);
  const tints = Object.fromEntries((story.set ?? []).map(x => [x.id, x.finish])), scale = scaleIn(story.list), only = story.list.length === 1 && story.list[0];
  const goods = only ? h('ul', { class: 'shop-grid' }, only.finishes.map(f => card(app, only, { finish: f.id }))) : h('ul', { class: 'shop-grid' }, story.list.map(p => card(app, p, { scale: scale(p), finish: tints[p.id], mixed: mix(story.list) })));
  return page(shopTop(app), h('div', { class: 'om-cover' }, h('div', { class: 'om-story' }, storyPhoto(story, { eager: true }), plate(story, h('h2', {}, story.title), h('small', {}, story.note)))), goods,
    others(app, story.id), story.set && payBar(app, () => story.set));
}
const others = (app, id) => h('section', {}, title('다른 기획전'), h('div', { class: 'om-reel' }, storiesOf().filter(x => x.id !== id).slice(0, 6).map(x => storyTile(app, x))));

function salePage(app) {
  return page(shopTop(app, '이번 주 세일'), h('p', { class: 'om-note' }, saleWeek()), grid(app, onSale()));
}

// ── 종류: 이름을 누르거나 옆으로 밀어 옮긴다 ──────────
let sort = 'low';
function goodsPage(app) {
  const at = app.page?.name === 'goods' ? app.page : { id: null }, aisle = h('div', { class: 'shop-aisle' }), chips = h('div', { class: 'om-chips', role: 'group', 'aria-label': '정렬과 거르기' });
  at.id = shelfOf(at.id).id; at.only ??= {};
  const tabs = h('nav', { class: 'shop-kinds', 'aria-label': '종류' }, SHELVES.map(k => h('button', { 'data-id': k.id, onclick: () => show(k.id) }, k.name)));
  const center = smooth => { const on = tabs.querySelector('[aria-current]'); tabs.scrollTo({ left: on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' }); };
  function fill() {
    const { list } = shelfOf(at.id), shown = sift(list, at.only).sort(SORTS[sort][1]);
    aisle.replaceChildren(grid(app, shown));
    const facets = facetsOf(list, at.only), pressed = (key, v) => Boolean(at.only[key]?.includes(v)), was = chips.scrollLeft;
    chips.replaceChildren(h('button', { class: 'sort', onclick: () => { sort = sort === 'low' ? 'high' : 'low'; fade(); } }, SORTS[sort][0], h('i', { class: sort }, icon('up', 14))),
      ...facets.map(f => h('span', { role: 'group', 'aria-label': f.name }, f.values.map(v => h('button', { 'aria-pressed': String(pressed(f.key, v.id)), disabled: !v.n && !pressed(f.key, v.id), onclick: () => { const now = at.only[f.key] ?? []; at.only[f.key] = now.includes(v.id) ? now.filter(x => x !== v.id) : [...now, v.id]; fade(); } }, v.id)))));
    chips.scrollLeft = was;
    for (const b of tabs.children) { const on = b.dataset.id === at.id; if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
  }
  const fade = () => { fill(); if (!calm()) aisle.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); };
  function show(id, from = 0) {
    if (id === at.id) return;
    const way = from || Math.sign(SHELVES.findIndex(k => k.id === id) - SHELVES.findIndex(k => k.id === at.id)) * 48;
    at.id = id; at.only = {}; chips.scrollLeft = 0; fill(); center(true); scrollTo(0, 0);
    if (!calm()) aisle.animate([{ opacity: 0, transform: `translateX(${way}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .7, .2, 1)' });
  }
  swipe(aisle, step => { const next = SHELVES[SHELVES.findIndex(k => k.id === at.id) + step]; if (next) show(next.id, step * 120); return Boolean(next); });
  fill(); requestAnimationFrame(() => center(false));
  return page(shopTop(app, tabs), chips, aisle);
}
/** 옆으로 밀기. 손가락을 따라오다가 충분히 밀면 넘어간다. 세로로 훑는 것은 막지 않는다. */
function swipe(el, turn) {
  let from = null, dx = 0;
  const put = x => { el.style.transform = x ? `translateX(${x}px)` : ''; };
  el.addEventListener('pointerdown', e => { from = e.pointerType === 'mouse' || e.clientX < 24 ? null : { x: e.clientX, y: e.clientY, on: false }; dx = 0; });
  el.addEventListener('pointermove', e => {
    if (!from) return;
    dx = e.clientX - from.x;
    if (!from.on) { if (Math.abs(e.clientY - from.y) > 14) return void (from = null); if (Math.abs(dx) < 14) return; from.on = true; el.setPointerCapture(e.pointerId); }
    put(dx * .7);
  });
  const end = () => { if (!from?.on) return void (from = null); from = null; if (Math.abs(dx) > 64 && turn(dx < 0 ? 1 : -1)) return put(0); if (!calm()) el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); put(0); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

function brandPage(app) {
  const list = PRODUCTS.filter(p => p.brand === app.page.id);
  return page(shopTop(app, app.page.id), byKind(list).map(([name, some]) => h('section', {}, title(name), grid(app, some.sort(SORTS.low[1])))));
}
export const brandWall = app => h('div', { class: 'om-wall' }, brands().map(b => h('button', { onclick: () => go(app, 'brand', { id: b.name }) }, b.name)));

// ── 찾기 ──────────────────────────────────────────────
function findPage(app) {
  const at = app.page, out = h('div', { class: 'om-found', 'aria-live': 'polite' }), clear = h('button', { type: 'button', class: 'iconbtn', 'aria-label': '지우기', onclick: () => { input.value = ''; draw(); input.focus(); } }, icon('close', 20));
  const input = h('input', { type: 'search', value: at.q ?? '', placeholder: '브랜드, 이름, 모델 번호', 'aria-label': '찾기', enterkeyhint: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 40, onkeydown: noIme, oninput: e => draw(e.isComposing), oncompositionend: () => draw() });
  const chip = (name, run) => h('button', { onclick: run }, name), kinds = list => list.map(k => chip(k.name, () => go(app, 'goods', { id: k.id }))), makers = list => list.map(b => chip(b.name, () => go(app, 'brand', { id: b.name })));
  let shown = null;
  function draw(composing = false) {
    const q = input.value.trim(), list = search(q), key = q && list.map(p => p.id).join(), seen = app.state.seen.map(product).filter(Boolean);
    at.q = input.value; clear.hidden = !input.value;
    if (key === shown || (composing && !list.length && shown)) return; // 글자를 조합하는 중에 목록이 깜박이지 않게
    shown = key;
    const near = placesOf(q), places = [...kinds(near.kinds), ...makers(near.brands)];
    out.replaceChildren(...(!q ? [seen.length > 0 && h('section', {}, title('최근 본 상품'), rail(app, seen)), h('section', {}, title('종류'), h('div', { class: 'om-chips wrap' }, kinds(SHELVES))), h('section', {}, title('브랜드'), brandWall(app))]
      : [places.length > 0 && h('div', { class: 'om-chips wrap' }, places), list.length ? h('p', { class: 'om-note' }, `${list.length}개`) : h('p', { class: 'om-none' }, '검색 결과 없음'), list.length > 0 && grid(app, list)]).filter(Boolean));
    if (!calm()) out.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
  draw();
  return page(top(app, h('form', { class: 'shop-find', role: 'search', onsubmit: e => { e.preventDefault(); input.blur(); } }, input, clear)), out);
}

// ── 상품 하나 ─────────────────────────────────────────
const picks = new Map(); // 고르던 색과 헤드는 화면을 다시 그려도 남는다
/** 가까이 볼 곳. 북은 러그와 아래쪽, 심벌은 벨과 옆모습 */
function closeups(p, r, d) {
  if (p.kind === 'kick') return [{ az: 90, el: 8, zoom: 1.02 }];
  if (isDrum(p)) return [{ az: 20, el: 16, zoom: .42, at: [Math.sin(.35) * r * .9, d * .18, Math.cos(.35) * r * .9] }, { az: -30, el: -32, zoom: 1.05 }];
  if (!(p.kind in PART_OF) || p.kind === 'cowbell') return [];
  return [{ az: -20, el: 38, zoom: .36 }, { az: 0, el: 5, zoom: 1.02 }];
}
/** 큰 그림과, 그 밑의 작은 그림들. 첫 장은 손으로 돌려 보는 3D */
function gallery(p, pick) {
  const shots = closeups(p, inches(p) * .0127, (parseFloat(p.size?.split('×')[1]) || 0) * .0254), pics = shots.map(() => h('canvas', { width: 780, height: 620 })), small = shots.map(() => h('canvas', { width: 156, height: 156 }));
  const shoot = () => { if (!view) return; view.shoot(...shots.map((o, i) => [pics[i], o])); small.forEach((c, i) => { const g = c.getContext('2d'); g.clearRect(0, 0, 156, 156); g.drawImage(pics[i], 80, 0, 620, 620, 0, 0, 156, 156); }); };
  const still = h('div', { class: 'shop-wait' }), first = h('span'), view = productStage(p, { ...pick, head: product(pick.head), onready: api => { still.classList.add('gone'); shoot(); api.twirl(); } });
  const story = storyOf(storyWith(p.id)), real = photosOf(p.id), reel = h('div', { class: 'shop-reel', tabindex: '-1' }), strip = h('div', { class: 'shop-strip', role: 'group', 'aria-label': '사진' });
  const slides = [[h('div', { class: 'shop-slide' }, still, view?.el), first], ...(view ? pics.map((c, i) => [h('div', { class: 'shop-slide' }, c), small[i]]) : []),
    story && [h('div', { class: 'shop-slide' }, storyPhoto(story, { cls: 'cover' })), storyPhoto(story, { cls: 'cover' })],
    ...real.map(x => [h('figure', { class: 'shop-slide' }, h('img', { src: x.src, alt: x.alt, loading: 'lazy' }), h('figcaption', {}, '사진 ', h('a', { href: x.credit.url, target: '_blank', rel: 'noopener noreferrer' }, `${x.credit.author}, ${x.credit.license}`))), h('img', { src: x.src, alt: '', loading: 'lazy' })])].filter(Boolean);
  reel.append(...slides.map(x => x[0]));
  const mark = i => [...strip.children].forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  strip.append(...slides.map(([, thumb], i) => h('button', { 'aria-label': `사진 ${i + 1}`, onclick: () => reel.scrollTo({ left: i * reel.clientWidth, behavior: calm() ? 'instant' : 'smooth' }) }, thumb)));
  reel.addEventListener('scroll', () => mark(Math.round(reel.scrollLeft / reel.clientWidth)), { passive: true });
  const paint = () => { still.replaceChildren(pic(p, { finish: pick.finish })); first.replaceChildren(pic(p, { finish: pick.finish })); };
  paint(); mark(0);
  return { el: h('div', { class: 'shop-show' }, h('div', { class: 'shop-big' }, reel, playButton(p, '', () => pick.head)), slides.length > 1 && strip), change() { view?.show({ ...pick, head: product(pick.head) }); paint(); setTimeout(shoot, 60); } };
}
/** 네 가지 사실과 소리의 자리 */
const glance = (p, pick) => h('dl', { class: 'shop-glance' }, glanceOf(p, pick).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
function voice(p) {
  const rows = voiceOf(p);
  return rows.length > 0 && h('section', { class: 'shop-voice' }, title('소리'), rows.map(([a, b, at]) => h('div', { class: 'scale' }, h('span', {}, a), h('i', { style: { '--at': at } }), h('span', {}, b))));
}
/** 북에 끼울 헤드를 그 자리에서 고른다. 고르면 그 소리가 난다. */
function headPicker(p, pick, heads, change) {
  const row = h('div', { class: 'shop-heads', role: 'group', 'aria-label': '헤드' }), size = inches(p);
  const one = x => h('button', { 'data-id': x?.id ?? '', onclick: () => { change({ head: x?.id ?? null }); hear(p, x?.id); } }, x ? pic(x) : h('span', { class: 'om-pic none' }), h('small', { class: 'maker' }, x?.brand ?? p.brand), h('span', { class: 'name' }, x?.name ?? '기본 헤드'), h('small', {}, x ? `+${won(costOf({ id: x.id, size }).price)}` : '포함'));
  row.append(one(null), ...heads.map(one));
  return { el: h('section', {}, title('헤드', `${size}″`), row), draw() { for (const b of row.children) b.setAttribute('aria-pressed', String(b.dataset.id === (pick.head ?? ''))); } };
}
/** 가지고 있는 것과 나란히. 그림을 누르면 저마다의 소리가 난다. */
function versus(app, p, pick) {
  const both = compareOf(p, app.state.gear);
  if (!both) return null;
  const q = product(both.mine.id), worn = S.headOf(app.state, both.mine), side = (x, finish, name, headId) => h('div', {}, h('div', { class: 'face' }, pic(x, { finish }), playButton(x, 'small', headId)), h('small', {}, name), h('b', {}, x.name));
  return h('section', { class: 'shop-versus' }, title('비교'), h('div', { class: 'two' }, side(p, pick.finish, '이 상품', () => pick.head), side(q, both.mine.finish, `보유 ${kindName(q.kind)}`, () => worn?.id)),
    h('dl', {}, both.rows.map(([k, a, b]) => h('div', {}, h('dd', {}, a), h('dt', {}, k), h('dd', {}, b)))));
}
const BOOKMARK = on => s('svg', { viewBox: '0 0 24 24', width: 24, height: 24, class: on ? 'icon solid' : 'icon', 'aria-hidden': 'true' }, s('path', { d: 'M7 4h10v16l-5-4-5 4z' }));

function itemPage(app) {
  const { state } = app, p = product(app.page.id);
  if (!p || p.made) return goodsPage(app);
  if (state.seen[0] !== p.id) { S.sawItem(state, p.id); app.save(); }
  const pick = picks.get(p.id) ?? picks.set(p.id, firstChoice(p)).get(p.id), fits = fitsOf(p, state.gear), show = gallery(p, pick), about = aboutOf(p.id);
  const name = h('h2', {}, p.name), ghost = h('span', { class: 'gap ghost', 'aria-hidden': 'true' }, p.name);
  new IntersectionObserver(([e]) => ghost.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 200)).observe(name); // 이름이 위로 지나가면 위쪽 줄에 남는다
  const cost = h('div'), spec = h('div'), facts = h('div'), color = h('span', { class: 'shop-color' }), wish = h('button', { class: 'iconbtn', onclick: () => { state.wish = state.wish === p.id ? null : p.id; app.save(); draw(); pay.draw(); } });
  const change = patch => { Object.assign(pick, patch); show.change(); draw(); pay.draw(); }, heads = fits.heads.length > 0 && headPicker(p, pick, fits.heads, change), pay = payBar(app, () => [pick], { wish: p.id, redraw: () => draw() });
  const swatches = p.finishes?.length > 1 && h('div', { class: 'shop-swatches', role: 'group', 'aria-label': '색' }, p.finishes.map(x => h('button', { 'aria-label': x.name, 'data-id': x.id, onclick: () => change({ finish: x.id }) }, h('i', { style: { background: x.color } }))));
  const sizes = p.sizes && sizesOf(p).length > 1 && h('div', { class: 'om-chips wrap', role: 'group', 'aria-label': '크기' }, sizesOf(p).map(n => h('button', { 'data-id': n, onclick: () => change({ size: n }) }, `${n}″`)));
  const owned = S.ownedCount(state, p.id), coming = S.comingOrder(state, p.id);
  function draw() {
    cost.replaceChildren(tag(costOf({ ...pick, head: null }), { big: true }));
    color.textContent = finishOf(p, pick.finish)?.name ?? '';
    for (const b of swatches ? swatches.children : []) b.setAttribute('aria-pressed', String(b.dataset.id === pick.finish));
    for (const b of sizes ? sizes.children : []) b.setAttribute('aria-pressed', String(Number(b.dataset.id) === pick.size));
    heads?.draw?.();
    facts.replaceChildren(glance(p, pick)); spec.replaceChildren(table(specOf(p, pick)));
    const on = state.wish === p.id; wish.setAttribute('aria-pressed', String(on)); wish.setAttribute('aria-label', '저축 목표'); wish.replaceChildren(BOOKMARK(on));
  }
  draw();
  return page(shopTop(app, ghost), show.el,
    h('div', { class: 'shop-title' }, h('div', {}, h('button', { class: 'shop-maker', onclick: () => go(app, 'brand', { id: p.brand }) }, p.brand), name), wish, cost,
      owned > 0 && h('p', { class: 'om-note' }, `보유 ${owned}개`), coming && h('button', { class: 'om-link', onclick: () => go(app, 'order', { id: coming.id }) }, `택배 ${stageText(coming)}`, icon('next', 16))),
    swatches && h('div', { class: 'shop-pick' }, swatches, color), sizes, about ? h('p', { class: 'shop-lead' }, about.lead) : p.sound && h('p', { class: 'shop-lead' }, `${p.sound}.`), facts, voice(p),
    about && h('section', { class: 'shop-story' }, about.body && h('p', {}, about.body), h('ul', {}, about.points.map(x => h('li', {}, x)))), heads && heads.el, versus(app, p, pick),
    fits.same.length > 0 && h('section', {}, title('같은 시리즈', p.brand), rail(app, fits.same)),
    fits.mine.length > 0 && h('section', {}, title('맞는 내 드럼'), h('ul', { class: 'shop-mine' }, [...new Map(fits.mine.map(g => [g.id, g])).values()].map(g => h('li', {}, pic(product(g.id), { finish: g.finish }), h('span', {}, product(g.id).name), h('small', {}, `${inches(product(g.id))}″`))))),
    h('section', {}, title('규격'), spec), p.url && h('a', { class: 'btn quiet', href: p.url, target: '_blank', rel: 'noopener noreferrer' }, `${p.brand} 제품 정보`), pay.el ?? pay);
}

// ── 결제 ──────────────────────────────────────────────
/** 확인을 묻는 대신 바로 사고, 산 화면에서 되돌릴 수 있게 한다. */
function buy(app, lines, request) {
  const deep = (depthOf('omuel', app.page) ?? 3) + (app.page.name === 'cart' ? 0 : 1), order = S.placeOrder(app.state, lines, request);
  if (!order) return toast('잔액 부족');
  app.save(); app.go('omuel', { name: 'order', id: order.id, deep });
}
const lack = short => [h('span', {}, `부족 ${won(short)}`), h('span', {}, `연습 ${spell(secondsFor(short, HOURLY) + 59)}`)];
/** 화면 아래에 붙은 줄: 낼 돈과 담기, 구매. 모자라면 모자라는 돈과 그만큼의 연습 시간 */
function payBar(app, lines, { wish = null, redraw } = {}) {
  const { state } = app, el = h('div', { class: 'buybar shop-pay' });
  function draw() {
    const all = lines(), { total, fee } = S.bill(all), short = total - S.balance(state), held = all.every(x => S.inCart(state, x)), aim = wish && state.wish === wish;
    el.replaceChildren(h('p', {}, h('b', {}, won(total)), h('small', {}, short > 0 ? [fee > 0 && h('span', {}, '배송비 포함'), lack(short)] : fee ? `배송비 ${won(fee)} 포함` : '무료 배송')),
      ...(short > 0 ? [wish && h('button', { class: 'btn', 'aria-pressed': String(aim), onclick: () => { state.wish = aim ? null : wish; app.save(); draw(); redraw?.(); } }, aim ? '저축 중' : '저축 목표')]
        : [h('button', { class: 'btn', onclick: () => { if (held) return go(app, 'cart'); all.forEach(x => S.addToCart(state, x)); app.save(); draw(); const old = document.querySelector('#view > :not(.leaving) .shop-cart'); old?.replaceWith(cartButton(app)); } }, held ? '장바구니' : '담기'), h('button', { class: 'btn primary', onclick: () => buy(app, all) }, '구매')]).filter(Boolean));
  }
  draw();
  return Object.assign(el, { draw });
}

const optionsOf = (i, p) => [i.size ? `${i.size}″` : null, p.finishes?.find(x => x.id === i.finish)?.name, product(i.head)?.name].filter(Boolean).join(' · ');
export const itemLine = (i, ...more) => { const p = product(i.id); return [itemPic(i), h('span', { class: 'what' }, p ? [h('small', {}, p.brand), h('span', { class: 'name' }, p.name), optionsOf(i, p) && h('small', {}, optionsOf(i, p))] : h('span', { class: 'name' }, '앱 색'), more)]; };
/** 주문에 남은 값. 할인 전 값은 할인을 시작한 뒤의 주문에만 있다. */
export const paidTag = i => { const p = product(i.id), off = p && i.was > i.price ? Math.round((1 - i.price / i.was) * 100) : 0; return tag({ price: i.price, was: i.was ?? i.price, headPrice: 1, off }); };
export const billTable = (items, fee, total) => { const sum = items.reduce((n, i) => n + i.price, 0), was = items.reduce((n, i) => n + (i.was ?? i.price), 0); return [['상품', won(was)], was > sum && ['할인', `−${won(was - sum)}`], ['배송비', fee ? won(fee) : '무료'], ['결제 금액', won(total), 'total']]; };
export { table };

function cartPage(app) {
  const { state } = app, { items, fee, total } = S.bill(state.cart), short = total - S.balance(state), at = app.page;
  if (!items.length) {
    const seen = state.seen.map(product).filter(Boolean), sale = onSale();
    return page(top(app, '장바구니'), h('p', { class: 'om-none' }, '담은 상품 없음'), seen.length > 0 && h('section', {}, title('최근 본 상품'), rail(app, seen)), sale.length > 0 && h('section', {}, title('이번 주 세일', saleWeek(), () => go(app, 'sale')), rail(app, sale)));
  }
  at.request ??= REQUESTS[0];
  const asks = h('div', { class: 'om-chips wrap', role: 'group', 'aria-label': '배송 요청' }, REQUESTS.map(r => h('button', { 'aria-pressed': String(r === at.request), onclick: e => { at.request = r; for (const b of asks.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, r)));
  return page(top(app, '장바구니'),
    h('ul', { class: 'om-items' }, items.map(i => h('li', {}, h('button', { onclick: () => { picks.set(i.id, { id: i.id, finish: i.finish, size: i.size, head: i.head }); go(app, 'item', { id: i.id }); } }, itemLine(i, tag(costOf(i)))),
      h('button', { class: 'iconbtn', 'aria-label': `${product(i.id).name} 빼기`, onclick: () => { S.dropFromCart(state, i); app.save(); app.render(); toast('상품 삭제', { label: '되돌리기', run: () => { S.addToCart(state, i); app.save(); app.render(); } }); } }, icon('close', 18))))),
    h('section', {}, title('배송 요청'), asks), h('section', {}, title('결제'), table([...billTable(items, fee, total), ['결제 뒤 잔액', short > 0 ? null : won(-short)]], 'bill')),
    h('div', { class: 'buybar shop-pay' }, short > 0 ? h('p', {}, h('b', {}, won(total)), h('small', {}, lack(short))) : h('button', { class: 'btn primary', onclick: () => buy(app, items, at.request) }, `${won(total)} 결제`)));
}

export const SHOP = { sale: salePage, goods: goodsPage, story: storyPage, brand: brandPage, find: findPage, item: itemPage, cart: cartPage };
