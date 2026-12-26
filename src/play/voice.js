// 물건의 실제 모양에서 소리를 셈한다. 떨림마다 높이와 세기와 잦아드는 빠르기를 구해 더한다. 화면도 오디오 장치도 쓰지 않아 뒤에서(voice-worker.js) 돌릴 수 있다.
const { min, max, abs, exp, sqrt, sin, cos, round, floor, PI, log } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), TAU = 2 * PI;
const dice = seed => { let q = (seed * 7919 + 13) % 2147483647 || 1; return () => (q = q * 48271 % 2147483647) / 2147483647; };
export const RATE = 44100;

/** 떨림들을 더한다. [높이 Hz, 세기, 60dB 잦아드는 시간, 위상, 천천히 차오르는 시간] */
export function ring(modes, seconds, out = new Float32Array(round(seconds * RATE)), lift = 1) {
  for (const [f, amp, t60, phase = 0, rise = 0] of modes) {
    if (f < 18 || f > 17500 || amp < 1e-6) continue; const w = TAU * f / RATE, d = exp(-6.91 / (t60 * RATE)), n = min(out.length, floor(t60 * RATE * min(1.1, max(.2, (log(amp * lift) + 10.4) / 6.91)))), c = 2 * d * cos(w), dd = d * d; let a = amp * lift * sin(phase), b = amp * lift * sin(phase - w) / d;
    if (rise > .0005) { const k = 1 - exp(-1 / (rise * RATE)); let g = 0; for (let i = 0; i < n; i++) { out[i] += a * g; g += (1 - g) * k; const x = c * a - dd * b; b = a; a = x; } } else for (let i = 0; i < n; i++) { out[i] += a; const x = c * a - dd * b; b = a; a = x; }
  }
  return out;
}
/** 울림 끝을 부드럽게 없애고 크기를 맞춘다 */
function finish(out, loud) { let top = 0; for (const v of out) top = max(top, abs(v)); const g = top ? loud / top : 0, n = min(out.length, 1500); for (let i = 0; i < out.length; i++) out[i] *= g; for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n; return out; }
/** 잡음 띠: 높이 lo~hi, 잦아드는 시간 */
function hiss(out, seed, lo, hi, amp, t60, rise = 0, start = 0) { const r = dice(seed), a = exp(-TAU * hi / RATE), b = exp(-TAU * lo / RATE), d = exp(-6.91 / (t60 * RATE)); let x = 0, y = 0, z = 0, e = amp, g = rise ? 0 : 1; const k = rise ? 1 - exp(-1 / (rise * RATE)) : 0; for (let i = start; i < out.length && e > 1e-5; i++) { const n = r() * 2 - 1; x += (n - x) * (1 - a); z += (x - z) * (1 - a); y += (z - y) * (1 - b); out[i] += (z - y) * e * g; e *= d; g += (1 - g) * k; } }

