// 악기점: 진열창 → 코너와 브랜드 → 상품 → 장바구니 → 결제 → 배송 조회 → 상자 열기. 무엇을 어떻게 진열할지는 shelf.js가 정한다.
import { h, s, icon, toast, sheet, field, ask, line, head, figure, noIme, calm } from './dom.js';
import { depthOf } from './nav.js';
import { productStage } from './stage.js';
import { unlock, stroke } from '../audio.js';
import * as S from '../store.js';
import { won } from '../game.js';
import { PRODUCTS, PART_OF, product, kindName, isDrum, inches, sizesOf, firstChoice, shopPhoto, finishOf, specOf, toneOf } from '../gear.js';
import { costOf, STORE, COURIER, REQUESTS, STAGE_NAMES, orderName, waybill, trackOf, stageText, timeText, dayText } from '../shop.js';
import { DEPARTMENTS, shelfOf, tagOf, scaleIn, priceOf, cutOf, onSale, windowItem, saleWeek, isNew, SORTS, sift, facetsOf, brands, byKind, search, fitsOf } from '../shelf.js';
import { aboutOf, photosOf } from '../about.js';

/** 악기점 안에서는 누를 때마다 한 단계 깊어져서, 뒤로 가면 언제나 보던 곳이 나온다. */
const go = (app, name, more) => app.go('omuel', { name, ...more, ...(app.tab === 'omuel' && app.page && { deep: (depthOf('omuel', app.page) ?? 1) + 1 }) });

/** 헤드의 소리는 그 크기의 북에 끼워서 들려준다. */
const audible = p => p.kind === 'head' || p.kind in PART_OF;
function hear(p, headId) {
  if (!audible(p)) return;
  const part = p.kind === 'head' ? (p.sizes[22] ? 'kick' : p.sizes[12] ? 'tom1' : 'snare') : PART_OF[p.kind];
  return unlock().then(() => stroke({ part, art: 'tap', force: 1, tone: p.kind === 'head' ? toneOf({}, p) : toneOf(p, product(headId)) })).catch(() => toast('소리를 불러오지 못했어. 인터넷을 확인하고 다시 눌러 줘.'));
}

// ── 진열 ──────────────────────────────────────────────
// 그림마다 악기가 놓인 자리가 달라서, 그림을 읽어 악기의 폭과 바닥을 잰 다음 선반(아래쪽 선)에 딱 세운다.
const seen = new Map();
function measure(img) {
  const N = 96, c = document.createElement('canvas'), g = (c.width = c.height = N, c.getContext('2d', { willReadFrequently: true }));
  g.drawImage(img, 0, 0, N, N);
  const a = g.getImageData(0, 0, N, N).data;
  let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (a[(y * N + x) * 4 + 3] > 150) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  return x1 > x0 ? [x0 / N, x1 / N, y0 / N, y1 / N] : [0, 1, 0, 1];
}
const SPAN = { snare: .84, kick: .74, tom: .74, floor: .6, hihat: .92, crash: .9, ride: .9, splash: .9, china: .9, cowbell: .8, head: .86, stick: .84 }; // 가장 큰 것이 차지하는 폭
/** 선 위에 선 상품. ratio는 자리의 높이/폭, scale은 같은 줄의 다른 것에 견준 크기 */
function stand(p, { finish, ratio = .9, scale = 1, span = SPAN[p.kind], mid = false } = {}) {
  const src = shopPhoto(p, finish), img = h('img', { alt: '', loading: 'lazy', draggable: 'false' });
  const put = ([x0, x1, y0, y1]) => {
    const wide = Math.min(span, .94 * ratio * (x1 - x0) / (y1 - y0)) * scale / (x1 - x0);
    img.style.width = `${wide * 100}%`;
    img.style.transform = `translate(${-(x0 + x1) * 50}%, ${mid ? (1 - y0 - y1) * 50 : (1 - y1) * 100}%)`;
    img.classList.add('in');
  };
  if (seen.has(src)) put(seen.get(src));
  else img.addEventListener('load', () => { seen.set(src, measure(img)); put(seen.get(src)); }, { once: true });
  img.src = src;
  return h('span', { class: `shop-stand${mid ? ' mid' : ''}`, style: { '--ratio': ratio } }, img);
}
const pic = (i, ratio = .9) => { const p = product(i.id); return p ? stand(p, { finish: i.finish, ratio, span: .86 }) : h('span', { class: 'shop-stand', style: { '--ratio': ratio } }, icon('box', 26)); };

