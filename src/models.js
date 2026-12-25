// 악기를 3D로 만든다. 단위는 미터, 위쪽이 +y, 드러머 쪽이 +z. 북은 치는 면의 가운데가, 심벌은 구멍이 원점이다.
// 규격(지름, 깊이, 러그 수)은 실제 모델과 같고, 로고는 넣지 않는다.
import * as T from '../lib/three.js';
import { SHAPES } from './shapes.js';
import { product } from './gear.js';

const IN = .0254, { PI, sin, cos, hypot } = Math;
const rgb = c => new T.Color().setRGB(...c); // 색은 선형 값으로 적혀 있다
const std = (color, metalness, roughness, more) => new T.MeshStandardMaterial({ color: rgb(color), metalness, roughness, ...more });
const memo = {};
const once = (key, make) => (memo[key] ??= make());
const MAT = {
  chrome: () => std([.78, .79, .82], 1, .1), black: () => std([.02, .02, .023], .6, .26), dark: () => std([.30, .30, .31], 1, .22), rubber: () => std([.015, .015, .016], 0, .85),
  steel: () => std([.16, .16, .17], .9, .35), felt: () => std([.55, .53, .48], 0, .95), rod: () => std([.70, .71, .74], 1, .16),
  inside: () => std([.50, .30, .14], 0, .6, { side: T.DoubleSide }), foam: () => std([.05, .05, .055], 0, .95), dot: () => std([.40, .40, .41], 0, .7), ringDark: () => std([.17, .17, .18], 0, .8), ringLight: () => std([.70, .70, .69], 0, .7),
  coated: () => std([.86, .86, .845], 0, .62, { side: T.DoubleSide }), white: () => std([.84, .84, .83], 0, .32, { side: T.DoubleSide }), blackfilm: () => std([.014, .014, .016], 0, .25, { side: T.DoubleSide }),
  clear: () => new T.MeshPhysicalMaterial({ color: rgb([.9, .93, .96]), roughness: .06, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false }),
  seat: () => std([.018, .018, .02], 0, .6),
};
export const mat = name => once(name, MAT[name]);

// ── 무늬 ──────────────────────────────────────────────
function noise(seed) { // 이어 붙여도 표가 나지 않는 부드러운 무작위 무늬
  const N = 64, g = new Float32Array(N * N);
  let x = seed * 7919 + 1;
  for (let i = 0; i < g.length; i++) { x = (x * 48271) % 2147483647; g[i] = x / 2147483647; }
  const at = (a, b, m) => g[((b % m + m) % m) * N + ((a % m + m) % m)], s = t => t * t * (3 - 2 * t);
  const one = (u, v, m) => { const a = Math.floor(u), b = Math.floor(v), p = s(u - a), q = s(v - b); return (at(a, b, m) * (1 - p) + at(a + 1, b, m) * p) * (1 - q) + (at(a, b + 1, m) * (1 - p) + at(a + 1, b + 1, m) * p) * q; };
  return (u, v, fx, fy, oct = 4) => { let sum = 0, amp = .5, all = 0; for (let o = 0; o < oct; o++) { const k = 2 ** o, m = Math.min(N, Math.max(1, Math.round(Math.max(fx, fy) * k))); sum += one(u * Math.min(m, fx * k), v * Math.min(m, fy * k), Math.min(N, Math.round(fx * k)) || 1) * amp; all += amp; amp *= .55; } return sum / all; };
}
const ENC = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); }), enc = v => ENC[(Math.max(0, v) * 4096) | 0];
function paint(w, h, pixel) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d'), im = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = pixel(x / w, y / h), i = (y * w + x) * 4; im.data[i] = enc(Math.min(1, p[0])); im.data[i + 1] = enc(Math.min(1, p[1])); im.data[i + 2] = enc(Math.min(1, p[2])); im.data[i + 3] = 255; }
  ctx.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const ramp3 = ([a, b, c], v, lo = .34, hi = .66) => (v < lo ? a : v < .5 ? mix(a, b, (v - lo) / (.5 - lo)) : v < hi ? mix(b, c, (v - .5) / (hi - .5)) : c);

