// 악기를 3D로 만든다. 단위는 미터, 위쪽이 +y, 드러머 쪽이 +z. 북은 치는 면의 가운데가, 심벌은 구멍이 원점이다.
// 규격(지름, 깊이, 러그 수)은 실제 모델과 같다. 인쇄된 글자와 닳은 자국은 prints.js가 그린다.
import * as T from '../lib/three.js';
import { SHAPES } from './shapes.js';
import { product } from './gear.js';
import { headSkin, cymbalInk, badge, frontInk, stickInk, holeMask, STICK_INK, SPREAD } from './prints.js';

const IN = .0254, { PI, sin, cos, hypot } = Math;
const rgb = c => new T.Color().setRGB(...c); // 색은 선형 값으로 적혀 있다
const std = (color, metalness, roughness, more) => new T.MeshStandardMaterial({ color: rgb(color), metalness, roughness, ...more });
const memo = {};
const once = (key, make) => (memo[key] ??= make());
const MAT = {
  chrome: () => std([.78, .79, .82], 1, .1), black: () => std([.02, .02, .023], .6, .26), dark: () => std([.30, .30, .31], 1, .22), rubber: () => std([.015, .015, .016], 0, .85),
  steel: () => std([.16, .16, .17], .9, .35), felt: () => std([.55, .53, .48], 0, .95), rod: () => std([.70, .71, .74], 1, .16),
  inside: () => std([.50, .30, .14], 0, .6, { side: T.DoubleSide }), foam: () => std([.05, .05, .055], 0, .95), collar: () => std([.26, .26, .27], 0, .6), ringDark: () => std([.17, .17, .18], 0, .8),
  coated: () => std([.86, .86, .845], 0, .62, { side: T.DoubleSide }), white: () => std([.84, .84, .83], 0, .32, { side: T.DoubleSide }), blackfilm: () => std([.014, .014, .016], 0, .25, { side: T.DoubleSide }),
  alu: () => std([.62, .63, .65], 1, .34), brim: () => std([.2, .16, .1], 1, .36),
  clear: () => new T.MeshPhysicalMaterial({ color: rgb([.9, .93, .96]), roughness: .06, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false }),
  seat: () => std([.018, .018, .02], 0, .6),
};
export const mat = name => once(name, MAT[name]);

// ── 무늬 ──────────────────────────────────────────────
function noise(seed) { // 이어 붙여도 표가 나지 않는 부드러운 무작위 무늬
  const N = 64, g = new Float32Array(N * N);
  let x = seed * 7919 + 1;
  for (let i = 0; i < g.length; i++) { x = (x * 48271) % 2147483647; g[i] = x / 2147483647; }
  const plans = []; // 자리마다 다시 셈하지 않게 겹치는 무늬의 크기를 적어 둔다: [가로, 세로, 되풀이, 세기]
  const plan = (fx, fy, oct) => { const p = new Float64Array(oct * 4); let amp = .5, all = 0; for (let o = 0; o < oct; o++) { const k = 2 ** o, m = Math.min(N, Math.max(1, Math.round(Math.max(fx, fy) * k))); p[o * 4] = Math.min(m, fx * k); p[o * 4 + 1] = Math.min(m, fy * k); p[o * 4 + 2] = Math.min(N, Math.round(fx * k)) || 1; p[o * 4 + 3] = amp; all += amp; amp *= .55; } for (let o = 0; o < oct; o++) p[o * 4 + 3] /= all; return p; };
  return (u, v, fx, fy, oct = 4) => {
    const p = (plans[(fx * 64 + fy) * 8 + oct] ??= plan(fx, fy, oct));
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) {
      const x = u * p[i], y = v * p[i + 1], m = p[i + 2], x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      let i0 = x0 % m, j0 = y0 % m; if (i0 < 0) i0 += m; if (j0 < 0) j0 += m;
      const i1 = i0 + 1 === m ? 0 : i0 + 1, r0 = j0 * N, r1 = (j0 + 1 === m ? 0 : j0 + 1) * N, top = g[r0 + i0] + (g[r0 + i1] - g[r0 + i0]) * s, low = g[r1 + i0] + (g[r1 + i1] - g[r1 + i0]) * s;
      sum += (top + (low - top) * t) * p[i + 3];
    }
    return sum;
  };
}
const ENC = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); }), gamma = v => ENC[(Math.max(0, v) * 4096) | 0];
function paint(w, h, pixel, raw = false) { // raw: 색이 아니라 값
  const enc = raw ? v => 255 * v : gamma;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d'), im = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const at = y * w + x, p = pixel(x / w, y / h, at), i = at * 4; im.data[i] = enc(Math.min(1, p[0])); im.data[i + 1] = enc(Math.min(1, p[1])); im.data[i + 2] = enc(Math.min(1, p[2])); im.data[i + 3] = 255; }
  ctx.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = raw ? '' : T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}
