// 악기의 겉면. 높이판(Relief)에 망치 자국과 긁힌 자국을 겹겹이 쌓고, 빛이 읽는 그림으로 한 번에 굽는다.
// 나뭇결·자개·반짝이·코팅은 작은 조각 하나를 모든 악기가 나눠 쓰고, 색과 세기만 악기마다 다르다. 그래서 가까이 봐도 또렷하고 메모리는 적게 든다.
// 그림은 전부 여기서 셈한다. 배열만 만드는 앞부분은 화면 없이도 돌아가 시험과 art/가 함께 쓴다.
import * as T from '../lib/three.js';

const { PI, sin, cos, hypot, min, max, abs, floor, round, exp, sqrt } = Math, clamp = v => min(1, max(0, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };
export const rolls = seed => { let x = seed * 7919 + 1; return () => (x = (x * 48271) % 2147483647) / 2147483647; };

// ── 무작위 무늬 ───────────────────────────────────────
/** 이어 붙여도 표가 나지 않는 부드러운 무작위 무늬. fx, fy는 한 장에 들어가는 덩이의 수 */
export function noise(seed) {
  const N = 64, g = Float32Array.from({ length: N * N }, rolls(seed)), plans = {}; // 자리마다 다시 셈하지 않게 겹치는 무늬의 크기를 적어 둔다: [가로, 세로, 되풀이, 되풀이, 세기]
  const plan = (fx, fy, oct) => { const p = []; let amp = .5, all = 0; for (let o = 0; o < oct; o++) { const a = min(N, fx * 2 ** o), b = min(N, fy * 2 ** o); p.push(a, b, a, b, amp); all += amp; amp *= .55; } for (let i = 4; i < p.length; i += 5) p[i] /= all; return p; };
  return (u, v, fx, fy, oct = 4) => {
    const p = (plans[(fx * 65 + fy) * 8 + oct] ??= plan(fx, fy, oct)); let sum = 0;
    for (let i = 0; i < p.length; i += 5) {
      const x = u * p[i], y = v * p[i + 1], m = p[i + 2], n = p[i + 3], x0 = floor(x), y0 = floor(y), a = x - x0, b = y - y0, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      let i0 = x0 % m, j0 = y0 % n; if (i0 < 0) i0 += m; if (j0 < 0) j0 += n;
      const i1 = i0 + 1 === m ? 0 : i0 + 1, r0 = j0 * N, r1 = (j0 + 1 === n ? 0 : j0 + 1) * N, top = g[r0 + i0] + (g[r0 + i1] - g[r0 + i0]) * s, low = g[r1 + i0] + (g[r1 + i1] - g[r1 + i0]) * s;
      sum += (top + (low - top) * t) * p[i + 4];
    }
    return sum;
  };
}

// ── 높이판 ────────────────────────────────────────────
export const STEEP = .5; // 구운 그림의 끝값이 뜻하는 기울기
export const GAP = 16; // 때판의 B가 0에서 1까지 가는 거리(mm). 틈의 가장자리가 .5
/**
 * 높이판. 가로 w × 세로 h칸이고 mm는 실제 크기 [가로, 세로]. 높이도 mm이고 0이 원래 겉면, 아래로 패일수록 음수다.
 * across(j)를 주면 줄마다 가로 길이가 다르다(심벌은 가운데로 갈수록 짧다). loop는 [가로, 세로]가 이어지는가.
 * 쌓기: add(셈) · dent(…) · scratch(…). 다 쌓으면 bake()가 { data: RGBA, w, h }를 준다.
 *   R, G 기울기 · B 깊이(1이 겉면, 0이 가장 깊은 곳) · A mark: 자국마다 다른 값(.5가 보통). alpha를 주면 A에 그 값을 넣는다(윤 등)
 */
export class Relief {
  constructor(w, h, { mm, across = () => mm[0], loop = [true, false] }) { Object.assign(this, { w, h, mm, loop, z: new Float32Array(w * h), mark: new Float32Array(w * h).fill(.5), px: Float32Array.from({ length: h }, (_, j) => across(j) / w), py: mm[1] / h }); }
  /** 자리마다 높이를 더한다. value(u, v, i) */
  add(value) { for (let j = 0, i = 0; j < this.h; j++) for (let x = 0; x < this.w; x++, i++) this.z[i] += value((x + .5) / this.w, (j + .5) / this.h, i); return this; }
  /** 상자 안의 칸을 돈다. run(i, dx mm, dy mm) */
  near(u, v, rx, ry, run) {
    const { w, h, py, px, loop } = this, cy = v * h - .5, j0 = Math.ceil(cy - ry / py), j1 = floor(cy + ry / py);
    for (let j = j0; j <= j1; j++) {
      const jj = loop[1] ? (j + h * 9) % h : j; if (jj < 0 || jj >= h) continue;
      const q = px[jj], cx = u * w - .5, half = min(w / 2, rx / q);
      for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const xx = loop[0] ? ((x % w) + w) % w : x; if (xx >= 0 && xx < w) run(jj * w + xx, (x - cx) * q, (j - cy) * py); }
    }
  }
  /** 망치 자국 하나. a, b는 반지름(mm), turn은 기운 각도, id는 mark에 남길 값, edge 1은 또렷한 가장자리(나중에 친 자국이 앞의 것을 잘라 낸다), 0은 갈고 닦여 부드러운 자국 */
  dent(u, v, a, b, turn, deep, edge = 1, id = .5) {
    const c = cos(turn), s = sin(turn), { z, mark } = this, m = max(a, b) * (edge ? 1.12 : 1.7);
    this.near(u, v, m, m, (i, x, y) => {
      const p = (x * c + y * s) / a, q = (y * c - x * s) / b, d = p * p + q * q;
      if (edge) { if (d < 1.25) { const cap = deep * (d - 1), gap = z[i] - cap, k = deep * .22; if (gap > 0) mark[i] = id; z[i] = gap > k ? cap : gap < -k ? z[i] : z[i] - (gap + k) ** 2 / (4 * k); } }
      else z[i] -= deep * exp(-d * 1.9);
    });
    return this;
  }
  /** 그은 자국. (x, y)는 시작한 자리에서 잰 mm */
  scratch(u, v, x, y, wide, deep) {
    const len = hypot(x, y), c = x / len, s = y / len, m = len / 2 + wide, { z } = this;
    this.near(u + x / 2 / this.mm[0], v + y / 2 / this.mm[1], m, m, (i, dx, dy) => { const p = dx * c + dy * s, q = dy * c - dx * s, e = max(0, abs(p) - len / 2), d = (q * q + e * e) / (wide * wide); if (d < 4) z[i] -= deep * exp(-d * 1.6); });
    return this;
  }
  bake({ low = null, alpha = null } = {}) {
    const { w, h, z, mark, px, py, loop } = this, data = new Uint8Array(w * h * 4), deep = low ?? -z.reduce((a, b) => min(a, b), -1e-6);
    for (let j = 0, i = 0; j < h; j++) {
      const up = (j ? j - 1 : loop[1] ? h - 1 : 0) * w, dn = (j < h - 1 ? j + 1 : loop[1] ? 0 : j) * w, kx = -.5 / px[j] / STEEP, ky = -.5 / py / STEEP;
      for (let x = 0; x < w; x++, i++) {
        const l = x ? i - 1 : loop[0] ? i + w - 1 : i, r = x < w - 1 ? i + 1 : loop[0] ? i - w + 1 : i, o = i * 4;
        data[o] = 127.5 + 127 * max(-1, min(1, (z[r] - z[l]) * kx)) + .5; data[o + 1] = 127.5 + 127 * max(-1, min(1, (z[dn + x] - z[up + x]) * ky)) + .5;
        data[o + 2] = 255 * clamp(1 + z[i] / deep); data[o + 3] = 255 * clamp(alpha ? alpha(i) : mark[i]);
      }
    }
    return { data, w, h };
  }
}

