// 나무의 물리: 무늬목을 겹겹이 두르고, 굽히고, 깎는다. 판 하나는 바깥에서 깎인 깊이(O)와 안에서 깎인 깊이(I)의 밭이다. 단위는 m, kg.
import { away, pieces, pack, unpack } from './skin.js';
const { min, max, abs, hypot, exp, sqrt, cos, sin, round, floor, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), TAU = 2 * PI;

export const WOODS = { // 밀도 kg/m³, 세로 탄성률 Pa(wood-database.com의 평균값)
  maple: { name: '메이플', rho: 705, E: 12.6e9, color: [.80, .62, .42], fig: .22 }, birch: { name: '버치', rho: 690, E: 13.9e9, color: [.83, .68, .49], fig: .16 },
  beech: { name: '비치', rho: 710, E: 14.3e9, color: [.76, .55, .38], fig: .20 }, mahogany: { name: '마호가니', rho: 590, E: 10.1e9, color: [.48, .23, .13], fig: .34 },
  walnut: { name: '월넛', rho: 610, E: 11.6e9, color: [.30, .18, .11], fig: .42 }, poplar: { name: '포플러', rho: 455, E: 10.9e9, color: [.74, .68, .50], fig: .14 },
  oak: { name: '오크', rho: 700, E: 12.1e9, color: [.62, .46, .29], fig: .46 }, ash: { name: '애쉬', rho: 675, E: 12e9, color: [.79, .67, .50], fig: .44 }, cherry: { name: '체리', rho: 560, E: 10.3e9, color: [.62, .35, .21], fig: .20 },
  bubinga: { name: '부빙가', rho: 890, E: 18.4e9, color: [.42, .17, .11], fig: .38 }, zebra: { name: '제브라', rho: 805, E: 16.4e9, color: [.60, .43, .25], fig: .95 }, padauk: { name: '파덕', rho: 745, E: 11.7e9, color: [.58, .17, .08], fig: .28 },
  lauan: { name: '라왕', rho: 480, E: 9e9, color: [.55, .37, .25], fig: .10 }, // 허름한 합판의 겹: 어림한 값
};
export const NU = 168, NV = 56, RIM = 3;
const L = ['O', 'I', 'c', 'ro', 'gl', 'la', 'bu', 'pa', 'pr', 'pg', 'pb'];

/** 끝은 1mm, 가운데는 성기게: 끝을 깎는 모양이 소리를 정하기 때문이다 */
function rows(depth) { const out = [], end = min(9, NV / 2 - 3), step = min(.0011, depth / (NV * 1.4)); for (let i = 0; i < end; i++) out.push(i * step); const a = end * step, b = depth - a, n = NV - 2 * end; for (let i = 0; i < n; i++) out.push(a + (b - a) * i / (n - 1)); for (let i = end - 1; i >= 0; i--) out.push(depth - i * step); return Float32Array.from(out); }