/** 인쇄: 투명한 바탕에 글자만 있는 그림을 겉면에 덧붙인다 */
function print(key, make, more) {
  return once(`print:${key}`, () => { const map = new T.CanvasTexture(make()); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: .5, side: T.DoubleSide, ...more }); });
}
/** 색만 다른 재질끼리 나눠 쓰는 무늬. 한 번만 셈한다. */
const field = (key, w, h, value) => once(`field:${key}`, () => { const a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = value(x / w, y / h); return a; });
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const ramp3 = ([a, b, c], v, lo = .34, hi = .66) => (v < lo ? a : v < .5 ? mix(a, b, (v - lo) / (.5 - lo)) : v < hi ? mix(b, c, (v - .5) / (hi - .5)) : c);

/** 통의 마감. f = [종류, 값…] */
function finish(f) {
  return once(`f:${JSON.stringify(f)}`, () => {
    const [kind, ...v] = f, n = noise(3), gloss = (map, more) => new T.MeshPhysicalMaterial({ map, roughness: .3, clearcoat: 1, clearcoatRoughness: .05, ...more });
    if (kind === 'solid') return new T.MeshPhysicalMaterial({ color: rgb(v[0]), metalness: v[1] ?? 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 });
    if (kind === 'metal') {
      if (!v[2]) return std(v[0], 1, Math.max(.08, v[1]));
      const g = noise(19), W = 768, H = 128, h = Float32Array.from({ length: W * H }, (_, i) => g((i % W) / W, Math.floor(i / W) / H, 52, 8, 1)), at = (x, y) => h[((y + H) % H) * W + (x + W) % W]; // 망치 자국: 높이의 기울기를 빛의 방향으로
      const normalMap = paint(W, H, (x, y) => { const i = Math.round(x * W), j = Math.round(y * H), a = (at(i - 1, j) - at(i + 1, j)) * v[2] * 5, b = (at(i, j - 1) - at(i, j + 1)) * v[2] * 5, n = hypot(a, b, 1); return [a / n / 2 + .5, .5 - b / n / 2, 1 / n / 2 + .5]; }, true);
      return std(v[0], 1, v[1], { normalMap });
    }
    if (kind === 'acrylic') return new T.MeshPhysicalMaterial({ color: rgb(v[0]), roughness: .05, transparent: true, opacity: v[0][1] > .5 ? .2 : .52, side: T.DoubleSide, depthWrite: false });
    if (kind === 'strata') { const flow = field('strata', 1024, 192, (x, y) => { const w = n(x, y, 5, 3, 3); return n(x + w * .02, y + w * .16, 6, 26, 4) * .72 + n(x, y, 3, 9, 2) * .28; }); return gloss(paint(1024, 192, (x, y, i) => ramp3(v, flow[i], .36, .66))); } // 어둡고 밝은 줄이 통을 따라 가로로 흐른다
    if (kind === 'pearl') { const swirl = field('pearl', 512, 128, (x, y) => { const w = n(x, y, 8, 2, 3) * 2.2; return n(x + w * .08, y + w * .3, 14, 4, 4); }); return gloss(paint(512, 128, (x, y, i) => ramp3(v, swirl[i], .3, .7)), { roughness: .22, metalness: .15 }); }
    if (kind === 'sparkle') { let q = 5; return gloss(paint(512, 160, () => { q = (q * 48271) % 2147483647; const r = q / 2147483647; return r > .965 ? v[2] : r > .6 ? v[1] : v[0]; }), { metalness: .4 }); }
    const burl = kind === 'burl', wood = field(burl ? 'burl' : 'wood', 1024, 160, (x, y) => { const w = n(x, y, burl ? 6 : 3, 2, 3); return burl ? n(x + w * .16, y + w * .5, 12, 4, 5) : .5 + (n(x + w * .012, y, 60, 3, 4) - .5) * 1.5; }), grain = (x, y, i) => ramp3(v, wood[i], .28, .72); // 결은 통의 위아래로 흐른다
    const map = paint(1024, 160, kind === 'burst' ? (x, y, i) => mix(grain(x, y, i), v[3], Math.min(1, Math.max(0, (Math.abs(y - .5) - .2) / .26))) : grain);
    return kind === 'satin' || burl ? new T.MeshStandardMaterial({ map, roughness: .46 }) : gloss(map);
  });
}