// ── 망치질 ────────────────────────────────────────────
/**
 * 심벌을 두드린 방식. size 자국의 지름(mm), deep 깊이(mm), gap 이웃과의 간격(지름의 몫), wild 흐트러짐, edge 가장자리가 살아 있는가, band 두드린 자리(벨 끝 0 – 가장자리 1)
 * full 손으로 온통 겹쳐 두드린 것 · rows 기계가 줄지어 두드린 것 · rings 깎기 전에 드문드문 깊게 친 것
 */
export const HAMMER = {
  full: { size: 10, deep: .20, gap: .66, wild: .42, edge: 1, band: [0, 1] },
  hand: { size: 14, deep: .30, gap: 1.05, wild: .5, edge: 0, band: [.03, .98] },
  rows: { size: 8, deep: .045, gap: .98, wild: .1, edge: 0, band: [.1, .97], pitch: 1.75 },
  rings: { size: 11, deep: .28, gap: 2.5, wild: .5, edge: 1, band: [.56, .97], pitch: 1.75, dots: 2 },
};
/** 심벌 한 바퀴를 turns로 나눈 한 조각의 높이판. 가로는 돈 각도, 세로는 구멍에서 가장자리까지. R은 반지름(mm) */
export function hammered({ R, turns = 5, bell = .21, how = 'full', seed = 5, w = 512, h = 512, ...more }) {
  const s = { ...HAMMER[how], ...more }, next = rolls(seed), any = k => (next() * 2 - 1) * k, relief = new Relief(w, h, { mm: [2 * PI * R / turns, R], across: j => max(2, 2 * PI * R * (j + .5) / h / turns) }), hits = [];
  const from = R * bell * 1.05 + s.size * .45, to = R - 2.5 - s.size * .3, step = s.size * (s.pitch ?? s.gap * .86);
  for (let r = from + (to - from) * s.band[0], k = 0; r < from + (to - from) * s.band[1]; r += step, k++) { // 안쪽 줄부터 돌아가며
    const n = max(1, round(2 * PI * r / turns / (s.size * s.gap)));
    for (let i = 0; i < n; i++) hits.push([(i + (k % 2) * .5 + any(s.wild)) / n, r + any(s.wild) * step, s.size * (.5 + any(.12 * (s.wild > .2 ? 1 : .2))), s.deep * (1 + any(s.wild > .2 ? .5 : .12))]);
  }
  for (let k = 0, dots = s.dots ?? 0; k < dots; k++) { const r = R * bell * (.42 + .46 * k / max(1, dots - 1)), n = max(1, round(2 * PI * r / turns / 12)); for (let i = 0; i < n; i++) hits.push([(i + k * .5 + any(.3)) / n, r + any(1.6), 2.7 + any(.6), .16 * (1 + any(.4))]); } // 벨에 찍힌 작은 점
  if (s.wild > .2) for (let i = hits.length - 1; i > 0; i--) { const j = floor(next() * (i + 1)); [hits[i], hits[j]] = [hits[j], hits[i]]; }
  for (const [u, r, a, deep] of hits) relief.dent(u, r / R, a * (1 + any(.1)), a * (.88 + any(.1)), any(.6), deep, s.edge, next());
  return relief;
}
/** 두드린 금속 통. 가로는 둘레의 한 조각, 세로는 통의 높이(이어진다). grid면 엇갈리지 않고 바둑판처럼 친 것 */
export function beaten({ mm, size = 17, deep = .42, gap = .74, wild = .34, edge = 1, grid = false, seed = 8, w = 512, h = 256, loop = [true, true] }) {
  const relief = new Relief(w, h, { mm, loop }), next = rolls(seed), any = k => (next() * 2 - 1) * k, rows = max(2, round(mm[1] / (size * gap * (grid ? 1 : .88))) & ~1), n = round(mm[0] / (size * gap)), hits = [];
  for (let k = 0; k < rows; k++) for (let i = 0, off = grid ? any(.2) : k % 2 / 2; i < n; i++) hits.push([(i + off + any(wild)) / n, (k + .5 + any(wild)) / rows]);
  if (wild > .2) for (let i = hits.length - 1; i > 0; i--) { const j = floor(next() * (i + 1)); [hits[i], hits[j]] = [hits[j], hits[i]]; }
  for (const [u, v] of hits) relief.dent((u + 1) % 1, (v + 1) % 1, size * (.52 + any(.07)), size * (.48 + any(.07)), any(1), deep * (1 + any(.3)), edge, next());
  return relief;
}

// ── 닳음이 얹히는 높이판 ───────────────────────────────
// 헤드와 카우벨의 바탕. 여기에 dent · scratch · add로 더 쌓고 texture(판.bake())를 재질의 normalMap에 넣으면 바탕과 닳음이 한 겉면이 된다.
/** 헤드 한 장. r은 반지름(mm). (u, v)는 위에서 본 자리: u는 오른쪽, v는 드러머 쪽으로 커진다. mark 1은 코팅이 벗겨진 곳 */
export const headField = (r, w = 512) => new Relief(w, w, { mm: [r * 2.04, r * 2.04], loop: [false, false] });
/** 카우벨 한 개. mm은 [둘레, 길이]. u는 밑면 가운데에서 한 바퀴(윗면이 .5), v는 막힌 끝에서 입까지. paint면 양옆의 이음매, 아니면 줄지어 두드린 자국. 칠한 종에서 mark 1은 칠이 벗겨진 곳 */
export function bellField({ mm, paint = true, dents = 0, w = 512, h = 256 }) {
  if (!paint && dents) return beaten({ mm, size: 10.4, deep: .52 * dents, gap: .8, wild: .1, grid: true, seed: 21, w, h, loop: [true, false] });
  const relief = new Relief(w, h, { mm }), n = noise(43); if (!paint) return relief;
  return relief.add((u, v) => { const x = min(abs(u - .25), abs(u - .75)) * mm[0], y = v * mm[1], rough = n(u, v, 24, 24, 2) - .5; return .42 * exp(-((x / 1.3) ** 4)) * (1 + rough * .5) + .7 * exp(-(((y - 3) / 2.2) ** 2)) * (.6 + rough * 1.6) + (n(u, v, 6, 5, 2) - .5) * .05; });
}

