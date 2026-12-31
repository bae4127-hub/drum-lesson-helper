// 드럼 튜닝의 규칙: 북마다의 크기와 권하는 높이, 여러 번 친 값을 하나로 모으는 법, 헤드의 고르기. 화면과 마이크는 모른다.
// 높이의 출처와 견준 표는 docs/악기-출처.md의 '드럼 튜닝'
export const DRUMS = [
  { id: 'snare', name: '스네어', sizes: [13, 14], inch: 14, counts: [6, 8, 10], lugs: 10 },
  { id: 'small', name: '스몰 톰', sizes: [8, 10, 12, 13], inch: 10, counts: [5, 6, 8], lugs: 6 },
  { id: 'middle', name: '미들 톰', sizes: [10, 12, 13, 14], inch: 12, counts: [5, 6, 8], lugs: 6 },
  { id: 'floor', name: '플로어 톰', sizes: [14, 16, 18], inch: 16, counts: [6, 8, 10], lugs: 8 },
];
export const TONES = [{ id: 'low', name: '낮은 톤' }, { id: 'mid', name: '중간 톤' }, { id: 'high', name: '높은 톤' }];
/** 톰의 상피와 하피 사이. 밑음에 곱하면 그 헤드의 러그 높이가 된다. 차이가 클수록 울림이 짧다. */
export const GAPS = [
  { id: 'same', name: '상피와 같은 높이', ring: '긴 울림', top: 1.75, bottom: 1.75 },
  { id: 'third', name: '하피 3도 위', ring: '중간 울림', top: 1.5, bottom: 1.85 },
  { id: 'fourth', name: '하피 4도 위', ring: '짧은 울림', top: 1.45, bottom: 1.93 },
];
const TOM = { 8: [147, 165, 190], 10: [120, 142, 165], 12: [99, 116, 134], 13: [87, 105, 122], 14: [78, 92, 110], 16: [62, 73, 90], 18: [53, 63, 77] }; // 가운데의 높이
const SNARE = { // 하피는 얇아서 400Hz를 넘기지 않는다
  13: { center: [190, 210, 235], top: [275, 303, 340], bottom: [350, 392, 400] },
  14: { center: [168, 198, 222], top: [240, 280, 322], bottom: [340, 385, 400] },
};
const by = (list, id) => list.find(x => x.id === id);
export const median = list => { const v = [...list].sort((a, b) => a - b), n = v.length; return n ? (v[(n - 1) >> 1] + v[n >> 1]) / 2 : null; };

/** 낮은·중간·높은 톤의 높이 셋. where: 'top' | 'bottom' | 'center' */
export function targets({ id, inch, gap }, where) {
  if (id === 'snare') return SNARE[inch][where];
  return TOM[inch].map(hz => (where === 'center' ? hz : Math.round(hz * by(GAPS, gap)[where])));
}
export const toneAt = (list, hz) => TONES[hz < Math.sqrt(list[0] * list[1]) ? 0 : hz < Math.sqrt(list[1] * list[2]) ? 1 : 2].id;
/** 세 톤을 똑같은 너비로 늘어놓은 눈금에서의 자리(0~1) */
export function placeOn(list, hz) {
  const [a, b, c] = list.map(Math.log), v = Math.log(hz), at = v < b ? .5 - (b - v) / Math.max(b - a, .06) / 3 : .5 + (v - b) / Math.max(c - b, .06) / 3;
  return Math.min(.985, Math.max(.015, at));
}
/** 맞은편으로 건너가며 조이는 별 모양 순서: 번호 순서대로의 자리 */
export const starOrder = n => Array.from({ length: n }, (_, i) => (n % 2 ? i * (n - 1) / 2 % n : i % 2 ? (i - 1) / 2 + n / 2 : i / 2));

// ── 저장 ──────────────────────────────────────────────
/** 튜너의 기억. 없던 칸을 채워 돌려준다. 잰 값은 북·크기·러그 수·헤드마다 따로 남는다. */
export function tunerOf(state) {
  const t = state.tuner ??= {};
  t.mode ??= 'drum'; t.a4 ??= 440; t.drum = by(DRUMS, t.drum)?.id ?? 'snare'; t.side ??= 'top'; t.spot ??= 0; t.drums ??= {};
  return t;
}
export function drumOf(t, id = t.drum) {
  const kind = by(DRUMS, id), d = t.drums[id] ??= {};
  d.id = id; d.inch ??= kind.inch; d.lugs ??= kind.lugs; d.tone ??= null; d.gap ??= 'third'; d.heads ??= {};
  return d;
}
/** 한 헤드에 남은 값: { 0: { hz, n, spread, at, was }, … }. 가운데의 음은 어느 헤드를 쳐도 같아 북마다 하나다. */
export const headOf = (d, side) => d.heads[`${d.inch}-${d.lugs}-${side}`] ??= {};
export const valueAt = (d, side, spot) => headOf(d, spot === 'center' ? 'center' : side)[spot] ?? null;
const STALE = 6 * 3600 * 1000;
/** 지금 맞추는 중인 값인가. 오래된 값은 견주어 볼 기록일 뿐, 고르기에는 넣지 않는다. */
export const isNow = (v, now = Date.now()) => Boolean(v) && now - v.at < STALE;
export function keep(d, side, spot, one, now = Date.now()) {
  const head = headOf(d, spot === 'center' ? 'center' : side), old = head[spot];
  const was = old && !isNow(old, now) ? { hz: old.hz, at: old.at } : old?.was;
  head[spot] = { hz: one.hz, n: one.n, spread: one.spread, at: now, ...(was && { was }) };
}
/** 지금 잰 러그들의 높이: 자리 순서대로, 없으면 null */
export const lugsNow = (d, side, now = Date.now()) => Array.from({ length: d.lugs }, (_, i) => { const v = valueAt(d, side, i); return isNow(v, now) ? v.hz : null; });