const TONES = { trad: [[.55, .36, .13], [.76, .53, .22], [.90, .70, .36], .24, 1], brilliant: [[.74, .50, .20], [.88, .63, .29], [.97, .79, .44], .1, .35], brass: [[.62, .43, .11], [.83, .61, .20], [.95, .77, .34], .2, .8], dry: [[.12, .066, .027], [.25, .15, .065], [.42, .27, .12], .5, .25], dark: [[.066, .038, .019], [.14, .086, .044], [.25, .165, .09], .36, .3], olddark: [[.40, .24, .08], [.60, .39, .15], [.78, .55, .24], .28, .8], sand: [[.36, .23, .10], [.52, .36, .17], [.66, .48, .25], .46, .2] };
/** 심벌: 동그란 홈은 세로줄 무늬, 망치 자국은 울퉁불퉁한 빛으로. raw는 깎지 않은 벨, holes는 뚫린 구멍 */
function bronze({ finish: kind, hammer = .1, rawbell: raw, holes, bell = .21 }) {
  return once(`c:${kind}:${hammer}:${raw ?? ''}:${JSON.stringify(holes ?? '')}`, () => {
    const [a, b, c, rough, groove] = TONES[kind], n = noise(11), lines = new Float32Array(256);
    let q = 77;
    for (let i = 0; i < 256; i++) { q = (q * 48271) % 2147483647; lines[i] = q / 2147483647; }
    const dents = field('dents', 512, 256, (x, y) => n(x, y, 26, 9, 2) - .5), cloud = field('cloud', 512, 256, (x, y) => (n(x, y, 4, 3, 3) - .5) * .55), spots = i => dents[i] * hammer * 2.2;
    const map = paint(512, 256, (x, y, i) => { if (raw && 1 - y < bell * 1.04) return ramp3(TONES.dry, .5 + (n(x, y, 9, 5, 3) - .5) * 1.1, .2, .8); const l = (lines[Math.floor(y * 255)] - .5) * groove * .55; return ramp3([a, b, c], Math.min(1, Math.max(0, .5 + l + cloud[i] + spots(i) * .7)), .2, .8); });
    const bump = paint(512, 256, (x, y, i) => { const v = Math.min(1, Math.max(0, .5 + (lines[Math.floor(y * 255)] - .5) * groove * .5 + spots(i) * 1.6)); return [v, v, v]; });
    bump.colorSpace = '';
    const alphaMap = holes && new T.CanvasTexture(holeMask(holes));
    return new T.MeshPhysicalMaterial({ map, ...(alphaMap && { alphaMap, alphaTest: .5 }), bumpMap: bump, bumpScale: .5, metalness: 1, roughness: rough, anisotropy: kind === 'dry' ? .25 : .72, anisotropyRotation: 0, side: T.DoubleSide });
  });
}

// ── 도형 모으기: 재질마다 하나로 합쳐 빨리 그린다 ─────
export class Kit {
  parts = new Map(); m = new T.Matrix4();
  add(geo, material, local) {
    if (local) geo.applyMatrix4(local);
    geo.applyMatrix4(this.m);
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i)); // 꼭짓점을 나눠 써야 메모리와 그리는 일이 준다
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(geo);
    return this;
  }
  at(matrix, run) { const old = this.m; this.m = old.clone().multiply(matrix); run(); this.m = old; }
  lathe(profile, material, seg = 96) { return this.add(new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(Math.max(r, .00001), y)), seg), material); }
  tube(p, q, r, material, r2 = r, seg = 14) {
    const a = new T.Vector3(...p), b = new T.Vector3(...q), d = b.clone().sub(a), len = d.length();
    if (len < 1e-5) return this;
    const g = new T.CylinderGeometry(r2, r, len, seg);
    return this.add(g, material, new T.Matrix4().compose(a.add(b).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)));
  }
  box(c, size, material, bevel = .003) { return this.add(new T.RoundedBoxGeometry(...size, 2, Math.min(bevel, ...size.map(v => v * .49))), material, new T.Matrix4().makeTranslation(...c)); }
  /** 네모난 조각을 겉면에 붙인다. at(u, v)는 그림의 왼쪽 위에서 잰 0–1 자리가 놓일 곳 */
  patch(at, material, nx = 12, ny = 6) {
    const g = new T.PlaneGeometry(1, 1, nx, ny), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...at(pos.getX(i) + .5, .5 - pos.getY(i)));
    g.computeVertexNormals(); return this.add(g, material);
  }
  ball(c, r, material) { return this.add(new T.SphereGeometry(r, 16, 12), material, new T.Matrix4().makeTranslation(...c)); }
  build() {
    const g = new T.Group();
    for (const [material, list] of this.parts) {
      const mesh = new T.Mesh(list.length > 1 ? T.mergeGeometries(list) : list[0], material);
      mesh.castShadow = !material.transparent; mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }
}
const spin = a => new T.Matrix4().makeRotationY(a);