/** 가장자리가 자유로운 둥근 판의 떨림 상수 λ²(지름 마디 m, 둥근 마디 n). Leissa 표를 따라가는 근삿값 */
export const free = (m, n) => (n ? 2.467 * (m + 2 * n) ** 2 - m * m - .8 : 1.35 * m ** 1.97);
/** 심벌: 두께와 지름과 볼록함에서 떨림을 구한다. at은 친 자리(0 가운데, 1 가장자리), hard는 스틱의 단단함 */
export function plateModes(s, at = .9, { force = 1, hard = .75, count = 560 } = {}) {
  const { a, hs, bow, E, rho, damp, lobes, work, cracks, T = 22 } = s, r = dice(round(a * 1e4 + s.mass * 997 + lobes[2] * 1e4)), nu = .34, cold = 1 - clamp((T - 80) / 500) * .96, mode = [], B = hs.length;
  const thick = q => hs[min(B - 1, max(0, round(q * (B - 1))))], mean = s.mass / rho / s.area, H = abs(bow), R = H > 1e-4 ? a * a / (2 * H) : 1e9, shell = sqrt(E / rho) / (TAU * R), slack = 1 - clamp(cracks * 3.2, 0, .8), soft = s.far > a * 1.05 ? clamp((s.far / a - 1.05) * 1.6) : 0;
  for (let m = 0; m <= 58; m++) for (let n = 0; n < 24; n++) {
    if (m + n < 1 || (n === 0 && m < 2)) continue; const where = n === 0 ? 1 - .5 / (m + 1) : .55 + .3 * m / (m + 2 * n), h = max(1e-5, thick(where) * .6 + mean * .4), fp = free(m, n) / (TAU * a * a) * sqrt(E * h * h / (12 * rho * (1 - nu * nu))); if (fp > 15000) break;
    const lift = shell * (n ? .55 : .10) * (1 + work * .08), f0 = sqrt(fp * fp + lift * lift); // 볼록하면 둥근 마디가 있는 떨림이 높아진다
    const shape = n === 0 ? at ** m : abs(cos(PI * n * at - .4 * m * (1 - at))) * at ** (m * .28) * .8;
    const split = m ? (lobes[min(8, 2 * m)] ?? .004) * .5 + .0022 + soft * .03 : 0; // 완전히 둥글지 않아 한 쌍이 조금 어긋나고, 그래서 맥놀이가 생긴다
    for (const side of m ? [-1, 1] : [0]) {
      const f = f0 * (1 + side * split * (.6 + r() * .8) + (r() - .5) * .012), tap = exp(-((f / (2600 + 7600 * hard * (.5 + force * .5))) ** 2)), t60 = cold * slack * (15 / damp) / (1 + (f / 760) ** 1.0) * (1 + mean * 90) * (.8 + r() * .4) + .02;
      mode.push([f, shape * tap * (.55 + r() * .9) * f ** .28, t60, r() * TAU, f > 900 ? .004 + .016 * (1 - at * .6) * clamp(f / 6000) * force : 0]);
    }
  }
  mode.sort((x, y) => x[0] - y[0]); if (mode.length <= count) return mode; const keep = mode.slice(0, floor(count * .4)), rest = mode.slice(keep.length), step = rest.length / (count - keep.length); for (let i = 0; i < count - keep.length; i++) { const x = rest[floor(i * step)]; x[1] *= sqrt(step); keep.push(x); } return keep;
}
export function plate(s, at, o = {}) {
  const { force = 1, seconds, quick = false } = o, thin = clamp(.0016 / (s.mass / s.rho / s.area), .05, 1.6), wide = clamp(s.a / .2, .05, 1.4), cold = 1 - clamp((s.T - 80) / 500), modes = plateModes(s, at, { ...o, count: quick ? 90 : 560 }), long = seconds ?? clamp(max(...modes.slice(0, 40).map(m => m[2]), .1) * .75, .25, 5.2), out = ring(modes, long);
  let top = 0; for (let i = 0; i < min(out.length, 9000); i++) top = max(top, abs(out[i])); // 세게 치면 낮은 떨림이 높은 떨림으로 흩어져 쏴아 하고 피어난다
  const wash = top * thin ** 1.2 * wide ** 2 * force * at ** 1.3 * cold * (s.cracks ? .7 : 1); if (wash > 1e-5) { const L = .9 * wide / s.damp; hiss(out, 5, 2600, 7200, wash * 1.5, L * 3.2, .014); hiss(out, 9, 6500, 13500, wash * 1.7, L * 1.5, .007); }
  if (s.cracks > .02) hiss(out, 3, 900, 5200, top * min(1, s.cracks * 6), .16); hiss(out, 7, 1500, 9000, top * .9, .012);
  return finish(out, .82 * (quick ? .9 : 1));
}

