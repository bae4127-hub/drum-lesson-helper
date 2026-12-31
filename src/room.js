// 내 드럼 방의 규칙: 어떤 악기가 어느 가구의 어디에 놓이는지, 악기의 어디를 치면 무슨 소리인지. 화면은 ui/room.js가 그린다.
// 단위는 미터. 가구 한 칸마다 바닥 가운데가 원점이고 x 오른쪽, y 위, z 벽에서 보는 사람 쪽. 숫자는 art/room.py의 가구와 같다.
import { product } from './gear.js';

const IN = .0254, DEG = Math.PI / 180, { sin, cos, min, max, abs, hypot, floor, ceil, round, PI } = Math;
export const PITCH = 1.56; // 가구와 가구 사이
const CYM = ['hihat', 'crash', 'ride', 'splash', 'china'];
export const isCymbal = kind => CYM.includes(kind);

/** 가구는 이 순서로 왼쪽부터 선다 */
const NAMES = { snare: '스네어장', cymbal: '심벌장', kick: '베이스 드럼장', tom: '톰장', head: '헤드장' }, LINE = Object.keys(NAMES);
/** 보는 자리: 눈높이 y, 내려다보는 각도, 화면에 다 들어와야 하는 너비와 높이, 그 너비를 재는 앞면 z */
const EYE = {
  snare: { y: .83, el: 2, w: 1.12, h: 1.88, z: .48 }, cymbal: { y: .855, el: 1, w: 1.16, h: 1.92, z: .54 },
  kick: { y: .80, el: 9, w: 1.52, h: 1.80, z: .62 }, tom: { y: .87, el: 2, w: 1.17, h: 1.95, z: .54 }, head: { y: .93, el: 5, w: 1.12, h: 1.87, z: .43 },
};
/** 서랍을 열면 한 걸음 위에서 내려다본다. 서랍 속과 위의 악기가 함께 보이고 함께 손이 닿는다. */
export const STOOP = { snare: { y: .80, el: 42, w: 1.18, h: 1.76, z: .5 }, head: { y: .91, el: 44, w: 1.2, h: 1.96, z: .62 } };

/** 규격에서 읽은 반지름과 깊이. 모르는 악기는 14인치로 본다. */
export function dims(p, g = {}) {
  const [a, b] = String(p.size ?? '').split('×').map(parseFloat);
  return { r: (g.size || a || 14) * IN / 2, d: (b || 0) * IN };
}
const chunk = (list, n) => list.reduce((out, x, i) => { if (i % n) out.at(-1).push(x); else out.push([x]); return out; }, []);
/** 같은 악기는 늘 같은 만큼 살짝 틀어져 있다. */
const quirk = uid => { let n = 7; for (const c of String(uid)) n = (n * 31 + c.charCodeAt(0)) % 9973; return n / 9973 * 2 - 1; };

// ── 가구의 단 ─────────────────────────────────────────
const DOORS = ['doorL', 'doorR'], board = (y, high, half, deep, z, col) => ({ how: 'board', y, high, half, deep, z, col }), tray = (drawer, y) => ({ how: 'tray', drawer, y, high: .082, half: .455, deep: .43, z: .265 });
/** 위에서부터. how 놓는 법, y 바닥, high 위 단까지의 높이, half 안쪽 너비의 반, deep 깊이, z 깊이의 가운데, col 둘이 설 때의 자리 */
export const TIERS = {
  snare: [board(1.241, .438, .487, .44, .25, .238), board(.881, .337, .487, .44, .25, .238), board(.512, .346, .487, .44, .25, .238), tray('drawer0', .404), tray('drawer1', .205)],
  cymbal: [1.211, .661, .111].map(y => ({ how: 'rack', y })),
  kick: [[.876, .674], [.111, .728]].map(([y, high]) => board(y, high, .668, .57, .31, .334)),
  tom: [[1.446, .319], [1.101, .319], [.606, .469], [.111, .469]].map(([y, high]) => board(y, high, .526, .49, .27, .262)),
  head: [{ how: 'fan', y: 1.316, high: .462 }, { how: 'fan', y: .824, high: .466 }, { how: 'file', y: .144, high: .63, drawer: 'drawer0' }],
};
/** 서로 악기를 주고받는 가구끼리 같은 이름이다. 심벌과 헤드는 제 장에만 선다. */
export const KIN = { snare: 'case', kick: 'case', tom: 'case', cymbal: 'cymbal', head: 'head' };
export const tierOf = (type, row) => TIERS[type][row % TIERS[type].length];

