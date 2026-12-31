// 내 드럼 방의 규칙: 어떤 악기가 어느 가구의 어디에 놓이는지, 악기의 어디를 치면 무슨 소리인지. 화면은 ui/room.js가 그린다.
// 단위는 미터. 가구 한 칸마다 바닥 가운데가 원점이고 x 오른쪽, y 위, z 벽에서 보는 사람 쪽. 숫자는 art/room.py의 가구와 같다.
import { product } from './gear.js';

const IN = .0254, DEG = Math.PI / 180, { sin, cos, min, max, hypot, PI } = Math;
export const PITCH = 1.44; // 가구와 가구 사이

const PLACE = { snare: 'snare', kick: 'drums', tom: 'drums', floor: 'drums', hihat: 'cymbal', crash: 'cymbal', ride: 'cymbal', splash: 'cymbal', china: 'cymbal', head: 'head', stick: 'stick' };
const NAMES = { snare: '스네어장', cymbal: '심벌장', drums: '북', head: '헤드장' };
/** 보는 자리: 눈높이 y, 내려다보는 각도, 화면에 다 들어와야 하는 너비와 높이, 그 너비를 재는 앞면 z */
const EYE = {
  snare: { y: .83, el: 2, w: 1.12, h: 1.88, z: .48 }, cymbal: { y: .855, el: 1, w: 1.16, h: 1.92, z: .54 },
  drums: { y: .60, el: 14, w: 1.26, h: 1.5, z: .72 }, head: { y: .92, el: 5, w: 1.12, h: 1.84, z: .43 },
};
/** 서랍을 열면 몸을 숙여 들여다보는 자리 */
export const LEAN_IN = {
  head: { drawer0: { y: .72, el: 62, w: 1.12, h: 1.24, z: .72 } },
  snare: { drawer0: { y: .33, el: 62, w: 1.04, h: .9, z: .60 }, drawer1: { y: .14, el: 62, w: 1.04, h: .9, z: .60 } },
};

/** 규격에서 읽은 반지름과 깊이. 모르는 악기는 14인치로 본다. */
export function dims(p, g = {}) {
  const [a, b] = String(p.size ?? '').split('×').map(parseFloat);
  return { r: (g.size || a || 14) * IN / 2, d: (b || 0) * IN };
}
const chunk = (list, n) => list.reduce((out, x, i) => { if (i % n) out.at(-1).push(x); else out.push([x]); return out; }, []);
/** 같은 악기는 늘 같은 만큼 살짝 틀어져 있다. */
const quirk = uid => { let n = 7; for (const c of String(uid)) n = (n * 31 + c.charCodeAt(0)) % 9973; return n / 9973 * 2 - 1; };

// ── 가구마다 놓는 법 ──────────────────────────────────
const BOARDS = [1.241, .881, .512], TRAYS = [.326, .136]; // 스네어장의 선반 세 단과 서랍 두 칸의 바닥
/** 위 유리문 장에 스네어, 아래 서랍에 스틱(위)과 카우벨(아래) */
function snares({ snare, stick, small }) {
  const drums = chunk(snare, 6), pairs = chunk(stick, 10), bells = chunk(small, 10);
  return Array.from({ length: max(drums.length, pairs.length, bells.length) }, (_, n) => {
    const six = drums[n] ?? [], sticks = pairs[n] ?? [], ten = bells[n] ?? [], first = six.length <= 2 ? 1 : 0, wide = min(.114, .82 / max(1, sticks.length - 1)); // 한두 개면 눈높이 선반에
    return [
      ...six.map((it, i) => { const y = BOARDS[first + (i >> 1)], x = i % 2 ? .238 : -.238; return { ...it, at: [x, y + it.d + .025, .25], turn: quirk(it.uid) * 7, lean: 0, gates: [i % 2 ? 'doorR' : 'doorL'], blob: [x, y, .25, it.r * 1.16] }; }),
      ...sticks.map((it, i) => ({ ...it, rest: true, at: [(i - (sticks.length - 1) / 2) * wide, TRAYS[0], .265], turn: -90, lean: 0, drawer: 'drawer0', gates: ['drawer0'], blob: [(i - (sticks.length - 1) / 2) * wide, TRAYS[0], .265, .030, 0, 7.2] })), // 팁이 안쪽
      ...chunk(ten, 5).flatMap((row, j, rows) => row.map((it, i) => { const x = (i - (row.length - 1) / 2) * .182, z = rows.length > 1 ? .165 + j * .20 : .275; return { ...it, rest: true, at: [x, TRAYS[1], z], turn: quirk(it.uid) * 8, lean: 0, drawer: 'drawer1', gates: ['drawer1'], blob: [x, TRAYS[1], z + .012, .095] }; }))];
  });
}