/** 값표: 20% 528,800원 661,000원(줄 그음) */
function tag(c, { big = false } = {}) {
  const cut = cutOf(c);
  return h('span', { class: `shop-cost${big ? ' big' : ''}` }, cut > 0 && h('b', { class: 'off' }, `${cut}%`), h('span', { class: big ? 'now figure' : 'now' }, big ? figure(won(c.price)) : won(c.price), c.from && '부터'),
    c.was > c.price && h('s', {}, h('span', { class: 'sr' }, '원래 '), won(c.was)));
}
const what = (p, ...more) => h('span', { class: 'what' }, h('small', { class: 'maker' }, p.brand, isNew(p) && h('em', {}, '새로')), h('span', { class: 'name' }, p.name), more);
/** size를 주면 그 크기의 헤드로 보여 주고, 누르면 그 크기가 골라져 있다. */
const card = (app, p, scale = 1, size = null) => h('li', {}, h('button', { onclick: () => { if (size) picks.set(p.id, { ...firstChoice(p), size }); go(app, 'item', { id: p.id }); } }, stand(p, { scale, ratio: .82 }), what(p, h('small', {}, tagOf(p, size)), tag(size ? costOf({ id: p.id, size }) : priceOf(p)))));
const grid = (app, list) => { const scale = scaleIn(list); return h('ul', { class: 'shop-grid' }, list.map(p => card(app, p, scale(p)))); };

// ── 틀 ────────────────────────────────────────────────
const cartButton = app => {
  const n = app.state.cart.length;
  return h('button', { class: 'iconbtn shop-cart', 'aria-label': `장바구니${n ? ` ${n}개` : ''}`, onclick: () => go(app, 'cart') }, icon('cart', 23), n > 0 && h('i', {}, String(n)));
};
const findButton = app => h('button', { class: 'iconbtn', 'aria-label': '찾기', onclick: () => { go(app, 'find'); document.querySelector('#view .shop-find input')?.focus({ preventScroll: true }); } }, icon('find', 22));
const page = (top, ...kids) => h('div', { class: 'page shop' }, top, kids);
const table = rows => h('dl', { class: 'facts' }, rows.filter(x => x?.[1]).map(([k, v, cls]) => h('div', { class: cls }, h('dt', {}, k), h('dd', {}, v))));

// ── 진열창 ────────────────────────────────────────────
function shopPage(app) {
  const p = windowItem(), sale = onSale().length;
  return page(head(app, '악기점', app.state.orders.length > 0 && h('button', { class: 'iconbtn', 'aria-label': '주문한 것', onclick: () => go(app, 'orders') }, icon('truck', 23)), findButton(app), cartButton(app)),
    parcelLines(app),
    p && h('section', { class: 'shop-front' },
      h('p', { class: 'shop-caption' }, h('b', {}, '이번 주 세일'), h('span', {}, saleWeek().until)),
      h('button', { class: 'shop-window', onclick: () => go(app, 'item', { id: p.id }) }, stand(p, { ratio: .7, span: .8 }), what(p, tag(priceOf(p))))),
    h('div', { class: 'lines shop-doors' }, sale > 0 && line(`세일 ${sale}개`, '', () => go(app, 'sale')),
      DEPARTMENTS.map(d => {
        const { list } = shelfOf(d.id), face = list.filter(p => p.kind === d.kinds.at(d.id === 'cymbals' ? 2 : 0)).sort(SORTS.low[1]), p = face[Math.floor(face.length / 2)];
        return line(d.name, `${list.length}`, () => go(app, 'goods', { id: d.id }), { lead: pic({ id: p.id }, .86), cls: 'shop-row door' });
      }),
      line('브랜드', `${brands().length}`, () => go(app, 'brands'))));
}

