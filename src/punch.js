// 메트로놈이 치는 소리를 녹음에서 새로 셈한다: 높이를 옮기고, 치는 순간을 세우고, 꼬리를 줄이고, 크기를 맞춘다. 헤드가 찢어지고 카우벨이 깨지는 소리도. 오디오 장치는 모른다.
import { chatter } from './tone.js';

export const RATE = 48000;
const { PI, sin, cos, min, max, abs, exp, sqrt, floor, round, tanh } = Math;
export const semitones = n => 2 ** (n / 12);

/** 이퀄라이저 한 칸. low·high는 그 너머를 자르고, body·air는 그 아래나 위를 db만큼, bell은 그 둘레만 올린다. */
export function filter(x, kind, hz, db = 0, q = .707) {
  const w = 2 * PI * hz / RATE, c = cos(w), al = sin(w) / 2 / q, A = 10 ** (db / 40), r = 2 * sqrt(A) * al, k = kind === 'air' ? 1 : -1;
  const [b0, b1, b2, a0, a1, a2] = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al] : kind === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al]
    : kind === 'bell' ? [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]
      : [A * (A + 1 + k * (A - 1) * c + r), -2 * k * A * (A - 1 + k * (A + 1) * c), A * (A + 1 + k * (A - 1) * c - r), A + 1 - k * (A - 1) * c + r, 2 * k * (A - 1 - k * (A + 1) * c), A + 1 - k * (A - 1) * c - r];
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
/** 낮은 쪽과 나머지로 나눈다. 앞뒤로 한 번씩 걸러 때가 밀리지 않고, 둘을 더하면 원래 소리다. */
export function split(x, hz) { const low = filter(filter(x, 'low', hz).reverse(), 'low', hz).reverse(); return [low, x.map((v, i) => v - low[i])]; }

const WIDE = 8, FINE = 256, BEND = .04 * RATE;
/** x를 step칸씩 건너며 at부터 n개를 읽는다. 표본 사이는 둘레 열여섯 개로 셈해 높은 소리가 흐려지지 않는다. bend(배)만큼 높게 시작해 40ms에 걸쳐 제 높이로 온다. */
export function read(x, step, at, n, bend = 1) {
  const cut = min(1, 1 / step), table = new Float32Array((WIDE * 2 + 1) * FINE + 1), out = new Float32Array(n);
  for (let i = 0; i < table.length; i++) { const t = i / FINE - WIDE; table[i] = abs(t) >= WIDE ? 0 : cut * (t ? sin(PI * t * cut) / (PI * t * cut) : 1) * (.5 + .5 * cos(PI * t / WIDE)); }
  for (let i = 0; i < n; i++) { const p = at + i * step + (bend === 1 ? 0 : (bend - 1) * step * BEND * (1 - exp(-i / BEND))), f = floor(p), off = round((p - f) * FINE); let v = 0; for (let k = 1 - WIDE; k <= WIDE; k++) { const s = x[f + k]; if (s) v += s * table[(WIDE - k) * FINE + off]; } out[i] = v; }
  return out;
}
/** 소리가 솟기 시작하는 자리 */
export function onset(x) { let top = 0; for (const v of x) top = max(top, abs(v)); return max(0, x.findIndex(v => abs(v) > top * .2)); }

/** 폰 스피커로 듣는 크기(dB): 스피커가 못 내는 낮은 소리를 빼고, 가장 큰 50ms를 잰다. */
export function loudness(x) {
  const y = filter(filter(x, 'high', 500), 'air', 1500, 4), n = RATE * .05; let sum = 0, best = 0;
  for (let i = 0; i < y.length; i++) { sum += y[i] ** 2; if (i >= n) sum -= y[i - n] ** 2; best = max(best, sum); }
  return 10 * Math.log10(best / n + 1e-12);
}
/** 봉우리를 top 아래로 누른다. 봉우리 조금 앞에서부터 줄이고 천천히 돌아와서 찌그러지지 않는다. */
export function limit(x, top) {
  const n = x.length, g = new Float32Array(n), back = 1 - exp(-1 / (.03 * RATE)), ahead = 1 - exp(-1 / (.0007 * RATE)); let q = 1;
  for (let i = 0; i < n; i++) g[i] = q = min(q + (1 - q) * back, top / max(top, abs(x[i])));
  for (let i = n - 1; i >= 0; i--) g[i] = q = min(q + (1 - q) * ahead, g[i]);
  return g.map((v, i) => v * x[i]);
}

