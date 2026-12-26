// 놀이방에 보이는 것들: 깎이고 휘는 판의 겉면, 가구, 도구, 불꽃과 김. 작업대 윗면이 y = 0, 바닥이 y = FLOOR.
import { T, Kit, mat } from '../models.js';
import { skin } from './skin.js';
import { Plate, N, MID, glow } from './metal.js';
import { Wall, WOODS, NU, NV } from './wood.js';

const { PI, sin, cos, min, max, hypot, sqrt, floor } = Math, TAU = 2 * PI, clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const FLOOR = -.86;
const std = (c, metalness, roughness, more) => new T.MeshStandardMaterial({ color: new T.Color().setRGB(...c), metalness, roughness, ...more });

// ── 깎이는 겉면 ───────────────────────────────────────
/** 점마다 다른 거칠기와 금속성과 결을 그린다. fin: 거칠기, 무늬의 세기, 금속성, 칠의 두께 */
function patched(wood) {
  const m = new T.MeshPhysicalMaterial({ vertexColors: true, clearcoat: wood ? 1 : 0, clearcoatRoughness: .08 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin; attribute vec3 hot, own; varying vec4 vFin; varying vec3 vHot, vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = fin; vHot = hot; vOwn = own;');
    const pattern = wood
      ? 'float a1 = grainy( vOwn * vec3( 5., 210., 1. ) ), a2 = grainy( vOwn * vec3( 2.2, 46., 1. ) + 9. ); diffuseColor.rgb *= 1. + vFin.y * ( ( a1 - .5 ) * .9 + ( a2 - .5 ) * 1.5 );'
      : 'float a2 = grainy( vOwn * 90. ); diffuseColor.rgb *= 1. + ( a2 - .5 ) * .16 * vFin.x;';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFin; varying vec3 vHot, vOwn;
      float dot3( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float grainy( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( dot3( i ), dot3( i + vec3( 1, 0, 0 ) ), f.x ), mix( dot3( i + vec3( 0, 1, 0 ) ), dot3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( dot3( i + vec3( 0, 0, 1 ) ), dot3( i + vec3( 1, 0, 1 ) ), f.x ), mix( dot3( i + vec3( 0, 1, 1 ) ), dot3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
      vec3 dent( vec3 n, vec3 p, float hgt ) { vec3 sx = dFdx( p ), sy = dFdy( p ), r1 = cross( sy, n ), r2 = cross( n, sx ); float det = dot( sx, r1 ); vec3 g = sign( det ) * ( dFdx( hgt ) * r1 + dFdy( hgt ) * r2 ); return normalize( abs( det ) * n - g ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${pattern}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vFin.x, .04, 1. );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.z;')
      .replace('#include <normal_fragment_maps>', wood ? 'float gr = grainy( vOwn * vec3( 9., 420., 1. ) ); normal = dent( normal, - vViewPosition, gr * .00012 * vFin.x * ( 1. - vFin.w ) );'
        : 'float rr = length( vOwn.xy ) * 5200., ww = fwidth( rr ); if ( ww < 3. ) normal = dent( normal, - vViewPosition, sin( rr ) * .00007 * vFin.y * ( 1. - ww / 3. ) ); float cc = grainy( vOwn * 420. ); normal = dent( normal, - vViewPosition, cc * .00022 * smoothstep( .45, .7, vFin.x ) );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vHot;')

      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= vFin.w;\n#endif');
  };
  m.customProgramCacheKey = () => (wood ? 'wood' : 'plate'); return m;
}
const TABLE = { cos: Float64Array.from({ length: NU }, (_, i) => cos(i / NU * TAU)), sin: Float64Array.from({ length: NU }, (_, i) => sin(i / NU * TAU)) };
let metalMat, woodMat, inkMat;
export const surfaces = () => [metalMat ??= patched(false), woodMat ??= patched(true)];

/** Plate나 Wall 하나를 그리는 그물. sync()가 달라진 곳만 다시 채운다 */
export class Skin {
  constructor(it) { this.it = it; this.plate = it instanceof Plate; const [a, b] = surfaces(); this.geo = new T.BufferGeometry(); this.mesh = new T.Mesh(this.geo, this.plate ? a : b); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.cut = this.ver = -1; this.mesh.raycast = (ray, hits) => this.raycast(ray, hits); }
  /** 삼각형 96개씩 묶은 상자부터 본다. 손가락을 댈 때마다 4만 개를 다 보지 않는다 */
  raycast(ray, hits) {
    if (!this.net) return; const { pos: p, net: { idx }, boxes: b } = this, inv = this.inv ??= new T.Matrix4(), r = (this.ray ??= ray.ray.clone()).copy(ray.ray).applyMatrix4(inv.copy(this.mesh.matrixWorld).invert()), o = r.origin, d = r.direction, ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z, [A, B, C, hit] = this.tmp ??= [0, 1, 2, 3].map(() => new T.Vector3());
    for (let n = 0; n * 288 < idx.length; n++) {
      const j = n * 6, x0 = (b[j] - o.x) * ix, x1 = (b[j + 3] - o.x) * ix, y0 = (b[j + 1] - o.y) * iy, y1 = (b[j + 4] - o.y) * iy, z0 = (b[j + 2] - o.z) * iz, z1 = (b[j + 5] - o.z) * iz; if (max(min(x0, x1), min(y0, y1), min(z0, z1), 0) > min(max(x0, x1), max(y0, y1), max(z0, z1))) continue;
      for (let i = n * 288, end = min(idx.length, i + 288); i < end; i += 3) { A.fromArray(p, idx[i] * 3); B.fromArray(p, idx[i + 1] * 3); C.fromArray(p, idx[i + 2] * 3); if (!r.intersectTriangle(A, B, C, true, hit)) continue; const point = hit.clone().applyMatrix4(this.mesh.matrixWorld), distance = ray.ray.origin.distanceTo(point); if (distance < ray.near || distance > ray.far) continue; hits.push({ distance, point, object: this.mesh, face: { a: idx[i], b: idx[i + 1], c: idx[i + 2], normal: B.clone().sub(A).cross(C.clone().sub(A)).normalize() } }); }
    }
  }
  bound() { const { pos: p, net: { idx } } = this, n = Math.ceil(idx.length / 288); if (!this.boxes || this.boxes.length < n * 6) this.boxes = new Float32Array(n * 7); const b = this.boxes; for (let k = 0; k < n; k++) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = k * 288, e = min(idx.length, i + 288); i < e; i++) { const q = idx[i] * 3, x = p[q], y = p[q + 1], z = p[q + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } b.set([x0 - 1e-5, y0 - 1e-5, z0 - 1e-5, x1 + 1e-5, y1 + 1e-5, z1 + 1e-5], k * 6); } }
  sync() {
    const { it } = this; if (this.ver === it.ver && this.cut === it.cut) return false; const t0 = performance.now(); if (t0 < (this.next ?? 0)) return false; // 그물을 채우는 데 쓰는 시간이 전체의 4분의 1을 넘지 않게 한다
    if (this.cut !== it.cut) {
      this.net = this.plate ? skin(N, N, it.c) : skin(NU, NV, it.c, { wrap: it.wrap, layers: max(1, min(12, it.plies.length)) }); const n = max(3, this.net.A.length); this.cut = it.cut;
      if (!this.pos || this.pos.length < n * 3 || this.pos.length > n * 9) { this.room = floor(n * 1.25); const F = k => new Float32Array(this.room * k); this.pos = F(3); this.nor = F(3); this.col = F(3); this.hot = F(3); this.own = F(3); this.fin = F(4); this.geo.dispose(); for (const [k, a, s] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['hot', this.hot, 3], ['own', this.own, 3], ['fin', this.fin, 4]]) this.geo.setAttribute(k, new T.BufferAttribute(a, s).setUsage(T.DynamicDrawUsage)); }
      this.geo.setIndex(new T.BufferAttribute(this.net.idx, 1));
    }
    this.ver = it.ver; if (this.plate) this.fillPlate(); else this.fillWall(); this.normals(); for (const k of Object.keys(this.geo.attributes)) this.geo.attributes[k].needsUpdate = true; this.bound(); this.geo.boundingSphere = null; const t1 = performance.now(); this.next = t1 + max(this.it.wrap ? 45 : 0, min(170, (t1 - t0) * 4)); return true;
  }
  fillPlate() {
    const { it: p, net: { A, B, t, lay } } = this, { h, z, T: heat, ox, sh, g, dx, a } = p, C = [a.color[0] ** 1.15 * .84, a.color[1] ** 1.25 * .80, a.color[2] ** 1.3 * .74], { pos, col, hot, fin, own } = this;
    for (let v = 0; v < A.length; v++) {
      const m = A[v], n = B[v], q = t[v], w = 1 - q, L = lay[v], x = (floor(m / N) * w + floor(n / N) * q - MID) * dx, y = (m % N * w + n % N * q - MID) * dx, H = p.c[m] > 0 && p.c[n] > 0 ? h[m] * w + h[n] * q : max(h[m] * (p.c[m] > 0), h[n] * (p.c[n] > 0)), Z = z[m] * w + z[n] * q, i = v * 3, j = v * 4;
      pos[i] = x; pos[i + 1] = Z + H * (.5 - L); pos[i + 2] = y; own[i] = x; own[i + 1] = y; own[i + 2] = L * .1;
      const O = ox[m] * w + ox[n] * q, S = sh[m] * w + sh[n] * q, D = heat[m] * w + heat[n] * q, k = 1 - O * .86, e = glow(D);
      col[i] = C[0] * k + .035 * O; col[i + 1] = C[1] * k + .022 * O; col[i + 2] = C[2] * k + .017 * O; hot[i] = e[0]; hot[i + 1] = e[1]; hot[i + 2] = e[2];
      fin[j] = p.liquid && D > a.freeze ? .16 : clamp(.60 - S * .50 + O * .3, .09, .92); fin[j + 1] = g[m] * w + g[n] * q; fin[j + 2] = 1 - O * .45; fin[j + 3] = 0;
    }
  }
  fillWall() {
    const { it: w0, net: { A, B, t, lay } } = this, { r, v: Y, O, I, W, depth, oval, len } = w0, { pos, col, hot, fin, own } = this, tone = w0.wet * .35, cs = TABLE.cos, sn = TABLE.sin, plies = w0.plies.map((q, i) => ({ K: WOODS[q.wood], ca: cos(q.turn ?? 0), sa: sin(q.turn ?? 0), i })), maple = { K: WOODS.maple, ca: 1, sa: 0, i: -1 }, known = new Map(w0.plies.map((q, i) => [q, plies[i]])), plyOf = d => known.get(w0.plyAt(d)) ?? maple;
    const at = (n, L, out) => { const i = floor(n / NV), d = O[n], full = max(0, W - d - I[n]), rad = W - d - full * L; if (r) { const R = (r + rad) * (1 + oval * (2 * cs[i] * cs[i] - 1)); out[0] = cs[i] * R; out[1] = Y[n % NV] - depth / 2; out[2] = sn[i] * R; } else { out[0] = (i / (NU - 1) - .5) * len; out[1] = rad - W / 2; out[2] = Y[n % NV] - depth / 2; } out[3] = d + full * L; };
    const P = [0, 0, 0, 0], Q = [0, 0, 0, 0];
    for (let v = 0; v < A.length; v++) {
      const m = A[v], n = B[v], q = t[v], w = 1 - q, L = lay[v], i = v * 3, j = v * 4; at(w0.c[m] > 0 || m === n ? m : n, L, P); if (m !== n) { at(m, L, P); at(n, L, Q); }
      const deep = m === n ? P[3] : P[3] * w + Q[3] * q; for (let k = 0; k < 3; k++) pos[i + k] = m === n ? P[k] : P[k] * w + Q[k] * q;
      if (m !== n && r) { const R = hypot(pos[i], pos[i + 2]), want = hypot(P[0], P[2]) * w + hypot(Q[0], Q[2]) * q; if (R > 1e-6) { pos[i] *= want / R; pos[i + 2] *= want / R; } }
      const side = L > 0 && L < 1, ply = plyOf(L === 0 ? deep + 1e-6 : L === 1 ? deep - 1e-6 : deep), K = ply.K, node = q < .5 ? m : n, bare = side || L === 1, pa = bare ? 0 : w0.pa[node], bu = clamp(w0.bu[node]), k = (1 - bu * .88) * (1 - tone) * (side ? .86 : 1);
      col[i] = (K.color[0] * (1 - pa * .92) + w0.pr[node] * pa * .92) * k; col[i + 1] = (K.color[1] * (1 - pa * .92) + w0.pg[node] * pa * .92) * k; col[i + 2] = (K.color[2] * (1 - pa * .92) + w0.pb[node] * pa * .92) * k;
      const gl = bare ? 0 : w0.gl[node]; if (gl) { col[i] += (.86 - col[i]) * gl * .55; col[i + 1] += (.80 - col[i + 1]) * gl * .55; col[i + 2] += (.62 - col[i + 2]) * gl * .55; }
      const u = floor(m / NV) * w + floor(n / NV) * q, X = u * w0.du(), Z = Y[m % NV] * w + Y[n % NV] * q, { ca, sa } = ply; own[i] = X * ca + Z * sa; own[i + 1] = -X * sa + Z * ca + (side ? deep * .6 : 0); own[i + 2] = (ply.i + 1) * 3.7;
      fin[j] = clamp((bare ? .6 : w0.ro[node]) * (1 - gl * .7) - tone * .4, .06, .95); fin[j + 1] = K.fig * (1 - pa * .6); fin[j + 2] = 0; fin[j + 3] = clamp((bare ? 0 : w0.la[node]) + gl * .8 + w0.wet * .25); hot[i] = hot[i + 1] = hot[i + 2] = 0;
      if (bu > .95) hot[i] = (bu - .95) * 6;
    }
  }
  normals() {
    const { pos: p, nor: n, net: { idx, A } } = this; n.fill(0, 0, A.length * 3);
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; } }
    for (let i = 0; i < A.length * 3; i += 3) { const l = sqrt(n[i] ** 2 + n[i + 1] ** 2 + n[i + 2] ** 2) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  }
  dispose() { this.geo.dispose(); }
}
/** 판에 그은 펜 자국 */
export function inkOf(p) {
  const pts = []; for (const s of p.ink) for (let i = 0; i + 3 < s.p.length; i += 2) { const [ax, ay, bx, by] = [s.p[i], s.p[i + 1], s.p[i + 2], s.p[i + 3]], l = hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * .0011, ny = (bx - ax) / l * .0011, y = (x, z) => { const k = p.at(x, z); return k < 0 ? 0 : p.z[k] + p.h[k] / 2 + .0005; }, q = [[ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny]].map(([x, z]) => [x, y(x, z), z]); if (!p.solid(p.at(ax, ay)) || !p.solid(p.at(bx, by))) continue; pts.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); }
  if (!pts.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return new T.Mesh(g, inkMat ??= std([.012, .012, .014], 0, .5, { side: T.DoubleSide }));
}

// ── 재질 ──────────────────────────────────────────────
const memo = {}, once = (k, f) => memo[k] ??= f(); let tex = null;
const M = {
  iron: () => std([.075, .073, .072], .75, .55), cast: () => std([.055, .052, .050], .55, .78), brick: () => std([.30, .20, .14], 0, .95), clay: () => std([.20, .175, .15], 0, .9), soot: () => std([.028, .026, .025], 0, .95),
  brass: () => std([.70, .50, .22], 1, .26), handle: () => std([.36, .19, .085], 0, .45), pale: () => std([.62, .45, .28], 0, .5), tape: () => std([.02, .02, .022], 0, .7), red: () => std([.20, .045, .035], .1, .45), enamel: () => std([.115, .150, .140], .15, .42), wood: () => std([.40, .27, .15], 0, .6), hair: () => std([.42, .30, .17], 0, .9), grit: () => std([.42, .24, .12], 0, 1), cloth: () => std([.56, .52, .44], 0, 1), glassy: () => std([.5, .56, .6], .2, .08),
};
export const m3 = k => once(k, M[k] ?? (() => mat(k)));
function picture(name, x, y, ready) { const t = new T.TextureLoader().load(`room/${name}.webp`, ready); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 8; return t; }

// ── 방과 가구 ─────────────────────────────────────────
export const SPOT = { fire: [-1.70, -.20], mould: [-1.30, .16], tank: [-1.02, -.24], mill: [-.36, -.04], wheel: [.32, .04], form: [1.10, -.02], wheel2: [1.72, .06], tray: [1.75, -.36], rack: [1.30, .40] };
export function room(ready) {
  const g = new T.Group(); tex ??= { wood: picture('wood', 1, 1, ready), floor: picture('floor', 8, 1.6, ready), wall: picture('wall', 7.2, 1.6, ready) };
  const plank = once('plank', () => std([.62, .50, .40], 0, .55, { map: tex.wood })), board = once('board', () => std([.30, .25, .20], 0, .7, { map: tex.wood }));
  const add = (geo, m, x, y, z, rx = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; q.receiveShadow = true; g.add(q); return q; };
  add(new T.PlaneGeometry(14, 3), once('wall', () => std([.50, .47, .43], 0, .95, { map: tex.wall })), 0, .64, -.66); add(new T.PlaneGeometry(14, 3), once('floor', () => std([.42, .38, .35], 0, .7, { map: tex.floor })), 0, FLOOR, .8, -PI / 2);
  for (const s of [-1, 1]) add(new T.PlaneGeometry(4, 3), once('wall'), s * 3.6, .64, 1.3).rotation.y = -s * PI / 2;
  const k = new Kit(); for (const x of [-2.2, -.7, .7, 2.2]) for (const z of [-.44, .42]) k.box([x, FLOOR / 2 - .03, z], [.09, -FLOOR - .06, .09], board, .006); k.box([0, -.13, .47], [4.6, .13, .03], board); k.box([0, -.62, 0], [4.5, .03, .8], board); g.add(k.build());
  const top = new T.BoxGeometry(4.8, .07, 1.06), uv = top.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.4, uv.getY(i) * 1); add(top, plank, 0, -.035, 0).castShadow = true;
  const peg = new T.BoxGeometry(4.3, .46, .02), u2 = peg.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * 4, u2.getY(i)); add(peg, board, 0, .60, -.645);
  const rail = new Kit(); rail.box([0, .775, -.63], [4.3, .016, .03], m3('brass'), .003); rail.box([0, 0.004, -.09], [.001, .001, .001], m3('iron')); g.add(rail.build()); return g;
}
/** 가구: 화로, 거푸집, 물통, 롤러, 돌림판, 북통 틀 */
export function furnace() { const k = new Kit(); k.lathe([[.105, .02], [.105, .245], [.165, .245], [.172, .235], [.172, .01], [.165, 0]].reverse(), m3('brick'), 40); k.lathe([[.176, .05], [.178, .05], [.178, .075], [.176, .075]], m3('iron'), 40); k.lathe([[.176, .18], [.178, .18], [.178, .205], [.176, .205]], m3('iron'), 40); k.lathe([[0, .022], [.105, .022]], m3('soot'), 30); k.lathe([[.052, .02], [.052, .12], [0, .12]], m3('brick'), 30); k.tube([.17, .06, .05], [.30, .06, .09], .018, m3('iron')); k.tube([.30, .06, .09], [.30, 0, .09], .018, m3('iron')); return k.build(); }
export function mould(r, floor_, tall) { const k = new Kit(); k.lathe([[0, floor_], [r, floor_], [r + .006, tall], [r + .02, tall], [r + .024, 0], [0, 0]].reverse(), m3('cast'), 56); for (const s of [-1, 1]) k.box([s * (r + .035), tall * .6, 0], [.04, .012, .05], m3('cast')); return k.build(); }
export function tank(w, d, tall, wooden) { const k = new Kit(), m = m3(wooden ? 'handle' : 'iron'), t = .014; k.box([0, .008, 0], [w, .016, d], m); for (const s of [-1, 1]) { k.box([s * (w / 2 - t / 2), tall / 2, 0], [t, tall, d], m); k.box([0, tall / 2, s * (d / 2 - t / 2)], [w, tall, t], m); } const g = k.build(), s = new T.Mesh(new T.PlaneGeometry(w - 2 * t, d - 2 * t, 24, 16), new T.MeshPhysicalMaterial({ color: new T.Color(.10, .16, .17), roughness: .05, metalness: 0, transparent: true, opacity: .72 })); s.rotation.x = -PI / 2; s.position.y = tall * .8; s.receiveShadow = true; g.add(s); g.water = s; return g; }
export function mill() {
  const g = new T.Group(), k = new Kit(); for (const s of [-1, 1]) { k.box([0, .15, s * .285], [.13, .30, .05], m3('enamel'), .008); k.box([0, .012, s * .285], [.24, .024, .07], m3('enamel')); } k.box([0, .30, 0], [.10, .035, .62], m3('enamel'), .006); k.box([-.13, .088, 0], [.12, .008, .46], m3('iron')); k.box([.13, .088, 0], [.12, .008, .46], m3('iron')); for (const s of [-1, 1]) for (const z of [-.2, .2]) k.tube([s * .13, 0, z], [s * .13, .085, z], .010, m3('iron')); g.add(k.build());
  g.rolls = [0, 1].map(i => { const q = new Kit(); q.tube([0, 0, -.25], [0, 0, .25], .048, m3('steel'), .048, 40); q.tube([0, 0, -.30], [0, 0, .33], .016, m3('iron')); if (i) { q.tube([0, 0, .33], [0, 0, .345], .07, m3('iron'), .07, 30); q.tube([.05, 0, .345], [.05, 0, .39], .008, m3('brass')); } const m = q.build(); g.add(m); return m; }); g.set = gap => { g.rolls[0].position.y = .095 - .048; g.rolls[1].position.y = .095 + gap + .048; }; g.set(.006); return g;
}
export function wheel(wooden) { const g = new T.Group(), k = new Kit(); k.lathe([[0, 0], [.15, 0], [.15, .018], [.055, .032], [.045, .07], [0, .07]], m3('cast'), 48); g.add(k.build()); const q = new Kit(); q.lathe([[0, .072], [.115, .072], [.118, .076], [.118, .088], [.112, .092], [0, .092]], m3(wooden ? 'handle' : 'steel'), 56); q.lathe([[0, .092], [.005, .092], [.0045, .118], [0, .121]], m3('brass'), 20); for (let i = 0; i < 3; i++) q.box([cos(i * TAU / 3) * .088, .0935, sin(i * TAU / 3) * .088], [.02, .003, .012], m3('brass'), .001); g.table = q.build(); g.add(g.table); return g; }
export function form() { const g = new T.Group(); g.set = (r, tall) => { g.clear(); const k = new Kit(); k.lathe([[0, .012], [r - .012, .012], [r - .0012, .016], [r - .0012, tall + .012], [r - .012, tall + .018], [r - .03, tall + .018], [r - .03, .05], [0, .05]], m3('wood'), 72); k.lathe([[0, 0], [r + .05, 0], [r + .05, .010], [r + .046, .013], [0, .013]], m3('cast'), 60); for (let i = 0; i < 6; i++) k.tube([0, tall * .7, 0], [cos(i * PI / 3) * (r - .02), tall * .7, sin(i * PI / 3) * (r - .02)], .007, m3('iron')); k.tube([0, .02, 0], [0, tall * .8, 0], .02, m3('iron')); g.add(k.build()); }; return g; }
/** 손잡이: 위아래로 끌어 세기를 정한다 */
export function lever(kind) { const g = new T.Group(), k = new Kit(); k.box([0, .02, 0], [.07, .04, .05], m3('cast'), .006); g.add(k.build()); const q = new Kit(); q.tube([0, 0, 0], [0, .11, 0], .006, m3('iron')); q.ball([0, .122, 0], .019, m3(kind === 'fire' ? 'red' : 'tape')); g.arm = q.build(); g.arm.position.y = .035; g.add(g.arm); g.set = v => { g.arm.rotation.x = .95 - v * 1.9; }; g.set(0); return g; }
export function pot() { const k = new Kit(); k.lathe([[0, .012], [.048, .012], [.064, .03], [.070, .135], [.078, .135], [.080, .128], [.073, .02], [.056, 0], [0, 0]].reverse(), m3('clay'), 44); k.box([.083, .13, 0], [.022, .008, .022], m3('clay'), .003); const g = k.build(), f = new T.Mesh(new T.CircleGeometry(1, 40), std([.75, .52, .26], .9, .18)); f.rotation.x = -PI / 2; f.visible = false; g.add(f); g.liquid = f; return g; }
export function bar(mix, size) { const [w, h, d] = size, key = Object.keys(mix)[0], C = { cu: [.80, .36, .21], sn: [.74, .75, .77], zn: [.66, .70, .75], ag: [.90, .89, .86] }[key], c = mix.zn && mix.cu ? [.74, .52, .21] : C, m = std(c, 1, .32), g = new T.BoxGeometry(w, h, d, 1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * .84); p.setZ(i, p.getZ(i) * .78); } g.computeVertexNormals(); const round = size.coin ? new T.CylinderGeometry(w / 2, w / 2, h, 26) : g, q = new T.Mesh(round, m); q.castShadow = q.receiveShadow = true; const o = new T.Group(); o.add(q); o.own = m; return o; }
export function hoopHead(r, pull = null) { // 헤드와 후프와 나사 여덟 개
  const k = new Kit(), n = 8; k.lathe([[0, .0028], [r * .94, .0022], [r + .002, -.004], [r + .004, -.012]].reverse(), mat('coated'), 72); k.lathe([[r + .0035, -.016], [r + .013, -.0165], [r + .0135, -.013], [r + .0065, -.011], [r + .006, .010], [r + .0125, .016], [r + .012, .0195], [r + .005, .0175], [r + .0035, -.016]], m3('chrome'), 72);
  for (let i = 0; i < n; i++) { const a = i / n * TAU, up = pull ? (1 - clamp(pull[i] / 3600)) * .012 : .012; k.tube([cos(a) * (r + .011), -.05, sin(a) * (r + .011)], [cos(a) * (r + .011), .010 + up, sin(a) * (r + .011)], .0028, mat('rod'), .0028, 8); k.box([cos(a) * (r + .011), .015 + up, sin(a) * (r + .011)], [.0075, .009, .0075], m3('chrome'), .001); } return k.build();
}
export function lugsOf(r, depth) { const k = new Kit(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.at(new T.Matrix4().makeRotationY(-a), () => k.box([r + .006, 0, 0], [.013, min(.05, depth * .4), .017], m3('chrome'), .004)); } return k.build(); }