function salePage(app) {
  return page(head(app, '이번 주 세일', findButton(app), cartButton(app)), h('p', { class: 'shop-caption top' }, saleWeek().span),
    h('ul', { class: 'lines' }, onSale().map(p => h('li', {}, h('button', { class: 'line shop-row', onclick: () => go(app, 'item', { id: p.id }) }, pic({ id: p.id }, 1), what(p, h('small', {}, tagOf(p)), tag(priceOf(p))))))));
}

// ── 코너와 브랜드 ─────────────────────────────────────
let sort = 'low';
function goodsPage(app) {
  const { dept, kind, list } = shelfOf(app.page.id), only = app.page.only ??= {}, shown = sift(list, only).sort(SORTS[sort][1]), facets = facetsOf(list, only), picked = Object.values(only).flat();
  const by = h('select', { 'aria-label': '정렬', onchange: e => { sort = e.target.value; app.render(); } }, Object.entries(SORTS).map(([id, [name]]) => h('option', { value: id }, name)));
  by.value = sort;
  const tab = (id, name) => h('button', { 'aria-current': (kind ?? dept.id) === id ? 'true' : null, onclick: () => app.go('omuel', { ...app.page, id, only: {} }) }, name);
  const tabs = dept.kinds.length > 1 && h('nav', { class: 'shop-tabs', 'aria-label': '종류' }, tab(dept.id, '전체'), dept.kinds.map(k => tab(k, kindName(k))));
  if (tabs) requestAnimationFrame(() => { const on = tabs.querySelector('[aria-current]'); tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2; });
  return page(head(app, dept.kinds.length > 1 && !['drums', 'cymbals'].includes(dept.id) && kind ? kindName(kind) : dept.name, findButton(app), cartButton(app)), tabs,
    h('div', { class: 'shop-bar' }, h('span', {}, `${shown.length}개`), facets.length > 0 && h('button', { onclick: () => sifting(app, list), 'aria-label': `거르기${picked.length ? `: ${picked.join(', ')}` : ''}` }, h('span', {}, picked.join(' · ') || '거르기')), by),
    grid(app, shown));
}
/** 거르기: 고를 때마다 남는 수가 바뀌고, 하나도 남지 않을 것은 고를 수 없다. */
function sifting(app, list) {
  const only = structuredClone(app.page.only);
  sheet('거르기', close => {
    const body = h('div', { class: 'stack' }), done = h('button', { class: 'btn primary', onclick: () => { app.page.only = only; close(); app.render(); scrollTo(0, 0); } }), clear = h('button', { class: 'btn quiet', onclick: () => { for (const k of Object.keys(only)) delete only[k]; draw(); } }, '모두 풀기');
    const groups = facetsOf(list).map(f => [f.key, h('div', { class: 'choices', role: 'group', 'aria-label': f.name }, f.values.map(v => h('button', { 'data-id': v.id, onclick: () => { const now = only[f.key] ??= []; only[f.key] = now.includes(v.id) ? now.filter(x => x !== v.id) : [...now, v.id]; draw(); } }, v.id))), f.name]);
    const draw = () => {
      const left = facetsOf(list, only);
      for (const [key, el] of groups) for (const b of el.children) { const on = Boolean(only[key]?.includes(b.dataset.id)); b.setAttribute('aria-pressed', String(on)); b.disabled = !on && !left.find(f => f.key === key).values.find(v => v.id === b.dataset.id).n; }
      done.textContent = `${sift(list, only).length}개 보기`; clear.hidden = !Object.values(only).flat().length;
    };
    body.append(...groups.map(([, el, name]) => h('div', {}, h('h3', {}, name), el)));
    draw();
    return [body, h('div', { class: 'row' }, clear, done)];
  });
}