export class Wall {
  /** r이 0이면 평평한 널, 있으면 안쪽 반지름이 r인 둥근 통 */
  constructor({ r = 0, len = 0, depth, plies = [] }) {
    Object.assign(this, { r, len: r ? TAU * r : len, depth, plies, v: rows(depth), wet: 0, cure: 1, oval: 0, cracks: 0, cut: 1, ver: 1, heads: [null, null] });
    for (const k of L) this[k] = new Float32Array(NU * NV); this.c.fill(RIM); this.ro.fill(.55);
    if (!r) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) this.c[i * NV + j] = RIM;
  }
  get wrap() { return this.r > 0; }
  get W() { return this.plies.reduce((a, p) => a + p.t, 0); }
  get out() { return this.r + this.W; }
  get dv() { return this.depth / (NV - 18); }
  du() { return this.wrap ? TAU * (this.r + this.W / 2) / NU : this.len / (NU - 1); }
  left(k) { return this.c[k] > 0 ? max(0, this.W - this.O[k] - this.I[k]) : 0; }
  /** 자리(u: 둘레를 따라간 길이, v: 높이)에서 가까운 점들 */
  each(u, v, ru, rv, f) {
    const du = this.du(), i0 = Math.ceil((u - ru) / du), i1 = floor((u + ru) / du); if (this.wrap && i1 - i0 >= NU) { const all = NU * du; for (let i = 0; i < NU; i++) { const x = i * du - u; band(this, i, x - round(x / all) * all); } return; }
    for (let i = i0; i <= i1; i++) { if (!this.wrap && (i < 0 || i >= NU)) continue; band(this, ((i % NU) + NU) % NU, i * du - u); }
    function band(w, i, x) { for (let j = 0; j < NV; j++) { const y = w.v[j] - v; if (abs(y) <= rv) f(i * NV + j, x, y); } }
  }
  /** 깎는다. side: 바깥 'O' 안쪽 'I'. 결을 거스르면 뜯긴다. deep은 가운데 깊이. round이면 둘레 전체(선반) */
  carve(u, v, ru, rv, deep, side, { all = false, along = 0, dull = 0 } = {}) {
    let took = 0; const F = this[side], du = this.du(), { W } = this;
    this.each(u, v, all ? 1e3 : ru, rv, (k, x, y) => {
      if (this.c[k] <= 0) return; const q = all ? 1 - (y / rv) ** 2 : 1 - (x / ru) ** 2 - (y / rv) ** 2; if (q <= 0) return;
      const ply = this.plyAt(side === 'O' ? this.O[k] : W - this.I[k]), cross = ply ? abs(sin(along - ply.turn)) : 0, d = min(this.left(k), deep * sqrt(q) * (1 + cross * .5 * Math.random()));
      F[k] += d; took += d; this.ro[k] = clamp(.45 + cross * .5 * Math.random() + dull * .3); this.la[k] *= exp(-d * 6e3); this.pa[k] *= exp(-d * 9e3); this.gl[k] = 0; if (dull) this.bu[k] = min(1, this.bu[k] + dull * .1); else this.bu[k] *= exp(-d * 5e3);
    });
    if (took) this.thin(); return took * du * (this.depth / NV) * this.rho();
  }
  /** 도는 통의 끝을 파고든다: 반지름 rho까지, 위에서 deep만큼 */
  bore(rho, deep, top) { let took = 0; const to = rho - this.r; for (let j = 0; j < NV; j++) { if ((top ? this.depth - this.v[j] : this.v[j]) > deep) continue; for (let i = 0; i < NU; i++) { const k = i * NV + j, d = min(this.left(k), to - this.I[k]); if (d > 0) { this.I[k] += d; took += d; this.ro[k] = .5; } } } if (took) this.thin(); return took * this.du() * (this.depth / NV) * this.rho(); }
  /** 루터: 끝을 비스듬히 친다. 꼭짓점은 벽 두께의 peak 자리(0 안쪽, 1 바깥쪽)에 선다. deg는 안쪽 각도, round는 바깥을 둥글리는 반지름 */
  route(u, top, { ru = .012, peak = .72, deg = 45, round: ro = .0015, all = false, rate = 1 } = {}) {
    const { W } = this, slope = 1 / Math.tan(deg * PI / 180), P = W * peak; let took = 0;
    for (let i = 0, du = this.du(); i < NU; i++) {
      let x = abs(i * du - u); if (this.wrap) x = min(x % (NU * du), NU * du - x % (NU * du)); if (!all && x > ru) continue; const f = rate * (all ? 1 : min(1, 2 * (1 - x / ru)));
      let end = -1; for (let n = 0; n < NV; n++) { const j = top ? NV - 1 - n : n; if (this.c[i * NV + j] > 0) { end = this.v[j]; break; } } if (end < 0) continue; // 톱으로 잘린 끝에서도 지금의 끝을 따라간다
      for (let j = 0; j < NV; j++) { const d = abs(this.v[j] - end); if (d > W * 1.6) continue; const k = i * NV + j; if (this.c[k] <= 0) continue; const flat = .0004, inside = max(0, P - flat - d * slope), q = ro - d, outside = max(0, W - P - flat - (ro > .004 ? 0 : 1) * d) * (ro > .004 ? 0 : 1) + (q > 0 && ro > .004 ? min(W - P, ro - sqrt(max(0, ro * ro - q * q))) : 0); const a = max(0, inside - this.I[k]) * f, b = max(0, outside - this.O[k]) * f; this.I[k] += a; this.O[k] += b; took += a + b; if (a + b > 1e-6) { this.ro[k] = .35; this.la[k] = this.pa[k] = 0; } }
    }
    if (took) this.thin(); return took * this.du() * .001 * this.rho();
  }
  slit(u0, v0, u1, v1, w = .0011) { // 톱
    const du = this.du(), W = max(w, du * .56, this.dv * .56), mu = (u0 + u1) / 2; let did = false;
    this.each(mu, (v0 + v1) / 2, abs(u1 - u0) / 2 + du * 4, abs(v1 - v0) / 2 + .02, (k, x, y) => { const d = (away(x + mu, y + (v0 + v1) / 2, u0, v0, u1, v1) - W) / du; if (d < this.c[k]) { if (this.c[k] > 0) did = true; this.c[k] = max(-RIM, d); } });
    this.cut++; this.ver++; return did;
  }
  drill(u, v, r) { const du = this.du(); r = max(r, this.dv * .75); let did = false; this.each(u, v, r + du * 4, r + du * 4, (k, x, y) => { const d = (hypot(x, y) - r) / du; if (d < this.c[k]) { if (this.c[k] > 0) did = true; this.c[k] = max(-RIM, d); } }); this.cut++; this.ver++; return did; }
  /** 사포: 튀어나온 곳부터 닳고 거친 결이 고와진다 */
  sand(u, v, r, amount, side, all = false, fine = .12) { const F = this[side]; let took = 0, n = 0, mean = 0; this.each(u, v, all ? 1e3 : r, r, k => { if (this.c[k] > 0) { mean += F[k]; n++; } }); if (!n) return 0; mean /= n; this.each(u, v, all ? 1e3 : r, r, (k, x, y) => { if (this.c[k] <= 0 || (!all && hypot(x, y) > r)) return; const d = min(this.left(k), max(0, amount * 2e-5 + (mean - F[k]) * amount * .12)); F[k] += d; took += d; this.ro[k] += (fine - this.ro[k]) * min(1, amount * .22); this.pa[k] *= 1 - amount * .10; this.la[k] *= 1 - amount * .12; this.bu[k] *= 1 - amount * .08; }); if (took) this.thin(); return max(1e-9, took); }
  /** 칠과 풀은 바깥이나 안쪽의 겉에 남는다. 안쪽에 칠한 것은 pa의 부호로 가른다 */
  paint(u, v, r, rgb, amount) { this.each(u, v, r, r, (k, x, y) => { const q = 1 - hypot(x, y) / r; if (q <= 0 || this.c[k] <= 0) return; const a = min(1, amount * q * 2), t = this.pa[k] + a > 0 ? a / (this.pa[k] + a) : 0; this.pr[k] += (rgb[0] - this.pr[k]) * max(t, a); this.pg[k] += (rgb[1] - this.pg[k]) * max(t, a); this.pb[k] += (rgb[2] - this.pb[k]) * max(t, a); this.pa[k] = min(1, this.pa[k] + a * (1 - this.la[k] * .7)); }); this.ver++; }
  lacquer(u, v, r, amount) { this.each(u, v, r, r, (k, x, y) => { const q = 1 - hypot(x, y) / r; if (q > 0 && this.c[k] > 0) { this.la[k] = min(1, this.la[k] + amount * q); this.ro[k] = max(.05, this.ro[k] - amount * q * .5); } }); this.ver++; }
  glue(u, v, r, amount) { this.each(u, v, r, r, (k, x, y) => { const q = 1 - hypot(x, y) / r; if (q > 0 && this.c[k] > 0) this.gl[k] = min(1, this.gl[k] + amount * q); }); this.ver++; }
  char(u, v, r, amount) { let did = false; this.each(u, v, r, r, (k, x, y) => { const q = 1 - hypot(x, y) / r; if (q > 0 && this.c[k] > 0) { this.bu[k] = min(1.6, this.bu[k] + amount * q / (1 + this.wet * 4)); did = true; if (this.bu[k] > 1.5) { this.O[k] += min(this.left(k), amount * q * .0009); this.thin(); } } }); this.wet = max(0, this.wet - amount * .02); this.ver++; return did; }
  thin() { let hole = false; const { W } = this; for (let k = 0; k < NU * NV; k++) if (this.c[k] > 0 && W - this.O[k] - this.I[k] < .00025) { this.c[k] = -.4; hole = true; } if (hole) this.cut++; this.ver++; }
  /** 바깥에서 depth만큼 들어간 곳의 겹 */
  plyAt(depth) { let d = depth; for (let i = this.plies.length - 1; i >= 0; i--) { d -= this.plies[i].t; if (d < 1e-7) return this.plies[i]; } return this.plies[0]; }
  rho() { const { W } = this; return W ? this.plies.reduce((a, p) => a + WOODS[p.wood].rho * p.t, 0) / W : 700; }
  mass() { let v = 0; const du = this.du(); for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const k = i * NV + j; if (this.c[k] > 0) v += this.left(k) * (this.v[min(NV - 1, j + 1)] - this.v[max(0, j - 1)]) / 2; } return v * du * this.rho() * (1 + this.wet * .3); }
  gluedPart() { let a = 0, n = 0; for (let k = 0; k < NU * NV; k++) if (this.c[k] > 0) { n++; a += min(1, this.gl[k] * 1.6); } return n ? a / n : 0; }

  /** 이 널을 반지름 R로 굽히면 겉 섬유가 늘어나는 정도와, 견딜 수 있는 한계 */
  bend(R) { const t = this.W, turn = this.plies[0]?.turn ?? 0, limit = (.0095 + .006 * abs(sin(turn))) * (1 + this.wet * 2.4); return { strain: t / 2 / (R + t / 2), limit }; }
  /** 널을 둘러 한 겹을 더한다. seam은 시작하는 각도. 짧으면 틈이 남고, 풀이 모자라면 덜 붙는다. */
  add(sheet, seam = 0) {
    const first = !this.plies.length, { W } = this, R = this.r + W, t = sheet.W, bond = first ? 1 : min(1, max(this.gluedPart(), sheet.gluedPart())), du = sheet.du(); const { strain, limit } = sheet.bend(R);
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const k = i * NV + j, a = ((i / NU * TAU - seam) % TAU + TAU) % TAU, x = a * R, z = this.v[j] - this.depth / 2 + sheet.depth / 2; let n = -1; if (x <= sheet.len && z >= -1e-4 && z <= sheet.depth + 1e-4) { let q = 0; while (q < NV - 1 && sheet.v[q + 1] <= z + 1e-5) q++; n = min(NU - 1, round(x / du)) * NV + q; }
      const c = n < 0 ? -RIM : min(sheet.c[n], x > sheet.len - du ? 0 : RIM), was = first ? -RIM : this.c[k];
      if (c <= 0 && was > 0) this.O[k] += t; else if (c > 0 && was <= 0) { this.I[k] = W; this.O[k] = 0; } this.c[k] = max(was, c); if (c > 0) { this.ro[k] = sheet.ro[n]; this.pa[k] = sheet.pa[n]; this.pr[k] = sheet.pr[n]; this.pg[k] = sheet.pg[n]; this.pb[k] = sheet.pb[n]; this.la[k] = sheet.la[n]; this.bu[k] = sheet.bu[n]; } this.gl[k] = 0;
    }
    for (const p of sheet.plies) this.plies.push({ ...p, seam, bond }); this.cure = min(this.cure, first ? 1 : 0); this.wet = max(this.wet, sheet.wet);
    let crack = 0; if (strain > limit) for (let n = 0; n < 3 + 6 * (strain / limit - 1); n++) { const u = Math.random() * NU * this.du(), v = this.depth * (.15 + .7 * Math.random()); this.slit(u, v - .05 * Math.random(), u + .012 * (Math.random() - .5), v + .05 * Math.random(), .0004); crack++; }
    this.cracks += crack; this.cut++; this.ver++; return { crack, bond, strain, limit };
  }
  /** 틀에서 뺀다. 덜 마른 통은 벌어진다 */
  free() { const loose = 1 - this.cure * this.bond(); this.oval = max(this.oval, loose * .09); this.ver++; return loose; }
  bond() { return this.plies.length < 2 ? 1 : this.plies.slice(1).reduce((a, p) => a + p.bond, 0) / (this.plies.length - 1); }

  split() {
    const all = pieces(NU, NV, this.c, this.wrap); if (all.length < 2) return []; const out = [];
    for (const list of all.slice(1)) { if (list.length < 12) { for (const k of list) this.c[k] = -RIM; continue; } const w = this.copy(), keep = new Set(list); for (let k = 0; k < NU * NV; k++) if (w.c[k] > 0 && !keep.has(k)) w.c[k] = -1; for (const k of list) this.c[k] = -1; out.push(w); }
    this.cut++; this.ver++; return out;
  }
  copy() { const w = new Wall({ r: this.r, len: this.len, depth: this.depth, plies: this.plies.map(p => ({ ...p })) }); for (const k of L) w[k].set(this[k]); for (const k of ['wet', 'cure', 'oval', 'cracks']) w[k] = this[k]; return w; }

  /** 끝이 헤드에 닿는 모양: 닿는 폭(좁을수록 오래 울린다)과 울퉁불퉁한 정도 */
  edge(top) {
    let n = 0, wide = 0, s = 0, s2 = 0, gap = 0; for (let i = 0; i < NU; i++) { let j = top ? NV - 1 : 0; const d = top ? -1 : 1; while (j >= 0 && j < NV && this.c[i * NV + j] <= 0) j += d; if (j < 0 || j >= NV) { gap++; continue; } const y = top ? this.depth - this.v[j] : this.v[j], t = this.left(i * NV + j), next = this.left(i * NV + clamp(j + d, 0, NV - 1)); n++; wide += min(t, next); s += y; s2 += y * y; }
    if (!n) return { wide: .02, rough: .01, gap: 1 }; return { wide: wide / n, rough: sqrt(max(0, s2 / n - (s / n) ** 2)), gap: gap / NU };
  }
  shape() {
    let n = 0, t = 0, holes = 0; for (let k = 0; k < NU * NV; k++) if (this.c[k] > 0) { n++; t += this.left(k); } if (!n) return null; let open = false; if (this.wrap) { const whole = new Uint8Array(NU); for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) if (this.c[i * NV + j] > 0) whole[i] = 1; open = whole.some(x => !x); } holes = 1 - n / (NU * NV);
    const { W } = this, E = this.plies.reduce((a, p) => a + p.t * WOODS[p.wood].E * (.12 + .88 * cos(p.turn) ** 2), 0) / (W || 1);
    return { wrap: this.wrap, r: this.wrap ? this.r + W / 2 : 0, len: this.len, depth: this.depth, t: t / n, E, rho: this.rho(), mass: this.mass(), bond: this.bond() * (.4 + .6 * this.cure), wet: this.wet, open, holes, cracks: this.cracks, oval: this.oval, edges: [this.edge(false), this.edge(true)], heads: this.heads.map(h => h && { ...h }) };
  }
  save() { const all = new Uint8Array(NU * NV).fill(1), top = max(.001, this.W), p = (k, lo, hi, b) => { let on = false; for (const x of this[k]) if (x !== 0) { on = true; break; } return on ? pack(this[k], all, lo, hi, b) : null; }, r = v => +v.toFixed(4); return { v: 1, r: +this.r.toFixed(5), len: r(this.len), depth: r(this.depth), plies: this.plies.map(x => ({ wood: x.wood, t: +x.t.toFixed(5), turn: r(x.turn), seam: r(x.seam ?? 0), bond: r(x.bond ?? 1) })), wet: r(this.wet), cure: r(this.cure), oval: r(this.oval), cracks: this.cracks, heads: this.heads, O: p('O', 0, top, 2), I: p('I', 0, top, 2), c: p('c', -RIM, RIM), ro: p('ro', 0, 1), gl: p('gl', 0, 1), la: p('la', 0, 1), bu: p('bu', 0, 1.6), pa: p('pa', 0, 1), pr: p('pr', 0, 1), pg: p('pg', 0, 1), pb: p('pb', 0, 1) }; }
  static load(d) { const w = new Wall(d), all = new Uint8Array(NU * NV).fill(1), top = max(.001, w.W); for (const [k, lo, hi, b] of [['O', 0, top, 2], ['I', 0, top, 2], ['c', -RIM, RIM], ['ro', 0, 1], ['gl', 0, 1], ['la', 0, 1], ['bu', 0, 1.6], ['pa', 0, 1], ['pr', 0, 1], ['pg', 0, 1], ['pb', 0, 1]]) if (d[k]) unpack(d[k], w[k], all, lo, hi, b); for (const k of ['wet', 'cure', 'oval', 'cracks']) w[k] = d[k] ?? w[k]; w.heads = d.heads ?? [null, null]; return w; }
}
export const veneer = (wood, t = .001, len = 1.24, depth = .166) => new Wall({ len, depth, plies: [{ wood, t, turn: 0, seam: 0, bond: 1 }] });
/** 통나무: 가운데 가는 구멍이 뚫린 둥근 나무 */
export const log = (wood, out = .165, depth = .15) => new Wall({ r: .014, depth, plies: [{ wood, t: out - .014, turn: PI / 2, seam: 0, bond: 1 }] });
