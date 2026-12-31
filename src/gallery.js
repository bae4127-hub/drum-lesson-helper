// 전시장의 규칙: 카펫 위 어디에 무엇이 설 수 있고, 얼마나 기울고, 어떻게 기억하는가. 화면은 모른다.
// 보여 주는 것은 따로 노는 층이다. 전시해도 무대(setup), 가구의 자리(racks), 보관함(stored)은 그대로다.
import { product, isDrum } from './gear.js';
import { dims, isCymbal } from './room.js';

const { min, max, hypot, round, cos, sin, PI, abs } = Math, clamp = (v, a, b) => min(b, max(a, v));
/** 카펫 가운데가 원점. x 오른쪽, y 위, z 보는 사람 쪽(m). 방과 조명은 art/gallery.py에서 빛을 구운 자리와 같다. */
export const RUG = { w: 2.3, d: 1.7, h: .012 };
export const LAMPS = [{ id: 'arc', name: '아치 조명' }, { id: 'globe', name: '유리 구 조명' }, { id: 'picture', name: '그림 조명' }];
const BASE = .125, EDGE = .15, GAP = .02; // 받침 원판의 반지름, 카펫 끝에서 떨어지는 만큼, 악기 사이
/** 움직이지 않는 것: 유리 구와 그 발, 아치 조명의 돌과 기둥, 갓. [x, z, 반지름, 아래, 위] */
const FIXED = [[-1.06, -1.02, .165, 1.135, 1.465], [-1.06, -1.02, .13, 0, 1.135], [1.12, -1.12, .17, 0, .55], [1.07, -1.03, .06, .55, 1.75], [.42, .22, .17, 1.96, 2.6]];

/** 종류마다: 앞줄과 뒷줄의 높이, 기울기의 끝과 처음, 처음 방향, 잘 어울리는 앞뒤 자리. 뒤로 갈수록 받침이 길어져 앞의 것에 가리지 않는다. */
const STANCE = {
  snare: { low: .50, high: .98, lo: -20, hi: 90, tilt: 30, turn: -14, at: .30 }, tom: { low: .58, high: 1.10, lo: -20, hi: 90, tilt: 32, turn: 12, at: -.15 }, floor: { low: .40, high: .62, lo: -12, hi: 60, tilt: 14, turn: -10, at: .05 },
  kick: { low: 0, high: 0, lo: 0, hi: 0, tilt: 0, turn: 24, at: -.05 }, hihat: { low: .74, high: 1.24, lo: -10, hi: 70, tilt: 20, turn: 0, at: -.2 }, crash: { low: .86, high: 1.44, lo: -10, hi: 90, tilt: 58, turn: 14, at: -.5 },
  ride: { low: .84, high: 1.40, lo: -10, hi: 90, tilt: 60, turn: -14, at: -.5 }, splash: { low: .78, high: 1.36, lo: -10, hi: 90, tilt: 56, turn: 0, at: -.3 }, china: { low: .86, high: 1.44, lo: -10, hi: 90, tilt: 58, turn: -8, at: -.5 },
  cowbell: { low: .52, high: .96, lo: -30, hi: 60, tilt: 12, turn: 32, at: .35 }, head: { low: .56, high: 1.06, lo: 20, hi: 90, tilt: 74, turn: 10, at: .1 }, stick: { low: .42, high: .84, lo: 0, hi: 60, tilt: 20, turn: 18, at: .5 },
};
/** 악기 하나의 몸집. reach는 어느 쪽으로 돌리고 기울여도 넘지 않는 반지름이라, 놓은 다음에는 마음껏 돌려도 부딪히지 않는다. */
export function bodyOf(g) {
  const p = product(g?.id); if (!p) return null;
  const { r, d } = p.kind === 'cowbell' ? { r: .075, d: .08 } : p.kind === 'stick' ? { r: .205, d: .03 } : dims(p, g), s = STANCE[p.kind];
  return { kind: p.kind, r, d: isCymbal(p.kind) || p.kind === 'head' ? 0 : d, ...s, reach: isDrum(p) ? hypot(r + .02, d / 2 + .02) : r + .005, foot: p.kind === 'kick' ? hypot(r * .8, d / 2) : BASE };
}
/** 받침 위, 몸 가운데의 높이 */
export const rise = (b, z) => (b.kind === 'kick' ? RUG.h + b.r + .052 : RUG.h + b.low + (b.high - b.low) * clamp(.5 - z / RUG.d, 0, 1));
const cuts = (a, z, [lo, hi]) => { const y = rise(a, z); return y - a.reach < hi && y + a.reach > lo; };
/** 둘이 함께 설 수 있는가. 높이가 겹치면 옆으로 떨어져야 하고, 높이가 다르면 서로의 기둥만 비키면 된다. */
function apart(a, x, z, b, u, v) {
  const q = hypot(x - u, z - v); if (q < a.foot + b.foot + .01) return false;
  if (cuts(a, z, [rise(b, v) - b.reach, rise(b, v) + b.reach])) return q >= a.reach + b.reach + GAP;
  const low = rise(a, z) < rise(b, v) ? a : b; return q >= low.reach + .03;
}
const within = (b, x, z) => { const m = b.kind === 'kick' ? b.r * .85 : EDGE; return abs(x) <= RUG.w / 2 - m && abs(z) <= RUG.d / 2 - m; };
/** others: [{ body, x, z }] */
export function fits(b, x, z, others) {
  return within(b, x, z) && FIXED.every(([u, v, r, lo, hi]) => !cuts(b, z, [lo, hi]) || hypot(x - u, z - v) >= r + b.reach + GAP) && others.every(o => apart(b, x, z, o.body, o.x, o.z));
}
/** 바라는 자리에서 가장 가까운 설 자리. 손가락을 따라가다 다른 악기를 만나면 그 둘레를 미끄러진다. */
export function near(b, x, z, others) {
  const m = b.kind === 'kick' ? b.r * .85 : EDGE; x = clamp(x, m - RUG.w / 2, RUG.w / 2 - m); z = clamp(z, m - RUG.d / 2, RUG.d / 2 - m); if (fits(b, x, z, others)) return { x, z };
  for (let q = .015; q < 1.6; q += .015) { let best = null; const n = max(12, round(q * 120)); for (let i = 0; i < n; i++) { const a = 2 * PI * i / n, u = x + cos(a) * q, v = z + sin(a) * q; if (fits(b, u, v, others) && (!best || abs(sin(a)) < best.s)) best = { x: u, z: v, s: abs(sin(a)) }; } if (best) return { x: best.x, z: best.z }; }
  return null;
}
const LEAN = .27; // 보는 사람은 조금 위에서 내려다본다
/** 새로 놓을 자리: 서로 덜 가리고 가운데에 가까운 곳. 없으면 null */
export function seat(b, others) {
  let best = null; const face = (y, z) => y - z * LEAN;
  for (let z = -.70; z < .71; z += .07) for (let x = -1.05; x < 1.06; x += .07) {
    if (!fits(b, x, z, others)) continue;
    const y = face(rise(b, z), z), hid = others.reduce((s, o) => s + max(0, 1 - hypot(x - o.x, y - face(rise(o.body, o.z), o.z)) / (b.reach + o.body.reach)) ** 1.5, 0), cost = abs(x) * .55 + abs(z - b.at) * .8 + hid * 3;
    if (!best || cost < best.cost - 1e-9) best = { x, z, cost };
  }
  return best && { x: round(best.x * 1000) / 1000, z: round(best.z * 1000) / 1000 };
}
export const round360 = a => ((a % 360) + 360) % 360;
export const leanTo = (b, tilt) => clamp(tilt, b.lo, b.hi);