/** 옆으로 차지하는 너비의 반, 높이, 깊이. 테와 러그까지 넣었다. */
const girth = ({ kind, r, d }) => (kind === 'kick' ? { w: r + .028, high: 2 * r + .062, deep: d + .073 } : kind === 'stick' ? { w: .028, high: .02, deep: .42 } : kind === 'cowbell' ? { w: .062, high: .07, deep: .2 } : { w: r + .022, high: d + .056, deep: 2 * r + .046 });
/** 그 단에 들어갈 수 있는 크기인가 */
export function suits(tier, it) {
  if (tier.how === 'rack' || isCymbal(it.kind)) return tier.how === 'rack' && isCymbal(it.kind);
  if (it.kind === 'head' || tier.how === 'fan' || tier.how === 'file') return it.kind === 'head' && tier.high >= 2 * it.r + .02 && !tier.half;
  const g = girth(it); return g.w <= tier.half && g.high <= tier.high && g.deep <= tier.deep;
}
/** 순서를 지키며 서로 비켜 선다. x 저마다의 자리, gap[k]는 바로 왼쪽 것과의 가장 좁은 거리, reach는 가운데에서 갈 수 있는 거리. 다 설 수 없으면 null */
function part(x, gap, reach) {
  const e = [...x], n = e.length; let far = -Infinity;
  for (let k = 0; k < n; k++) if ((far = max(-reach[k], k ? far + gap[k] : -Infinity)) > reach[k] + 1e-6) return null;
  for (let t = 0; t < 40; t++) for (let k = 0; k < n; k++) { const d = k ? gap[k] - e[k] + e[k - 1] : 0; if (d > 0) { e[k - 1] -= d / 2; e[k] += d / 2; } e[k] = min(reach[k], max(-reach[k], e[k])); }
  for (let k = 0; k < n; k++) e[k] = max(e[k], k ? e[k - 1] + gap[k] : -reach[k]);
  for (let k = n - 1; k >= 0; k--) e[k] = min(e[k], reach[k], k < n - 1 ? e[k + 1] - gap[k + 1] : 9);
  return e;
}
const byEdge = list => [...list].sort((a, b) => a.x - a.r - b.x + b.r);
/** 왼쪽 가장자리가 g만큼씩은 드러나게 겹친다 */
const overlap = (its, g, half) => part(its.map(it => it.x), its.map((it, k) => (k ? g + it.r - its[k - 1].r : 0)), its.map(it => half - it.r));

// ── 심벌: 비스듬한 받침에 겹쳐 기댄다 ─────────────────
/** foot 받침이 바닥과 만나는 z, lean 기운 각도, half 안쪽 너비의 반 */
export const RACK = { foot: .275, lean: 66, half: .518 };
const SHOW = .105, TIGHT = .09, LOOSE = .21; // 겹쳐도 보이는 너비: 보통, 가장 좁게, 가장 넓게
const SL = sin(RACK.lean * DEG), CL = cos(RACK.lean * DEG);
/** 심벌의 옆모습: 가운데에서 q만큼 떨어진 곳의 높이. 모형(models.js)과 같은 곡선 */
function bow({ kind, r }, q) {
  const b = r * .21; if (q < b) return .55 * b * max(0, cos(q / b * PI / 2)) ** .8;
  if (kind !== 'china') return -.075 * r * ((q - b) / (r - b)) ** 1.35;
  return q < .8 * r ? -.1 * r * ((q - b) / (.8 * r - b)) ** 1.2 : -.1 * r + .075 * r * sin((q - .8 * r) / (.2 * r) * PI / 2);
}
const under = (it, q) => bow(it, q) - (it.kind === 'hihat' ? .005 : 0); // 하이햇은 두 장을 포개 둔다
const sole = it => it.r * (it.kind === 'china' ? .1 : .075) + (it.kind === 'hihat' ? .005 : 0), brim = it => under(it, it.r);
const lifts = new Map();
/** a 위에 b를 기댈 때 서로 파고들지 않으려면 b가 얼마나 떠야 하는지. dx는 옆으로 어긋난 거리 */
function lift(a, b, dx) {
  const key = `${a.kind}${a.r}|${b.kind}${b.r}|${round(dx * 250)}`; if (lifts.has(key)) return lifts.get(key);
  const du = b.r - a.r - .015, x0 = max(-a.r, dx - b.r), x1 = min(a.r, dx + b.r), u0 = max(-a.r, du - b.r), u1 = min(a.r, du + b.r); let top = 0;
  if (x0 < x1 && u0 < u1) for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const x = x0 + (x1 - x0) * i / 10, u = u0 + (u1 - u0) * j / 10, p = hypot(x, u), q = hypot(x - dx, u - du); if (p <= a.r && q <= b.r) top = max(top, bow(a, p) - under(b, q) + .002); }
  lifts.set(key, top); return top;
}
/** 왼쪽 가장자리 순서로 늘어놓을 때 하나하나 보일 수 있는 너비. TIGHT보다 좁으면 그 단에는 자리가 없다. */
const room = list => list.reduce((g, it, i) => (i ? min(g, 2 * (RACK.half - it.r) / i) : g), Infinity);