// ── 심벌장: 비스듬한 받침 세 단에 겹쳐 기댄다 ─────────
/** floors 단의 바닥(위에서부터), foot 받침이 바닥과 만나는 z, lean 기운 각도, half 안쪽 너비의 반 */
export const RACK = { floors: [1.211, .661, .111], foot: .275, lean: 66, half: .518 };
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
  const key = `${a.kind}${a.r}|${b.kind}${b.r}|${Math.round(dx * 250)}`; if (lifts.has(key)) return lifts.get(key);
  const du = b.r - a.r - .015, x0 = max(-a.r, dx - b.r), x1 = min(a.r, dx + b.r), u0 = max(-a.r, du - b.r), u1 = min(a.r, du + b.r); let top = 0;
  if (x0 < x1 && u0 < u1) for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const x = x0 + (x1 - x0) * i / 10, u = u0 + (u1 - u0) * j / 10, p = hypot(x, u), q = hypot(x - dx, u - du); if (p <= a.r && q <= b.r) top = max(top, bow(a, p) - under(b, q) + .002); }
  lifts.set(key, top); return top;
}
/** 왼쪽 가장자리 순서로 늘어놓을 때 하나하나 보일 수 있는 너비. TIGHT보다 좁으면 그 단에는 자리가 없다. */
const room = list => list.reduce((g, it, i) => (i ? min(g, 2 * (RACK.half - it.r) / i) : g), Infinity);
const byEdge = list => [...list].sort((a, b) => a.x - a.r - b.x + b.r);
export const fits = list => room(byEdge(list)) >= TIGHT && rack(0, list).every(x => x.toe < .526);
/** 한 단에 겹쳐 기댄다. 왼쪽이 뒤, 오른쪽이 앞이고, 놓은 자리(x)를 지키되 가려져 안 보이는 것이 없도록 서로 비켜 준다. */
export function rack(row, list) {
  const L = -RACK.half, its = byEdge(list), gap = min(SHOW, room(its)), e = its.map(it => it.x - it.r), n = its.length, floor = RACK.floors[row % 3], out = [];
  for (let t = 0; t < 40; t++) for (let k = 0; k < n; k++) { const d = k ? gap - e[k] + e[k - 1] : 0; if (d > 0) { e[k - 1] -= d / 2; e[k] += d / 2; } e[k] = min(-L - 2 * its[k].r, max(L, e[k])); }
  for (let k = 0; k < n; k++) e[k] = max(e[k], k ? e[k - 1] + gap : L);
  for (let k = n - 1; k >= 0; k--) e[k] = min(e[k], -L - 2 * its[k].r, k < n - 1 ? e[k + 1] - gap : 9);
  for (const [k, it] of its.entries()) {
    const x = e[k] + it.r, up = out.reduce((h, a) => max(h, a.up + lift(a, it, x - a.x)), sole(it)), y = it.r * SL - brim(it) * CL, z = RACK.foot + (up - y * CL) / SL;
    out.push({ ...it, x, up, row, toe: RACK.foot + (up - sole(it)) / SL, at: [x, floor + y, z], turn: quirk(it.uid) * 9, lean: RACK.lean, gates: ['doorL', 'doorR'], blob: [x - .010, floor + y - sole(it) * CL * .9 - .012, z - sole(it) * SL * .9, it.r * 1.13, RACK.lean] });
  }
  return out;
}
/** 처음에는 작은 것이 윗단, 큰 것이 아랫단. 세 장까지는 가운데 단에 모아 겹치고, 여섯 장까지는 두 단에. 한 단 안에서는 큰 것이 뒤에 선다. */
function spread(list) {
  const its = [...list].sort((a, b) => a.r - b.r || a.kind.localeCompare(b.kind)), n = its.length;
  for (let cases = Math.ceil(n / 15); ; cases++) {
    const low = n <= 3 ? 0 : n <= 6 ? n >> 1 : Math.round(n * 4 / 15), mid = n <= 6 ? n - low : Math.round(n / 3), tiers = [its.slice(0, n - low - mid), its.slice(n - low - mid, n - low), its.slice(n - low)], rows = [];
    tiers.forEach((tier, t) => { for (let c = 0, at = 0; c < cases; c++) { const k = Math.ceil((tier.length - at) / (cases - c)); rows[c * 3 + t] = tier.slice(at, at += k).reverse(); } });
    if (rows.some(row => room(row) < .115)) continue;
    const out = rows.map(row => { const s = min(LOOSE, room(row)), span = max(0, ...row.map((it, k) => k * s + 2 * it.r)); return row.map((it, k) => ({ ...it, x: row.length > 1 ? k * s + it.r - span / 2 : -.26 })); }); if (out.every(fits)) return out;
  }
}
/** racks: 사람이 놓은 자리 { uid: [단, x] }. 새로 들어온 심벌은 넉넉한 단의 맨 앞에 선다. */
function cymbals(list, racks) {
  const kept = list.filter(it => racks[it.uid]), rows = kept.length ? [] : spread(list);
  for (const it of kept) (rows[racks[it.uid][0]] ??= []).push({ ...it, x: racks[it.uid][1] });
  if (kept.length) for (const it of list.filter(x => !racks[x.uid]).sort((a, b) => b.r - a.r)) {
    const add = { ...it, x: RACK.half - it.r }, all = Array.from({ length: 3 * Math.ceil(rows.length / 3) }, (_, i) => i), free = i => room(byEdge([...(rows[i] ?? []), add])), best = all.filter(i => free(i) >= .115 && fits([...(rows[i] ?? []), add])).sort((a, b) => free(b) - free(a) || a - b)[0] ?? all.length + 1;
    (rows[best] ??= []).push(add);
  }
  return Array.from({ length: Math.ceil(rows.length / 3) }, (_, c) => Object.assign([0, 1, 2].flatMap(t => rack(c * 3 + t, rows[c * 3 + t] ?? [])), { n: c })).filter(slots => slots.length);
}
/** 지금 보이는 심벌의 자리를 모두 적는다. 보관함에 있는 심벌의 자리는 그대로 남는다. */
export const stack = (racks, gear, slots) => ({ ...Object.fromEntries(gear.filter(g => racks[g.uid]).map(g => [g.uid, racks[g.uid]])), ...Object.fromEntries(slots.map(x => [x.uid, [x.row, Math.round(x.x * 1000) / 1000]])) });

