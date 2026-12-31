// 언박싱과 가구의 소리: 테이프, 골판지, 구겨진 종이, 비닐, 폼, 나무 서랍과 문, 펠트에 놓이는 심벌. 모두 잡음을 다듬어 만든다.
import { unlock, context, sing, drone } from './audio.js';

const RATE = 44100, { exp, abs, max, sin, PI } = Math;
const dice = seed => { let q = seed * 7919 + 13; return () => (q = q * 48271 % 2147483647) / 2147483647 * 2 - 1; };
/** 알갱이로 된 이어지는 소리. grain: 1초에 튀는 수, lo~hi: 높이, body: 바탕 잡음 */
function rub({ seconds = 1.3, grain, lo, hi, body = .2, fall = .004, seed = 3 }) {
  const n = seconds * RATE | 0, out = new Float32Array(n), r = dice(seed), a = 1 - exp(-2 * PI * hi / RATE), b = 1 - exp(-2 * PI * lo / RATE); let e = 0, x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) { if (abs(r()) < grain / RATE) e = max(e, .35 + abs(r()) * .65); e *= 1 - 1 / (fall * RATE); const v = r() * (body + e); x += (v - x) * a; y += (x - y) * a; z += (y - z) * b; out[i] = y - z; }
  const f = 3000; for (let i = 0; i < f; i++) { const t = i / f; out[i] = out[i] * t + out[n - f + i] * (1 - t); } return level(out.slice(0, n - f), .55);
}
const level = (out, to) => { let top = 0; for (const v of out) top = max(top, abs(v)); return out.map(v => v / top * to); };
/** 한 번 나는 소리. f: 울림의 높이, len: 길이, air: 잡음의 몫 */
function knock({ f, len, air, bright = 1800, seed = 5, drop = 0 }) {
  const n = len * RATE | 0, out = new Float32Array(n), r = dice(seed), a = 1 - exp(-2 * PI * bright / RATE); let x = 0, y = 0, p = 0;
  for (let i = 0; i < n; i++) { const t = i / n, e = exp(-t * 6.5) * (i < 60 ? i / 60 : 1); x += (r() - x) * a; y += (x - y) * a; p += 2 * PI * f * (1 - drop * t) / RATE; out[i] = (y * air * 2.4 + sin(p) * (1 - air) * .8) * e; } return level(out, .75);
}
const LOOPS = { rip: { grain: 420, lo: 900, hi: 7800, body: .12, fall: .0022 }, card: { grain: 90, lo: 160, hi: 1700, body: .3, fall: .006 }, paper: { grain: 70, lo: 700, hi: 6200, body: .05, fall: .005, seed: 8 }, plastic: { grain: 130, lo: 2300, hi: 11000, body: .03, fall: .0026, seed: 11 }, foam: { grain: 26, lo: 240, hi: 1500, body: .34, fall: .02, seed: 13 }, slide: { grain: 34, lo: 110, hi: 900, body: .5, fall: .012, seed: 17 } };
const HITS = { snap: { f: 900, len: .09, air: .92, bright: 7000 }, flop: { f: 96, len: .24, air: .72, bright: 1300 }, thud: { f: 74, len: .26, air: .4, bright: 700, drop: .3 }, puff: { f: 210, len: .13, air: .8, bright: 2600, drop: .5 }, shut: { f: 112, len: .2, air: .5, bright: 1100, drop: .2 }, latch: { f: 1250, len: .05, air: .7, bright: 5200 }, felt: { f: 148, len: .15, air: .62, bright: 900, drop: .2 }, ting: { f: 1730, len: .8, air: .08, bright: 8000 } };
const kept = {};

export function foley() {
  const on = {}, live = () => context()?.state === 'running';
  const api = { wake() { unlock().catch(() => {}); }, stop() { for (const d of Object.values(on)) d(null); } };
  for (const k of Object.keys(LOOPS)) api[k] = v => { if (!live()) return; (on[k] ??= drone(kept[k] ??= rub(LOOPS[k])))(v * (k === 'rip' ? 1.3 : 1), .07); };
  for (const k of Object.keys(HITS)) api[k] = (v = .6) => { if (live()) sing(kept[k] ??= knock(HITS[k]), v, { rate: .94 + Math.random() * .12 }); };
  return api;
}