/** 단마다 놓는 법. 놓은 자리(x)를 지키되 서로 비켜 주고, 다 들어가지 않으면 null */
const LAY = {
  /** 왼쪽이 뒤, 오른쪽이 앞 */
  rack(tier, list) {
    const its = byEdge(list), gap = min(SHOW, room(its)), xs = gap < TIGHT ? null : overlap(its, gap, RACK.half), out = []; if (!xs) return null;
    for (const [k, it] of its.entries()) {
      const x = xs[k], up = out.reduce((h, a) => max(h, a.up + lift(a, it, x - a.x)), sole(it)), y = it.r * SL - brim(it) * CL, z = RACK.foot + (up - y * CL) / SL, toe = RACK.foot + (up - sole(it)) / SL; if (toe >= .526) return null;
      out.push({ ...it, x, up, toe, at: [x, tier.y + y, z], turn: quirk(it.uid) * 9, lean: RACK.lean, gates: DOORS, blob: [x - .010, tier.y + y - sole(it) * CL * .9 - .012, z - sole(it) * SL * .9, it.r * 1.13, RACK.lean] });
    }
    return out;
  },
  /** 북은 서로 닿지 않게 나란히. 베이스 드럼은 앞면을 보이고 눕는다 */
  board(tier, list) {
    const its = [...list].sort((a, b) => a.x - b.x), g = its.map(girth), xs = part(its.map(it => it.x), g.map((q, k) => (k ? g[k - 1].w + q.w + .012 : 0)), g.map(q => tier.half - q.w));
    return xs && its.map((it, k) => { const x = xs[k], w = g[k].w; return { ...it, x, ...seat(tier, it, x), ...(tier.drawer ? { drawer: tier.drawer, gates: [tier.drawer] } : { gates: DOORS.filter((_, i) => (i ? x + w > .03 : x - w < -.03)) }) }; });
  },
  /** 14인치 헤드처럼 작은 것은 선반에 부채처럼 겹쳐 세운다 */
  fan(tier, list) {
    const its = byEdge(list), xs = its.length > 8 ? null : overlap(its, .05, .448);
    return xs && its.map((it, k) => ({ ...it, x: xs[k], at: [xs[k], tier.y + it.r + .008, .095 + k * .026], turn: 0, lean: 81, gates: DOORS }));
  },
  /** 큰 헤드는 서랍에 음반처럼 앞뒤로 세운다. 여기서 x는 앞뒤 자리(z)다. 뒤에 기댄 것부터 채워서, 앞의 작은 것도 앞판에 가리지 않는다 */
  file(tier, list) {
    const its = [...list].sort((a, b) => a.x - b.x), n = its.length, step = min(.075, .39 / max(1, n - 1));
    return n > 11 ? null : its.map((it, i) => { const k = n - 1 - i, z = .11 + i * step; return { ...it, x: z, k, at: [0, tier.y + it.r + .012, z], turn: 0, lean: 80, drawer: tier.drawer, gates: [tier.drawer] }; });
  },
};
LAY.tray = LAY.board;
function seat({ y, z, deep }, it, x) {
  if (it.kind === 'kick') { const back = z + deep / 2 - .045 - it.d; return { at: [x, y + it.r + .033, back], turn: 180, lean: 90, blob: [x, y, back + it.d / 2, it.r * .95, 0, max(.6, it.d / it.r / 1.7)] }; } // 앞면(하피)이 보인다. 앞면끼리 줄이 맞는다
  if (it.kind === 'stick') return { rest: true, at: [x, y, z], turn: -90, lean: 0, blob: [x, y, z, .030, 0, 7.2] }; // 팁이 안쪽
  if (it.kind === 'cowbell') return { rest: true, at: [x, y, z + .01], turn: quirk(it.uid) * 8, lean: 0, blob: [x, y, z + .022, .095] };
  return { at: [x, y + it.d + .028, z], turn: quirk(it.uid) * 7, lean: 0, blob: [x, y, z, it.r * 1.16] };
}
/** 한 단에 늘어놓는다. 크기가 맞지 않거나 자리가 모자라면 null */
export function lay(type, row, list) {
  const tier = tierOf(type, row); if (!list.every(it => suits(tier, it))) return null;
  return LAY[tier.how](tier, list)?.map(x => ({ ...x, type, row })) ?? null;
}
/** 든 것(it)을 그 단의 x에 놓으면: 서로 비켜서 들어가면 { swap: null }, 자리가 모자라면 가까운 것과 자리를 바꾼다 { swap }. 둘 다 안 되면 null.
    list는 그 단에 있는 것, from은 들고 온 단 { type, row, list, x }. 둘 다 든 것은 뺀다. */
