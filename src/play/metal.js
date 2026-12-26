// 쇠의 물리: 합금, 녹고 굳기, 두드리고 누르고 깎기. 판 하나는 두께(h)와 높이(z)와 온도(T)의 밭이다. 단위는 m, kg, °C.
import { away, pieces, pack, unpack } from './skin.js';
const { min, max, abs, hypot, exp, sqrt, cos, sin, round, floor, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const METALS = {
  cu: { name: '구리', rho: 8960, color: [.86, .40, .24] }, sn: { name: '주석', rho: 7310, color: [.78, .79, .80] },
  zn: { name: '아연', rho: 7140, color: [.68, .72, .77] }, ag: { name: '은', rho: 10490, color: [.93, .92, .89] },
  ni: { name: '니켈', rho: 8900, color: [.74, .71, .66] }, al: { name: '알루미늄', rho: 2700, color: [.88, .89, .90] }, fe: { name: '철', rho: 7850, color: [.55, .56, .57] },
};
const line = (points, x) => { let k = 1; while (k < points.length - 1 && x > points[k][0]) k++; const [a, b] = [points[k - 1], points[k]]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0])); };
// 구리-주석 상태도에서 읽은 값(무게 %). 다 녹는 온도와 다 굳는 온도
const LIQUID = [[0, 1085], [10, 1005], [13.5, 975], [20, 890], [25.5, 798], [40, 725], [60, 610], [80, 530], [92.4, 415], [99.3, 227], [100, 232]];
const SOLID = [[0, 1085], [5, 970], [13.5, 798], [25.5, 798], [38, 640], [60, 415], [92.4, 227], [100, 232]];
// 구리에 알루미늄을 더할 때 다 녹는 온도(무게 %)
const ALU = [[0, 1085], [8.5, 1037], [12.4, 1049], [25, 960], [40, 620], [54, 591], [67, 548], [100, 660]], PURE = { cu: 1085, sn: 232, zn: 420, ag: 962, ni: 1455, al: 660, fe: 1538 };

/** 섞은 무게로 합금의 성질을 정한다. */
export function alloyOf(mix) {
  const m = Object.values(mix).reduce((a, b) => a + b, 0) || 1, w = k => (mix[k] ?? 0) / m, sn = w('sn') * 100, zn = w('zn') * 100, ag = w('ag') * 100, ni = w('ni') * 100, al = w('al') * 100, fe = w('fe') * 100;
  const base = 100 - zn - ag - ni - al - fe, pure = base > 1 ? sn / base * 100 : 0; // 아연과 은은 구리와 주석의 상태도를 조금 내린다
  const drop = zn * 4.4 + min(ag, 28) * 6 + max(0, ag - 28) * 6 * .62 - (ag > 28 ? (ag - 28) * 5.4 : 0), hot = base > 1 ? 1 : 0;
  const lift = ni * 3.7 + fe * 4.5 + line(ALU, al) - 1085, main = Object.keys(PURE).reduce((a, k) => (w(k) > w(a) ? k : a), 'cu'), light = al > 45; // 니켈과 철은 녹는 온도를 올리고 알루미늄은 내린다
  const melt = light ? line(ALU, al) - min(60, (sn + zn) * 3) : hot ? line(LIQUID, pure) - drop + lift : PURE[main], freeze = light || !hot ? melt - 2 : min(melt - 2, line(SOLID, pure) - drop * 1.05 + lift);
  const rho = 1 / Object.keys(METALS).reduce((a, k) => a + w(k) / METALS[k].rho, 0), color = [0, 1, 2].map(i => Object.keys(METALS).reduce((a, k) => a + w(k) * METALS[k].color[i], 0));
  const gold = min(1, (sn / 18 + zn / 28 + min(al, 12) / 9)) * w('cu') * (1 - min(1, ni / 14)); // 주석과 아연이 붉은 구리를 금빛으로, 주석이 더 많으면 은빛으로
  const tint = [.86, .66, .34], pale = min(1, ni / 20), shade = color.map((c, i) => c + ([.76, .74, .69][i] - c) * pale).map((c, i) => c + (tint[i] - c) * gold * (sn > 26 ? max(0, 1 - (sn - 26) / 8) : 1));
  return {
    melt: max(150, melt), freeze: max(140, freeze), rho, color: shade, sn, zn, ag, ni, al, fe, E: (117 - sn * .55 - zn * .3 - ag * .35 + ni * .83 - al * .47 + fe * .83) * 1e9,
    hard: .55 + min(sn, 26) * .055 + zn * .012 + ni * .012 + (al > 45 ? -.15 : min(al, 14) * .06) + fe * .013, // 순구리에 견준 단단함
    brittle: soft(9, 21, sn) * .8 + soft(26, 32, sn) * (1 - soft(85, 97, sn)) * .9 + soft(13, 20, al) * (1 - soft(60, 90, al)) * .9, // 천천히 식힌 B20은 델타 상 때문에 잘 깨진다
    always: max(soft(25, 31, sn) * (1 - soft(85, 97, sn)), soft(15, 25, al) * (1 - soft(60, 90, al))), // 주석이 너무 많으면 담금질해도 깨진다
    damp: 1 + abs(sn - 20) * (sn < 20 ? .022 : .05) + zn * .01 + (sn > 60 ? 3 : 0) + al * .012 - fe * .004,
  };
}