/** 말아 세워 둔 무늬목 한 장 */
export function roll(wood, turn, r = .029, tall = .166) {
  const n = 40, K = WOODS[wood], pos = [], col = [], hot = [], own = [], fin = [], idx = [], seed = 3.7 * (1 + Object.keys(WOODS).indexOf(wood)); // 살짝 겹쳐 말린 소용돌이
  for (let i = 0; i <= n; i++) for (const [q, side] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = i / n * TAU * 1.35, R = r - side * .0012 - a * .0009, x = a * .15; pos.push(cos(a) * R, q * tall, sin(a) * R); col.push(...K.color.map(c => c * (side ? .62 : 1))); hot.push(0, 0, 0); own.push(turn ? q * tall : x, turn ? x : q * tall, seed); fin.push(.6, K.fig, 0, 0); }
  for (let i = 0; i < n; i++) { const o = i * 4, p = o + 4; idx.push(o, o + 1, p + 1, o, p + 1, p, o + 2, p + 3, o + 3, o + 2, p + 2, p + 3, o + 1, o + 3, p + 3, o + 1, p + 3, p + 1); }
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['color', col, 3], ['hot', hot, 3], ['own', own, 3], ['fin', fin, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, surfaces()[1]); m.castShadow = m.receiveShadow = true; return m;
}
/** 화로에서 올라오는 불꽃: 도가니와 벽돌 사이의 고리 */
export function flame() {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, power: { value: 0 } }, vertexShader: 'varying vec3 p; varying vec2 q; uniform float power; void main() { q = uv; vec3 w = position; w.y *= .55 + power * .9; w.xz *= 1. - uv.y * .30; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( w, 1. ); }',
    fragmentShader: `varying vec3 p; varying vec2 q; uniform float time, power;
      float h3( vec3 a ) { a = fract( a * .3183099 + .1 ); a *= 17.; return fract( a.x * a.y * a.z * ( a.x + a.y + a.z ) ); }
      float ns( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
      void main() { vec3 s = vec3( p.x * 38., p.y * 13. - time * 3.4, p.z * 38. ); float n = ns( s ) * .62 + ns( s * 2.3 + 7. ) * .38, a = smoothstep( q.y * .85, q.y * .85 + .30, n ) * pow( 1. - q.y, .6 ) * smoothstep( 0., .10, q.y );
        vec3 c = mix( vec3( .95, .30, .05 ), vec3( 1., .66, .26 ), a * ( 1. - q.y ) ); c = mix( vec3( .10, .20, .75 ), c, smoothstep( .02, .28, q.y + n * .1 ) ); gl_FragColor = vec4( c * a * ( .16 + power * .20 ), a );
        #include <colorspace_fragment>
      }` });
  const g = new T.Group(); for (const r of [.090, .099]) { const c = new T.CylinderGeometry(r, r, .20, 56, 10, true); c.translate(0, .10, 0); const q = new T.Mesh(c, m); q.renderOrder = 4; g.add(q); } g.position.y = .19; g.set = (time, power) => { m.uniforms.time.value = time; m.uniforms.power.value = power; g.visible = power > .02; }; g.set(0, 0); g.dispose = () => m.dispose(); return g;
}