// ── 헤드 ──────────────────────────────────────────────
/** 헤드 한 장의 겉면. 인쇄와 닳은 자국까지 한 그림이고, 투명한 헤드는 그림의 투명도가 곧 필름이다. */
function skinOf(p, brand, wear, r) {
  const kick = r > .22, clear = p.film === 'clear';
  return once(`skin:${JSON.stringify(p)}:${wear}:${kick}`, () => {
    const map = new T.CanvasTexture(headSkin(p, brand, wear, { kick, size: p.print || wear ? 1024 : 256 })); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return clear ? new T.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, roughness: .08 + wear * .3, side: T.DoubleSide }) : std([1, 1, 1], 0, .62, { map, side: T.DoubleSide, ...(wear >= 1 && { alphaTest: .5 }) });
  });
}
/** 헤드를 끼운다. 원판의 무늬는 위에서 곧게 내려다본 자리에 맞춘다. */
function film(k, r, p, brand, wear = 0, top = .0032) {
  const dent = wear > .5 ? (wear - .5) * .004 : 0, pts = [[0, top - dent], [r * .12, top - dent * .8], [r * .3, top - .0001 - dent * .25], [r * .5, top - .0002], [r * .93, top - .001], [r * .985, top - .0027], [r + .002, -.006], [r + .003, -.014]]; // 많이 친 헤드는 가운데가 살짝 꺼진다
  const g = new T.LatheGeometry(pts.map(([a, y]) => new T.Vector2(Math.max(a, .00001), y)), 96), pos = g.attributes.position, uv = g.attributes.uv, R = 2 * r * SPREAD;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / R, .5 - pos.getZ(i) / R);
  k.add(g, skinOf(p, brand, wear, r));
  if (p.foam) { k.lathe([[r * .955, top], [r * .953, top + .007], [r * .947, top + .008], [r * .862, top + .008], [r * .857, top + .007], [r * .855, top]], mat('foam')); k.lathe([[r * .856, top + .0012], [r * .825, top + .0006]], mat('collar')); }
}
const FACTORY = { film: 'coated' }; // 북에 원래 끼워져 오는 헤드