/** 통의 마감. f = [종류, 값…] */
function finish(f) {
  return once(`f:${JSON.stringify(f)}`, () => {
    const [kind, ...v] = f, n = noise(3), gloss = (map, more) => new T.MeshPhysicalMaterial({ map, roughness: .3, clearcoat: 1, clearcoatRoughness: .05, ...more });
    if (kind === 'solid') return new T.MeshPhysicalMaterial({ color: rgb(v[0]), metalness: v[1] ?? 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 });
    if (kind === 'metal') return std(v[0], 1, Math.max(.08, v[1]));
    if (kind === 'pearl') return gloss(paint(512, 128, (x, y) => { const w = n(x, y, 8, 2, 3) * 2.2; return ramp3(v, n(x + w * .08, y + w * .3, 14, 4, 4), .3, .7); }), { roughness: .22, metalness: .15 });
    if (kind === 'sparkle') { let q = 5; return gloss(paint(512, 160, () => { q = (q * 48271) % 2147483647; const r = q / 2147483647; return r > .965 ? v[2] : r > .6 ? v[1] : v[0]; }), { metalness: .4 }); }
    const burl = kind === 'burl', grain = (x, y) => { const w = n(x, y, burl ? 6 : 3, burl ? 2 : 2, 3); return ramp3(v, burl ? n(x + w * .16, y + w * .5, 12, 4, 5) : .5 + (n(x + w * .012, y, 60, 3, 4) - .5) * 1.5, .28, .72); }; // 결은 통의 위아래로 흐른다
    const map = paint(1024, 160, kind === 'burst' ? (x, y) => mix(grain(x, y), v[3], Math.min(1, Math.max(0, (Math.abs(y - .5) - .2) / .26))) : grain);
    return kind === 'satin' || burl ? new T.MeshStandardMaterial({ map, roughness: .46 }) : gloss(map);
  });
}

const TONES = { trad: [[.55, .36, .13], [.76, .53, .22], [.90, .70, .36], .24, 1], brilliant: [[.74, .50, .20], [.88, .63, .29], [.97, .79, .44], .1, .35], brass: [[.62, .43, .11], [.83, .61, .20], [.95, .77, .34], .2, .8], dry: [[.12, .066, .027], [.25, .15, .065], [.42, .27, .12], .5, .25], dark: [[.066, .038, .019], [.14, .086, .044], [.25, .165, .09], .36, .3], olddark: [[.40, .24, .08], [.60, .39, .15], [.78, .55, .24], .28, .8] };
/** 심벌: 동그란 홈은 세로줄 무늬, 망치 자국은 울퉁불퉁한 빛으로 */
function bronze(kind, hammer = .1) {
  return once(`c:${kind}:${hammer}`, () => {
    const [a, b, c, rough, groove] = TONES[kind], n = noise(11), lines = new Float32Array(256);
    let q = 77;
    for (let i = 0; i < 256; i++) { q = (q * 48271) % 2147483647; lines[i] = q / 2147483647; }
    const spots = (x, y) => (n(x, y, 26, 9, 2) - .5) * hammer * 2.2;
    const map = paint(512, 256, (x, y) => { const l = (lines[Math.floor(y * 255)] - .5) * groove * .55; return ramp3([a, b, c], Math.min(1, Math.max(0, .5 + l + (n(x, y, 4, 3, 3) - .5) * .55 + spots(x, y) * .7)), .2, .8); });
    const bump = paint(512, 256, (x, y) => { const v = Math.min(1, Math.max(0, .5 + (lines[Math.floor(y * 255)] - .5) * groove * .5 + spots(x, y) * 1.6)); return [v, v, v]; });
    bump.colorSpace = '';
    return new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: .5, metalness: 1, roughness: rough, anisotropy: kind === 'dry' ? .25 : .72, anisotropyRotation: 0, side: T.DoubleSide });
  });
}