function brandsPage(app) {
  return page(head(app, '브랜드', findButton(app), cartButton(app)), h('div', { class: 'lines shop-brands' }, brands().map(b => line(b.name, `${b.n}`, () => go(app, 'brand', { id: b.name })))));
}
function brandPage(app) {
  const list = PRODUCTS.filter(p => p.brand === app.page.id);
  return page(head(app, app.page.id, findButton(app), cartButton(app)), byKind(list).map(([name, some]) => h('section', { class: 'shop-same' }, h('h2', { class: 'shop-h' }, name), grid(app, some.sort(SORTS.low[1])))));
}

// ── 찾기 ──────────────────────────────────────────────
function findPage(app) {
  const at = app.page, out = h('div', { class: 'stack', 'aria-live': 'polite' }), clear = h('button', { type: 'button', class: 'iconbtn', 'aria-label': '지우기', onclick: () => { input.value = ''; draw(); input.focus(); } }, icon('close', 20));
  const input = h('input', { type: 'search', value: at.q ?? '', placeholder: '브랜드, 이름, 모델 번호', 'aria-label': '찾기', enterkeyhint: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 40, onkeydown: noIme, oninput: e => draw(e.isComposing), oncompositionend: () => draw() });
  let shown = null;
  function draw(composing = false) {
    const q = input.value.trim(), list = search(q), key = list.map(p => p.id).join();
    at.q = input.value; clear.hidden = !input.value;
    if (key === shown || (composing && !list.length && shown)) return; // 글자를 조합하는 중에 목록이 깜박이지 않게
    shown = key;
    out.replaceChildren(...(list.length ? [h('p', { class: 'shop-caption' }, `${list.length}개`), grid(app, list)] : q ? [h('p', { class: 'ask' }, '그런 물건은 없어.')] : []));
    if (!calm()) out.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
  draw();
  return page(h('header', { class: 'hero top shop-find' }, h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back')),
    h('form', { role: 'search', onsubmit: e => { e.preventDefault(); input.blur(); } }, input, clear)), out);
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
function gallery(p, pick) {
  const shots = closeups(p, inches(p) * .0127, (parseFloat(p.size?.split('×')[1]) || 0) * .0254), pics = shots.map(() => h('canvas', { width: 780, height: 560 }));
  const front = () => stand(p, { finish: pick.finish, ratio: .72, span: .74, mid: true });
  const shoot = () => view?.shoot(...shots.map((o, i) => [pics[i], o]));
  const still3d = h('div', { class: 'shop-wait' }), view = productStage(p, { ...pick, head: product(pick.head), onready: api => { still3d.classList.add('gone'); api.twirl(); setTimeout(shoot, 1700); } });
  const still = h('div', { class: 'shop-slide' }), reel = h('div', { class: 'shop-reel', tabindex: '-1' }), dots = h('div', { class: 'shop-dots', role: 'group', 'aria-label': '사진' });
  const slides = [view && h('div', { class: 'shop-slide' }, still3d, view.el), still, ...(view ? pics.map(c => h('div', { class: 'shop-slide' }, c)) : []),
    ...photosOf(p.id).map(x => h('figure', { class: 'shop-slide real' }, h('img', { src: x.src, alt: x.alt, loading: 'lazy' }), h('figcaption', {}, '사진 ', h('a', { href: x.credit.url, target: '_blank', rel: 'noopener noreferrer' }, `${x.credit.author}, ${x.credit.license}`))))].filter(Boolean);
  reel.append(...slides);
  const mark = i => [...dots.children].forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  dots.append(...slides.map((_, i) => h('button', { 'aria-label': `사진 ${i + 1}`, onclick: () => reel.scrollTo({ left: i * reel.clientWidth, behavior: calm() ? 'instant' : 'smooth' }) }, h('i'))));
  reel.addEventListener('scroll', () => mark(Math.round(reel.scrollLeft / reel.clientWidth)), { passive: true });
  mark(0);
  still3d.append(front());
  const paint = () => still.replaceChildren(front());
  paint();
  return { el: h('div', { class: 'shop-show' }, reel, slides.length > 1 && dots), change() { view?.show({ ...pick, head: product(pick.head) }); paint(); setTimeout(shoot, 60); } };
}
/** 설명: 한 문장, 이어지는 글, 특징 */
function story(p) {
  const about = aboutOf(p.id);
  if (!about) return p.sound && h('p', { class: 'shop-lead' }, `${p.sound}.`);
  return h('section', { class: 'shop-story' }, h('p', { class: 'shop-lead' }, about.lead), about.body && h('p', {}, about.body), h('ul', {}, about.points.map(x => h('li', {}, x))));
}
const SHORT = 4; // 규격은 이만큼만 먼저 보인다
function specs(p, pick) {
  const rows = specOf(p, pick), rest = rows.slice(SHORT), box = h('section', {}, h('h2', { class: 'shop-h' }, '규격'), table(rows.slice(0, rest.length > 1 ? SHORT : rows.length)));
  if (rest.length > 1) box.append(h('button', { class: 'shop-more', onclick: e => { e.currentTarget.remove(); const more = table(rest); box.append(more); if (!calm()) more.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); } }, '모두 보기'));
  return box;
}
const rail = (app, name, list, size) => list.length > 0 && h('section', {}, h('h2', { class: 'shop-h' }, name), h('ul', { class: 'shop-rail' }, list.map(x => card(app, x, 1, size))));

function itemPage(app) {
  const { state } = app, p = product(app.page.id);
  if (!p) return shopPage(app);
  const pick = picks.get(p.id) ?? picks.set(p.id, firstChoice(p)).get(p.id), fits = fitsOf(p, state.gear);
  const show = gallery(p, pick), cost = h('div', { class: 'shop-buy' }), color = h('span', { class: 'shop-color' }), body = h('div', { class: 'lines' }), way = h('div'), spec = h('div'), bar = h('div', { class: 'buybar' });
  const owned = S.ownedCount(state, p.id), coming = S.comingOrder(state, p.id);
  const change = patch => { Object.assign(pick, patch); show.change(); draw(); };
  const headSheet = () => sheet('헤드', close => {
    const row = (x, name, sub, price) => h('button', { class: 'line shop-row', 'aria-pressed': String(pick.head === (x?.id ?? null)), onclick: () => { change({ head: x?.id ?? null }); close(); hear(p, x?.id); } }, x ? pic({ id: x.id }, .86) : h('span', { class: 'shop-stand none' }), h('span', { class: 'what' }, x && h('small', {}, x.brand), h('span', { class: 'name' }, name), sub && h('small', {}, sub), price), pick.head === (x?.id ?? null) && icon('check', 20));
    return h('div', { class: 'lines' }, row(null, '기본 헤드'), fits.heads.map(x => row(x, x.name, x.sound, tag(costOf({ id: x.id, size: inches(p) })))));
  });
  const swatches = p.finishes?.length > 1 && h('div', { class: 'shop-swatches', role: 'group', 'aria-label': '색' }, p.finishes.map(x => h('button', { 'aria-label': x.name, 'data-id': x.id, onclick: () => change({ finish: x.id }) }, h('i', { style: { background: x.color } }))));
  const sizes = p.sizes && sizesOf(p).length > 1 && h('div', { class: 'choices', role: 'group', 'aria-label': '크기' }, sizesOf(p).map(n => h('button', { 'data-id': n, onclick: () => change({ size: n }) }, `${n}″`)));
  function draw() {
    const c = costOf(pick), { total, fee } = S.bill([pick]), short = total - S.balance(state), inCart = S.inCart(state, pick);
    cost.replaceChildren(tag(c, { big: true }), audible(p) ? h('button', { class: 'iconbtn', 'aria-label': '소리 듣기', onclick: () => hear(p, pick.head) }, icon('play', 22)) : '');
    color.textContent = finishOf(p, pick.finish)?.name ?? '';
    for (const b of swatches ? swatches.children : []) b.setAttribute('aria-pressed', String(b.dataset.id === pick.finish));
    for (const b of sizes ? sizes.children : []) b.setAttribute('aria-pressed', String(Number(b.dataset.id) === pick.size));
    body.replaceChildren(...[fits.heads.length > 0 && line('헤드', product(pick.head)?.name ?? '기본 헤드', headSheet),
      coming ? line('주문한 것', stageText(coming), () => go(app, 'order', { id: coming.id })) : owned > 0 && h('div', { class: 'line' }, h('span', { class: 'what' }, '가지고 있는 것'), h('span', { class: 'value' }, `${owned}개`))].filter(Boolean));
    way.replaceChildren(table([['배송비', fee ? won(fee) : '무료']]));
    spec.replaceChildren(specs(p, pick));
    bar.replaceChildren(...(short > 0
      ? [h('span', { class: 'short' }, h('b', {}, won(short)), ' 모자라'), h('button', { class: 'btn', 'aria-pressed': String(state.wish === p.id), onclick: () => { state.wish = state.wish === p.id ? null : p.id; app.save(); draw(); } }, state.wish === p.id ? '모으는 중' : '모으기')]
      : [h('button', { class: 'btn', onclick: () => { if (inCart) return go(app, 'cart'); S.addToCart(state, pick); app.save(); app.render(); } }, inCart ? '장바구니 보기' : '담기'), h('button', { class: 'btn primary', onclick: () => { S.addToCart(state, pick); app.save(); go(app, 'cart'); } }, '구매')]));
  }
  draw();
  const mine = [...new Map(fits.mine.map(g => [g.id, product(g.id)])).values()];
  return page(head(app, kindName(p.kind), findButton(app), cartButton(app)), show.el,
    h('div', { class: 'shop-title' }, h('button', { class: 'shop-maker', onclick: () => go(app, 'brand', { id: p.brand }) }, p.brand), h('h2', {}, p.name), cost), swatches && h('div', { class: 'shop-pick' }, swatches, color), sizes,
    h('div', { class: 'shop-way' }, body, way), story(p), spec,
    rail(app, '끼울 수 있는 헤드', fits.heads, inches(p)), rail(app, '같은 시리즈', fits.same),
    mine.length > 0 && h('section', {}, h('h2', { class: 'shop-h' }, '이 헤드가 맞는 내 드럼'), h('ul', { class: 'lines' }, mine.map(d => h('li', { class: 'line shop-row' }, pic({ id: d.id, finish: state.gear.find(g => g.id === d.id).finish }, .86), h('span', { class: 'what' }, h('small', {}, d.brand), h('span', { class: 'name' }, d.name)), h('span', { class: 'value' }, `${inches(d)}″`))))),
    p.url && h('a', { class: 'btn quiet', href: p.url, target: '_blank', rel: 'noopener noreferrer' }, `${p.brand} 제품 정보`), bar);
}

// ── 장바구니와 결제 ───────────────────────────────────
const optionsOf = (i, p) => [i.size ? `${i.size}″` : null, p.finishes?.find(x => x.id === i.finish)?.name, product(i.head)?.name].filter(Boolean).join(' · ');
const nameOf = i => { const p = product(i.id); return p ? [h('small', {}, p.brand), h('span', { class: 'name' }, p.name), optionsOf(i, p) && h('small', {}, optionsOf(i, p))] : [h('span', { class: 'name' }, '앱 색')]; };
/** 주문에 남은 값. 할인 전 값은 할인을 시작한 뒤의 주문에만 있다. */
const paidTag = i => { const p = product(i.id), off = p && i.was > i.price ? Math.round((1 - i.price / i.was) * 100) : 0; return tag({ price: i.price, was: i.was ?? i.price, headPrice: 1, off }); };

function cartPage(app) {
  const { state } = app, { items, sum, fee, total } = S.bill(state.cart), short = total - S.balance(state), before = items.reduce((n, i) => n + i.was, 0);
  if (!items.length) return page(head(app, '장바구니'), h('h2', { class: 'ask' }, '아직 담은 게 없어.'), h('button', { class: 'btn', onclick: () => app.go('omuel', { name: 'shop' }) }, '악기점 가기'));
  const request = h('select', { onchange: e => { app.page.request = e.target.value; } }, REQUESTS.map(r => h('option', {}, r)));
  request.value = app.page.request ?? REQUESTS[0];
  return page(head(app, '장바구니'),
    h('ul', { class: 'lines shop-basket' }, items.map(i => h('li', { class: 'shop-row' }, h('button', { class: 'line', onclick: () => { picks.set(i.id, { id: i.id, finish: i.finish, size: i.size, head: i.head }); go(app, 'item', { id: i.id }); } }, pic(i, 1), h('span', { class: 'what' }, nameOf(i), tag(costOf(i)))),
      h('button', { class: 'iconbtn', 'aria-label': `${product(i.id).name} 빼기`, onclick: () => { S.dropFromCart(state, i); app.save(); app.render(); } }, icon('close', 18))))),
    field('배송 요청', request),
    table([['상품', won(before)], before > sum && ['할인', `−${won(before - sum)}`], ['배송비', fee ? won(fee) : '무료'], ['결제 금액', won(total), 'total'], short > 0 && ['모자라는 돈', won(short)]]),
    short <= 0 && h('div', { class: 'buybar' }, h('button', { class: 'btn primary', onclick: e => {
      e.currentTarget.disabled = true;
      const order = S.placeOrder(state, items, request.value);
      if (!order) return toast('결제하지 못했어. 통장을 확인해 줘.');
      app.save();
      for (const to of [{ name: 'courier' }, { name: 'order', id: order.id, deep: 3 }]) app.go('omuel', to);
    } }, `${won(total)} 결제`)));
}

// ── 주문과 배송 ───────────────────────────────────────
const statusOf = o => (o.canceledAt ? '취소' : o.openedAt ? '받음' : stageText(o));
function ordersPage(app) {
  const all = [...app.state.orders].reverse();
  return page(head(app, '주문한 것'),
    all.length ? h('ul', { class: 'lines' }, all.map(o => h('li', {}, line([h('small', {}, dayText(o.at)), h('span', { class: 'name' }, orderName(o))], statusOf(o), () => go(app, 'order', { id: o.id }), { lead: pic(o.items[0]), cls: 'shop-row' }))))
      : h('h2', { class: 'ask' }, '아직 주문한 게 없어.'));
}

/** 오무엘 택배사: 오는 것과 받은 것. 언제 오는지는 적지 않는다. */
function courierPage(app) {
  const open = S.openOrders(app.state), old = app.state.orders.filter(o => o.openedAt).reverse(), here = open.filter(o => trackOf(o).arrived), way = open.filter(o => !here.includes(o));
  const row = (o, value, run) => h('li', {}, line([!trackOf(o).canCancel && h('small', {}, waybill(o)), h('span', { class: 'name' }, orderName(o))], value, run, { lead: pic(o.items[0]), cls: 'shop-row' }));
  const part = (name, list, value, run) => list.length > 0 && h('section', {}, h('h2', { class: 'shop-h' }, name), h('ul', { class: 'lines' }, list.map(o => row(o, value(o), () => run(o)))));
  const see = o => go(app, 'order', { id: o.id });
  return page(head(app, COURIER), !open.length && !old.length && h('h2', { class: 'ask' }, '오는 택배가 없어.'),
    part('도착', here, () => '열기', o => unbox(app, o)), part('오는 중', way, stageText, see), part('받은 택배', old, o => dayText(o.openedAt), see));
}

let refresh = null;
function orderPage(app) {
  const { state } = app, o = state.orders.find(x => x.id === app.page.id);
  if (!o) return ordersPage(app);
  const t = trackOf(o), live = !o.canceledAt && !o.openedAt;
  clearTimeout(refresh);
  if (live && t.next) refresh = setTimeout(() => { if (app.tab === 'omuel' && app.page?.id === o.id && !document.querySelector('dialog[open]')) app.render(); }, Math.min(2 ** 31 - 1, t.next - Date.now() + 500));
  return page(head(app, COURIER),
    h('section', { class: 'stack' }, h('h2', { class: 'ask' }, o.canceledAt ? '취소한 주문' : o.openedAt ? '받은 택배' : stageText(o)),
      !o.canceledAt && h('ol', { class: 'track', style: { '--at': t.stage / (STAGE_NAMES.length - 1) } }, STAGE_NAMES.map((name, i) => h('li', { class: i <= t.stage ? 'on' : '', 'aria-current': i === t.stage ? 'step' : null }, i === t.stage && h('i', {}, icon(i === 4 ? 'box' : 'truck', 18)), h('span', {}, name)))),
      live && t.arrived && h('button', { class: 'btn primary', onclick: () => unbox(app, o) }, '상자 열기')),
    h('ul', { class: 'lines' }, o.items.map(i => h('li', { class: 'line shop-row' }, pic(i), h('span', { class: 'what' }, nameOf(i), paidTag(i))))),
    table([[o.canceledAt ? '돌려받은 돈' : '결제한 돈', won(o.total)], !o.canceledAt && ['운송장', !t.canCancel && `${COURIER} ${waybill(o)}`], ['배송 요청', o.request]]),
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
    return line([h('small', {}, arrived ? '도착했어' : stageText(o)), h('span', {}, orderName(o))], arrived ? '열기' : '', () => (arrived ? unbox(app, o) : go(app, 'order', { id: o.id })), { lead: icon(arrived ? 'box' : 'truck', 24), cls: 'gearline' });
  }));
}

