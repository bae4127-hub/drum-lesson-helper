// 쇼핑몰의 상품과 택배 규칙. 배송은 주문한 시각에서 계산하므로 앱을 꺼 두어도 진행된다.
import { product, isBulky, inches, listPrice } from './gear.js';
import { SKINS } from './game.js';
import { dayKey, addDays, weekday } from './time.js';
import { dice, onShelf, arrivals, inStock, openScenes } from './stock.js';

export const STORE = '둥둥악기', COURIER = '오무엘 택배사';
export const CUTOFF_HOUR = 14; // 오후 2시까지 결제하면 그날 보낸다
export const FREE_SHIPPING = 50000, SHIPPING_FEE = 3000;
export const REQUESTS = ['문 앞', '직접 수령', '경비실', '벨 없이 문 앞'];

export const shippingFee = sum => (sum === 0 || sum >= FREE_SHIPPING ? 0 : SHIPPING_FEE);
/** v5까지의 주문에는 지금은 없는 상품이 있을 수 있다. */
const nameOf = id => { const p = product(id); return p ? `${p.brand} ${p.name}` : `앱 색 ${SKINS.find(k => k.id === id)?.name ?? ''}`.trim(); };
export const orderName = order => `${nameOf(order.items[0].id)}${order.items.length > 1 ? ` 외 ${order.items.length - 1}개` : ''}`;

// ── 이번 주 할인 ──────────────────────────────────────
// 월요일마다 바뀐다. 날짜로 정해지므로 같은 주에는 언제 열어도 같고, 지난주에 할인한 것과 이달에 들어온 것은 나오지 않는다.
// 첫 화면의 세일 사진에 걸 수 있는 것이 적어도 하나는 들어 있다. 주중에 달이 바뀌어 품절된 것은 빠진다.
const CUTS = [30, 25, 20, 20, 15, 15, 10, 10, 5, 5];
export const mondayOf = day => addDays(day, -((weekday(day) + 6) % 7));
const mixed = (week, id) => pick({ id: `${week}/${id}` }, 'sale', 2 ** 31);
function drawn(week, skip = new Set()) {
  const out = [], kinds = {}, noon = at(week, 12), young = new Set(arrivals(noon).map(p => p.id)), faces = openScenes(noon).map(x => x.lead);
  for (const p of onShelf(noon).map(p => [mixed(week, p.id), p]).sort((a, b) => a[0] - b[0]).map(x => x[1])) {
    if (skip.has(p.id) || young.has(p.id) || p.added > week || (kinds[p.kind] ?? 0) >= 2 || (out.length === CUTS.length - 1 && ![...out, p.id].some(id => faces.includes(id)))) continue;
    kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
    out.push(p.id);
    if (out.length === CUTS.length) break;
  }
  return out;
}
const FIRST = '2026-12-21'; // 첫 할인을 한 주. 여기서부터 한 주씩 이어 뽑는다
let week = null, month = null, cuts = new Map();
/** 이번 주에 할인하는 상품: Map(상품 → 할인율 %). 할인율이 큰 것부터 */
export function saleOf(now = Date.now()) {
  const day = dayKey(now), w = mondayOf(day);
  if (w !== week || day.slice(0, 7) !== month) {
    let ids = [];
    for (let at = w < FIRST ? w : FIRST; at <= w; at = addDays(at, 7)) ids = drawn(at, new Set(ids));
    week = w; month = day.slice(0, 7); cuts = new Map(ids.map((id, i) => [id, CUTS[i]]).filter(([id]) => inStock(id, now)));
  }
  return cuts;
}
const cutPrice = (price, percent = 0) => Math.round(price * (100 - percent) / 100 / 100) * 100;
/** 한 줄의 값. 북에 함께 끼우는 상피와 하피도 따로 할인된다. was는 할인하기 전 값 */
export function costOf(line, now = Date.now()) {
  const sale = saleOf(now), p = product(line.id), own = listPrice(line);
  const [[top, headPrice], [low, resoPrice]] = [line.head, line.reso].map(id => { const film = product(id)?.sizes?.[inches(p)] ?? 0; return [film, sale.has(id) ? cutPrice(film, sale.get(id)) : film]; });
  return { price: (sale.has(p.id) ? cutPrice(own, sale.get(p.id)) : own) + headPrice + resoPrice, was: own + top + low, headPrice, resoPrice, off: sale.get(p.id) ?? 0 };
}