export function dropAt(type, row, list, it, x, from) {
  if (!suits(tierOf(type, row), it)) return null;
  if (lay(type, row, [...list, { ...it, x }])) return { swap: null, x };
  if (from.type === type && from.row === row) return null;
  for (const q of [...list].sort((a, b) => abs(a.x - x) - abs(b.x - x))) if (lay(type, row, [...list.filter(o => o !== q), { ...it, x: q.x }]) && lay(from.type, from.row, [...from.list, { ...q, x: from.x }])) return { swap: q, x: q.x };
  return null;
}

// ── 처음 놓이는 자리 ──────────────────────────────────
/** 둘까지는 줄을 맞추고, 셋부터는 고르게 벌린다 */
function even(type, row, list) {
  const { half, col } = tierOf(type, row); if (list.length < 3) return list.map((it, i) => ({ ...it, x: i ? col : -col }));
  const w = list.map(it => girth(it).w), gap = (2 * half - 2 * w.reduce((a, b) => a + b, 0)) / (list.length + 1); let x = -half;
  return list.map((it, i) => { x += gap + w[i]; const at = { ...it, x }; x += w[i]; return at; });
}
const big = (a, b) => b.r - a.r || b.d - a.d;
/** 북과 스틱, 카우벨. 스네어는 스네어장에 여섯씩, 스틱은 그 위 서랍, 카우벨은 아래 서랍.
    나머지 북은 많지 않으면 깊은 장 하나에 모으고, 많으면 베이스 드럼장과 톰장으로 나눈다. */