// ── 북 ────────────────────────────────────────────────
function lugs(k, r, d, p, m, hoop) {
  const ro = r + (hoop === 'claw' ? .022 : hoop === 'cast' ? .0125 : .0115), ll = Math.min(.055, d * .32), style = p.lug ?? 'box';
  for (let i = 0; i < p.lugs; i++) k.at(spin(PI / p.lugs + 2 * PI * i / p.lugs), () => {
    for (const [s, y0] of [[1, 0], [-1, -d]]) {
      const yc = y0 - s * (ll * .5 + .035);
      if (style === 'tube') { if (s > 0) { k.tube([ro, -.03, 0], [ro, -d + .03, 0], .0048, m); for (const q of d > .1 ? [-1, 1] : [0]) k.box([r + .005, -d / 2 + q * d * .2, 0], [.012, .010, .010], m); } }
      else if (style === 'full') { if (s > 0) { k.box([r + .007, -d / 2, 0], [.012, d - .066, .015], m, .005); k.box([r + .010, -d / 2, 0], [.012, d * .3, .009], m); } }
      else if (style === 'drop') k.tube([r + .004, yc - s * ll * .55, 0], [r + .006, yc + s * ll * .45, 0], .003, m, .0085);
      else if (style === 'round') { k.tube([r - .002, yc, 0], [r + .011, yc, 0], .016, m, .013, 24); k.tube([ro, yc, 0], [ro, yc + s * .022, 0], .0062, m); }
      else if (style === 'slim') k.box([r + .005, yc, 0], [.011, ll * 1.15, .012], m, .004);
      else { k.box([r + .006, yc, 0], [.013, ll, .017], m, .005); k.tube([ro, yc - s * ll * .1, 0], [ro, yc + s * ll * .55, 0], .0062, m); }
      const claw = hoop === 'claw';
      k.tube([ro, y0 - s * .034, 0], [ro, y0 + s * (claw ? .03 : .012), 0], .0028, claw && p.metal !== 'black' ? mat('rod') : m, .0028, 8);
      if (claw) { k.box([r + .012, y0 + s * .017, 0], [.026, .006, .017], m, .002); k.box([r + .021, y0 + s * .004, 0], [.006, .026, .015], m, .002); k.tube([ro, y0 + s * .02, 0], [ro, y0 + s * .036, 0], .004, m, .004, 8); }
      else { k.tube([ro, y0 + s * .012, 0], [ro, y0 + s * .021, 0], .0058, m, .005, 10); k.box([ro, y0 + s * .024, 0], [.0062, .008, .0062], m, .001); }
    }
  });
}
function hoops(k, r, d, hoop, m, wood) {
  const RIMS = { claw: [[.003, -.022], [.017, -.020], [.019, .004], [.017, .016], [.006, .018], [.003, .012]], cast: [[.0035, -.017], [.015, -.017], [.016, -.012], [.0125, -.006], [.0115, .010], [.0115, .0175], [.0095, .0195], [.005, .0190], [.0035, .015]], flanged: [[.0035, -.016], [.013, -.0165], [.0145, -.015], [.0135, -.013], [.0065, -.011], [.006, .010], [.0065, .0135], [.0125, .016], [.0135, .018], [.012, .0195], [.005, .0175], [.0035, .013]] };
  const rim = RIMS[hoop], closed = [...rim, rim[0]];
  for (const [s, y0] of [[1, 0], [-1, -d]]) {
    const pts = closed.map(([a, b]) => [r + a, y0 + s * b]);
    k.lathe(s > 0 ? pts : pts.reverse(), hoop === 'claw' ? wood : m);
  }
}
/** 놀이방에서 만든 악기의 모형은 play/made.js가 여기에 끼워 준다 */
export const makers = { made: null };
export const sizeOf = p => { if (p.made) return { r: p.made.inch * IN / 2, d: p.made.depth }; const s = SHAPES[p.id]; return { r: s.size * IN / 2, d: (s.depth ?? 0) * IN }; };
function drum(k, p, finishId, head, wear) {
  const s = SHAPES[p.id], { r, d } = sizeOf(p), hoop = s.hoop ?? 'flanged', m = mat(s.metal ?? 'chrome'), shell = finish(s.finishes[finishId] ?? Object.values(s.finishes)[0]);
  const wall = [[r - .006, -.004], [r, -.012], ...(s.bead ? [[r, -d / 2 + .012], [r + .0035, -d / 2 + .006], [r + .0035, -d / 2 - .006], [r, -d / 2 - .012]] : []), [r, -d + .012], [r - .006, -d + .004]];
  k.lathe(wall.reverse(), shell, 128);
  hoops(k, r, d, hoop, m, s.hoopwood ? finish(s.hoopwood) : shell);
  lugs(k, r, d, s, m, hoop);
  const see = shell.transparent;
  if ((head?.spec.film === 'clear' || wear >= 1) && !see) k.lathe([[r - .008, -d + .004], [r - .008, -.004]], mat('inside'));
  film(k, r, head?.spec ?? FACTORY, head?.brand, wear);
  k.lathe([[r + .002, -d + .006], [r * .985, -d - .0005], [r * .93, -d - .0022], [0, -d - .0032]], mat(s.front === 'black' ? 'blackfilm' : p.kind === 'kick' ? 'white' : 'clear'));
  if (p.kind === 'kick') { const w = r * 1.12, black = s.front === 'black'; k.patch((u, v) => [(.5 - u) * w, -d - .0036, (v - .5) * w / 2 - r * .3], print(`front:${p.brand}:${black}`, () => frontInk(p.brand, black)), 1, 1); }
  else { const step = 2 * PI / s.lugs, a = Math.round((-PI / 2 - .15) / step) * step, w = Math.min(.052, r * .36), y = d > .2 ? -d * .3 : -d * .5, out = s.bead ? .0042 : .0007; k.patch((u, v) => { const q = a + (u - .5) * w / r; return [cos(q) * (r + out), y - (v - .5) * w / 2, -sin(q) * (r + out)]; }, print(`badge:${p.brand}`, () => badge(p.brand), { metalness: .55, roughness: .3 }), 8, 1); }
  if (p.kind === 'snare') { k.at(spin(PI / s.lugs * 1.0 + PI / 2), () => { k.box([r + .014, -d * .42, 0], [.024, Math.min(.075, d * .6), .034], m, .005); k.box([r + .028, -d * .34, 0], [.008, .05, .016], m, .003); }); k.lathe([[r * .2, -d - .006], [r * .2 + .0001, -d - .006]], m, 8); for (let i = -4; i <= 4; i++) k.tube([-r * .86, -d - .0055, i * .0045], [r * .86, -d - .0055, i * .0045], .0009, m, .0009, 5); }
}