export const SHOP = { shop: shopPage, sale: salePage, goods: goodsPage, brands: brandsPage, brand: brandPage, find: findPage, item: itemPage, cart: cartPage, orders: ordersPage, order: orderPage, courier: courierPage };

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
    s('g', { class: 'label', transform: 'translate(168 146)' }, s('rect', { width: 92, height: 74, rx: 2, fill: '#fdfdfb' }), s('rect', { width: 92, height: 13, rx: 2, fill: '#475e7b' }), s('text', { x: 6, y: 10, fill: '#fff', 'font-size': 8.5, 'font-weight': 700 }, COURIER),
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
      goods.append(...items.slice(0, 4).map((g, i, all) => { const img = h('img', { src: shopPhoto(product(g.id), g.finish), alt: '' }); img.style.setProperty('--n', i); img.style.setProperty('--x', `${(i - (all.length - 1) / 2) * 58 / Math.max(1, all.length - 1)}%`); return img; }));
      box.classList.add('open');
      items.forEach((g, i) => setTimeout(() => { if (box.isConnected) hear(product(g.id), S.headOf(state, g)?.id); }, 900 + i * 420));
      const one = items.length === 1 && items[0];
      foot.replaceChildren(items.length ? h('ul', { class: 'lines', 'aria-live': 'polite' }, items.map(g => h('li', { class: 'line gearline' }, h('span', { class: 'what' }, nameOf(g))))) : '',
        h('button', { class: 'btn primary', onclick: () => { close(); if (one) app.go('drums', { name: 'gear', id: one.uid }); else app.go('drums'); } }, '내 드럼에서 보기'));
      foot.querySelector('button').focus({ preventScroll: true });
    } }, '상자 열기'));
    return [box, foot];
  }, { onclose: () => { if (opened) app.render(); } });
}