// ── 견주기 ────────────────────────────────────────────
/** 맞추려는 높이. 톤을 골랐으면 그 톤, 아니면 다른 러그들의 가운뎃값 */
export function goalAt(d, side, spot, now = Date.now()) {
  const where = spot === 'center' ? 'center' : side;
  if (d.tone) return { hz: targets(d, where)[TONES.findIndex(t => t.id === d.tone)], tone: d.tone };
  if (spot === 'center') return null;
  const hz = median(lugsNow(d, side, now).filter((v, i) => v && i !== spot));
  return hz && { hz, tone: null };
}
/** 러그끼리 2Hz 안이면 고르다(낮은 북은 1.2%). */
export const near = (a, b) => Math.abs(a - b) <= Math.min(2, b * .012);

/** 소리를 찾을 범위. 이미 잰 러그가 있으면 그 높이의 둘레만 본다: 다른 배음, 다른 북, 말소리를 여기서 거른다. */
export function rangeFor(d, side, spot, now = Date.now()) {
  const all = where => targets(d, where), lugs = where => median(lugsNow(d, where, now).filter(Boolean));
  if (spot === 'center') {
    const list = all('center'), own = valueAt(d, side, spot), a = lugs('top'), b = lugs('bottom'), mid = list[1];
    const guess = a && b ? Math.sqrt((a * a + b * b) / (all('top')[1] ** 2 + all('bottom')[1] ** 2)) * mid : a ? a / all('top')[1] * mid : b ? b / all('bottom')[1] * mid : goalAt(d, side, spot)?.hz;
    return { spot, lo: list[0] * .62, hi: list[2] * 1.35, near: own?.hz ?? guess ?? mid, guess: !own, tight: isNow(own, now) };
  }
  const list = d.id === 'snare' ? all(side) : [TOM[d.inch][0] * 1.45, 0, TOM[d.inch][2] * 1.93], here = lugs(side), old = median(Array.from({ length: d.lugs }, (_, i) => valueAt(d, side, i)?.hz).filter(Boolean));
  return { spot: 'lug', lo: list[0] * .62, hi: Math.min(480, list[2] * 1.3), near: here ?? old ?? goalAt(d, side, spot)?.hz ?? all(side)[1], guess: !here && !old, tight: Boolean(here) };
}

// ── 여러 번 친 값을 하나로 ─────────────────────────────
/**
 * hits: [{ hz, sure }] 먼저 친 것부터 → { hz, n, spread, used: [어느 것을 썼나] }
 * 새 값을 기준으로 뜻이 맞는 것끼리만 모아 새것일수록 무겁게 고른다. 나사를 돌려 높이가 옮겨 가면 옛 값은 저절로 빠지고,
 * 어쩌다 튄 하나(너무 멀거나 흐릿한 값)는 같은 값이 한 번 더 나올 때까지 버려 둔다.
 */
export function settle(hits) {
  if (!hits.length) return null;
  const gather = from => {
    const used = Array(hits.length).fill(false);
    let sum = 0, all = 0, weight = 1, miss = 0;
    for (let i = from; i >= 0 && miss < 2; i--) {
      const h = hits[i], hz = all ? sum / all : h.hz;
      if (Math.abs(h.hz - hz) > Math.max(.9, hz * .006)) { miss++; continue; }
      const w = weight * Math.max(.05, h.sure);
      used[i] = true; miss = 0; sum += h.hz * w; all += w; weight *= .72;
    }
    const n = used.filter(Boolean).length, hz = sum / all;
    return { hz, n, used, spread: n > 1 ? Math.sqrt(hits.reduce((s, h, i) => s + (used[i] ? (h.hz - hz) ** 2 : 0), 0) / (n - 1)) : null };
  };
  const last = hits.length - 1, now = gather(last);
  if (now.n > 1 || !last) return now;
  const before = gather(last - 1), jump = Math.abs(hits[last].hz / before.hz - 1);
  return before.n > 1 && (jump > .07 || hits[last].sure < .35) ? before : now;
}
/** 믿을 만큼 모였나: 세 번 넘게, 서로 0.3% 안 */
export const firm = v => Boolean(v) && v.n >= 3 && v.spread <= Math.max(.5, v.hz * .003);