function cases({ snare = [], kick = [], tom = [], floor: low = [], stick = [], cowbell = [] }) {
  const out = [], put = (type, row, list) => list.length && out.push([type, row, list]), step = n => min(.114, .84 / max(1, n - 1)), line = (list, w) => list.map((it, i) => ({ ...it, x: (i - (list.length - 1) / 2) * w }));
  chunk(snare, 6).forEach((six, n) => chunk(six, 2).forEach((two, i) => put('snare', n * 5 + i + (six.length <= 2 ? 1 : 0), even('snare', 0, two)))); // 한두 개면 눈높이 선반에
  chunk(stick, 10).forEach((ten, n) => put('snare', n * 5 + 3, line(ten, step(ten.length)))); chunk(cowbell, 5).forEach((five, n) => put('snare', n * 5 + 4, line(five, .182)));
  kick.sort(big); low.sort(big); tom.sort(big);
  const base = [...kick, ...low.slice(0, max(0, 2 - kick.length))], top = [...tom.toReversed(), ...low.slice(base.length - kick.length)];
  if (kick.length && base.length < 3 && lay('kick', 0, even('kick', 0, top))) return put('kick', 1, even('kick', 1, base)), put('kick', 0, even('kick', 0, top)), out;
  chunk(kick, 4).forEach((four, n) => chunk(four, 2).forEach((two, i) => put('kick', n * 2 + 1 - i, even('kick', 0, two))));
  const cabs = ceil(max((tom.length + low.length) / 8, low.length / 4)), rows = list => Array.from({ length: cabs }, (_, n) => list.map(t => n * 4 + t)).flat(), tall = rows(low.length > 2 ? [3, 2] : [2, 3]), lows = chunk(low, 2);
  tall.forEach((row, i) => put('tom', row, even('tom', row, lows[i] ?? [])));
  chunk(tom, 2).forEach((two, i) => { const row = [...rows([1, 0]), ...tall.slice(lows.length)][i]; put('tom', row, even('tom', row, two)); });
  return out;
}
/** 작은 것이 윗단, 큰 것이 아랫단. 세 장까지는 가운데 단에 모아 겹치고, 여섯 장까지는 두 단에. 한 단 안에서는 큰 것이 뒤에 선다. */
function racks_(list) {
  const its = [...list].sort((a, b) => a.r - b.r || a.kind.localeCompare(b.kind)), n = its.length;
  for (let cabs = ceil(n / 15); ; cabs++) {
    const low = n <= 3 ? 0 : n <= 6 ? n >> 1 : round(n * 4 / 15), mid = n <= 6 ? n - low : round(n / 3), tiers = [its.slice(0, n - low - mid), its.slice(n - low - mid, n - low), its.slice(n - low)], rows = [];
    tiers.forEach((tier, t) => { for (let c = 0, at = 0; c < cabs; c++) { const k = ceil((tier.length - at) / (cabs - c)); rows[c * 3 + t] = tier.slice(at, at += k).reverse(); } });
    if (rows.some(row => room(row) < .115)) continue;
    const out = rows.map((row, i) => { const s = min(LOOSE, room(row)), span = max(0, ...row.map((it, k) => k * s + 2 * it.r)); return ['cymbal', i, row.map((it, k) => ({ ...it, x: row.length > 1 ? k * s + it.r - span / 2 : -.26 }))]; }).filter(x => x[2].length);
    if (out.every(x => lay(...x))) return out;
  }
}
/** 14인치까지는 위 유리문 장의 선반 두 단에, 그보다 크면 아래 서랍에 */
function films(list) {
  const its = [...list].sort((a, b) => a.r - b.r), small = it => it.r <= 7.01 * IN, out = [];
  const row = l => { const r = max(...l.map(it => it.r)), step = l.length > 1 ? min(2 * r + .05, (.88 - 2 * r) / (l.length - 1)) : 0; return l.map((it, k) => ({ ...it, x: (k - (l.length - 1) / 2) * step })); };
  chunk(its.filter(small), 12).forEach((up, n) => { const cut = up.length <= 3 ? up.length : up.length >> 1; [up.slice(0, cut), up.slice(cut)].forEach((l, t) => l.length && out.push(['head', n * 3 + t, row(l)])); });
  chunk(its.filter(it => !small(it)), 11).forEach((l, n) => out.push(['head', n * 3 + 2, l.map((it, k) => ({ ...it, x: .5 - k * .03 }))]));
  return out;
}
const SPREAD = { case: list => cases(Object.groupBy(list, it => it.kind)), cymbal: racks_, head: films };

