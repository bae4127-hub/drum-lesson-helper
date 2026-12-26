// 쇼핑몰의 상품과 택배 규칙. 배송은 주문한 시각에서 계산하므로 앱을 꺼 두어도 진행된다.
import { PRODUCTS, product, isBulky, inches, listPrice } from './gear.js';
import { SKINS } from './game.js';
import { dayKey, addDays, weekday, WEEKDAYS } from './time.js';

export const STORE = '둥둥악기', COURIER = '둥둥택배';
export const CUTOFF_HOUR = 14; // 오후 2시까지 결제하면 그날 보낸다
export const FREE_SHIPPING = 50000, SHIPPING_FEE = 3000;
export const REQUESTS = ['문 앞에 놓아 주세요', '직접 받을게요', '경비실에 맡겨 주세요', '벨을 누르지 말아 주세요'];

export const shippingFee = sum => (sum === 0 || sum >= FREE_SHIPPING ? 0 : SHIPPING_FEE);
/** v5까지의 주문에는 지금은 없는 상품이 있을 수 있다. */
const nameOf = id => { const p = product(id); return p ? `${p.brand} ${p.name}` : `앱 색 ${SKINS.find(k => k.id === id)?.name ?? ''}`.trim(); };
export const orderName = order => `${nameOf(order.items[0].id)}${order.items.length > 1 ? ` 외 ${order.items.length - 1}개` : ''}`;

// ── 이번 주 할인 ──────────────────────────────────────
// 월요일마다 바뀐다. 날짜로 정해지므로 같은 주에는 언제 열어도 같고, 지난주에 할인한 것은 이번 주에 나오지 않는다.
const CUTS = [30, 25, 20, 20, 15, 15, 10, 10, 5, 5];
export const mondayOf = day => addDays(day, -((weekday(day) + 6) % 7));
const mixed = (week, id) => pick({ id: `${week}/${id}` }, 'sale', 2 ** 31);
function drawn(week, skip = new Set()) {
  const out = [], kinds = {};
  for (const p of PRODUCTS.map(p => [mixed(week, p.id), p]).sort((a, b) => a[0] - b[0]).map(x => x[1])) {
    if (skip.has(p.id) || (kinds[p.kind] ?? 0) >= 2) continue;
    kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
    out.push(p.id);
    if (out.length === CUTS.length) break;
  }
  return out;
}
const FIRST = '2026-12-21'; // 첫 할인을 한 주. 여기서부터 한 주씩 이어 뽑는다
let week = null, cuts = new Map();
/** 이번 주에 할인하는 상품: Map(상품 → 할인율 %). 할인율이 큰 것부터 */
export function saleOf(now = Date.now()) {
  const w = mondayOf(dayKey(now));
  if (w !== week) {
    let ids = [];
    for (let at = w < FIRST ? w : FIRST; at <= w; at = addDays(at, 7)) ids = drawn(at, new Set(ids));
    week = w; cuts = new Map(ids.map((id, i) => [id, CUTS[i]]));
  }
  return cuts;
}
const cutPrice = (price, percent = 0) => Math.round(price * (100 - percent) / 100 / 100) * 100;
/** 한 줄의 값. 북에 함께 끼우는 헤드도 따로 할인된다. was는 할인하기 전 값 */
export function costOf(line, now = Date.now()) {
  const sale = saleOf(now), p = product(line.id), h = product(line.head), size = h && inches(p);
  const own = listPrice(line), film = h?.sizes?.[size] ?? 0, headPrice = film && (sale.has(h.id) ? cutPrice(film, sale.get(h.id)) : film);
  return { price: (sale.has(p.id) ? cutPrice(own, sale.get(p.id)) : own) + headPrice, was: own + film, headPrice, off: sale.get(p.id) ?? 0 };
}