// ── 심벌과 카우벨 ─────────────────────────────────────
/** 심벌의 옆모습. 구멍에서 가장자리까지 [반지름, 높이] */
function bow(R, s) {
  const rb = R * (s.bell ?? .21), hb = rb * .55, top = [];
  if (s.shape === 'china') {
    top.push([.006, hb], [rb * .62, hb * .96], [rb * .8, hb * .8], [rb * .92, hb * .2], [rb, 0]);
    for (let i = 1; i < 15; i++) { const t = i / 14; top.push([rb + (R * .8 - rb) * t, -(R * .1) * t ** 1.2]); }
    for (let i = 1; i < 9; i++) { const t = i / 8; top.push([R * .8 + R * .2 * t, -(R * .1) + R * .075 * sin(t * PI / 2)]); }
  } else {
    for (let i = 0; i < 12; i++) { const t = i / 11; top.push([.006 + (rb - .006) * t, hb * Math.max(0, cos(t * PI / 2)) ** .8]); }
    for (let i = 1; i < 22; i++) { const t = i / 21; top.push([rb + (R - rb) * t, -(R * .075) * t ** 1.35]); }
  }
  return top;
}
const heightAt = (top, q) => { let i = 1; while (i < top.length - 1 && top[i][0] < q) i++; const [a, x] = top[i - 1], [b, y] = top[i]; return x + (y - x) * (q - a) / (b - a); };
function plate(k, R, m, s, y = 0, flip = false) {
  const up = flip ? -1 : 1, top = bow(R, s);
  const pts = top.map(([a, b]) => new T.Vector2(a, y + up * b)), g = new T.LatheGeometry(flip ? pts : pts, 128), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { // 무늬를 반지름에 맞춘다
    const x = pos.getX(i), z = pos.getZ(i), q = hypot(x, z) / R;
    uv.setY(i, q);
    if (s.wave && flip) pos.setY(i, pos.getY(i) + .0042 * Math.max(0, (q - .88) / .12) * sin(18 * Math.atan2(z, x)));
  }
  g.computeVertexNormals();
  k.add(g, m);
}
function cymbal(k, p) {
  const s = SHAPES[p.id], R = s.size * IN / 2, m = bronze(s), y = p.kind === 'hihat' ? .012 : 0;
  plate(k, R, m, s, y); if (y) plate(k, R, m, s, -.014, true);
  // 브랜드는 드러머에게서 먼 쪽, 모델 이름은 가까운 쪽. 둘 다 드러머가 읽는 방향이다.
  const top = bow(R, s), ink = print(`cymbal:${p.id}`, () => cymbalInk(p, s.finish), { roughness: .6 }), w = R * .46, h = w * 2 / 3;
  for (const [z, a, b] of [[-.62, 0, 2 / 3], [.62, 2 / 3, 1]]) k.patch((u, v) => { const x = (u - .5) * w, q = R * z + (v - .5) * h * 1.125 * (b - a); return [x, y + heightAt(top, hypot(x, q)) + .0005, q]; }, slice(ink, a, b), 10, 6);
}
/** 한 그림의 위아래 일부만 쓰는 재질 */
const slice = (m, a, b) => once(`slice:${m.uuid}:${a}`, () => { const x = m.clone(); x.map = m.map.clone(); x.map.offset.y = 1 - b; x.map.repeat.y = b - a; return x; });
/** 카우벨: 모서리가 둥근 납작한 종. 뒤가 좁고 앞의 입은 뚫려 있다. */
function cowbell(k, p) {
  const s = SHAPES[p.id], q = s.size / 5.5, m = finish(s.paint), N = 64, thick = once(`bell:${p.id}`, () => { const x = m.clone(); x.side = T.DoubleSide; return x; });
  const topAt = z => (.0150 + .0765 * (z + .07)) * q; // 윗면의 높이. z는 5½인치 종에서 잰 자리
  const ring = (z, inset = 0) => { const t = (z + .07) / .17, w = (.026 + .018 * t) * q - inset, h = topAt(z) - inset, c = Math.min(w, h) * .42, out = []; // 둥근 네모
    for (let i = 0; i <= N; i++) { const a = i / N * 2 * PI + PI / 2, x = cos(a), y = sin(a), n = Math.abs(x) ** 5 + Math.abs(y) ** 5, e = n ** -.2; out.push([Math.max(-w, Math.min(w, x * e * w)), Math.max(-h, Math.min(h, y * e * h)), z * q]); } return out; };
  const skin = (rings, material) => { const g = new T.PlaneGeometry(1, 1, N, rings.length - 1), pos = g.attributes.position, uv = g.attributes.uv; rings.forEach((r, j) => r.forEach((v, i) => { pos.setXYZ(j * (N + 1) + i, ...v); uv.setXY(j * (N + 1) + i, i / N * .5, v[2] * 12); })); g.computeVertexNormals(); k.add(g, material); };
  skin([ring(-.066, .4 * topAt(-.07)).map(([x, y, z]) => [x * .02, y * .02, z - .004 * q]), ring(-.0695, .003 * q), ring(-.0685, .001 * q), ...[-.066, -.02, .03, .07, .0985].map(z => ring(z)), ring(.1, -.0004), ring(.1, .0014), ring(.03, .0016), ring(-.06, .0018)], thick);
  k.box([0, -topAt(-.05) - .006, -.05 * q], [.02, .016, .03], mat('chrome')); k.tube([-.02, -topAt(-.05) - .008, -.05 * q], [-.008, -topAt(-.05) - .008, -.05 * q], .004, mat('chrome'));
  if (s.ridge) k.box([0, topAt(.09) + .0025, .088 * q], [.062 * q, .007, .011], m, .003); // 입 가까이에 붙인 치는 턱
  const w = .034 * q, light = s.paint[0] === 'solid'; k.patch((u, v) => { const z = .022 + (v - .5) * w * .5 / q; return [(u - .5) * w, topAt(z) + .0006, z * q]; }, print(`front:${p.brand}:${light}`, () => frontInk(p.brand, light)), 1, 1);
}