/** 잘라 파는 둥근 판 */
export function disc(r, h, mix, quench = false) { const p = new Plate(mix); for (let k = 0; k < N * N; k++) { const d = hypot(...p.xy(k)); p.c[k] = clamp((r - d) / p.dx, -RIM, RIM); if (p.c[k] > -1.5) { p.h[k] = h; p.T[k] = AIR; p.sh[k] = .3; p.q[k] = quench ? 1 : 0; } } p.cut++; p.ver++; return p; }

export const N = 97, MID = (N - 1) / 2, AIR = 22;
const EMIT = .6 * 5.67e-8, CP = 390, LATENT = 185000, RIM = 3; // RIM: c를 재는 최대 칸 수

export class Plate {
  constructor(mix, dx = .006) {
    this.mix = { ...mix }; this.a = alloyOf(mix); this.dx = dx; const F = () => new Float32Array(N * N);
    Object.assign(this, { h: F(), z: F(), T: F().fill(AIR), c: F().fill(-RIM), q: F(), w: F(), ox: F(), sh: F(), g: F(), base: null, liquid: false, cut: 0, ver: 0, hits: 0, cracks: 0, ink: [] });
  }
  xy(k) { return [(floor(k / N) - MID) * this.dx, (k % N - MID) * this.dx]; }
  each(x, y, r, f) { // 반지름 r 안의 점들
    const { dx } = this, i0 = max(0, Math.ceil((x - r) / dx + MID)), i1 = min(N - 1, floor((x + r) / dx + MID)), j0 = max(0, Math.ceil((y - r) / dx + MID)), j1 = min(N - 1, floor((y + r) / dx + MID));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const d = hypot((i - MID) * dx - x, (j - MID) * dx - y); if (d <= r) f(i * N + j, d, (i - MID) * dx, (j - MID) * dx); }
  }
  at(x, y) { const i = round(x / this.dx + MID), j = round(y / this.dx + MID); return i < 0 || j < 0 || i >= N || j >= N ? -1 : i * N + j; }
  solid(k) { return k >= 0 && this.c[k] > 0; }
  mass() { let v = 0; for (let k = 0; k < N * N; k++) if (this.c[k] > -1) v += this.h[k]; return v * this.dx ** 2 * this.a.rho; }
  heat() { let n = 0, s = 0, hot = AIR; for (let k = 0; k < N * N; k++) if (this.c[k] > 0) { n++; s += this.T[k]; if (this.T[k] > hot) hot = this.T[k]; } return { mean: n ? s / n : AIR, hot }; }

  // ── 물처럼 흐르기 ─────────────────────────────────
  /** 쇳물을 붓는다. m kg, 온도 T. */
  pour(x, y, m, T, r = .014) {
    const { dx, h } = this, v = m / this.a.rho / dx ** 2; let sum = 0; this.each(x, y, r, (k, d) => { sum += 1 - d / r * .7; }); if (!sum) return;
    this.each(x, y, r, (k, d) => { const a = v * (1 - d / r * .7) / sum; this.T[k] = h[k] + a > 0 ? (this.T[k] * h[k] + T * a) / (h[k] + a) : T; h[k] += a; this.ox[k] = 0; });
    this.liquid = true; this.ver++;
  }
  /** 다른 쇳물이 섞이면 합금이 바뀐다 */
  blend(mix, m) { const old = this.mass(), sum = Object.values(mix).reduce((a, b) => a + b, 0) || 1, was = Object.values(this.mix).reduce((a, b) => a + b, 0) || 1, out = {}; for (const k of Object.keys(METALS)) out[k] = (this.mix[k] ?? 0) / was * old + (mix[k] ?? 0) / sum * m; this.mix = out; this.a = alloyOf(out); }
  flow(dt) {
    const { h, T, base, a, dx } = this, HOLD = .0042; let wet = false; // HOLD: 표면장력으로 더 퍼지지 않는 두께
    const f = this.f ??= new Float32Array(N * N); for (let k = 0; k < N * N; k++) { f[k] = h[k] > 1e-6 ? soft(a.freeze, a.melt, T[k]) : 0; if (f[k] > .02) wet = true; }
    if (wet) for (let n = 0; n < 5; n++) for (let way = 0; way < 2; way++) { const step = way ? 1 : N;
      for (let k = 0; k < N * N - step; k++) {
        if (way && k % N === N - 1) continue; const o = k + step; if (!(h[k] > 1e-6 || h[o] > 1e-6)) continue;
        const s = (h[k] + (base?.[k] ?? 0)) - (h[o] + (base?.[o] ?? 0)), up = s > 0 ? k : o, to = s > 0 ? o : k; if (f[up] < .02 || (h[to] < HOLD * .5 && h[up] < HOLD)) continue;
        const q = min(h[up] * .24, abs(s) * .24 * f[up]); if (q < 1e-7) continue;
        T[to] = (T[to] * h[to] + T[up] * q) / (h[to] + q); h[to] += q; h[up] -= q; if (f[to] === 0) f[to] = f[up] * .9;
      } }
    for (let k = 0; k < N * N; k++) this.c[k] = clamp((h[k] / HOLD - .30) * 1.6, -RIM, RIM);
    this.ver++; this.cut++; return wet;
  }
  /** 식는다. under: 바닥이 열을 뺏는 정도(W/m²K), water: 물속. 가장 뜨거운 온도를 돌려준다. */
  cool(dt, { under = 60, water = false, still = false } = {}) {
    const { h, T, c, a } = this, R = this.r ??= new Float32Array(N * N), k0 = 70 / (a.rho * CP * this.dx ** 2) * dt, span = max(20, a.melt - a.freeze); let hot = AIR, from = false;
    for (let k = 0; k < N * N; k++) {
      if (h[k] < 1e-5 || c[k] <= -1) { T[k] = AIR; continue; }
      const t = T[k], K = t + 273, i = floor(k / N), j = k % N; let lap = 0; // 옆으로 번지는 열
      if (i) { const o = k - N; if (h[o] > 1e-5) lap += (T[o] - t) * min(1, h[o] / h[k]); } if (i < N - 1) { const o = k + N; if (h[o] > 1e-5) lap += (T[o] - t) * min(1, h[o] / h[k]); }
      if (j) { const o = k - 1; if (h[o] > 1e-5) lap += (T[o] - t) * min(1, h[o] / h[k]); } if (j < N - 1) { const o = k + 1; if (h[o] > 1e-5) lap += (T[o] - t) * min(1, h[o] / h[k]); }
      const loss = 2 * EMIT * (K ** 4 - 295 ** 4) + (water ? 9000 : 24 + under) * (t - AIR), cap = a.rho * h[k] * (CP + (t > a.freeze && t < a.melt ? LATENT / span : 0));
      R[k] = max(AIR, t + lap * min(.24, k0) - loss * dt / cap);
      if (R[k] > hot) hot = R[k];
    }
    for (let k = 0; k < N * N; k++) if (h[k] > 1e-5 && c[k] > -1) {
      const t = T[k], n = R[k];
      if (t > 560 && n <= 560) this.q[k] = clamp((t - n) / dt / 60); // 560°C를 빠르게 지나면 담금질이 된다
      if (n > 600) { this.q[k] *= exp(-dt * .5); this.w[k] *= exp(-dt * .8); from = true; } // 달구면 굳은 일이 풀린다
      if (!water && n > 280) this.ox[k] = min(1, this.ox[k] + dt * (n - 280) / 5200), this.sh[k] *= exp(-dt * .3);
      T[k] = n;
    }
    this.hot = hot; if (!still) this.ver++; return hot;
  }
  /** 불을 댄다. W는 와트 */
  warm(x, y, W, dt, r = .05) { let sum = 0; this.each(x, y, r, (k, d) => { if (this.solid(k)) sum += 1 - d / r; }); if (!sum) return false; this.each(x, y, r, (k, d) => { if (this.solid(k)) { const cap = this.a.rho * this.h[k] * this.dx ** 2 * (CP + (this.T[k] > this.a.freeze && this.T[k] < this.a.melt ? LATENT / max(20, this.a.melt - this.a.freeze) : 0)); this.T[k] = min(1350, this.T[k] + W * dt * (1 - d / r) / sum / cap); } }); this.hot = max(this.hot ?? 0, this.heat().hot); this.ver++; return true; }

  // ── 단단한 쇠 다루기 ──────────────────────────────
  /** 지금 얼마나 무른가. 1이면 뜨거운 떡, 차고 굳은 쇠는 0에 가깝다 */
  give(k) { const T = this.T[k]; return (.12 + .88 * soft(260, 700, T)) / (this.a.hard * (1 + this.w[k] * 1.4)); }
  /** 지금 때리면 얼마나 깨지기 쉬운가 */
  risk(k) { const cold = 1 - soft(300, 560, this.T[k]), { a } = this, hotShort = a.sn > 3 ? soft(a.freeze - 40, a.freeze, this.T[k]) : 0; return clamp(cold * max(a.always, a.brittle * (1 - .93 * this.q[k])) + cold * max(0, this.w[k] - 1.6) * .3 + hotShort * .7); }
  /** 망치 한 번. e는 줄(J), r은 망치 얼굴의 반지름. 때린 자리만 얇아지고 밀려난 쇠는 둘레로 간다. */
  hit(x, y, e, r = .016) {
    const k = this.at(x, y); if (!this.solid(k)) return null;
    const h0 = this.h[k], give = this.give(k), press = min(.22, e * give * 1.1e-7 / (PI * r * r * h0)), { dx } = this; let moved = 0, ring = 0;
    this.each(x, y, r, (n, d) => { if (this.solid(n)) { const p = press * (1 - (d / r) ** 2) ** .7 * this.h[n]; this.h[n] -= p; moved += p; this.w[n] += press * 3.2; this.sh[n] = max(this.sh[n], .22); this.ox[n] *= 1 - press; } });
    this.each(x, y, r * 2, (n, d) => { if (d > r && this.solid(n)) ring++; }); if (ring) this.each(x, y, r * 2, (n, d) => { if (d > r && this.solid(n)) this.h[n] += moved / ring; });
    const thin = clamp(.0032 / h0, .15, 2.4), dent = min(.0016, press * .012 * thin + e * give * 1.5e-5 * thin); // 얇을수록 움푹 들어가고 둘레가 당겨 올라온다
    this.each(x, y, r * 9, (n, d) => { if (this.c[n] > -1) this.z[n] += dent * (-exp(-((d / r / 1.15) ** 2)) + .16 * exp(-((d / r / 4.2) ** 2))); });
    this.hits++; this.ver++; const risk = this.risk(k) * e * clamp(.004 / h0, .3, 2);
    return { crack: risk > 2.2 ? this.crack(x, y, min(.16, risk * .012)) : 0, soft: give };
  }
  /** 나무 망치: 두께는 그대로 두고 모양만 움직인다 */
  push(x, y, e, r) { const k = this.at(x, y); if (!this.solid(k)) return false; const deep = min(.004, e * this.give(k) * 4e-4 * clamp(.002 / this.h[k], .1, 2)); this.each(x, y, r * 3, (n, d) => { if (this.c[n] > -1) this.z[n] -= deep * exp(-((d / r) ** 2)); }); this.ver++; return true; }
  /** 평망치: 둘레의 높이에 맞춰 편다 */
  level(x, y, r, a) { let sum = 0, n = 0; this.each(x, y, r, k => { if (this.solid(k)) { sum += this.z[k]; n++; } }); if (!n) return; this.each(x, y, r, (k, d) => { if (this.c[k] > -1) this.z[k] += (sum / n - this.z[k]) * a * (1 - (d / r) ** 2); }); this.ver++; }
  /** 금이 간다: 때린 자리에서 가까운 가장자리 쪽으로 비뚤비뚤 */
  crack(x, y, len, way = Math.atan2(y, x) + (Math.random() - .5) * 1.4) {
    let px = x, py = y; for (let s = 0; s < len; s += .012) { const nx = px + cos(way) * .012, ny = py + sin(way) * .012; this.slit(px, py, nx, ny, .0009, true); px = nx; py = ny; way += (Math.random() - .5) * .9; }
    this.cracks += len; return len;
  }
  /** 선을 따라 자른다. w는 잘려 나가는 너비의 반 */
  slit(ax, ay, bx, by, w = .0008, fine = false) {
    const { dx } = this, W = max(w, dx * (fine ? .50 : .56)), r = hypot(bx - ax, by - ay) / 2 + dx * 4; let did = false;
    this.each((ax + bx) / 2, (ay + by) / 2, r, (k, _, x, y) => { const v = (away(x, y, ax, ay, bx, by) - W) / dx; if (v < this.c[k]) { if (this.c[k] > 0) did = true; this.c[k] = max(-RIM, v); } });
    this.cut++; this.ver++; return did;
  }
  /** 구멍 */
  drill(x, y, r) { let did = false; this.each(x, y, r + this.dx * 4, (k, d) => { const v = (d - r) / this.dx; if (v < this.c[k]) { if (this.c[k] > 0) did = true; this.c[k] = max(-RIM, v); } }); this.cut++; this.ver++; return did; }
  /** 종 모양 틀로 누른다. 달구지 않으면 깨진다 */
  cup(x, y, r = .055, tall = .021) {
    const k = this.at(x, y); if (!this.solid(k)) return null; const give = clamp(this.give(k) * 2.2), risk = this.risk(k), up = tall * clamp(give + .06);
    this.each(x, y, r * 1.35, (n, d) => { if (this.c[n] <= -1) return; const t = d / r, s = t < 1 ? cos(t * PI / 2) ** .62 : 0, was = this.z[n]; this.z[n] = max(was, was * .5 + up * s); if (t < 1) this.h[n] *= 1 - .16 * give * (1 - abs(t - .7)); });
    this.ver++; let crack = 0; if (risk > .3) for (let i = 0; i < 3; i++) crack += this.crack(x + cos(i * 2.1) * r * .7, y + sin(i * 2.1) * r * .7, .05 + .07 * risk, i * 2.1); return { crack, up };
  }
  /** 롤러 사이로 지나간다. way 방향으로 길어지고 부피는 그대로다. 한 번에 줄일 수 있는 만큼만 문다. */
  roll(gap, way, part = 1) {
    let n = 0, sum = 0, out = 0, thick = 0, risk = 0; for (let k = 0; k < N * N; k++) if (this.c[k] > 0) { n++; sum += this.h[k]; thick = max(thick, this.h[k]); risk += this.risk(k); } if (!n) return null;
    risk /= n; const mean = sum / n, k0 = this.at(0, 0), give = this.solid(k0) ? this.give(k0) : .4, bite = max(gap, mean * (1 - clamp(.10 + give * .34, .04, .36) * part)); if (thick <= bite * 1.002) return { e: 1, crack: 0 };
    for (let k = 0; k < N * N; k++) if (this.c[k] > 0) out += min(this.h[k], bite + (this.h[k] - bite) * .08);
    const e = sum / out; for (let k = 0; k < N * N; k++) { if (this.h[k] > bite) this.h[k] = bite + (this.h[k] - bite) * .08; this.w[k] += (e - 1) * 1.5 * (1 - soft(300, 600, this.T[k])); this.z[k] *= .45; this.sh[k] = max(this.sh[k] * .9, .1); }
    this.stretch(e, way); let crack = 0; const strain = (e - 1) * (.25 + risk) * (1 - soft(420, 620, this.T[this.at(0, 0)]) * .9) * (.4 + this.a.brittle);
    if (strain > .035) { const r = this.reach(), a = Math.random() * 2 * PI; crack = this.crack(cos(a) * r, sin(a) * r, min(.10, strain * .7), a + PI + (Math.random() - .5)); }
    return { e, crack };
  }
  reach() { let r = 0; for (let k = 0; k < N * N; k++) if (this.c[k] > 0) { const [x, y] = this.xy(k); r = max(r, hypot(x, y)); } return r; }
  /** 한 방향으로 늘인다. 격자를 넘으면 격자의 칸을 키운다 */
  stretch(e, way) {
    const { dx } = this, C = cos(way), S = sin(way); let far = 0; for (let k = 0; k < N * N; k++) if (this.c[k] > 0) { const [x, y] = this.xy(k), u = (x * C + y * S) * e, v = -x * S + y * C; far = max(far, abs(u * C - v * S), abs(u * S + v * C)); }
    const to = max(dx, (far + dx * 3) / MID); this.remap((x, y) => { const u = (x * C + y * S) / e, v = -x * S + y * C; return [u * C - v * S, u * S + v * C]; }, to, e);
    this.ink.forEach(s => { for (let i = 0; i < s.p.length; i += 2) { const u = (s.p[i] * C + s.p[i + 1] * S) * e, v = -s.p[i] * S + s.p[i + 1] * C; s.p[i] = u * C - v * S; s.p[i + 1] = u * S + v * C; } });
  }
  /** 격자를 새로 뜬다. from(x, y)는 새 자리의 재료가 있던 자리 */
  remap(from, to = this.dx, more = 1) {
    const { dx } = this, L = ['h', 'z', 'T', 'c', 'q', 'w', 'ox', 'sh', 'g'], old = L.map(k => this[k]), now = L.map((k, n) => new Float32Array(N * N).fill(n === 2 ? AIR : n === 3 ? -RIM : 0));
    let before = 0, after = 0; const live = old[3]; for (let k = 0; k < N * N; k++) if (live[k] > -1) before += old[0][k];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const [x, y] = from((i - MID) * to, (j - MID) * to), u = x / dx + MID, v = y / dx + MID, a = floor(u), b = floor(v); if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) continue;
      const p = u - a, q = v - b, k = a * N + b, w = [(1 - p) * (1 - q), (1 - p) * q, p * (1 - q), p * q], o = [k, k + 1, k + N, k + N + 1], m = i * N + j;
      let sum = 0; for (let s = 0; s < 4; s++) if (live[o[s]] > -1.6) sum += w[s];
      for (let n = 0; n < L.length; n++) { let s = 0; if (n === 3) { for (let d = 0; d < 4; d++) s += w[d] * old[3][o[d]]; now[3][m] = max(-RIM, s * (s < 0 ? dx / to : 1)); } else if (sum) { for (let d = 0; d < 4; d++) if (live[o[d]] > -1.6) s += w[d] * old[n][o[d]]; now[n][m] = s / sum; } }
      if (now[3][m] > -1) after += now[0][m];
    }
    const fix = after ? before * more * dx ** 2 / (after * to ** 2) : 1; for (let k = 0; k < N * N; k++) now[0][k] *= clamp(fix, .8, 1.25);
    L.forEach((k, n) => { this[k] = now[n]; }); this.dx = to; this.cut++; this.ver++;
  }
  /** 돌아가는 판에 바이트를 댄다. (ox, oy)는 도는 축, rho는 축에서 떨어진 거리 */
  shave(ox, oy, rho, w, deep, turning) {
    let cut = 0, holes = false; const k0 = this.dx * .75, take = (k, near) => { if (!this.solid(k)) return; const d = min(this.h[k], deep * near); this.h[k] -= d; cut += d; this.g[k] = min(1, this.g[k] + .3 * near); this.ox[k] *= 1 - .8 * near; this.sh[k] = max(this.sh[k], .35 * near); if (this.h[k] < .00016) { this.c[k] = -.4; holes = true; } };
    if (turning) { const r = rho + w + k0; this.each(ox, oy, r, (k, d) => { const off = abs(d - rho); if (off < w + k0) take(k, 1 - off / (w + k0)); }); } else this.each(ox, oy, w + k0, (k, d) => take(k, 1 - d / (w + k0)));
    if (holes) { this.cut++; this.settle(); } this.ver++; return { cut: cut * this.dx ** 2 * this.a.rho, holes };
  }
  /** 문질러 광을 내거나(amount > 0) 녹을 입힌다 */
  rub(x, y, r, amount) { let did = false; this.each(x, y, r, (k, d) => { if (this.solid(k)) { const s = amount * (1 - d / r); if (s > 0) { this.sh[k] = min(1, this.sh[k] + s); this.ox[k] = max(0, this.ox[k] - s * 1.2); this.g[k] = max(0, this.g[k] - s * .12); } else this.ox[k] = min(1, this.ox[k] - s); did = true; } }); this.ver++; return did; }
  /** 뒤집는다 */
  flip() { this.remap((x, y) => [x, -y]); for (let k = 0; k < N * N; k++) this.z[k] = -this.z[k]; this.ink = []; }
  /** c를 다시 매끈하게: 사라진 점 둘레의 거리만 고친다 */
  settle() { for (let k = 0; k < N * N; k++) if (this.c[k] > 0 && this.h[k] < .00016) this.c[k] = -.4; }

  /** 떨어져 나간 조각들을 새 판으로 나눈다. 가장 큰 것이 이 판에 남는다 */
  split() {
    const all = pieces(N, N, this.c); if (all.length < 2) return [];
    const out = []; for (const list of all.slice(1)) {
      const p = new Plate(this.mix, this.dx), mine = new Uint8Array(N * N); for (const k of list) for (const o of [k, k + 1, k - 1, k + N, k - N, k + N + 1, k + N - 1, k - N + 1, k - N - 1]) if (o >= 0 && o < N * N) mine[o] = 1;
      for (let k = 0; k < N * N; k++) if (mine[k]) for (const f of ['h', 'z', 'T', 'q', 'w', 'ox', 'sh', 'g', 'c']) p[f][k] = this[f][k];
      const keep = new Set(list); for (let k = 0; k < N * N; k++) if (mine[k] && p.c[k] > 0 && !keep.has(k)) p.c[k] = -1;
      for (const k of list) this.c[k] = -RIM; out.push({ plate: p, size: list.length });
    }
    this.cut++; this.ver++; return out;
  }
  /** 무게중심을 가운데로 옮기고 옮긴 만큼을 돌려준다 */
  center() {
    let m = 0, x = 0, y = 0, low = 9, k; for (k = 0; k < N * N; k++) if (this.c[k] > 0) { const [a, b] = this.xy(k), h = this.h[k]; m += h; x += a * h; y += b * h; low = min(low, this.z[k] - h / 2); } if (!m) return null;
    x = round(x / m / this.dx) * this.dx; y = round(y / m / this.dx) * this.dx; const i = round(x / this.dx), j = round(y / this.dx);
    if (i || j) { for (const f of ['h', 'z', 'T', 'q', 'w', 'ox', 'sh', 'g', 'c']) { const o = this[f], n = new Float32Array(N * N).fill(f === 'c' ? -RIM : f === 'T' ? AIR : 0); for (let a = max(0, -i); a < min(N, N - i); a++) for (let b = max(0, -j); b < min(N, N - j); b++) n[a * N + b] = o[(a + i) * N + b + j]; this[f] = n; } this.ink.forEach(s => { for (let n = 0; n < s.p.length; n += 2) { s.p[n] -= x; s.p[n + 1] -= y; } }); this.cut++; }
    this.ver++; return { x, y, low };
  }

  /** 소리를 셈하는 데 쓰는 모양: 지름, 둘레로 고른 두께, 볼록한 정도, 찌그러진 정도 */
  shape() {
    const B = 24; let m = 0, n = 0, x0 = 0, y0 = 0; for (let k = 0; k < N * N; k++) if (this.c[k] > 0) { const [x, y] = this.xy(k); m += this.h[k]; n++; x0 += x; y0 += y; } if (n < 6) return null; x0 /= n; y0 /= n;
    const area = n * this.dx ** 2, a = sqrt(area / PI), hs = new Array(B).fill(0), zs = new Array(B).fill(0), ns = new Array(B).fill(0), lobes = new Array(9).fill(0).map(() => [0, 0]); let far = 0, worked = 0, rough = 0;
    for (let k = 0; k < N * N; k++) if (this.c[k] > 0) { const [x, y] = this.xy(k), r = hypot(x - x0, y - y0), b = min(B - 1, floor(r / a * B)), t = Math.atan2(y - y0, x - x0), w = this.h[k] * (r / a) ** 2; hs[b] += this.h[k]; zs[b] += this.z[k]; ns[b]++; far = max(far, r); worked += this.w[k]; rough += this.g[k]; for (let q = 1; q < 9; q++) { lobes[q][0] += w * cos(q * t); lobes[q][1] += w * sin(q * t); } }
    let last = m / n, lz = 0; for (let b = 0; b < B; b++) { if (ns[b]) { last = hs[b] / ns[b]; lz = zs[b] / ns[b]; } hs[b] = last; zs[b] = lz; }
    return { a, area, far, hs, bow: zs[2] - zs[B - 1], bell: max(0, zs[0] - zs[8]), mass: m * this.dx ** 2 * this.a.rho, E: this.a.E, rho: this.a.rho, damp: this.a.damp, lobes: lobes.map(([x, y]) => hypot(x, y) / m), work: worked / n, groove: rough / n, cracks: this.cracks, x0, y0, T: this.heat().mean };
  }

  // ── 저장 ──────────────────────────────────────────
  save() {
    const live = Uint8Array.from(this.c, c => +(c > -1.5)), bits = pack(Float32Array.from(this.c), new Uint8Array(N * N).fill(1), -RIM, RIM), p = (k, lo, hi, b) => pack(this[k], live, lo, hi, b), top = max(...this.h) || 1, z = max(...this.z.map(abs)) || .001, r = (v, d) => +v.toFixed(d), mix = {}; for (const k in this.mix) if (this.mix[k] > 0) mix[k] = r(this.mix[k], 5);
    return { v: 1, mix, dx: r(this.dx, 6), c: runs(bits), top: r(top, 6), zz: r(z, 6), h: p('h', 0, top, 2), z: p('z', -z, z, 2), T: this.heat().hot > 60 ? p('T', 0, 1400) : null, q: p('q', 0, 1), sh: p('sh', 0, 1), ox: p('ox', 0, 1), g: p('g', 0, 1), w: r([...this.w].reduce((a, b) => a + b, 0) / N / N, 3), cr: r(this.cracks, 3), ink: this.ink.map(s => ({ ...s, p: s.p.map(v => r(v, 4)) })) };
  }
  static load(d) {
    const p = new Plate(d.mix, d.dx); unpack(unruns(d.c), p.c, new Uint8Array(N * N).fill(1), -RIM, RIM); const live = Uint8Array.from(p.c, c => +(c > -1.5 - RIM / 255)), exact = Uint8Array.from(p.c, c => +(c > -1.5));
    const u = (k, lo, hi, b) => d[k] && unpack(d[k], p[k], live.length ? exact : live, lo, hi, b); u('h', 0, d.top, 2); u('z', -d.zz, d.zz, 2); u('T', 0, 1400); for (const k of ['q', 'sh', 'ox', 'g']) u(k, 0, 1); p.w.fill(d.w ?? 0); p.cracks = d.cr ?? 0; p.ink = d.ink ?? []; p.cut = p.ver = 1; return p;
  }
}
// 바깥이 빈 자리라 같은 글자가 길게 이어진다: 네 글자 묶음을 세어 줄인다
const runs = s => { let out = '', i = 0; while (i < s.length) { const q = s.slice(i, i + 4); let n = 1; while (n < 9999 && s.slice(i + n * 4, i + n * 4 + 4) === q) n++; out += n > 2 ? `(${n})${q}` : q.repeat(n); i += n * 4; } return out; };
const unruns = s => s.replace(/\((\d+)\)(.{4})/g, (_, n, q) => q.repeat(+n));

/** 달군 쇠의 빛깔(0~1). 520°C쯤 어둠 속에서 붉어지고 1000°C를 넘으면 노랗다 */
export function glow(T) { const t = clamp((T - 480) / 720); return t <= 0 ? [0, 0, 0] : [t ** 1.4 * 2.6, t ** 2.8 * 1.35, t ** 5.5 * .7]; }