// ── 도구: 끝(일하는 곳)이 원점, 손잡이가 +y ───────────
const grip = (k, a, b, m = 'handle', r = .012) => k.tube([0, a, 0], [0, b, 0], r * .8, m3(m), r, 16);
const TOOL = {
  hammer: k => { k.tube([0, 0, 0], [0, .035, 0], .015, m3('steel'), .013, 24); k.tube([0, .03, 0], [0, .075, 0], .011, m3('iron'), .014, 20); k.tube([0, .05, -.01], [0, .05, .27], .0085, m3('handle'), .012); },
  punch: k => { k.lathe([[0, 0], [.02, .001], [.036, .007], [.047, .016], [.055, .03], [.055, .05], [.02, .056], [.02, .12], [0, .12]], m3('iron'), 40); grip(k, .12, .24, 'steel', .013); },
  shears: k => { for (const s of [-1, 1]) { k.box([s * .004, .05, 0], [.004, .11, .016], m3('steel'), .001); k.tube([s * .006, .10, 0], [s * .035, .27, 0], .006, m3('red'), .009); } k.tube([-.009, .095, 0], [.009, .095, 0], .009, m3('iron')); },
  drill: k => { k.tube([0, 0, 0], [0, .06, 0], .0008, m3('steel'), .0045, 10); k.tube([0, .06, 0], [0, .095, 0], .012, m3('iron')); k.tube([0, .095, 0], [0, .20, 0], .024, m3('red'), .026, 24); k.box([0, .165, .06], [.03, .035, .11], m3('tape'), .01); },
  torch: k => { k.tube([0, .015, 0], [0, .08, 0], .012, m3('brass'), .010); k.tube([0, .08, 0], [0, .13, .03], .007, m3('brass')); k.tube([0, .13, .03], [0, .30, .03], .024, m3('red'), .024, 24); },
  bit: k => { k.box([0, .07, 0], [.012, .13, .009], m3('steel'), .001); k.lathe([[0, 0], [.004, .004], [.006, .012], [0, .014]], m3('steel'), 8); grip(k, .13, .29, 'handle', .014); },
  cloth: k => { k.box([0, .014, 0], [.075, .028, .06], m3('cloth'), .012); k.box([.004, .03, .003], [.055, .014, .045], m3('cloth'), .007); },
  acid: k => { k.box([0, .02, 0], [.028, .04, .010], m3('hair'), .004); k.box([0, .05, 0], [.032, .025, .013], m3('brass'), .002); grip(k, .06, .20, 'tape', .008); },
  pen: k => { k.tube([0, 0, 0], [0, .012, 0], .0015, m3('tape'), .004); k.tube([0, .012, 0], [0, .13, 0], .0065, m3('tape'), .0065); },
  stick: k => { k.lathe([[0, 0], [.004, .003], [.0055, .009], [.0042, .015], [.0036, .018], [.0072, .10], [.0072, .39], [.004, .400], [0, .401]], m3('pale'), 20); },
  glue: k => { k.box([0, .02, 0], [.05, .042, .010], m3('hair'), .004); k.box([0, .053, 0], [.054, .028, .014], m3('chrome'), .002); grip(k, .065, .21, 'pale', .010); },
  saw: k => { k.box([0, .025, .10], [.0016, .05, .30], m3('steel'), .0005); k.box([0, .055, .10], [.006, .010, .30], m3('brass'), .001); k.box([0, .035, .29], [.02, .09, .05], m3('handle'), .008); },
  gouge: k => { k.box([0, .05, 0], [.015, .10, .004], m3('steel'), .001); k.tube([0, .10, 0], [0, .115, 0], .010, m3('brass')); grip(k, .115, .24, 'handle', .016); },
  router: k => { k.lathe([[0, 0], [.004, 0], [.013, .012], [.013, .018], [.004, .02], [.004, .04], [0, .04]], m3('steel'), 24); k.lathe([[.012, .032], [.055, .032], [.055, .04], [.034, .045], [.034, .13], [.02, .145], [0, .145]], m3('tape'), 32); for (const s of [-1, 1]) k.ball([s * .055, .07, 0], .017, m3('handle')); },
  sand: k => { k.box([0, .002, 0], [.085, .004, .05], m3('grit'), .001); k.box([0, .02, 0], [.080, .032, .046], m3('pale'), .006); },
  paint: k => { k.lathe([[0, 0], [.006, .012], [.009, .03], [.007, .038], [0, .038]], m3('hair'), 18); k.tube([0, .036, 0], [0, .058, 0], .008, m3('chrome'), .0065); grip(k, .058, .23, 'red', .007); },
  lacquer: k => { k.box([0, .02, 0], [.045, .04, .012], m3('hair'), .005); k.box([0, .05, 0], [.047, .022, .014], m3('brass'), .002); grip(k, .06, .20, 'handle', .010); },
  key: k => { k.tube([0, 0, 0], [0, .035, 0], .0065, m3('chrome'), .006); k.tube([-.03, .04, 0], [.03, .04, 0], .0055, m3('chrome'), .0055); k.ball([-.03, .04, 0], .008, m3('chrome')); k.ball([.03, .04, 0], .008, m3('chrome')); },
};
export const tool = id => { const k = new Kit(); TOOL[id](k); const g = k.build(); g.box = new T.Box3().setFromObject(g); return g; };