/** 적힌 것에서 지금 보여 줄 것만 읽는다: 없어진 악기, 북에 끼운 헤드, 모르는 상품은 빠진다. 적힌 것은 고치지 않는다. */
export function shown(state) {
  const { lamps = {}, items = [] } = state.gallery ?? {}, fitted = new Set(state.gear.flatMap(g => [g.head, g.reso]).filter(Boolean)), seen = new Set(), out = [];
  for (const it of Array.isArray(items) ? items : []) {
    const g = it && state.gear.find(x => x.uid === it.uid), body = g && bodyOf(g); if (!body || seen.has(it.uid) || fitted.has(it.uid) || ![it.x, it.z].every(Number.isFinite)) continue;
    seen.add(it.uid); const at = near(body, it.x, it.z, out); if (at) out.push({ uid: it.uid, body, ...at, turn: round360(Number.isFinite(it.turn) ? it.turn : body.turn), tilt: leanTo(body, Number.isFinite(it.tilt) ? it.tilt : body.tilt) });
  }
  return { lamps: Object.fromEntries(LAMPS.map(l => [l.id, lamps?.[l.id] ?? true])), items: out };
}
const three = v => round(v * 1000) / 1000;
/** 바뀐 것을 적는다. 모르는 칸은 남긴다. */
export function keep(state, { lamps, items }) {
  const old = state.gallery ?? {}, was = new Map((Array.isArray(old.items) ? old.items : []).map(x => [x?.uid, x]));
  state.gallery = { ...old, ...(lamps && { lamps: { ...old.lamps, ...lamps } }), ...(items && { items: items.map(({ uid, x, z, turn, tilt }) => ({ ...was.get(uid), uid, x: three(x), z: three(z), turn: round(turn * 10) / 10, tilt: round(tilt * 10) / 10 })) }) };
}
/** 아직 전시하지 않은 소장품. 보관함에 넣은 것도 여기서 바로 꺼내 놓는다. 북에 끼운 헤드는 그 북과 함께 있다. */
export function waiting(state) {
  const on = new Set(shown(state).items.map(x => x.uid)), fitted = new Set(state.gear.flatMap(g => [g.head, g.reso]).filter(Boolean)), order = Object.keys(STANCE);
  return state.gear.filter(g => product(g.id) && !on.has(g.uid) && !fitted.has(g.uid)).sort((a, b) => order.indexOf(product(a.id).kind) - order.indexOf(product(b.id).kind));
}