/** 베이스 드럼은 눕혀 세우고, 나머지는 큰 것부터 쌓는다. 많으면 베이스 드럼도 바닥에 깔고 더 높이 쌓는다. */
function tubs(list) {
  const kicks = list.filter(it => it.kind === 'kick').sort((a, b) => b.r - a.r), rest = list.filter(it => it.kind !== 'kick').sort((a, b) => a.r - b.r), out = [], crowd = list.length > 8, top = crowd ? 1.32 : .98;
  const pile = (x, z) => {
    const col = []; let y = .012;
    const add = it => { col.push({ ...it, at: [x, y + it.d + .025, z], turn: quirk(it.uid) * 24, lean: 0, blob: [x, y, z, it.r * (col.length ? 1.05 : 1.2)] }); y += it.d + .049; };
    if (kicks.length && (crowd || !rest.length)) add(kicks.pop());
    while (rest.length && !(crowd && col.length === 3)) { const it = crowd && col.length > 1 ? rest[0] : rest.at(-1); if (col.length && (y + it.d + .046 > top || it.r > col.at(-1).r + .001)) break; rest.splice(rest.indexOf(it), 1); add(it); }
    return col;
  };
  while (kicks.length || rest.length) {
    const it = crowd && out.length % 2 ? null : kicks.shift();
    if (it) { const lone = !kicks.length && !rest.length; out.push([{ ...it, at: [lone ? -.10 : -.235, it.r + .036, .76], turn: 17, lean: 90, blob: [lone ? -.16 : -.30, .012, .56, it.r * 1.1, 0, 1.15] }, ...(lone ? [] : pile(.375, .44))]); }
    else { const a = pile(kicks.length + rest.length > 1 ? -.30 : 0, .50); out.push([...a, ...(kicks.length || rest.length ? pile(.31, .44) : [])]); }
  }
  return out;
}

