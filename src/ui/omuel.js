// 오무엘의 첫 화면은 악기점이다. 저절로 넘어가는 진열창, 잔액, 도착한 상자가 먼저 보이고, 줄 하나 아래부터 물건을 고르는 곳이다.
// 금융과 택배사는 언제나 위의 한 줄에 있다.
import { h, icon, figure } from './dom.js';
import { SHOP, go, bar, look, pic, tag, title, rail, plate, storyPhoto, storyTile, playButton, brandWall } from './shop.js';
import { bankPage, wallet } from './bank.js';
import { COURIER_PAGES, porch, boxPic } from './courier.js';
import { arrangePage, wantedPage } from './arrange.js';
import { turning } from './turn.js';
import * as S from '../store.js';
import { product, inches } from '../gear.js';
import { saleOf, trackOf, stageText, orderName } from '../shop.js';
import { shelves, slidesOf, storiesOf, seenOf, saleWeek, priceOf, headsForMine, restOfMine, reachOf, frontOrder } from '../shelf.js';
import { arrivals } from '../stock.js';

const PAGES = { bank: bankPage, ...SHOP, ...COURIER_PAGES, arrange: arrangePage, wanted: wantedPage };
export const render = app => (PAGES[app.page?.name] ?? front)(app);

/** 진열창의 한 장: 사진, 그 위의 글, 누르면 갈 곳 */
const SLIDE = {
  exhibit: (app, x) => [() => go(app, 'exhibit'), h('small', {}, `${x.month}월 기획전`), h('b', {}, x.title), h('small', {}, x.note)],
  sale: app => [() => go(app, 'sale'), h('small', {}, saleWeek()), h('b', {}, '이번 주 세일'), h('span', { class: 'shop-cost big' }, h('span', { class: 'now figure' }, figure(`최대 ${Math.max(...saleOf().values())}%`)))],
  fresh: app => [() => go(app, 'fresh'), h('small', {}, `${new Date().getMonth() + 1}월`), h('b', {}, '이달의 입고'), h('small', {}, `${arrivals().length}개`)],
  item(app, { id, lead, finish, set }) {
    if (!set) return [() => look(app, lead, { finish }), h('small', {}, lead.brand), h('b', { class: lead.name.length > 20 && 'long' }, lead.name), tag(priceOf(lead), { big: true })];
    const { sum, items } = S.bill(set);
    return [() => go(app, 'story', { id }), h('small', {}, `${lead.brand} · ${set.length}개`), h('b', {}, storiesOf().find(x => x.id === id).title), tag({ price: sum, was: items.reduce((n, i) => n + i.was, 0), headPrice: 1, off: 0 }, { big: true })];
  },
};
function show(app, slides) {
  return turning(slides.map(x => { const [run, ...text] = SLIDE[x.as](app, x); return { id: x.id, light: x.light, el: h('div', { class: 'turn-slide' }, h('button', { class: 'om-story', onclick: run }, storyPhoto(x, { later: true }), plate(x, text)), playButton(x.lead)) }; }), '소개하는 상품');
}
const story = (app, x) => h('section', { class: 'om-feature' }, storyTile(app, x), rail(app, x.list.slice(0, 10), { finish: p => x.set?.find(i => i.id === p.id)?.finish ?? null }));

function parcels(app) {
  const open = [...S.openOrders(app.state)].reverse(), here = open.filter(o => trackOf(o).arrived), way = open.filter(o => !here.includes(o)), to = () => app.go('omuel', { name: 'courier' });
  return open.length > 0 && h('section', { class: 'om-parcels' }, title(here.length ? '도착한 택배' : '오는 택배', null, to), here.length ? porch(app, here, 'lane')
    : h('ul', { class: 'way-porch lane' }, way.map(o => h('li', {}, h('button', { onclick: () => go(app, 'order', { id: o.id }) }, boxPic(o), h('span', { class: 'name' }, stageText(o)), h('small', {}, orderName(o)))))));
}
/** 새로운 부분의 시작. 위에 줄이 하나 있다. 담을 것이 없으면 줄도 없다 */
const part = (...kids) => kids.some(Boolean) && h('div', { class: 'om-part' }, kids);

