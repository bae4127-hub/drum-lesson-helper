// 오무엘: 악기점, 오무엘 금융, 오무엘 택배사
import { h, icon } from './dom.js';
import { SHOP } from './shop.js';
import { bankPage } from './bank.js';
import { trackOf } from '../shop.js';
import { onSale } from '../shelf.js';
import { won } from '../game.js';
import * as S from '../store.js';

const PAGES = { bank: bankPage, ...SHOP };
export const render = app => (PAGES[app.page?.name] ?? home)(app);

function home(app) {
  const { state } = app, open = S.openOrders(state), here = open.filter(o => trackOf(o).arrived).length, way = open.length - here;
  const door = (name, page, facts) => h('li', {}, h('button', { class: 'line', onclick: () => app.go('omuel', { name: page }) }, h('span', { class: 'what' }, h('b', {}, name), facts.filter(Boolean).map(x => h('small', {}, x))), icon('next', 18)));
  return h('div', { class: 'page omuel' }, h('header', { class: 'hero top' }, h('h1', {}, '오무엘')),
    h('ul', { class: 'lines' },
      door('악기점', 'shop', [onSale().length > 0 && `이번 주 세일 ${onSale().length}개`]),
      door('오무엘 금융', 'bank', [won(S.balance(state))]),
      door('오무엘 택배사', 'courier', [[here && `도착 ${here}개`, way && `오는 중 ${way}개`].filter(Boolean).join(' · ')])));
}