// ── 나눠 쓰는 조각 ────────────────────────────────────
const tile = (w, h, value) => { const data = new Uint8Array(w * h * 4); for (let j = 0, i = 0; j < h; j++) for (let x = 0; x < w; x++, i += 4) { const p = value(x / w, j / h, x, j); for (let k = 0; k < 4; k++) data[i + k] = 255 * clamp(p[k]); } return { data, w, h }; };
/** 완만한 무늬는 성기게 셈해 두고 사이를 잇는다 */
const coarse = (w, h, value) => { const g = Float32Array.from({ length: w * h }, (_, i) => value((i % w) / w, floor(i / w) / h)); return (u, v) => { const x = (u - floor(u)) * w, y = (v - floor(v)) * h, i = floor(x), j = floor(y), a = x - i, b = y - j, r = (j % h) * w, q = ((j + 1) % h) * w, k = i % w, l = (i + 1) % w, top = g[r + k] + (g[r + l] - g[r + k]) * a; return top + (g[q + k] + (g[q + l] - g[q + k]) * a - top) * b; }; };
const wide = v => .5 + (v - .5) * 1.75; // 겹친 무늬는 가운데로 몰린다. 넓게 편다
export const TILES = {
  /** 구름 둘, 고운 알갱이, 얼룩 */
  noise() { const a = noise(11), b = noise(23), c = noise(37), next = rolls(3), warp = coarse(32, 32, (u, v) => b(u, v, 4, 4, 2) * .3), [A, B, C] = [(u, v) => wide(a(u, v, 4, 4, 5)), (u, v) => wide(b(u + warp(u, v), v, 7, 7, 3)), (u, v) => { const w = warp(u, v); return clamp((1 - abs(c(u + w, v - w, 6, 6, 3) - .5) * 4.4)); }].map(f => coarse(112, 112, f)); return tile(256, 256, (u, v) => [A(u, v), B(u, v), .25 + next() * .5, C(u, v)]); },
  /** 선반이 깎은 홈을 반지름 96mm만큼. 기울기, 색, 높이 */
  lathe() {
    const N = 1024, z = new Float32Array(N), next = rolls(77), cut = (pitch, deep, sharp) => { const n = round(N / pitch); for (let k = 0; k < n; k++) { const at = (k + (next() - .5) * .5) * N / n, d = deep * (.35 + next() * .9), r = N / n * (.35 + next() * .2); for (let i = floor(at - r); i <= at + r; i++) z[((i % N) + N) % N] -= d * max(0, 1 - ((i - at) / r) ** 2) ** sharp; } };
    cut(37, 1, .8); cut(9.5, .5, 1); cut(4, .28, 1); // 바이트가 지나간 굵은 홈, 그 사이의 잔 홈
    const lo = z.reduce((a, b) => min(a, b)), q = i => (z[(i + N) % N] - lo) / -lo;
    return tile(N, 1, (u, v, x) => [.5 - (q(x + 1) - q(x - 1)) * 2.2, q(x), q(x) * .7 + next() * .3, next()]);
  },
  /** 나뭇결. 가로가 결을 따라 220mm, 세로가 결을 가로질러 110mm. 섬유, 나이테 띠, 물관, 어른거리는 무늬 */
  wood() {
    const a = noise(3), b = noise(7), c = noise(13), next = rolls(19), W = 256, H = 512, pore = new Float32Array(W * H), row = Float32Array.from({ length: H }, next), hair = Float32Array.from({ length: H }, (_, i) => row[(i + H - 1) % H] * .25 + row[i] * .5 + row[(i + 1) % H] * .25);
    for (let i = 0; i < 2600; i++) { const y = floor(next() * H), x = floor(next() * W), l = 3 + next() ** 3 * 30, d = .3 + next() * .7; for (let k = 0; k < l; k++) pore[y * W + (x + k | 0) % W] = max(pore[y * W + (x + k | 0) % W], d * sin(PI * k / l)); }
    const warp = coarse(32, 32, (u, v) => (a(u, v, 2, 3, 3) - .5) * .05), band = coarse(32, 256, (u, v) => wide(a(u, v, 2, 11, 3) * .72 + c(u, v, 3, 32, 2) * .28)), figure = coarse(128, 32, (u, v) => wide(c(u + v * .5, v, 9, 2, 3)));
    return tile(W, H, (u, v, x, y) => { const t = v + warp(u, v), s = (t + 1) * H, i = floor(s), f = hair[i % H] + (hair[(i + 1) % H] - hair[i % H]) * (s - i); return [wide(f * .5 + b(u, t, 6, 64, 1) * .5), band(u, t), pore[y * W + x], figure(u, v)]; });
  },
  /** 옹이 무늬목. 밝기, 결의 기울기 둘, 옹이. 130mm */
  burl() {
    const N = 384, a = noise(5), b = noise(9), c = noise(17), z = new Float32Array(N * N), eye = new Float32Array(N * N), next = rolls(29), p = coarse(48, 48, (u, v) => (a(u, v, 4, 4, 3) - .5) * .42), q = coarse(48, 48, (u, v) => (b(u, v, 4, 4, 3) - .5) * .42), g = coarse(192, 192, (u, v) => c(u, v, 6, 6, 5)), nest = Array.from({ length: 7 }, () => [next() * N, next() * N]);
    for (let i = 0; i < 170; i++) { const at = i < 120 ? nest[i % 7] : [next() * N, next() * N], x = at[0] + (next() + next() - 1) * 70, y = at[1] + (next() + next() - 1) * 70, r = 2.5 + next() ** 2 * 8; for (let j = -r | 0; j <= r; j++) for (let k = -r | 0; k <= r; k++) { const d = hypot(j, k) / r; if (d < 1) { const o = ((y + j + N * 2 | 0) % N) * N + (x + k + N * 2 | 0) % N; eye[o] = max(eye[o], (1 - d) ** 1.3); } } } // 옹이는 무리 지어 난다
    for (let j = 0, i = 0; j < N; j++) for (let x = 0; x < N; x++, i++) { const u = x / N, v = j / N; z[i] = g(u + p(u, v) + eye[i] * .02, v + q(u, v)); }
    return tile(N, N, (u, v, x, y) => { const i = y * N + x, r = y * N + (x + 2) % N, d = (y + 2) % N * N + x; return [wide(z[i]) - eye[i] * .25, .5 + (z[r] - z[i]) * 9, .5 + (z[d] - z[i]) * 9, eye[i]]; });
  },
  /** 자개 조각. 저마다 다른 쪽으로 반짝이는 얇은 켜를 겹쳐 붙인 것. 밝기, 기운 쪽 둘, 덮인 몫. 110mm */
  shard() {
    const N = 384, next = rolls(61), data = new Uint8Array(N * N * 4), row = Float32Array.from({ length: 512 }, next), line = s => { const i = floor(s), f = s - i; return row[i & 511] + (row[(i + 1) & 511] - row[i & 511]) * f; };
    for (let i = 0; i < N * N; i++) data.set([110, 128, 128, 0], i * 4);
    for (let k = 0; k < 430; k++) {
      const x = next() * N, y = next() * N, a = 10 + next() ** 1.6 * 38, b = a * (.22 + next() * .4), w = next() * 2 * PI, c = cos(w), s = sin(w), bend = (next() - .5) * .9, id = next(), lean = (next() - .5) * 1.6, m = a * 1.1 + b, off = next() * 500;
      for (let j = -m | 0; j <= m; j++) for (let i = -m | 0; i <= m; i++) {
        const p = (i * c + j * s) / a, q = (j * c - i * s) / b + bend * (p * p - .4), e = 1 - max(abs(p) ** 1.6 + abs(q) ** 2.2 * .7 + (line(off + p * 9 + (q > 0 ? 40 : 0)) - .5) * .45, 0); if (e <= 0) continue;
        const o = (((y + j + N * 2 | 0) % N) * N + (x + i + N * 2 | 0) % N) * 4, cover = min(1, e * 7), streak = line(off + q * 7 + p * .8) - .5, put = (n, v) => { data[o + n] += (255 * clamp(v) - data[o + n]) * cover; };
        put(0, .28 + id * .5 + streak * .5 - q * .1); put(1, .5 - s * (lean + streak * .7) * .5); put(2, .5 + c * (lean + streak * .7) * .5); put(3, 1);
      }
    }
    return { data, w: N, h: N };
  },
  /** 반짝이 조각. 한 칸이 한 조각이고 저마다 다른 쪽으로 기울어 있다. 기울기 둘, 밝기, 앞뒤 */
  flake() { const next = rolls(41); return tile(256, 256, () => { const a = next() * 2 * PI, q = next() ** .7; return [.5 + cos(a) * q * .5, .5 + sin(a) * q * .5, next(), next()]; }); },
  /** 뿌린 코팅의 잔 알갱이 22mm. 기울기 둘, 높이, 티 */
  spray() {
    const relief = new Relief(128, 128, { mm: [22, 22], loop: [true, true] }), next = rolls(53), n = noise(31);
    for (let i = 0; i < 1270; i++) relief.dent(next(), next(), .28 + next() * .5, .28 + next() * .5, 0, -(.008 + next() * .03), 0);
    relief.add((u, v) => n(u, v, 18, 18, 2) * .05); const top = relief.z.reduce((a, b) => max(a, b)); return relief.add(() => -top).bake({ alpha: () => next() });
  },
};