// ── 택배 ──────────────────────────────────────────────
const MIN = 60000;
const at = (day, h, m = 0) => { const [y, mo, d] = day.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
/** 일요일에는 보내지도 나르지도 않는다. */
const workday = day => (weekday(day) === 0 ? addDays(day, 1) : day);
/** 주문마다 다르지만 언제 계산해도 같은 0 이상 n 미만의 수 */
const pick = (order, salt, n) => dice(`${order.id}${salt}`) % n;
export const waybill = order => `${6000 + pick(order, 'a', 4000)}-${String(pick(order, 'b', 10000)).padStart(4, '0')}-${String(pick(order, 'c', 10000)).padStart(4, '0')}`;

/** 배송의 모든 단계와 시각 */
export function stepsOf(order) {
  const paid = order.at, day = dayKey(paid);
  const ship = workday(new Date(paid).getHours() < CUTOFF_HOUR ? day : addDays(day, 1));
  let come = workday(addDays(ship, 1));
  const bulky = order.items.some(i => { const p = product(i.id); return p && isBulky(p); }), middle = come;
  if (bulky) come = workday(addDays(come, 1));
  const arrive = at(come, 11, pick(order, 'arrive', 420));
  return [
    { key: 'paid', at: paid, name: '결제 완료', place: STORE },
    { key: 'ready', at: Math.max(paid + 10 * MIN, at(ship, 9)), name: '상품 준비 중', place: STORE },
    { key: 'pickup', at: at(ship, 17, pick(order, 'pickup', 80)), name: '집화처리', place: '오무엘 택배사 서울 영업소' },
    { key: 'load', at: at(ship, 21, pick(order, 'load', 110)), name: '간선상차', place: '서울 물류터미널' },
    bulky && { key: 'hub', at: at(middle, 13, pick(order, 'hub', 120)), name: '간선하차', place: '중부 물류터미널' },
    { key: 'unload', at: at(come, 5, pick(order, 'unload', 100)), name: '간선하차', place: '우리 동네 영업소' },
    { key: 'out', at: at(come, 8, 20 + pick(order, 'out', 70)), name: '배송 출발', place: '우리 동네 영업소' },
    { key: 'done', at: arrive, name: '배송 완료', place: '내 연습실' },
  ].filter(Boolean);
}

/** 지금 어디쯤 왔는가 */
export function trackOf(order, now = Date.now()) {
  const steps = stepsOf(order), past = steps.filter(s => s.at <= now), last = past.at(-1) ?? steps[0];
  const arrive = steps.at(-1).at;
  return {
    past, last, arrive, arrived: now >= arrive,
    next: steps.find(s => s.at > now)?.at ?? null,
    canCancel: now < steps.find(s => s.key === 'pickup').at,
  };
}

const hour = h => `${h < 12 ? '오전' : '오후'} ${h > 12 ? h - 12 : h}시`;
export const timeText = ts => { const d = new Date(ts); return `${hour(d.getHours()).replace('오전 0시', '오전 12시')} ${String(d.getMinutes()).padStart(2, '0')}분`; };
/** 지난 날: 오늘, 어제, 12월 21일 */
export function dayText(ts, now = Date.now()) {
  const day = dayKey(ts), today = dayKey(now), [, m, d] = day.split('-').map(Number);
  return day === today ? '오늘' : day === addDays(today, -1) ? '어제' : `${m}월 ${d}일`;
}
/** 지금의 단계. 언제 오는지는 앱 어디에서도 알려 주지 않는다: 택배는 설레야 하니까. */
export const stageText = (order, now = Date.now()) => { const t = trackOf(order, now); return t.arrived ? '도착' : t.last.name; };