// ── 사람이 고른 자리 ──────────────────────────────────
/** 새로 온 것이 갈 단. 앞에 적은 것부터 */
const HOMES = { snare: [['snare', [0, 1, 2]], ['tom', [1, 0, 2, 3]], ['kick', [0, 1]]], kick: [['kick', [1, 0]]], tom: [['tom', [1, 0, 2, 3]], ['kick', [0, 1]], ['snare', [0, 1, 2]]], floor: [['tom', [3, 2]], ['kick', [1, 0]], ['snare', [0]]], stick: [['snare', [3, 4]]], cowbell: [['snare', [4, 3]]], head: [['head', [0, 1, 2]]] };
/** 다른 것을 밀어내지 않고 설 수 있는 자리 */
export function free(type, row, list, it) {
  const tier = tierOf(type, row); if (!suits(tier, it)) return null;
  const x = { rack: RACK.half - it.r, fan: .448 - it.r, file: .55 }[tier.how]; // 겹치는 단에서는 맨 앞
  if (x !== undefined) return (tier.how === 'rack' ? room(byEdge([...list, { ...it, x }])) >= .115 : true) && lay(type, row, [...list, { ...it, x }]) ? x : null;
  const w = girth(it).w, its = [...list].sort((a, b) => a.x - b.x), edge = [-tier.half - .012, ...its.flatMap(q => [q.x - girth(q).w, q.x + girth(q).w]), tier.half + .012];
  for (let i = 0; i < edge.length; i += 2) { const a = edge[i] + w + .012, b = edge[i + 1] - w - .012; if (a > b + 1e-6) continue; const c = tier.col && [-tier.col, tier.col].find(c => c >= a - 1e-6 && c <= b + 1e-6); return c ?? (tier.col ? (a + b) / 2 : a); }
  return null;
}
/** racks에 적힌 자리에 놓고, 적히지 않은 것은 빈자리에 세운다. 다른 악기는 움직이지 않는다. */
function settle(list, racks) {
  const rows = new Map(), at = (type, row) => rows.get(`${type} ${row}`) ?? [], add = (type, row, it) => rows.set(`${type} ${row}`, [...at(type, row), it]), late = [];
  for (const it of list) { const [row, x, type = 'cymbal'] = racks[it.uid] ?? [], l = TIERS[type] && row >= 0 && { ...it, x }; if (l && lay(type, row, [...at(type, row), l])) add(type, row, l); else late.push(it); }
  for (const it of late.sort((a, b) => b.r - a.r)) {
    const homes = isCymbal(it.kind) ? [['cymbal', [0, 1, 2]]] : HOMES[it.kind] ?? HOMES.cowbell, cabs = type => [...new Set([...rows.keys()].filter(k => k.startsWith(`${type} `)).map(k => floor(k.split(' ')[1] / TIERS[type].length)))].sort((a, b) => a - b);
    const spots = homes.flatMap(([type, tiers], i) => [...cabs(type), ...(i ? [] : [(cabs(type).at(-1) ?? -1) + 1])].flatMap(n => tiers.map(t => [type, n * TIERS[type].length + t, n > (cabs(type).at(-1) ?? -1)]))).sort((a, b) => a[2] - b[2]); // 새 가구는 마지막에
    const open = spots.map(([type, row, last]) => [type, row, free(type, row, at(type, row), it), last]).filter(s => s[2] !== null), roomy = s => room(byEdge([...at('cymbal', s[1]), { ...it, x: s[2] }]));
    const best = isCymbal(it.kind) ? open.sort((a, b) => a[3] - b[3] || roomy(b) - roomy(a) || a[1] - b[1])[0] : open[0]; if (best) add(best[0], best[1], { ...it, x: best[2] });
  }
  return [...rows].map(([key, l]) => [key.split(' ')[0], Number(key.split(' ')[1]), l]);
}
/** 지금 보이는 자리(slots)를 모두 적는다. 보관함에 있는 것의 자리는 그대로 남고, 없는 악기의 자리는 지운다. */
export const stack = (racks, gear, slots) => ({ ...Object.fromEntries(gear.filter(g => racks[g.uid]).map(g => [g.uid, racks[g.uid]])), ...Object.fromEntries(slots.map(({ uid, row, x, type }) => [uid, [row, round(x * 1000) / 1000, ...(type === 'cymbal' ? [] : [type])]])) });

/** 소장한 악기를 가구에 나눠 놓는다. 끼워 둔 헤드는 북에 있고, 보관함에 넣은 것은 방에 없다. 빈 가구는 없고, 아무것도 없으면 빈 스네어장 하나.
    racks: 사람이 놓은 자리 { uid: [단, x, 가구] }. 단은 같은 가구끼리 이어서 센다. 가구가 없으면 심벌장이다(v10의 모양).
    keep: 편집하는 동안 방금 넣은 것의 자리를 비워 둔다. */