const LEAD = 10; // 솟기 바로 앞에 남기는 표본 수. 어느 소리든 같아야 박이 고르다
/**
 * 한 번 친 소리. parts는 함께 울리는 녹음 [{ data, rate, gain }], semis는 옮길 반음, tone은 악기의 음색(tone.js의 bright, body, len, low, buzz. low.air는 이 세기의 값 하나).
 * keep: [가르는 높이, 위쪽이 따라가는 정도]. 헤드를 조여도 스내피와 스틱 소리는 덜 높아지므로 위쪽은 조금만 옮긴다.
 * snap은 치는 순간을 세우는 정도, hold와 tail은 울림(초), drive는 폰에서도 들리게 배음을 더하는 정도, eq는 이 소리만의 이퀄라이저, loud는 맞출 크기(dB).
 */
export function strike(parts, { semis = 0, tone = {}, keep, snap = 0, hold, tail, drive = 0, eq = [], loud, top = .86 }) {
  const { bright = 0, body = 0, len = 0, low: after, buzz } = tone, h = len ? min(hold, len * .4) : hold, q = len ? min(tail, len * .22) : tail, n = round((h + q * 6) * RATE), x = new Float32Array(n);
  for (const { data, rate, gain = 1 } of parts) {
    const at = onset(data), add = (y, n12) => { const step = semitones(n12) * rate / RATE, r = read(y, step, at - LEAD * step, n, after?.bend); for (let i = 0; i < n; i++) x[i] += r[i] * gain; };
    if (!keep) { add(data, semis); continue; }
    const [low, high] = split(data, keep[0]); add(low, semis); add(high, semis * keep[1]);
  }
  let y = filter(x, 'high', 90);
  // 통째로 옮긴 소리는 높일수록 날카로워진 만큼 덜어 내고, 헤드를 조인 소리는 그만큼 밝아진다
  for (const [kind, hz, db, width] of [...eq, ['body', 300, body], ['air', 3500, bright + semis * (keep ? .4 : -.3)]]) if (db) y = filter(y, kind, kind === 'bell' ? hz * semitones(semis) : hz, db, width);
  for (let i = 0; i < n; i++) { const t = (i - LEAD) / RATE; y[i] *= i < LEAD ? (i / LEAD) ** 2 : (1 + snap * exp(-t / .004)) * (t > h ? exp((h - t) / q) : 1); }
  if (after) { // 치는 순간은 그대로 두고 뒤따르는 울림만 바꾼다. audio.js의 tail과 같은 셈
    const wet = filter(y, 'air', after.hz, after.air), most = min(5, max(-30, after.ring));
    for (let i = 0; i < n; i++) { const t = (i - LEAD) / RATE; if (t > .005) y[i] = (y[i] + (wet[i] - y[i]) * (1 - exp((.005 - t) / .012))) * 10 ** ((most < 0 ? max : min)(most, after.ring * max(0, t - .03)) / 20); }
  }
  const high = () => y.reduce((m, v) => max(m, abs(v)), 1e-9);
  if (buzz) { const peak = high(); y = y.map(v => chatter(v, buzz, peak)); }
  if (drive) { const peak = high(); y = y.map(v => tanh(v / peak * drive)); }
  const most = 20 * Math.log10(top / high()) + 6; let gain = loud - loudness(y), out = y; // 봉우리를 6dB 넘게 누르면 치는 맛이 사라진다
  for (let k = 0; k < 4; k++) { const g = 10 ** (min(most, gain) / 20); out = limit(y.map(v => v * g), top); gain += loud - loudness(out); } // 누르면 작아지므로 몇 번 다시 맞춘다
  return out;
}