// ── 그림으로 올리기 ───────────────────────────────────
/** 셈한 배열을 그래픽 메모리에 올릴 그림으로. 화면에 처음 나올 때 올라가고, dispose로 내려도 다시 올라간다 */
export function texture({ data, w, h }, { sharp = false } = {}) {
  const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.UnsignedByteType);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = sharp ? T.NearestFilter : T.LinearFilter; t.generateMipmaps = true; t.anisotropy = h > 1 ? 8 : 1; t.needsUpdate = true;
  return t;
}
/** 한 색으로 찍는 글자. 그림의 투명도만 남겨 메모리를 넷으로 줄인다 */
export function stamp(c) {
  const { width: w, height: h } = c, from = c.getContext('2d').getImageData(0, 0, w, h).data, data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[(h - 1 - y) * w + x] = from[(y * w + x) * 4 + 3];
  const t = new T.DataTexture(data, w, h, T.RedFormat, T.UnsignedByteType); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
const kept = {};
export const shared = name => (kept[name] ??= texture(TILES[name](), { sharp: name === 'flake' }));

// ── 빛이 읽는 법 ──────────────────────────────────────
// 모든 겉면은 s로 시작하는 값에 저마다의 색·기울기·거칠기·그늘을 적고, 나머지 셈은 three.js가 한다.
// 돌려 깎은 것(심벌, 통, 헤드)은 y축 둘레의 방향을 그대로 쓴다. 그래야 결이 면마다 끊기지 않는다.
const HEAD = `
varying vec3 vObj; varying vec3 vRound; varying vec2 vQ;
uniform sampler2D uNoise;
vec4 sTint; vec3 sN; vec2 sC; float sRough, sMetal, sAo, sAni; // 색, 기울기, 투명칠의 기울기, 거칠기, 금속, 그늘, 결의 세기
vec3 ramp3(vec3 a, vec3 b, vec3 c, float t) { return t < .5 ? mix(a, b, max(0., t) * 2.) : mix(b, c, min(1., t) * 2. - 1.); }
vec2 tilt(vec4 t) { return (t.rg * 2. - 1.) * ${STEEP}; }
`;
const SHELL = `
uniform vec3 uTone[3]; uniform vec4 uShell, uLug; // [둘레 mm, 깊이 mm, 러그 수, 테가 덮는 깊이], [러그의 반폭, 시작, 끝, 그늘의 세기]
float down() { return uShell.z < 0. ? vQ.y * uShell.y : -vObj.y * 1000.; } // 위에서 잰 mm. 눕혀 놓는 스틱은 그림의 자리로 잰다
vec2 rep(float u, float v) { return vec2(vQ.x * max(1., floor(uShell.x / u + .5)), down() / v); } // 둘레에 꼭 맞게 되풀이한다
void peel() { sC = (texture2D(uNoise, rep(26., 26.)).rg - .5) * .010 + (texture2D(uNoise, rep(310., 310.)).rg - .5) * .016; } // 칠은 거울처럼 곧지 않다
void nook() { // 테와 러그가 닿은 자리의 그늘
  if (uShell.z <= 0.) return; float y = down(), e = min(y, uShell.y - y), x = abs(fract((vQ.x - .25) * uShell.z) - .5) * uShell.x / uShell.z, d = length(max(vec2(x - uLug.x, max(uLug.y - e, e - uLug.z)), 0.));
  float s = (1. - .55 * exp(-max(e - uShell.w, 0.) / 6.)) * (1. - uLug.w * exp(-d / 3.5)); sAo *= s; sTint.rgb *= mix(1., s, .55);
}`;
const KINDS = {
  /** 심벌. 깎기 전에 친 자국 가운데 깊은 곳은 날이 닿지 않아 검은 때가 남고, 깎인 자리에는 홈이 돈다 */
  bronze: { pars: `
uniform sampler2D uLathe; uniform vec3 uInk; uniform vec3 uMetal[3]; uniform vec3 uRust[3]; uniform vec3 uBell; uniform vec4 uCym, uHam, uCut, uRub; uniform float uRaw;
void surf(vec2 vt) {
  vec2 p = vObj.xz * 1000.; float rm = length(p), r = rm / uCym.x;
  float turn = vObj.z < 0. ? atan(-vObj.x, -vObj.z) / 6.2831853 + .5 : atan(vObj.x, vObj.z) / 6.2831853;
  vec2 e = p / max(rm, 1.), gx = dFdx(p), gy = dFdy(p), k = vec2(uCym.y / (6.2831853 * max(rm, 12.)), 1. / uCym.x), side = vec2(e.y, -e.x);
  vec4 D = textureGrad(normalMap, vec2(turn * uCym.y, r), vec2(dot(gx, side), dot(gx, e)) * k, vec2(dot(gy, side), dot(gy, e)) * k);
  vec4 a = texture2D(uNoise, p / 260.), b = texture2D(uNoise, p.yx / 83. + .37), L = texture2D(uLathe, vec2(rm / 96., .5));
  vec4 f = texture2D(uNoise, p / 29. + .11);
  float bell = 1. - smoothstep(uCym.z, uCym.z * 1.05, r), rim = smoothstep(.985, .996, r), raw = bell * uRaw, dent = D.a - .5, spot = a.r * .55 + b.g * .45 - .5;
  float h = D.b + (L.b - .5) * uCut.z + spot * uCut.w + dent * .12 + (f.g - .5) * uCut.w * .5 + (D.r - .5) * uCut.z * 2.6;
  float bare = max(smoothstep(uCut.x - uCut.y, uCut.x + uCut.y, h) * (1. - raw), smoothstep(.994, .999, r));
  vec3 metal = ramp3(uMetal[0], uMetal[1], uMetal[2], .5 + (L.g - .62) * uRub.x + (a.r * .6 + b.r * .4 - .5) * uRub.y + dent * uHam.z);
  vec3 rust = mix(uRust[0], uRust[1], smoothstep(.25, .75, a.g * .55 + b.r * .25 + D.a * .2 + dent * uHam.w)); // 자국마다 때의 빛깔이 조금씩 다르다
  rust = mix(rust, uRust[2], smoothstep(.5, .9, a.a * .6 + b.g * .5) * uRub.z) * (.86 + (b.b - .5) * .5 + (b.r - .5) * .5 + dent * uHam.w * .8 + (D.b - .6) * .25);
  sTint.rgb = mix(mix(rust, uBell * (.62 + a.g * .5 + b.a * .3 + (b.b - .5) * .3), raw), metal, bare) * mix(.45, 1., smoothstep(.02, .06, r));
  sN = vec3(tilt(D) * uHam.x * (1. - rim), 1.); sN.y += (L.r - .5) * uRub.w * bare * mix(1., .35, bell) * (.55 + a.g * .9);
  sN.xy += (vec2(b.b, f.b) - .5) * .12 * (1. - bare);
  sRough = mix(uHam.y, roughness, bare); sRough += (b.r - .5) * (.01 + sRough * .3) + dent * .08 * (1. - bare);
  sAo = mix(1., .8, (1. - D.b) * uCym.w); sAni = mix(.2, 1., bare);
#ifdef USE_MAP
  sTint = vec4(uInk, texture2D(map, vMapUv).r * .94); sMetal = 0.; sRough = .55 + b.b * .1; sAo = .7; sN.y -= (L.r - .5) * uRub.w * bare * .7;
#endif
}` },
  /** 나무. 결을 따라 어두운 물관이 흐르고, 보는 쪽에 따라 어른거리고, 그 위를 맑은 칠이 덮는다 */
  wood: { pars: `${SHELL}
uniform sampler2D uWood; uniform vec4 uEdge, uGrain;
void surf(vec2 vt) {
  float up = uGrain.x, big = uGrain.y; vec4 c = texture2D(uNoise, rep(430., 430.));
  vec2 g = mix(rep(220. * big, 110. * big), rep(110. * big, 220. * big).yx, up) + vec2(c.g * .3, (c.r - .5) * .09), g2 = mix(rep(560. * big, 290. * big), rep(290. * big, 560. * big).yx, up) + vec2(.3, .37 + (c.g - .5) * .2);
  vec4 W = texture2D(uWood, g), V = texture2D(uWood, g2); float t = .5 + (W.g * .55 + V.g * .45 - .5) * 1.25 + (W.r - .5) * .4, y = down() / uShell.y;
  vec3 tone = ramp3(uTone[0], uTone[1], uTone[2], t) * (.9 + W.r * .2);
  float look = mix(vt.x, vt.y, up), sway = sin((V.a + W.a * .5) * 9. + look * 5.) * .5; tone *= 1. + uGrain.w * (sway + (W.r - .5) * .6);
  tone *= 1. - uGrain.z * W.b; tone = mix(tone, uEdge.rgb * (.55 + t * .9) * (1. - uGrain.z * W.b), uEdge.a * smoothstep(.17, .45, abs(y - .5)));
  sTint.rgb = tone; sN.xy += mix(vec2(0., 1.), vec2(1., 0.), up) * (W.r - .5 + W.b * .5) * .16; sRough = roughness + W.b * .2 + (W.r - .5) * .1; peel(); nook();
}` },
  burl: { pars: `${SHELL}
uniform sampler2D uWood;
void surf(vec2 vt) {
  vec4 c = texture2D(uNoise, rep(430., 430.)), W = texture2D(uWood, rep(150., 150.) + (c.rg - .5) * .2), V = texture2D(uWood, rep(330., 330.).yx + .4); vec2 lean = W.gb * 2. - 1.;
  float halo = texture2D(uWood, rep(150., 150.) + (c.rg - .5) * .2, 4.2).a, t = .42 + (W.r * .5 + V.r * .35 + c.r * .15 - .5) * 1.4 + dot(lean, vt) * .5; vec3 tone = ramp3(uTone[0], uTone[1], uTone[2], t) * (1. - .7 * smoothstep(.05, .22, halo));
  sTint.rgb = tone * (1. - .55 * smoothstep(.15, .7, W.a)) * (1. - .3 * smoothstep(.3, .8, V.a)) * (.94 + texture2D(uNoise, rep(17., 17.)).b * .12); sN.xy += lean * .12; peel(); nook();
}` },
  /** 자개 랩. 켜마다 다른 쪽으로 빛난다 */
  pearl: { pars: `${SHELL}
uniform sampler2D uWood; uniform vec4 uGrain;
void surf(vec2 vt) {
  vec4 c = texture2D(uNoise, rep(300., 300.)), P = texture2D(uWood, rep(uGrain.x, uGrain.y) + (c.rg - .5) * .06), Q = texture2D(uWood, rep(uGrain.x * 1.7, uGrain.y * 1.7) + .43); vec2 lean = mix(Q.gb, P.gb, P.a) * 2. - 1.;
  float t = mix(mix(.3, Q.r, Q.a * .8), P.r, P.a), shine = dot(lean, vt + vec2(.25, -.15)); t = (t + shine * uGrain.z + (c.g - .5) * .2 - .5) * uGrain.w + .46;
  sTint.rgb = ramp3(uTone[0], uTone[1], uTone[2], t); sN.xy += lean * .10; sMetal = .25 * smoothstep(.55, .9, t); sRough = .34; peel(); nook();
}` },
  /** 칠. 반짝이가 들었으면 조각마다 다른 쪽으로 기울어 있다. uGrain: [조각 그림 mm, 기울기, 덮은 몫, 깊은 층] */
  gloss: { pars: `${SHELL}
uniform sampler2D uWood; uniform vec4 uGrain;
void surf(vec2 vt) {
  sTint.rgb = uTone[0];
  if (uGrain.y > 0.) {
    vec2 q = rep(uGrain.x, uGrain.x), m = mat2(.8, .6, -.6, .8) * q; vec4 F = texture2D(uWood, m), G = texture2D(uWood, m.yx * .83 + vt * .02 + .5);
    float a = smoothstep(1. - uGrain.z, 1. - uGrain.z + .1, F.b), b = smoothstep(1. - uGrain.z, 1. - uGrain.z + .1, G.b) * uGrain.w * (1. - a);
    sTint.rgb = uTone[0] + (uTone[2] - uTone[0]) * a * (.55 + F.a * .45) + (uTone[1] * 3. - uTone[0]) * b * (.3 + G.a * .7); sMetal = max(metalness, max(a, b)); sRough = mix(roughness, .22, a); sN.xy += ((F.rg * 2. - 1.) * a + (G.rg * 2. - 1.) * b) * uGrain.y;
  }
  peel(); nook();
}` },
  /** 금속 통. 선반이 돌린 잔 줄, 두드린 자국, 묵은 빛깔. uGrain: [잔 줄, 물결, 묵은 때, 자국의 세기] */
  metal: { pars: `${SHELL}
uniform sampler2D uLathe; uniform vec4 uGrain; uniform vec2 uBeat;
void surf(vec2 vt) {
  vec4 a = texture2D(uNoise, rep(210., 210.)), b = texture2D(uNoise, rep(37., 37.)), L = texture2D(uLathe, vec2(down() / 61. + (a.r - .5) * .002, .5)); float old = uGrain.z * smoothstep(.25, .8, a.g * .8 + b.r * .2);
  sTint.rgb = uTone[0] * (1. + (L.g - .62) * .3 * uGrain.x + (a.r - .5) * .16 * uGrain.x) * mix(vec3(1.), mix(vec3(.46, .33, .36), vec3(.38, .43, .33), smoothstep(.35, .65, b.g * .4 + a.b * .6)), old); // 묵은 쇠에는 보랏빛과 풀빛 때가 구름처럼 낀다
  sN.xy += (a.rg - .5) * uGrain.y; sN.y += (L.r - .5) * .22 * uGrain.x; sRough = roughness + smoothstep(.6, 1., a.a) * .035 + (b.r - .5) * .05 * uGrain.x + old * .22; sAni = 1. - old * .6;
#ifdef USE_NORMALMAP
  vec4 D = texture2D(normalMap, rep(uBeat.x, uBeat.y)); sN.xy += tilt(D) * uGrain.w; float low = 1. - D.b;
  sTint.rgb *= 1. + (D.a - .5) * .22 - low * .18; sRough += low * .05; sAo = 1. - low * .3;
#endif
  nook();
}` },
  /** 속이 비치는 통. 비스듬히 볼수록 두껍고 짙다 */
  acrylic: { pars: `${SHELL}
void surf(vec2 vt) { float f = 1. - sqrt(max(0., 1. - dot(vt, vt))); sTint = vec4(uTone[0] * mix(1., .72, f), clamp(opacity + f * f * .75, 0., 1.)); sN.xy += (texture2D(uNoise, rep(190., 190.)).rg - .5) * .012; nook(); }` },
  /** 헤드. 뿌린 코팅의 잔 알갱이, 맑은 필름의 번들거림. 닳은 헤드는 normalMap에 높이판을, bumpMap 자리에 때판을 준다(wear.js). uTorn이 1이면 틈이 뚫린다. 찢어져 말려 올라간 가장자리는 그림의 가로 자리에 10을 더해 두어 틈에 잘리지 않는다. uFilm: [반지름 mm, 코팅, 투명도, 뿌연 정도], uBand: 둥근 띠 [반지름, 반폭, 짙기, 밝기], uDots: [그물 띠, 숨구멍]의 반지름 */
  head: { frame: 'plane', pars: `
uniform sampler2D uSpray; uniform vec4 uFilm, uBand[5]; uniform vec3 uBase; uniform vec2 uDots, uTorn;
float ring(float r, float at, float half_) { float w = fwidth(r); return smoothstep(-w, w, half_ - abs(r - at)); }
void lay(vec3 c, float a) { float all = a + sTint.a * (1. - a); sTint = vec4((c * a + sTint.rgb * sTint.a * (1. - a)) / max(all, .001), all); }
void surf(vec2 vt) {
  vec2 p = vObj.xz * 1000.; float r = length(p) / uFilm.x, coat = uFilm.y, f = 1. - sqrt(max(0., 1. - dot(vt, vt))), bare = 0.; vec4 a = texture2D(uNoise, p / 330.), b = texture2D(uNoise, p.yx / 53. + .2), S = texture2D(uSpray, mat2(.8, .6, -.6, .8) * p / 22.), Q = texture2D(uSpray, p.yx / 57. + .3);
  sTint = vec4(uBase, uFilm.z); sRough = roughness + (b.r - .5) * .06;
#ifdef USE_MAP
  sTint = texture2D(map, vMapUv);
#else
  for (int i = 0; i < 5; i++) { vec4 q = uBand[i]; if (q.z > 0.) lay(vec3(q.w), q.z * ring(r, q.x, q.y)); } // 무늬는 자리에서 셈해 아무리 가까이 봐도 또렷하다
  if (uDots.x > 0.) { float w = atan(p.y, p.x) * uDots.x * 76.; lay(vec3(.49), .7 * ring(r, uDots.x, .013)); lay(vec3(.05), .5 * ring(r, uDots.x, .012) * smoothstep(.35, .65, abs(fract(w) - .5) * 2.)); }
  if (uDots.y > 0.) { float w = (fract(atan(p.y, p.x) / 6.2831853 * 22.) - .5) / 22. * 6.2831853 * uDots.y; lay(vec3(.011), 1. - smoothstep(.0075, .0095, length(vec2(w, r - uDots.y)))); }
#endif
#ifdef USE_BUMPMAP
  vec2 q = vec2(vQ.x, 1. - vQ.y); vec4 D = texture2D(normalMap, q), W = texture2D(bumpMap, q); float grit = (S.b - .287) * 3. + (Q.b - .287) * 1.4, gap = (W.b - .5) * ${GAP}., lip = step(5., vQ.x), line = 0., soot = W.r, chalk = W.g;
  sN.xy += tilt(D) * 1.5; sAo *= 1. - (1. - D.b) * .25;
  if (coat > .01) { // 때는 알갱이의 꼭대기부터 묻고, 코팅은 알갱이를 따라 거칠게 벗겨진다
    float off = D.a * 2. - 1.; bare = smoothstep(.36, .60, off + grit * .30 * step(.02, off)); coat *= 1. - bare;
    sTint.rgb = mix(sTint.rgb, vec3(.56, .555, .535) * (.82 + a.r * .36), bare * .80); soot = clamp(soot * (1. + grit * 1.1 * (1. - bare)), 0., 1.) * mix(1., .55, bare);
    sTint.rgb *= pow(vec3(.036, .032, .028), vec3(soot)); sTint.rgb = mix(sTint.rgb, vec3(.80, .80, .785), chalk * .75); sRough = mix(sRough, .30 + soot * .25, bare);
  } else { // 맑은 필름은 눌린 자리마다 한쪽이 빛나고 한쪽이 어둡다
    float lit = dot(tilt(D), vec2(-.42, .9)); lay(vec3(.075, .07, .065), soot * .55); lay(vec3(.60, .62, .64), chalk * .62); lay(vec3(.04), smoothstep(.02, .22, -lit) * .20); lay(vec3(1.), smoothstep(.02, .24, lit) * .42); sRough += (soot + chalk) * .35;
  }
  if (uTorn.y > 0.) { float e = W.a * (1. - W.a) * 4.; if (uTorn.y > 1.) { sTint.rgb *= 1. + W.a * .45 - e * .16; sTint.a *= 1. - W.a * .30 + e * .06; } else { sTint.rgb = mix(sTint.rgb, sTint.rgb * 1.10 + .03, W.a * .5) * (1. - e * .13); if (uFilm.z < 1.) sTint.a += W.a * .10 + e * .12; } sN.xy += (b.rg - .5) * .09 * W.a; } // 겹 사이가 벌어진 자리, 오일이 밀려난 자리
  line = (1. - smoothstep(.0, .55 + fwidth(gap) * .7, gap)) * (1. - lip); sAo *= 1. - .5 * exp(-max(gap, 0.) / 2.5) * uTorn.x;
#endif
  sTint.rgb *= 1. + ((S.b - .5) * .10 + (Q.b - .5) * .05) * coat + (a.r - .5) * .025; sN.xy += (tilt(S) * .8 + tilt(Q) * .5) * coat + (a.rg - .5) * .008 + (b.rg - .5) * .02 * uFilm.w;
  float rim = smoothstep(.88, .995, r); sAo *= 1. - .5 * rim; sTint.rgb *= 1. - .14 * rim * uFilm.z;
  if (uFilm.z < 1.) sTint.rgb = mix(sTint.rgb, sTint.rgb * 1.7 + .03, smoothstep(.5, .75, a.g) * uFilm.w * .8);
  if (uFilm.z < 1.) sTint.a = sTint.a < .02 ? sTint.a : clamp(sTint.a + f * f * .55 + smoothstep(.93, .99, r) * .10, 0., 1.);
#ifdef USE_BUMPMAP
  if (uTorn.x < .5) { if (uFilm.z < 1.) lay(vec3(.85), line * .75); else lay(vec3(.012), line * .92); } else if (lip < .5) sTint.a *= clamp(gap / max(fwidth(gap), .001) + .5, 0., 1.);
#endif
}` },
  /** 카우벨. 가루를 구워 입힌 칠이거나 맨 쇠. normalMap의 A는 두드린 자국마다 다른 값. 닳은 종은 bumpMap 자리에 때판을 준다(wear.js). uCore 칠이나 도금 밑의 쇠, uWorn [자국의 세기(속은 0), 도금인가, 깨졌는가]. uBell: [둘레 mm, 길이 mm, 칠, 자국의 세기] */
  bell: { frame: 'flat', pars: `
uniform sampler2D uSpray; uniform vec4 uBell; uniform vec3 uTone[3], uCore, uWorn;
void surf(vec2 vt) {
  vec2 p = vQ * uBell.xy; float paint = uBell.z, dent = 0., low = 0.; vec4 a = texture2D(uNoise, p / 170.), b = texture2D(uNoise, p.yx / 31.), S = texture2D(uSpray, mat2(.8, .6, -.6, .8) * p / 13.);
#ifdef USE_NORMALMAP
  vec4 D = texture2D(normalMap, vQ); dent = D.a - .5; low = 1. - D.b; sN.xy += tilt(D) * uBell.w; sAo = 1. - low * .25;
#endif
  vec3 raw = mix(uTone[0], uTone[1], smoothstep(.35, .8, a.g * .5 + b.r * .5)) * (1. + dent * .4 * (1. - uBell.z)); raw = mix(raw, uTone[2], (1. - uBell.z) * smoothstep(.1, .7, low) * (.42 + .5 * a.r)); // 두드려 패인 속에 녹이 남고 사이의 턱은 닦여 밝다
  sTint.rgb = mix(raw, uTone[0] * (1. + (S.b - .5) * .25), paint); sMetal = 1. - paint; sRough = mix(roughness + (b.r - .5) * .10 + a.a * .06, .42 + (S.b - .5) * .12, paint);
  sN.xy += tilt(S) * .3 * paint + (vec2(a.r, b.g) - .5) * .03; sN.x += (texture2D(uNoise, vec2(p.x / 9., p.y / 190.)).b - .5) * .10 * (1. - paint);
#ifdef USE_BUMPMAP
  vec4 W = texture2D(bumpMap, vQ) * vec4(uWorn.xx, 1., uWorn.x); float grit = (S.b - .287) * 1.6 + (b.b - .5) * .5, off = smoothstep(.34, .60, W.a + grit * .22 * step(.02, W.a)), gap = (W.b - .5) * ${GAP}., hair = texture2D(uNoise, vec2(p.x / 5., p.y / 120.)).b - .5;
  float wood = clamp(W.g * (1. + grit * .8), 0., 1.), rust = smoothstep(.12, .75, W.r + grit * .25 * step(.02, W.r));
  if (uBell.z > .5) { // 칠: 나무가 묻어 번들거리다가 조각으로 떨어지고, 맞는 자리의 맨 쇠는 닦여 빛난다
    sTint.rgb = mix(sTint.rgb, vec3(.115, .083, .054), wood * .62 * paint); sRough = mix(sRough, .30, wood * .6);
    sTint.rgb = mix(sTint.rgb, uCore * (1. + hair * .5 + (a.r - .5) * .5) * mix(vec3(1.), vec3(.80, .69, .58), smoothstep(.42, .75, a.g)), off); sMetal = mix(sMetal, 1., off); sRough = mix(sRough, .36 + hair * .16 + (1. - W.a) * .1, off); sN.xy = mix(sN.xy, sN.xy - tilt(S) * .3 + vec2(hair * .10, 0.), off);
    sTint.rgb = mix(sTint.rgb, mix(vec3(.20, .075, .028), vec3(.085, .035, .018), b.r), rust * off); sMetal *= 1. - rust * .9; sRough = mix(sRough, .82, rust * off);
  } else { // 맨 쇠와 도금: 맞는 자리는 닦여 밝고, 손이 닿고 묵은 자리는 어두워진다
    sTint.rgb = mix(sTint.rgb, sTint.rgb * mix(vec3(.60, .48, .41), vec3(.36, .285, .23), b.g), rust * .7); sRough += rust * .22; sMetal *= 1. - rust * .25;
    sTint.rgb = mix(sTint.rgb, uCore * (1. + hair * .30 + (a.r - .5) * .16), mix(smoothstep(.0, 1., W.a) * .6, off * .95, uWorn.y)); sRough = mix(sRough, .24 + hair * .14, off * .8); sN.x += hair * .12 * off;
    sTint.rgb *= 1. - wood * .16; sRough += wood * .10;
  }
  float line = 1. - smoothstep(.12, .62 + fwidth(gap) * .7, gap), fresh = (1. - smoothstep(.15, .8, gap)) * uWorn.x * .7 * (1. - line) * smoothstep(.45, .62, b.g);
  sTint.rgb = mix(sTint.rgb, vec3(.34, .335, .33), fresh); sMetal = mix(sMetal, 1., fresh);
  if (uWorn.z < .5) { sTint.rgb = mix(sTint.rgb, vec3(.006), line * .94); sMetal *= 1. - line; sRough = mix(sRough, .9, line); } else { sTint.rgb *= mix(.25, 1., smoothstep(0., .5 + fwidth(gap) * .6, gap)); sTint.a = clamp(gap / max(fwidth(gap), .001) + .5, 0., 1.); }
#endif
}` },
  /** 겉면에 찍은 한 색의 글자. map은 stamp */
  ink: { frame: 'plane', pars: `uniform vec3 uInk;\nvoid surf(vec2 vt) { sTint = vec4(uInk, texture2D(map, vMapUv).r * opacity); sRough = roughness + (texture2D(uNoise, vObj.xz * 21.).b - .5) * .12; }` },
};

/** art/models.mjs가 같은 셈으로 그림을 굽는다 */
export const GLSL = { HEAD, KINDS };
const VERT = `varying vec3 vObj; varying vec3 vRound; varying vec2 vQ;\n`;
const FRAME = { // 겉면을 따라가는 두 방향: 돌려 깎은 것은 둘레, 납작한 것은 x축, 아닌 것은 그림의 가로
  round: `vec3 sT = normalize(vRound - sG * dot(vRound, sG)), sB = cross(sT, sG);`,
  plane: `vec3 sT = normalize(vRound - sG * dot(vRound, sG)), sB = cross(sT, sG);`,
  flat: `vec3 sx = -dFdx(vViewPosition), sy = -dFdy(vViewPosition); vec2 ux = dFdx(vQ), uy = dFdy(vQ); float sd = sign(ux.x * uy.y - ux.y * uy.x); vec3 sT = (sx * uy.y - sy * ux.y) * sd, sB = (sy * ux.x - sx * uy.x) * sd; sT = normalize(sT - sG * dot(sT, sG) + 1e-9); sB = normalize(sB - sG * dot(sB, sG) + 1e-9);`,
};
/** 재질에 겉면을 입힌다. kind는 KINDS의 이름, values는 { uName: 값 }. 같은 kind는 셰이더 하나를 나눠 쓴다 */
export function clad(material, kind, values = {}) {
  const { pars, frame = 'round' } = KINDS[kind], own = { uNoise: { value: shared('noise') } }; for (const k in values) own[k] = { value: values[k] };
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = VERT + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj = position; vQ = uv; vRound = mat3(modelViewMatrix) * ${frame === 'round' ? 'vec3(position.z, 0., -position.x)' : 'vec3(1., 0., 0.)'};`);
    const C = T.ShaderChunk, put = (name, code) => { sh.fragmentShader = sh.fragmentShader.replace(`#include <${name}>`, code); };
    put('clipping_planes_pars_fragment', `#include <clipping_planes_pars_fragment>${HEAD}${pars}`);
    put('map_fragment', `vec3 sG = normalize(vNormal), sV = normalize(vViewPosition); ${FRAME[frame]} sN = vec3(0., 0., 1.); sC = vec2(0.); sRough = roughness; sMetal = metalness; sAo = 1.; sAni = 1.; sTint = diffuseColor; surf(vec2(dot(sV, sT), dot(sV, sB))); diffuseColor = sTint;`);
    put('roughnessmap_fragment', 'float roughnessFactor = clamp(sRough, .03, 1.);'); put('metalnessmap_fragment', 'float metalnessFactor = sMetal;');
    put('normal_fragment_maps', `normal = normalize(sG * sN.z + sT * sN.x + sB * sN.y) * faceDirection;\n#ifdef USE_ANISOTROPY\nvec3 sL = normalize(sT - normal * dot(sT, normal)); tbn = mat3(cross(normal, sL), sL, normal); // 빛은 홈을 가로질러 번진다. 홈은 자국을 따라 함께 기운다\n#endif`);
    put('clearcoat_normal_fragment_begin', '#ifdef USE_CLEARCOAT\nvec3 clearcoatNormal = normalize(sG + sT * sC.x + sB * sC.y) * faceDirection;\n#endif');
    put('lights_physical_fragment', C.lights_physical_fragment.replace('vec2 anisotropyV = anisotropyVector;', 'vec2 anisotropyV = anisotropyVector * sAni;'));
    put('aomap_fragment', 'reflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect *= sAo;\n#endif');
  };
  material.customProgramCacheKey = () => kind; material.userData = { kind, values: own };
  return material;
}