/** 악기 하나. head는 끼운 헤드의 상품. size는 헤드만 보일 때의 지름(인치), wear는 헤드가 닳은 정도(0 새것, 1 뚫림) */
const built = new Map();
export function model(id, finishId = null, head = null, size = null, wear = 0) {
  if (product(id).made) return makers.made(product(id));
  const key = [id, finishId, head?.id, size, wear].join('|');
  if (!built.has(key)) {
    const k = new Kit(), p = product(id);
    if (p.kind === 'head') { const r = size * IN / 2; film(k, r, SHAPES[id], p.brand, wear); k.lathe([[r + .001, -.013], [r + .007, -.013], [r + .008, -.010], [r + .007, -.006], [r + .001, -.006], [r + .001, -.013]], mat(p.brand === 'Aquarian' ? 'brim' : 'alu')); }
    else if (p.kind === 'cowbell') cowbell(k, p);
    else if (p.kind === 'stick') pairOf(k, p, finishId);
    else if (SHAPES[id].depth) drum(k, p, finishId, head && { spec: SHAPES[head.id], brand: head.brand }, wear);
    else cymbal(k, p);
    built.set(key, k.build());
  }
  return built.get(key).clone();
}
/** 하이햇의 위 장과 아래 장을 나눈다. 두 장은 같은 도형을 이어 붙인 것이라 앞쪽 절반이 위 장이다. */
const cut = new WeakMap();
export function halves(o) {
  const top = new T.Group(), low = new T.Group();
  o.updateMatrixWorld(true);
  for (const m of [...o.children]) {
    const pos = m.geometry?.attributes.position, idx = m.geometry?.index, n = pos?.count ?? 0, mean = (a, b) => { let y = 0; for (let i = a; i < b; i += 7) y += pos.getY(i); return y / Math.max(1, (b - a) / 7); };
    if (!n) { low.add(m); continue; }
    if (n % 2 || !idx || idx.count % 6 || mean(0, n / 2) - mean(n / 2, n) < .008) { (mean(0, n) > 0 ? top : low).add(m); continue; }
    if (!cut.has(m.geometry)) cut.set(m.geometry, [0, 1].map(i => { const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a); g.setIndex(idx); g.setDrawRange(i * idx.count / 2, idx.count / 2); return g; }));
    [top, low].forEach((half, i) => half.add(new T.Mesh(cut.get(m.geometry)[i], m.material)));
  }
  return [top, low];
}