const SHELF = [1.291, .799];
/** 14인치까지는 위 유리문 장의 선반 두 단에 부채처럼 겹쳐 세우고, 그보다 크면 아래 서랍에 음반처럼 세운다. */
function films(list) {
  const small = list.filter(it => it.r <= 7.01 * IN).sort((a, b) => a.r - b.r), big = list.filter(it => it.r > 7.01 * IN).sort((a, b) => a.r - b.r), a = chunk(small, 12), b = chunk(big, 11);
  const row = (its, floor) => { const r = max(0, ...its.map(it => it.r)), step = its.length > 1 ? min(2 * r + .05, (.88 - 2 * r) / (its.length - 1)) : 0; return its.map((it, k) => ({ ...it, at: [(k - (its.length - 1) / 2) * step, floor + it.r + .008, .095 + k * .026], turn: 0, lean: 81, gates: ['doorL', 'doorR'] })); };
  return Array.from({ length: max(a.length, b.length) }, (_, i) => {
    const up = a[i] ?? [], cut = up.length <= 3 ? up.length : up.length >> 1;
    return [...row(up.slice(0, cut), SHELF[0]), ...row(up.slice(cut), SHELF[1]), ...(b[i] ?? []).map((it, k, all) => ({ ...it, k, at: [0, .144 + it.r + .012, .50 - k * min(.075, .39 / max(1, all.length - 1))], turn: 0, lean: 80, drawer: 'drawer0', gates: ['drawer0'] })).reverse()]; // 뒤에 선 것부터
  });
}

/** 소장한 악기를 가구에 나눠 놓는다. 끼워 둔 헤드는 북에 있고, 보관함에 넣은 것은 방에 없다. 빈 가구는 없고, 아무것도 없으면 빈 스네어장 하나.
    keep: 편집하는 동안 방금 넣은 것의 자리를 비워 둔다. */
export function arrange(gear, racks = {}, keep = new Set()) {
  const fitted = new Set(gear.map(g => g.head).filter(Boolean)), piles = { snare: [], stick: [], small: [], cymbal: [], drums: [], head: [] };
  for (const g of gear) {
    const p = product(g.id);
    if (p && !fitted.has(g.uid) && (!g.stored || keep.has(g.uid))) piles[PLACE[p.kind] ?? 'small'].push({ uid: g.uid, kind: p.kind, ...dims(p, g) });
  }
  const filled = { snare: snares(piles), cymbal: cymbals(piles.cymbal, racks), drums: tubs(piles.drums), head: films(piles.head) };
  const bays = Object.entries(filled).flatMap(([type, list]) => list.map((slots, n) => ({ type, n: slots.n ?? n, eye: type === 'drums' && slots.some(x => x.at[1] > 1.02) ? { y: .655, el: 13, w: 1.30, h: 1.68, z: .72 } : EYE[type], slots: [...slots], name: NAMES[type] })));
  return bays.length ? bays : [{ type: 'snare', n: 0, eye: EYE.snare, slots: [], name: NAMES.snare }];
}

const SIGNS = [['스네어', x => x.kind === 'snare'], ['심벌', x => isCymbal(x.kind)], ['북', x => ['kick', 'tom', 'floor'].includes(x.kind)], ['헤드', x => x.kind === 'head'], ['스틱', x => x.drawer && x.kind === 'stick'], ['카우벨', x => x.drawer && x.kind === 'cowbell']];
/** 아래 이름줄: 종류마다 하나. 가구가 몇이든 처음 가구로 가고, 서랍에 든 것은 그 서랍까지 연다. */
export const signs = bays => SIGNS.map(([name, is]) => { const on = bays.flatMap((b, i) => (b.slots.some(is) ? [i] : [])); return { name, first: on[0], last: on.at(-1), drawer: ['스틱', '카우벨'].includes(name) ? bays[on[0]]?.slots.find(is).drawer : null }; }).filter(w => w.first !== undefined);

// ── 치는 자리 ─────────────────────────────────────────
const CYM = ['hihat', 'crash', 'ride', 'splash', 'china'];
export const isCymbal = kind => CYM.includes(kind);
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