// ── 택배 ──────────────────────────────────────────────
const MIN = 60000;
const at = (day, h, m = 0) => { const [y, mo, d] = day.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
/** 일요일에는 보내지도 나르지도 않는다. */
const workday = day => (weekday(day) === 0 ? addDays(day, 1) : day);
/** 주문마다 다르지만 언제 계산해도 같은 0 이상 n 미만의 수 */
function pick(order, salt, n) {
  let x = 2166136261;
  for (const c of `${order.id}${salt}`) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  return ((x ^ (x >>> 13)) >>> 0) % n;
}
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
    { key: 'pickup', at: at(ship, 17, pick(order, 'pickup', 80)), name: '집화처리', place: `${COURIER} 서울 영업소` },
    { key: 'load', at: at(ship, 21, pick(order, 'load', 110)), name: '간선상차', place: '서울 물류터미널' },
    bulky && { key: 'hub', at: at(middle, 13, pick(order, 'hub', 120)), name: '간선하차', place: '중부 물류터미널' },
    { key: 'unload', at: at(come, 5, pick(order, 'unload', 100)), name: '간선하차', place: '우리 동네 영업소' },
    { key: 'out', at: at(come, 8, 20 + pick(order, 'out', 70)), name: '배송 출발', place: '우리 동네 영업소' },
    { key: 'done', at: arrive, name: '배송 완료', place: '내 연습실' },
  ].filter(Boolean);
}

export const STAGE_NAMES = ['결제완료', '준비중', '배송중', '배송출발', '도착'];
const STAGE_OF = { paid: 0, ready: 1, pickup: 2, load: 2, hub: 2, unload: 2, out: 3, done: 4 };

/** 지금 어디쯤 왔는가 */
export function trackOf(order, now = Date.now()) {
  const steps = stepsOf(order), past = steps.filter(s => s.at <= now), last = past.at(-1) ?? steps[0];
  const arrive = steps.at(-1).at;
  return {
    past, last, stage: STAGE_OF[last.key], arrive, arrived: now >= arrive,
    next: steps.find(s => s.at > now)?.at ?? null,
    canCancel: now < steps.find(s => s.key === 'pickup').at,
  };
}

const hour = h => `${h < 12 ? '오전' : '오후'} ${h > 12 ? h - 12 : h}시`;
export const timeText = ts => { const d = new Date(ts); return `${hour(d.getHours()).replace('오전 0시', '오전 12시')} ${String(d.getMinutes()).padStart(2, '0')}분`; };
export function dayText(ts, now = Date.now()) {
  const day = dayKey(ts), today = dayKey(now), [, m, d] = day.split('-').map(Number), w = WEEKDAYS[weekday(day)];
  return `${day === today ? '오늘' : day === addDays(today, 1) ? '내일' : day === addDays(today, 2) ? '모레' : `${m}월 ${d}일`}(${w})`;
}
/** 도착 예정. 배송이 출발하면 두 시간 폭으로 좁혀 알려 준다. */
export function etaText(order, now = Date.now()) {
  const t = trackOf(order, now), h = new Date(t.arrive).getHours();
  return `${dayText(t.arrive, now)}${t.last.key === 'out' ? ` ${hour(h)}~${hour(h + 2)} 사이` : ''} 도착 예정`;
}
/** 지금 결제하면 언제 오는가. 마감 전이면 남은 시간도 알려 준다. */
export function promise(ids, now = Date.now()) {
  const draft = { id: 'x', at: now, items: ids.map(id => ({ id })) }, d = new Date(now), left = CUTOFF_HOUR * 60 - d.getHours() * 60 - d.getMinutes();
  const hurry = left > 0 && d.getDay() !== 0 ? `${left >= 60 ? `${Math.floor(left / 60)}시간 ` : ''}${left % 60 ? `${left % 60}분 ` : ''}안에 결제하면 ` : '지금 결제하면 ';
  return { day: dayText(stepsOf(draft).at(-1).at, now), hurry };
}
