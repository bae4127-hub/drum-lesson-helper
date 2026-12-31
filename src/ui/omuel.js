// 오무엘의 첫 화면은 악기점이다. 오늘의 진열창, 잔액, 도착한 상자가 먼저 보이고, 금융과 택배사는 언제나 위의 한 줄에 있다.
import { h } from './dom.js';
import { SHOP, go, bar, pic, tag, title, rail, plate, storyPhoto, storyTile, playButton, brandWall } from './shop.js';
import { bankPage, wallet } from './bank.js';
import { COURIER_PAGES, porch, boxPic } from './courier.js';
import * as S from '../store.js';
import { product, inches } from '../gear.js';
import { trackOf, stageText, orderName } from '../shop.js';
import { SHELVES, storiesOf, onSale, saleWeek, priceOf, headsForMine, restOfMine, reachOf } from '../shelf.js';

const PAGES = { bank: bankPage, ...SHOP, ...COURIER_PAGES };
export const render = app => (PAGES[app.page?.name] ?? front)(app);

/** 오늘의 진열창: 기획전 사진 한 장과 그 주인공. 세트면 한 벌의 값 */
function cover(app, story) {
  const { lead, set } = story, price = set ? { price: S.bill(set).sum, was: S.bill(set).items.reduce((n, i) => n + i.was, 0), headPrice: 1, off: 0 } : priceOf(lead);
  return h('section', { class: 'om-cover' }, h('button', { class: 'om-story', onclick: () => (set ? go(app, 'story', { id: story.id }) : go(app, 'item', { id: lead.id })) }, storyPhoto(story, { eager: true }),
    plate(story, h('small', {}, set ? `${lead.brand} · ${set.length}개` : lead.brand), h('b', {}, set ? story.title : lead.name), tag(price, { big: true }))), playButton(lead));
}
const story = (app, x) => h('section', { class: 'om-feature' }, storyTile(app, x), rail(app, x.list.slice(0, 10), { finish: p => x.set?.find(i => i.id === p.id)?.finish ?? null }));

function parcels(app) {
  const open = [...S.openOrders(app.state)].reverse(), here = open.filter(o => trackOf(o).arrived), way = open.filter(o => !here.includes(o)), to = () => app.go('omuel', { name: 'courier' });
  return open.length > 0 && h('section', { class: 'om-parcels' }, title(here.length ? '도착한 택배' : '오는 택배', null, to), here.length ? porch(app, here, 'lane')
    : h('ul', { class: 'way-porch lane' }, way.map(o => h('li', {}, h('button', { onclick: () => go(app, 'order', { id: o.id }) }, boxPic(o), h('span', { class: 'name' }, stageText(o)), h('small', {}, orderName(o)))))));
}

function front(app) {
  const { state } = app, days = storiesOf(), sale = onSale(), heads = headsForMine(state.gear, g => S.wearOf(state, g)), rest = restOfMine(state.gear), near = reachOf(S.balance(state)), seen = state.seen.map(product).filter(Boolean), card = wallet(app), drum = heads && product(heads.drum.id);
  app.live = { tick: card.draw };
  return h('div', { class: 'page om shop front' }, bar(app, 'shop'), h('div', { class: 'om-first' }, cover(app, days[0]), card.el), parcels(app),
    h('nav', { class: 'om-kinds', 'aria-label': '종류' }, SHELVES.map(k => h('button', { onclick: () => go(app, 'goods', { id: k.id }) }, pic(k.face), h('span', {}, k.name)))),
    sale.length > 0 && h('section', { class: 'om-sale' }, title('이번 주 세일', saleWeek(), () => go(app, 'sale')), rail(app, sale)),
    story(app, days[1]),
    heads && h('section', {}, title('내 드럼에 맞는 헤드', `${drum.name} ${inches(drum)}″${heads.worn >= .01 ? ` · 헤드 ${Math.floor(heads.worn * 100)}% 닳음` : ''}`), rail(app, heads.list, { size: inches(drum) })),
    rest && h('section', {}, title('내 드럼과 같은 시리즈', `${rest.of.brand} ${rest.of.name}`), rail(app, rest.list)),
    story(app, days[2]),
    near.length > 0 && h('section', {}, title('잔액으로 가능', `${near.length}개`), rail(app, near.slice(0, 12))),
    h('section', {}, title('기획전'), h('div', { class: 'om-tiles' }, days.slice(3, 9).map(x => storyTile(app, x)))),
    seen.length > 0 && h('section', {}, title('최근 본 상품'), rail(app, seen)),
    h('section', {}, title('브랜드'), brandWall(app)));
}