// ── 마지막 한 번 ──────────────────────────────────────
const NOTE = { snare: 190, tom: 130, floor: 88, kick: 62 }; // 헤드가 힘을 잃으며 내려앉기 시작하는 음(hz)
/**
 * 북의 헤드가 찢어지거나 카우벨이 깨지는 소리. hit은 그때 친 소리(없으면 터지는 소리만), loud는 맞출 크기(dB).
 *  헤드    필름이 가장자리 쪽으로 드드득 뜯기고, 당기던 힘이 풀려 음이 뚝 떨어진다. 스네어는 헐거워진 줄이 몇 번 덜그럭거린다
 *  카우벨  쇠가 딱 끊기고, 낮아진 음이 울지 못하고 죽으면서 벌어진 입이 몇 번 부딪친다
 */
export function burst(kind, hit = null, loud = -9) {
  const bell = kind === 'cowbell', n = round(RATE * (bell ? .32 : .46)), x = new Float32Array(n);
  let seed = 4821; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const T = i => (i - LEAD) / RATE, grain = (at, len, gain, tone) => { let slow = 0; for (let i = round(at * RATE) + LEAD, k = 0; k < len * RATE * 6 && i < n; i++, k++) { const v = rnd() * 2 - 1; slow += (v - slow) * tone; x[i] += (v - slow) * gain * exp(-k / RATE / len); } };
  const left = bell ? .012 : .022, first = bell ? .004 : .009; // 친 소리는 곧 힘을 잃는다
  if (hit) for (let i = 0; i < min(n, hit.length); i++) x[i] += hit[i] * (T(i) < first ? 1 : exp((first - T(i)) / left));
  if (bell) {
    const dead = hit && read(hit, .84, 0, n);
    for (let i = LEAD; i < n; i++) { const t = T(i); x[i] += [3170, 4790, 7430].reduce((s, hz, k) => s + sin(2 * PI * hz * t) * .22 * exp(-t / (.014 - k * .003)), 0); if (dead) x[i] += chatter(dead[i], 1, .86) * .55 * (t < .006 ? 0 : exp((.006 - t) / .035)); }
    grain(0, .0012, .8, .2);
    [.047, .081, .106, .124, .137].forEach((at, k) => { const gain = .3 * .66 ** k; grain(at, .0011, gain, .35); for (let i = round(at * RATE); i < n; i++) { const t = i / RATE - at; x[i] += sin(2 * PI * 1130 * t) * gain * .5 * exp(-t / .007); } });
  } else {
    let turn = 0;
    for (let i = LEAD; i < n; i++) { const t = T(i); turn += 2 * PI * NOTE[kind] * (.42 + .58 * exp(-t / .03)) / RATE; x[i] += sin(turn) * .3 * (1 - exp(-t / .002)) * exp(-t / .042); }
    for (let k = 0; k < 110; k++) { const at = .006 + .19 * (k / 110) ** 1.25 + rnd() * .003; grain(at, .0007 + .0016 * at / .19, .62 * min(1, at / .02) * exp(-at / .06) * (.45 + rnd()), .75 - .5 * at / .19); }
    if (kind === 'snare') for (let k = 0, at = .07; k < 6; k++, at += .034 + rnd() * .02) grain(at, .006, .15 * .7 ** k, .5);
  }
  for (let i = 0; i < n; i++) x[i] *= min(1, (i / LEAD) ** 2, (n - i) / RATE / .03);
  const y = filter(x, 'high', 70); let out = y, gain = loud - loudness(y);
  for (let k = 0; k < 4; k++) { const g = 10 ** (gain / 20); out = limit(y.map(v => v * g), .9); gain += loud - loudness(out); }
  return out;
}