/** 스틱. 뒤끝이 원점, 팁이 +y. spec: { d, len(mm), wood, tip, shape } */
export const STICK = { d: 14.4, len: 406, wood: '히코리', tip: '우드', shape: 'acorn' };
const WOODS = { 히코리: [.62, .41, .21], 메이플: [.72, .54, .33], 오크: [.50, .30, .14] };
const TIPS = { // 팁의 [반지름, 끝에서 거리] mm
  acorn: [[2.9, 20], [3.6, 17], [5.2, 12], [5.6, 7], [4.4, 2.5], [2.2, .3]], barrel: [[2.9, 17], [4.6, 15], [5.0, 12], [5.0, 4], [4.2, 1.2], [2.6, .2]],
  ball: [[2.8, 13], [3.6, 11.5], [5.0, 8], [5.1, 5], [3.8, 1.6], [2.0, .3]], teardrop: [[2.8, 21], [3.4, 17], [4.7, 11], [5.4, 6.5], [4.4, 2], [2.2, .3]], oval: [[2.8, 18], [4.0, 15], [5.0, 10], [4.9, 6], [3.8, 2], [2.0, .3]],
};
/** 파는 스틱 한 자루. 실제로 잰 굵기 그대로 깎고, 손잡이 코팅과 글자를 입힌다. */
function realStick(k, p, finishId) {
  const s = SHAPES[p.id], body = once(`stick:${p.id}`, () => std(s.tone, 0, .46)), cut = s.nylon, mm = list => list.map(([a, d]) => [d / 2000, (s.len - a) / 1000]).reverse();
  const part = (a, b, m) => { const at = q => { let i = 1; while (s.profile[i][0] < q) i++; const [x, u] = s.profile[i - 1], [y, v] = s.profile[i]; return u + (v - u) * (q - x) / (y - x); }; k.lathe(mm([[a, at(a)], ...s.profile.filter(q => q[0] > a && q[0] < b), [b, at(b)]]), m, 28); };
  if (s.dip) { part(0, s.dipFrom, body); part(s.dipFrom, s.len, once(`dip:${p.id}:${finishId}`, () => std(s.dip[finishId] ?? Object.values(s.dip)[0], 0, .42))); }
  else if (cut) { part(0, cut, mat('white')); part(cut, s.len, body); }
  else part(0, s.len, body);
  const { lo, hi, arc } = STICK_INK, r = s.d / 2000 + .00012;
  k.patch((u, v) => { const a = (.5 - v) * 2 * arc; return [sin(a) * r, (hi - u * (hi - lo)) / 1000, cos(a) * r]; }, print(`stick:${p.id}`, () => stickInk(s, p.brand)), 1, 12);
}
/** 진열한 한 벌. 팁이 왼쪽이고 글자가 바로 읽힌다. */
function pairOf(k, p, finishId) {
  const lie = (z, turn, x) => new T.Matrix4().makeTranslation(x, 0, z).multiply(new T.Matrix4().makeRotationY(turn)).multiply(new T.Matrix4().makeRotationX(-PI / 3.4)).multiply(new T.Matrix4().makeRotationZ(PI / 2)).multiply(new T.Matrix4().makeTranslation(0, -.203, 0));
  k.at(lie(-.0105, .035, 0), () => realStick(k, p, finishId)); k.at(lie(.0105, -.035, .006), () => realStick(k, p, finishId));
}
/** 손에 쥐는 한 자루. id가 있으면 그 상품의 모습 그대로 */
export function stickModel(spec) {
  const k = new Kit(); if (spec?.id && SHAPES[spec.id]) { realStick(k, product(spec.id), spec.finish); return k.build(); }
  const { d, len, wood, tip, shape } = { ...STICK, ...spec }, r = d / 2, body = once(`stick:${wood}`, () => std(WOODS[wood] ?? WOODS.히코리, 0, .5)), end = TIPS[shape] ?? TIPS.acorn, neck = end[0][1];
  const mm = list => list.map(([a, b]) => [a / 1000, b / 1000]), head = end.map(([a, b]) => [a, len - b]);
  k.lathe(mm([[0, 0], [r * .62, .4], [r * .92, 2], [r, 5], [r, len * .735], [r * .92, len * .80], [r * .68, len * .865], [r * .46, len - neck - 10], [head[0][0], len - neck]]), body, 28);
  k.lathe(mm([...head, [0, len]]), tip === '나일론' ? mat('white') : body, 24);
  return k.build();
}
export { T };