// ── 불꽃, 김, 연기, 불티, 톱밥 ────────────────────────
/** 많은 알갱이를 한 번에 그린다. kind: 0 불, 1 김과 연기, 2 불티, 3 부스러기 */
export class Dust {
  constructor(n = 700) {
    this.n = n; this.k = 0; this.live = 0; const F = s => new Float32Array(n * s); this.p = F(3); this.v = F(3); this.c = F(4); this.s = F(1); this.a = new Float32Array(n).fill(9); this.life = F(1).fill(1); this.kind = new Uint8Array(n); this.base = F(4); this.size = F(1);
    const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('tint', new T.BufferAttribute(this.c, 4)); g.setAttribute('size', new T.BufferAttribute(this.s, 1));
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.NormalBlending, premultipliedAlpha: true, uniforms: { px: { value: 900 } }, vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 c; uniform float px; void main() { c = tint; vec4 q = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * q; gl_PointSize = size * px / - q.z; }', fragmentShader: 'varying vec4 c; void main() { float d = length( gl_PointCoord - .5 ) * 2.; float a = smoothstep( 1., .0, d ); if ( c.a > 1.5 ) { if ( d > .8 ) discard; gl_FragColor = vec4( c.rgb, 1. ); } else gl_FragColor = c.a > .001 ? vec4( c.rgb / c.a, 1. ) : vec4( c.rgb * a, 0. ); \n#include <colorspace_fragment>\nif ( c.a > .001 && c.a < 1.5 ) gl_FragColor *= c.a * a;\n}' });
    this.mesh = new T.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** tint의 네 번째 값: 0 빛을 더한다, 0~1 가린다, 2 알갱이 */
  add(x, y, z, vx, vy, vz, size, life, tint, kind) { const i = this.k; this.k = (i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.base.set(tint, i * 4); this.size[i] = size; this.life[i] = life; this.a[i] = 0; this.kind[i] = kind; }
  step(dt, ground) {
    let live = 0; for (let i = 0; i < this.n; i++) {
      const j = i * 3, q = i * 4; if (this.a[i] >= this.life[i]) { this.s[i] = 0; continue; } live++; this.a[i] += dt; const t = min(1, this.a[i] / this.life[i]), k = this.kind[i], drag = k === 1 ? 1.6 : k === 0 ? 1 : .6, d = Math.exp(-drag * dt); this.v[j] *= d; this.v[j + 1] = this.v[j + 1] * d + (k >= 2 ? -9.8 : k === 0 ? 1.2 : .25) * dt; this.v[j + 2] *= d; for (let n = 0; n < 3; n++) this.p[j + n] += this.v[j + n] * dt;
      if (k >= 2) { const g = ground(this.p[j], this.p[j + 2]); if (this.p[j + 1] < g + .002) { this.p[j + 1] = g + .002; this.v[j + 1] *= -.25; this.v[j] *= .5; this.v[j + 2] *= .5; } }
      const f = k === 0 ? (1 - t) ** 1.2 : k === 1 ? sin(PI * min(1, t * 1.02)) * .8 : k === 2 ? 1 - t : 1; this.s[i] = this.size[i] * (k === 1 ? 1 + t * 2.4 : k === 0 ? 1 - t * .5 : t > .85 && k === 3 ? (1 - t) / .15 : 1); this.c[q] = this.base[q] * f; this.c[q + 1] = this.base[q + 1] * (k === 2 ? f * f : f); this.c[q + 2] = this.base[q + 2] * f; this.c[q + 3] = this.base[q + 3] > 1 ? 2 : this.base[q + 3] * f;
    }
    for (const k of ['position', 'tint', 'size']) this.geo.attributes[k].needsUpdate = true; this.live = live; this.mesh.visible = live > 0; return live;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

