// 드럼머신의 칸을 악보에서 뽑는다. 화면과 오디오는 모른다.
import { Q, closeHats } from './pattern.js';

/** 위에서 아래로 놓는 차례. 악보처럼 심벌이 위, 발이 아래 */
const ORDER = ['crash', 'splash', 'china', 'ride', 'hihat', 'cowbell', 'tom1', 'snare', 'tom2', 'kick', 'pedal'];
export const partsOf = score => ORDER.filter(part => score.hits.some(h => h.part === part));

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/**
 * 박마다 칸의 길이를 정한다: 그 박의 소리가 모두 칸에 떨어지는 가장 긴 칸. 그래서 셋잇단은 셋, 다섯잇단은 다섯으로 나뉜다.
 * 비어 있거나 성긴 박은 악보에서 가장 잔 보통 칸(8분이나 16분, 셋잇단만 있으면 셋잇단)에 맞춘다.
 */
export function beatsOf(score) {
  const beats = score.bars.flatMap((bar, i) => {
    const out = [], { groups } = bar.meter;
    for (let at = 0; at < bar.ticks;) { const len = Math.min(groups[out.length % groups.length], bar.ticks - at); out.push({ bar: i, no: out.length + 1, at: bar.start + at, len }); at += len; }
    return out;
  });
  for (const b of beats) b.step = score.hits.reduce((n, h) => (h.at >= b.at && h.at < b.at + b.len ? gcd(n, Math.round(h.at - b.at)) : n), b.len);
  const cut = beats.filter(b => b.step < Q).map(b => b.step), even = cut.filter(v => v % 105 === 0);
  const base = even.length || !cut.length ? (Math.min(...even) < Q / 2 ? Q / 4 : Q / 2) : Math.min(...cut);
  for (const b of beats) if (b.step % base === 0 && b.len % base === 0) b.step = base;
  return beats;
}

/**
 * 한 화면씩 나눈 줄. 악기가 여럿이면 한 마디가 한 화면이다. 악기가 하나면 한 줄이 여덟 칸쯤 되게 마디를 접고 네 줄까지 함께 보인다.
 * → [[{ at, len, beats }]] (화면 → 줄)
 */
export function pagesOf(score, solo) {
  const beats = beatsOf(score), bars = score.bars.map((_, i) => beats.filter(b => b.bar === i));
  const row = list => ({ at: list[0].at, len: list.reduce((n, b) => n + b.len, 0), beats: list });
  if (!solo) return bars.map(list => [row(list)]);
  const cells = b => b.len / b.step, most = Math.max(...bars.map(list => list.length)), wide = n => Math.max(...bars.flatMap(list => fold(list, n).map(part => part.reduce((sum, b) => sum + cells(b), 0))));
  const fold = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
  const each = Array.from({ length: most }, (_, i) => most - i).filter(n => bars.every(list => list.length % n === 0 || list.length < n) && bars.reduce((sum, list) => sum + Math.ceil(list.length / n), 0) <= 4)
    .sort((a, b) => Math.abs(wide(a) - 8) - Math.abs(wide(b) - 8))[0] ?? most;
  const rows = bars.flatMap(list => fold(list, each).map(row));
  return Array.from({ length: Math.ceil(rows.length / 4) }, (_, i) => rows.slice(i * 4, i * 4 + 4));
}

/** 한 줄에서 악기 하나의 칸: [{ at, len, head(박의 첫 칸), hit, grace(앞꾸밈음 수) }] */
export const cellsOf = (score, row, part) => row.beats.flatMap(b => Array.from({ length: b.len / b.step }, (_, i) => {
  const at = b.at + i * b.step, here = score.hits.filter(h => h.part === part && h.at === at);
  return { at, len: b.step, head: !i, hit: here.find(h => !h.early) ?? null, grace: here.filter(h => h.early).length };
}));

/** 칸을 바꿔 본 악보. 원래 악보는 그대로 둔다. flips: '악기:틱'의 모음. 소리가 있던 칸은 비고, 빈 칸은 보통 세기로 친다. */
export const keyOf = (part, at) => `${part}:${at}`;
export function tried(score, flips) {
  if (!flips.size) return score;
  const had = new Set(score.hits.map(h => keyOf(h.part, h.at)));
  const hits = score.hits.filter(h => !flips.has(keyOf(h.part, h.at))).map(({ until, ...h }) => h);
  for (const key of flips) if (!had.has(key)) { const [part, at] = key.split(':'); hits.push({ at: Number(at), early: 0, part, art: 'tap', force: 0.62, hand: null, note: null }); }
  hits.sort((a, b) => a.at - b.at || b.early - a.early);
  return { ...score, hits: closeHats(hits, score.ticks) };
}