export function arrange(gear, racks = {}, keep = new Set()) {
  const fitted = new Set(gear.flatMap(g => [g.head, g.reso]).filter(Boolean)), live = new Set(gear.map(g => g.uid)), told = Object.keys(racks), all = { case: [], cymbal: [], head: [] };
  if (told.filter(uid => live.has(uid)).length * 2 < told.length) racks = {}; // 자리를 적은 악기가 절반 넘게 사라졌으면 처음부터 다시 놓는다
  for (const g of gear) {
    const p = product(g.id); if (!p || fitted.has(g.uid) || g.stored && !keep.has(g.uid)) continue;
    all[isCymbal(p.kind) ? 'cymbal' : p.kind === 'head' ? 'head' : 'case'].push({ uid: g.uid, kind: p.kind, ...dims(p, g) });
  }
  const bays = new Map();
  for (const [kin, list] of Object.entries(all)) if (list.length) for (const [type, row, l] of list.some(it => racks[it.uid]) ? settle(list, racks) : SPREAD[kin](list)) {
    const n = floor(row / TIERS[type].length), key = `${LINE.indexOf(type)} ${String(n).padStart(3, 0)}`; if (!bays.has(key)) bays.set(key, { type, n, eye: EYE[type], name: NAMES[type], slots: [] }); bays.get(key).slots.push(...lay(type, row, l));
  }
  return bays.size ? [...bays].sort(([a], [b]) => (a < b ? -1 : 1)).map(x => x[1]) : [{ type: 'snare', n: 0, eye: EYE.snare, slots: [], name: NAMES.snare }];
}

// ── 치는 자리 ─────────────────────────────────────────
export const canStrike = kind => kind !== 'head' && kind !== 'stick';
/**
 * 가운데에서 떨어진 정도(far: 0 가운데, 1 가장자리)로 무슨 소리인지 정한다. 세기는 자리마다 정해져 있다.
 * gap은 하이햇이 벌어진 정도 0 | .5 | 1. tone은 악기의 음색에 더하는 값.
 */
export function strokeAt(kind, far, gap = 0) {
  if (kind === 'snare') {
    if (far > .955) return { part: 'snare', art: 'cross', force: .95 };
    if (far > .82) return { part: 'snare', art: 'rimshot', force: 1 };
    return far > .5 ? { part: 'snare', art: 'tap', force: .72, tone: { bright: 2 } } : { part: 'snare', art: 'tap', force: 1 };
  }
  if (['tom', 'floor', 'kick'].includes(kind)) {
    if (far > .955) return { part: 'snare', art: 'cross', force: .8, own: true, tone: { rate: { tom: .9, floor: .78, kick: .66 }[kind] } }; // 테를 치면 나무와 쇠의 딱 소리
    const part = { tom: 'tom1', floor: 'tom2', kick: 'kick' }[kind];
    return far > .55 ? { part, art: 'tap', force: .74, tone: { bright: 3, body: -4 } } : { part, art: 'tap', force: 1 };
  }
  if (kind === 'hihat') {
    if (gap) return { part: 'hihat', art: gap > .5 ? 'open' : 'half', force: far > .6 ? 1 : .8 };
    return far > .78 ? { part: 'hihat', art: 'tap', force: 1, tone: { body: 3 } } : { part: 'hihat', art: 'tap', force: .74, tone: { bright: 2 } };
  }
  if (kind === 'ride') {
    if (far < .27) return { part: 'ride', art: 'bell', force: 1 };
    return far > .84 ? { part: 'crash', art: 'tap', force: .9, tone: { rate: .84, bright: -3 } } : { part: 'ride', art: 'tap', force: .9 };
  }
  if (isCymbal(kind)) {
    if (far < .27) return { part: 'ride', art: 'bell', force: .7, tone: { rate: 1.12, bright: 2 } };
    return far > .66 ? { part: kind, art: 'tap', force: 1 } : { part: kind, art: 'tap', force: .5, tone: { bright: 2 } };
  }
  return far > .5 ? { part: 'cowbell', art: 'tap', force: 1 } : { part: 'cowbell', art: 'tap', force: .7, tone: { rate: 1.06, bright: 3 } }; // 카우벨: 입구 쪽이 크고 낮다
}
/** 악기의 음색 위에 친 자리의 음색을 얹는다. */
export const blend = (a, b = {}) => ({ ...a, rate: (a.rate ?? 1) * (b.rate ?? 1), bright: (a.bright ?? 0) + (b.bright ?? 0), body: (a.body ?? 0) + (b.body ?? 0) });
/** 두 점 사이의 거리(손가락 벌리기) */
export const apart = (a, b) => hypot(a.x - b.x, a.y - b.y);