// ── 도형 모으기: 재질마다 하나로 합쳐 빨리 그린다 ─────
export class Kit {
  parts = new Map(); m = new T.Matrix4();
  add(geo, material, local) {
    if (local) geo.applyMatrix4(local);
    geo.applyMatrix4(this.m);
    if (geo.index) geo = geo.toNonIndexed();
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
function film(k, r, p, top = .0032) {
  const clear = p.film === 'clear', up = clear ? top - .002 : top + .0006;
  k.lathe([[0, top], [r * .5, top - .0002], [r * .93, top - .001], [r * .985, top - .0027], [r + .002, -.006], [r + .003, -.014]], mat(clear ? 'clear' : 'coated'));
  if (p.dot) k.lathe([[0, up], [p.dot, up]], mat(clear ? 'blackfilm' : 'dot'), 64);
  if (p.ring) k.lathe([[r * .90, up], [r * .975, up - .0006]], mat(clear ? 'ringDark' : 'ringLight'));
  if (p.foam) k.lathe([[r * .885, top], [r * .885, top + .008], [r * .955, top + .008], [r * .955, top]], mat('foam'));
  if (p.holes) for (let i = 0; i < 46; i++) { const a = 2 * PI * i / 46, q = r * .955; k.tube([q * cos(a), top - .002, q * sin(a)], [q * cos(a), top + .0004, q * sin(a)], .0014, mat('ringDark'), .0014, 8); }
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
      else if (style === 'slim') k.box([r + .005, yc, 0], [.011, ll * 1.15, .012], m, .004);
      else { k.box([r + .006, yc, 0], [.013, ll, .017], m, .005); k.tube([ro, yc - s * ll * .1, 0], [ro, yc + s * ll * .55, 0], .0062, m); }
      const claw = hoop === 'claw';
      k.tube([ro, y0 - s * .034, 0], [ro, y0 + s * (claw ? .03 : .012), 0], .0028, claw ? mat('rod') : m, .0028, 8);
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
export const sizeOf = p => { const s = SHAPES[p.id]; return { r: s.size * IN / 2, d: (s.depth ?? 0) * IN }; };
function drum(k, p, finishId, head) {
  const s = SHAPES[p.id], { r, d } = sizeOf(p), hoop = s.hoop ?? 'flanged', m = mat(s.metal ?? 'chrome'), shell = finish(s.finishes[finishId] ?? Object.values(s.finishes)[0]);
  const wall = [[r - .006, -.004], [r, -.012], ...(s.bead ? [[r, -d / 2 + .012], [r + .0035, -d / 2 + .006], [r + .0035, -d / 2 - .006], [r, -d / 2 - .012]] : []), [r, -d + .012], [r - .006, -d + .004]];
  k.lathe(wall.reverse(), shell, 128);
  hoops(k, r, d, hoop, m, s.hoopwood ? finish(s.hoopwood) : shell);
  lugs(k, r, d, s, m, hoop);
  if (head?.film === 'clear') { k.lathe([[r - .008, -d + .004], [r - .008, -.004]], mat('inside')); }
  film(k, r, head ?? FACTORY);
  k.lathe([[r + .002, -d + .006], [r * .985, -d - .0005], [r * .93, -d - .0022], [0, -d - .0032]], mat(s.front === 'black' ? 'blackfilm' : p.kind === 'kick' ? 'white' : 'clear'));
  if (p.kind === 'snare') { k.at(spin(PI / s.lugs * 1.0 + PI / 2), () => { k.box([r + .014, -d * .42, 0], [.024, Math.min(.075, d * .6), .034], m, .005); k.box([r + .028, -d * .34, 0], [.008, .05, .016], m, .003); }); k.lathe([[r * .2, -d - .006], [r * .2 + .0001, -d - .006]], m, 8); for (let i = -4; i <= 4; i++) k.tube([-r * .86, -d - .0055, i * .0045], [r * .86, -d - .0055, i * .0045], .0009, m, .0009, 5); }
}

// ── 심벌과 카우벨 ─────────────────────────────────────
function plate(k, R, m, s, y = 0, flip = false) {
  const rb = R * (s.bell ?? .21), hb = rb * .55, up = flip ? -1 : 1, top = [];
  if (s.shape === 'china') {
    top.push([.006, hb], [rb * .62, hb * .96], [rb * .8, hb * .8], [rb * .92, hb * .2], [rb, 0]);
    for (let i = 1; i < 15; i++) { const t = i / 14; top.push([rb + (R * .8 - rb) * t, -(R * .1) * t ** 1.2]); }
    for (let i = 1; i < 9; i++) { const t = i / 8; top.push([R * .8 + R * .2 * t, -(R * .1) + R * .075 * sin(t * PI / 2)]); }
  } else {
    for (let i = 0; i < 12; i++) { const t = i / 11; top.push([.006 + (rb - .006) * t, hb * Math.max(0, cos(t * PI / 2)) ** .8]); }
    for (let i = 1; i < 22; i++) { const t = i / 21; top.push([rb + (R - rb) * t, -(R * .075) * t ** 1.35]); }
  }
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
  const s = SHAPES[p.id], R = s.size * IN / 2, m = bronze(s.finish, s.hammer);
  if (p.kind !== 'hihat') return plate(k, R, m, s);
  plate(k, R, m, s, .012); plate(k, R, m, s, -.014, true);
}
function cowbell(k, p) {
  const s = SHAPES[p.id], q = s.size / 5.5, g = new T.BoxGeometry(1, 1, 1, 1, 1, 1), pos = g.attributes.position, m = finish(s.paint);
  for (let i = 0; i < pos.count; i++) { const front = pos.getZ(i) > 0, w = (front ? .044 : .026) * q, t = (front ? .028 : .015) * q; pos.setXYZ(i, Math.sign(pos.getX(i)) * w, Math.sign(pos.getY(i)) * t, (front ? .10 : -.07) * q); }
  const open = new T.BufferGeometry(), keep = [];
  g.computeVertexNormals();
  const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) if (!(pos.getZ(idx[i]) > 0 && pos.getZ(idx[i + 1]) > 0 && pos.getZ(idx[i + 2]) > 0)) keep.push(idx[i], idx[i + 1], idx[i + 2]); // 입은 뚫려 있다
  for (const n of ['position', 'normal', 'uv']) open.setAttribute(n, g.attributes[n]);
  open.setIndex(keep);
  const thick = m.clone(); thick.side = T.DoubleSide;
  k.add(open, once(`bell:${p.id}`, () => thick)); k.box([0, -.022 * q, -.05 * q], [.02, .022, .03], mat('chrome'));
}

/** 악기 하나. head는 끼운 헤드의 상품. size는 헤드만 보일 때의 지름(인치) */
const built = new Map();
export function model(id, finishId = null, head = null, size = null) {
  const key = [id, finishId, head?.id, size].join('|');
  if (!built.has(key)) {
    const k = new Kit(), p = product(id);
    if (p.kind === 'head') { const r = size * IN / 2; film(k, r, SHAPES[id]); k.lathe([[r + .001, -.013], [r + .007, -.013], [r + .008, -.010], [r + .007, -.006], [r + .001, -.006], [r + .001, -.013]], mat('dark')); }
    else if (p.kind === 'cowbell') cowbell(k, p);
    else if (SHAPES[id].depth) drum(k, p, finishId, head && SHAPES[head.id]);
    else cymbal(k, p);
    built.set(key, k.build());
  }
  return built.get(key).clone();
}
export { T };