const J = { // 막의 떨림: J_m의 영점 셋, 공기가 얹히는 무게(한 면, ρa에 곱하는 값)
  0: [[2.405, 5.520, 8.654], .80], 1: [[3.832, 7.016, 10.173], .43], 2: [[5.136, 8.417, 11.620], .30], 3: [[6.380, 9.761, 13.015], .23], 4: [[7.588, 11.065, 14.373], .19], 5: [[8.771, 12.339, 15.700], .16], 6: [[9.936, 13.589, 17.004], .14], 7: [[11.086, 14.821], .12], 8: [[12.225, 16.038], .11],
};
/** 막 하나의 떨림. pull은 조율 나사마다의 장력 N/m */
export function skinModes(a, sigma, pull, { depth = .15, closed = false, at = .3, damp = 1 } = {}) {
  const T = pull.reduce((x, y) => x + y, 0) / pull.length, n = pull.length, out = []; if (T < 30) return [];
  for (const [mm, [zeros, air]] of Object.entries(J)) { const m = +mm; for (const z of zeros) {
    const load = sigma + 2 * air * 1.2 * a; let w2 = T / load * (z / a) ** 2; if (closed && m === 0) w2 += 1.2 * 343 ** 2 / (depth * load) * (4 / z ** 2) * .62; const f = sqrt(w2) / TAU; if (f > 7000) continue;
    let x = 0, y = 0; pull.forEach((p, i) => { x += p * cos(2 * m * i / n * TAU); y += p * sin(2 * m * i / n * TAU); }); const uneven = m ? sqrt(x * x + y * y) / n / T : 0, amp = m === 0 ? max(.08, abs(cos(z * at * .8))) : min(1, (z * at / (m + 1)) ** m * 1.3) * exp(-((max(0, at - .85)) * 4));
    const t60 = (m === 0 ? .62 : .95 + m * .12) * (a / .16) * (140 / (f + 60)) ** .5 * 1.5 / damp; for (const s of m ? [-1, 1] : [0]) out.push([f * (1 + s * uneven * .5), amp * (180 / (f + 90)) ** .55, t60 / (1 + uneven * 2.5), 1.3 + m * .7 + s * .4]);
  } }
  return out;
}
/** 둥근 통이나 널의 나무가 직접 우는 떨림 */
export function woodModes(s, hard = .8) {
  const c = sqrt(s.E / s.rho) * (1 - s.wet * .35), t = max(.0003, s.t), q = (.12 + .10 * s.bond) / (1 + s.wet * 3 + s.cracks * .12), out = [];
  if (s.wrap && !s.open) for (let n = 2; n < 12; n++) out.push([c * t / (sqrt(12) * TAU * s.r ** 2) * n * (n * n - 1) / sqrt(n * n + 1) * (1 + .5 * (.15 / s.depth) * .1), hard / (n * .7), q * (3 / (n + 1)), n]);
  else { const L = max(.04, (s.wrap ? TAU * s.r : s.len) * sqrt(max(.02, 1 - s.holes))); for (const [k, z] of [22.37, 61.67, 120.9, 199.9, 298.6, 417].entries()) out.push([z / TAU * c * t / (sqrt(12) * L * L), hard / (k + 1), q * 2 / (k + 1.5), k]); }
  for (const [k, z] of [1, 1.58, 2.24, 2.92, 3.6].entries()) out.push([z * (900 + 5200 * t / .012) * (.16 / max(.05, s.r || s.len / 6)) ** .6, hard * .5 / (k + 1), q * .35 / (k + 1), k]); return out;
}
/** 북: at은 헤드의 친 자리, where는 'head' 'rim' 'shell' */
export function drum(s, { at = .3, where = 'head', force = 1, top = 1, snare = false, seconds } = {}) {
  const head = s.heads?.[top], other = s.heads?.[1 - top], shellHard = where === 'head' ? .10 : 1; let modes = woodModes(s, shellHard);
  if (head) {
    const e = s.edges[top], bad = 1 + e.wide / .0035 * .45 + e.rough / .0006 * .55 + e.gap * 14 + s.oval * 12 + (1 - s.bond) * 1.2 + s.holes * 1.5 + s.cracks * .1 + 180 / (s.rho * s.t * 40 + 90) * .35, m = skinModes(s.r, .36, head.pull, { depth: s.depth, closed: Boolean(other), at, damp: bad }), g = where === 'head' ? 1 : .22;
    modes = modes.concat(m.map(([f, a, t, p]) => [f, a * g * 1.6, t, p])); if (other) modes = modes.concat(skinModes(s.r, .26, other.pull, { depth: s.depth, closed: true, at: .25, damp: bad * 1.1 }).map(([f, a, t, p]) => [f, a * g * .55, t, p + 1, .004]));
    if (!m.length) modes.push([70, .5, .06, 1]); // 헐거운 헤드는 펄럭일 뿐이다
  }
  const long = seconds ?? clamp(max(...modes.map(m => m[2])) * 1.05, .12, 2.6), out = ring(modes, long); let peak = 0; for (const v of out) peak = max(peak, abs(v));
  hiss(out, 11, 500, 3800, peak * (head ? 1.5 : .55) * force, head ? .11 : .010); if (head) hiss(out, 12, 2500, 9000, peak * .7 * force, .035); if (head && s.edges[top].gap + s.edges[top].rough * 120 > .1) hiss(out, 4, 500, 2600, peak * .4, .09);
  if (snare && other) hiss(out, 21, 1800, 9000, peak * 1.5 * force, .24, .0015); return finish(out, head ? .9 : .6);
}
/** 덩어리: 쇳덩이, 나무토막, 쇠그릇, 작업대. size는 m */
export function knock(kind, size, seed = 1) {
  const r = dice(seed + round(size * 1e4)), K = { metal: [3600, .55, .7], pot: [900, .22, .5], wood: [1500, .085, .5], bench: [260, .10, .7], clay: [420, .05, .4], paper: [700, .03, .3], iron: [2300, .30, .8] }[kind], out = new Float32Array(round(clamp(K[1] * 1.5, .06, .9) * RATE)), base = K[0] * (.1 / max(.012, size)) ** .7; // 작을수록 높다
  ring(Array.from({ length: 9 }, (_, i) => [base * (1 + i * 1.37 + r() * .5), K[2] / (1 + i * .6) * (.6 + r() * .6), K[1] / (1 + i * .35), r() * 6]), 0, out); let top = 0; for (const v of out) top = max(top, abs(v)); hiss(out, seed + 2, 300, kind === 'metal' || kind === 'iron' ? 7000 : 2600, top * .8, .014); return finish(out, .7);
}
/** 이어지는 소리의 재료: 불, 깎기, 치익 하는 물, 문지르기 */
export function loop(kind) {
  const out = new Float32Array(RATE * 1.4), [lo, hi, amp] = { fire: [60, 520, 1], cut: [2400, 7800, 1], shave: [700, 3600, 1], steam: [2200, 9500, 1], rub: [900, 4200, 1], pour: [120, 900, 1], spin: [40, 190, 1] }[kind]; hiss(out, kind.length * 31, lo, hi, amp, 900); if (kind === 'cut' || kind === 'shave') { const r = dice(5); let g = 1; for (let i = 0; i < out.length; i++) { if (i % 60 === 0) g += (.35 + r() * 1.1 - g) * .5; out[i] *= g; } }
  const n = 4000; for (let i = 0; i < n; i++) { const t = i / n; out[i] = out[i] * t + out[out.length - n + i] * (1 - t); } return finish(out.slice(0, out.length - n), .5).map((v, i, a) => v * (a.length ? 1 : i));
}