/** 제목만 보이다가 누르면 펼쳐지는 부분. 앱을 켤 때는 접혀 있고, 펼친 것은 다른 화면에 다녀와도 그대로다 */
const unfolded = new Set();
function fold(name, body) {
  const inner = h('div', { class: 'om-folded', id: `fold-${name}` }, h('div', {}, body)), button = h('button', { 'aria-controls': inner.id, onclick: () => { if (!unfolded.delete(name)) unfolded.add(name); draw(); } }, h('b', {}, name), icon('next', 20));
  const el = h('section', { class: 'om-fold' }, h('h2', { class: 'om-h' }, button), inner);
  const draw = () => { const open = unfolded.has(name); el.classList.toggle('open', open); button.setAttribute('aria-expanded', String(open)); inner.inert = !open; };
  draw();
  return el;
}

function front(app) {
  const { state } = app, slides = slidesOf(), days = storiesOf().filter(x => !slides.some(s => s.id === x.id)), fresh = arrivals(), seen = seenOf(state.seen), card = wallet(app);
  const heads = headsForMine(state.gear, g => S.wearOf(state, g)), rest = restOfMine(state.gear), near = reachOf(S.balance(state)), drum = heads && product(heads.drum.id);
  app.live = { tick: card.draw };
  const blocks = {
    show: () => h('div', { class: 'om-first' }, show(app, slides), card.el),
    parcels: () => parcels(app),
    story1: () => days[0] && story(app, days[0]),
    story2: () => days[1] && story(app, days[1]),
    stories: () => days.length > 2 && h('section', {}, title('기획전'), h('div', { class: 'om-tiles' }, days.slice(2, 8).map(x => storyTile(app, x)))),
    seen: () => seen.length > 0 && h('section', {}, title('최근 본 상품'), rail(app, seen)),
    kinds: () => fold('카테고리', h('nav', { class: 'om-kinds', 'aria-label': '카테고리' }, shelves().map(k => h('button', { onclick: () => go(app, 'goods', { id: k.id }) }, pic(k.face), h('span', {}, k.name))))),
    fresh: () => fresh.length > 0 && h('section', { class: 'om-fresh' }, title('이달의 입고', `${fresh.length}개`, () => go(app, 'fresh')), rail(app, fresh)),
    brands: () => fold('브랜드', brandWall(app)),
    heads: () => heads && h('section', {}, title('내 드럼에 맞는 헤드', `${drum.name} ${inches(drum)}″${heads.worn >= .6 ? ' · 많이 닳은 헤드' : ''}`), rail(app, heads.list, { size: inches(drum) })),
    series: () => rest && h('section', {}, title('내 드럼과 같은 시리즈', `${rest.of.brand} ${rest.of.name}`), rail(app, rest.list)),
    reach: () => near.length > 0 && h('section', {}, title('잔액으로 가능', `${near.length}개`), rail(app, near.slice(0, 12))),
  };
  // 이어지는 같은 무리는 줄 하나 아래에 모은다. 접는 것은 제 줄이 있고, 맨 위의 진열창과 그 밑의 택배에는 줄이 없다
  const out = [];
  let group = null;
  for (const [id, el] of frontOrder(state.front).map(id => [id, blocks[id]()]).filter(x => x[1])) {
    const bare = GROUP[id] === 'fold' || (id === 'show' && !out.length) || (id === 'parcels' && (!out.length || group === 'top'));
    if (!bare && group === GROUP[id] && group !== 'top') out.at(-1).append(el); else out.push(bare ? el : part(el));
    group = bare && GROUP[id] === 'top' ? 'top' : bare || GROUP[id] === 'top' ? null : GROUP[id];
  }
  return h('div', { class: 'page om shop front' }, bar(app, 'shop'), out);
}
const GROUP = { show: 'top', parcels: 'top', story1: 'story', story2: 'story', stories: 'story', seen: 'seen', kinds: 'fold', fresh: 'fresh', brands: 'fold', heads: 'mine', series: 'mine', reach: 'mine' };
