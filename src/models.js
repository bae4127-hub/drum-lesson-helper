// 악기를 3D로 만든다. 단위는 미터, 위쪽이 +y, 드러머 쪽이 +z. 북은 치는 면의 가운데가, 심벌은 구멍이 원점이다.
// 규격(지름, 깊이, 러그 수)은 실제 모델과 같다. 인쇄된 글자와 닳은 자국은 prints.js가 그린다.
import * as T from '../lib/three.js';
import { SHAPES } from './shapes.js';
import { product, plyOf, isDrum } from './gear.js';
import { headSkin, headInk, bands, SHEER, cymbalInk, badge, frontInk, stickInk, holeMask, STICK_INK, SPREAD, PALE_INK } from './prints.js';
import { rolls, hammered, beaten, bellField, texture, stamp, shared, clad } from './surface.js';
import { filmOf, wornFilm, opened, cast, crackAt, foretell } from './wear.js';

const IN = .0254, { PI, sin, cos, hypot, sqrt } = Math;
const rgb = c => new T.Color().setRGB(...c); // 색은 선형 값으로 적혀 있다
const std = (color, metalness, roughness, more) => new T.MeshStandardMaterial({ color: rgb(color), metalness, roughness, ...more });
const memo = {};
const once = (key, make) => (memo[key] ??= make());
/** 통 속의 어둠. 세로는 0 깊은 속(벽이 어렴풋이 비친다)에서 1 빛이 드는 틈의 턱까지, 가로는 0 그늘진 앞쪽 턱과 1 빛을 받는 뒤쪽 턱 */
function gloom() { const w = 4, h = 64, data = new Uint8Array(w * h * 4); for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) { const v = j / (h - 1), lit = v ** 3.4 * (i > 1 ? 1 : .45); [.008 + .17 * lit, .0065 + .145 * lit, .005 + .115 * lit, v < .02 ? .82 : Math.min(1, v * 1.7) ** 1.5 * .96].forEach((x, k) => { data[o + k] = 255 * x + .5; }); } const t = new T.DataTexture(data, w, h); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }
const MAT = {
  chrome: () => std([.78, .79, .82], 1, .1), black: () => std([.02, .02, .023], .6, .26), dark: () => std([.30, .30, .31], 1, .22), rubber: () => std([.015, .015, .016], 0, .85),
  steel: () => std([.16, .16, .17], .9, .35), felt: () => std([.55, .53, .48], 0, .95), rod: () => std([.70, .71, .74], 1, .16),
  inside: () => std([.50, .30, .14], 0, .6, { side: T.DoubleSide }), foam: () => std([.05, .05, .055], 0, .95), collar: () => std([.26, .26, .27], 0, .6), ringDark: () => std([.17, .17, .18], 0, .8),
  coated: () => std([.86, .86, .845], 0, .62, { side: T.DoubleSide }), white: () => std([.84, .84, .83], 0, .32, { side: T.DoubleSide }), blackfilm: () => std([.014, .014, .016], 0, .25, { side: T.DoubleSide }),
  alu: () => std([.62, .63, .65], 1, .34), brim: () => std([.2, .16, .1], 1, .36),
  strap: () => std([.62, .62, .60], 0, .5),
  seat: () => std([.018, .018, .02], 0, .6), cave: () => new T.MeshBasicMaterial({ map: gloom(), transparent: true, depthWrite: false, side: T.DoubleSide }),
};
export const mat = name => once(name, MAT[name]);

// ── 겉면 ──────────────────────────────────────────────
/** 인쇄: 투명한 바탕에 글자만 있는 그림을 겉면에 덧붙인다 */
function print(key, make, more) {
  return once(`print:${key}`, () => { const map = new T.CanvasTexture(make()); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return new T.MeshStandardMaterial({ map, transparent: true, forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: .5, side: T.DoubleSide, ...more }); });
}
/** 한 색으로 찍은 글자. 투명도만 남겨 메모리가 넷에 하나다 */
const letters = (key, make, color, more) => once(`ink:${key}`, () => clad(new T.MeshStandardMaterial({ map: stamp(make()), transparent: true, forceSinglePass: true, opacity: .93, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: .45, side: T.DoubleSide, ...more }), 'ink', { uInk: rgb(color) }));
const DARK_INK = [.021, .021, .023], LIGHT_INK = [.73, .74, .78];

/** 통의 마감. f = [종류, 값…]. at은 { r, d, lugs, hoop } (mm). 없으면 테나 작은 조각에 입히는 것이라 그늘을 두지 않는다 */
const FAR = { r: 280, d: 560, lugs: 0, hoop: 0, lug: [0, 0, 0, 0] };
function finish(f, at = FAR) {
  return once(`f:${JSON.stringify([f, at])}`, () => {
    const [kind, ...v] = f, { r, d, lugs, hoop, lug } = at, bright = v[2]?.[1] ?? 1, dark = v[0][1] ?? 0, base = { uShell: new T.Vector4(2 * PI * r, d, lugs, hoop), uLug: new T.Vector4(...lug), uTone: [v[0], v[1]?.length ? v[1] : v[0], v[2]?.length ? v[2] : v[0]].map(rgb) };
    const lacquer = more => new T.MeshPhysicalMaterial({ roughness: .42, metalness: 0, clearcoat: 1, clearcoatRoughness: .045, ...more }), grain = (...a) => ({ ...base, uGrain: new T.Vector4(...a) });
    if (kind === 'metal') {
      const [, rough, dents = 0, old = 0] = v, brush = dents || old ? .25 : rough > .2 ? .4 + rough : .05, mm = [2 * PI * r / Math.max(1, Math.round(2 * PI * r / 210)), 105], normalMap = dents && once(`beat:${Math.round(mm[0])}`, () => texture(beaten({ mm }).bake()));
      return clad(new T.MeshPhysicalMaterial({ metalness: 1, roughness: Math.max(.05, rough), ...(rough > .2 && !dents && { anisotropy: .16 }), ...(normalMap && { normalMap }) }), 'metal', { ...grain(brush, rough < .2 ? .02 : .012, old, dents * 2.2), uLathe: shared('lathe'), uBeat: new T.Vector2(...mm) });
    }
    if (kind === 'acrylic') return clad(new T.MeshPhysicalMaterial({ roughness: .04, transparent: true, opacity: dark > .5 ? .13 : .46, side: T.DoubleSide, depthWrite: false }), 'acrylic', base);
    if (kind === 'solid') return clad(lacquer({ roughness: .3, metalness: v[1] ?? 0 }), 'gloss', { ...grain(34, v[1] ? .3 : 0, .5, 1), uTone: [v[0], v[0], v[0].map(x => x * 2.4)].map(rgb), uWood: shared('flake') });
    if (kind === 'sparkle') return clad(lacquer({ roughness: .3 }), 'gloss', { ...grain(250, .5, .42, 1), uWood: shared('flake') });
    if (kind === 'pearl') return clad(lacquer(), 'pearl', { ...(v[3] ? grain(v[3], v[3], .75, 1.35) : dark < .4 ? grain(260, 92, .8, 1.05) : grain(118, 118, .6, 1.6)), uWood: shared('shard') }); // 짙은 랩은 가로로 길게 찢긴 켜, 흰 랩은 잘게 깨진 조각. 넷째 값이 있으면 그 크기(mm)로 구겨진 조각
    if (kind === 'burl') return clad(lacquer(), 'burl', { ...base, uWood: shared('burl') });
    const satin = kind === 'satin', up = v.at(-1) === 'up'; // 결은 둘레를 따라 흐른다. 'up'이면 위아래로 선다
    return clad(lacquer(satin && { roughness: .5, clearcoat: .35, clearcoatRoughness: .42 }), 'wood', { ...(kind === 'strata' ? grain(0, 1.5, .25, .3) : grain(up ? 1 : 0, 1, bright < .12 ? .3 : .5, .24)), uEdge: new T.Vector4(...(kind === 'burst' ? [...v[3], 1] : [0, 0, 0, 0])), uWood: shared('wood') });
  });
}

/** 심벌의 마감. metal은 깎아 드러난 색(짙은, 보통, 밝은), rust는 깎지 않은 자리의 색(둘에 얼룩 하나). rough [깎은 곳, 아닌 곳], groove [홈의 색, 깊이], cloud 색의 얼룩, aniso 결의 세기
 * cut: 망치 자국의 어느 깊이까지 날이 닿았는가 [높이, 번짐, 홈을 따라 갈라짐, 얼룩]. 높이가 1을 넘으면 거의 깎지 않은 것이다 */
const PALE = [[.58, .355, .18], [.90, .625, .365], [1, .81, .57]], GOLD = [[.68, .37, .14], [.96, .575, .265], [1, .76, .44]], SOOT = [[.21, .135, .088], [.155, .118, .100], [.27, .160, .085]];
const TONES = {
  trad: { metal: PALE, rust: SOOT, bell: [.34, .21, .115], rough: [.25, .42], groove: [.55, .34], cloud: .3, aniso: .46, cut: [-1, .06, 0, 0] },
  brilliant: { metal: GOLD, rust: SOOT, bell: [.34, .21, .11], rough: [.075, .3], groove: [.2, .10], cloud: .1, aniso: .34, cut: [-1, .1, 0, 0] },
  brass: { metal: [[.66, .37, .08], [.97, .595, .175], [1, .77, .33]], rust: SOOT, bell: [.34, .21, .11], rough: [.22, .4], groove: [.9, .5], cloud: .12, aniso: .4, cut: [-1, .1, 0, 0] },
  olddark: { metal: [[.50, .30, .135], [.80, .53, .28], [.96, .72, .46]], rust: SOOT, bell: [.30, .18, .09], rough: [.27, .48], groove: [.65, .38], cloud: .42, aniso: .5, cut: [.58, .07, .34, .45] },
  dark: { metal: [[.30, .175, .085], [.43, .265, .135], [.58, .385, .21]], rust: [[.235, .145, .092], [.165, .130, .112], [.29, .150, .082]], bell: [.36, .235, .135], rough: [.36, .43], groove: [0, 0], cloud: .4, aniso: .3, cut: [.92, .16, 0, .8] },
  dry: { metal: [[.25, .18, .108], [.35, .25, .15], [.46, .33, .195]], rust: [[.150, .138, .134], [.185, .130, .092], [.205, .108, .078]], bell: [.38, .275, .17], rough: [.42, .5], groove: [0, 0], cloud: .4, aniso: .22, cut: [.90, .16, 0, .9] },
  pure: { metal: [[.50, .33, .10], [.72, .49, .18], [.88, .64, .30]], rust: [[.17, .17, .16], [.21, .19, .15], [.28, .20, .11]], bell: [.10, .108, .118], rough: [.42, .55], groove: [0, 0], cloud: .35, aniso: .25, cut: [.42, .2, 0, 1.1] },
  sand: { metal: [[.36, .235, .115], [.52, .36, .19], [.66, .485, .28]], rust: [[.40, .27, .135], [.34, .23, .12], [.45, .285, .14]], bell: [.42, .28, .15], rough: [.44, .5], groove: [0, 0], cloud: .4, aniso: .3, cut: [.38, .5, 0, .4], tint: .14 },
};
/** 망치질을 따로 적지 않은 심벌은 마감과 세기로 짐작한다 */
const struck = ({ finish: f, hammer = .1 }) => (f === 'dry' || f === 'dark' || f === 'pure' ? { how: 'full' } : f === 'sand' ? { how: 'full', deep: .12 } : f === 'olddark' || hammer > .26 ? { how: 'hand' } : { how: 'rows', deep: .01 + hammer * .5 });
/** 심벌의 겉면. rawbell은 깎지 않은 벨, holes는 뚫린 구멍. ink를 주면 같은 겉면 위에 찍힌 글자가 된다 */
function bronze(s, ink = null) {
  const { finish: kind, rawbell: raw, holes, size, bell = .21, shape } = s, t = TONES[kind], how = { ...struck(s), ...s.dents }, R = size * 12.7;
  const dents = once(`d:${size}:${bell}:${JSON.stringify(how)}`, () => texture(hammered({ R, bell: shape === 'china' ? bell * 1.02 : bell, w: size < 13 ? 384 : 512, h: size < 13 ? 256 : 512, ...how }).bake()));
  return once(`c:${ink ? ink.key : ''}:${JSON.stringify([kind, size, how, raw, holes, bell])}`, () => {
    const alphaMap = !ink && holes && new T.CanvasTexture(holeMask(holes)), film = how.how === 'full';
    return clad(new T.MeshPhysicalMaterial({ normalMap: dents, metalness: 1, roughness: t.rough[0], anisotropy: ink ? 0 : t.aniso, side: T.DoubleSide, ...(alphaMap && { alphaMap, alphaTest: .5 }), ...(ink && { map: ink.map, transparent: true, forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) }), 'bronze', {
      uLathe: shared('lathe'), uMetal: t.metal.map(rgb), uRust: t.rust.map(rgb), uCym: new T.Vector4(R, how.turns ?? 5, bell, film ? 1 : how.how === 'rings' ? .5 : 0), uRaw: raw || (film && !t.groove[1]) ? 1 : 0, uBell: rgb(t.bell), uInk: rgb(ink?.color ?? [0, 0, 0]),
      uHam: new T.Vector4(how.lift ?? (film ? 1.6 : how.how === 'rings' ? 2.2 : how.how === 'rows' ? 1.1 : 1.8), t.rough[1], film ? t.tint ?? .3 : 0, film ? t.tint ?? .42 : .3), uCut: new T.Vector4(...(film ? t.cut : how.how === 'rings' ? [.40, .20, .42, .62] : [-1, .1, 0, 0])), uRub: new T.Vector4(t.groove[0], t.cloud, kind === 'dry' ? .9 : .5, t.groove[1]),
    });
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
  /** 네모난 조각을 겉면에 붙인다. at(u, v)는 그림의 왼쪽 위에서 잰 0–1 자리가 놓일 곳. from–to는 그림에서 쓰는 위아래 부분 */
  patch(at, material, nx = 12, ny = 6, from = 0, to = 1) {
    const g = new T.PlaneGeometry(1, 1, nx, ny), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const v = .5 - pos.getY(i); uv.setY(i, 1 - from - v * (to - from)); pos.setXYZ(i, ...at(pos.getX(i) + .5, v)); }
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
const FILM = { coated: [[.862, .862, .838], 1, 1, 0], fiberskyn: [[.72, .69, .60], .3, 1, 0], hazy: [[.78, .79, .78], 0, .56, 1], clear: [[.76, .82, .87], 0, .13, 0] }; // 색, 코팅, 투명도, 뿌연 정도
/** 닳은 겉면의 재질에 더할 것. 판 둘은 그 악기만의 것이라 모습이 바뀌면 함께 내린다. 틈은 뚫리므로, 비치지 않는 것은 처음부터 그 셰이더를 써서 찢어지는 순간에 새로 만들지 않는다. */
const aging = (worn, sheer) => ({ ...(worn.maps ??= { normalMap: texture(worn.height), bumpMap: texture(worn.stain) }), ...(!sheer && { alphaTest: .5, alphaToCoverage: true }) });
/** 헤드 한 장의 겉면. 무늬는 셈으로 그리고, 셈으로 안 되는 헤드만 그림을 쓴다. worn은 그 위에 얹을 닳은 자국(wear.js) */
function skinOf(p, brand, r, worn = null) {
  const clear = SHEER.has(p.film), [base, coat, alpha, haze] = p.tint ? [p.tint.map(x => x * .7), 0, .72, .4] : FILM[p.film], list = bands(p, brand), name = `${JSON.stringify({ ...p, print: 0 })}:${p.ring ? brand : ''}`;
  const make = () => {
    const map = list ? null : once(`map:${name}`, () => Object.assign(new T.CanvasTexture(headSkin(p, brand, null, { bare: true, size: 768 })), { colorSpace: T.SRGBColorSpace, anisotropy: 8, wrapS: T.RepeatWrapping }));
    return clad(new T.MeshStandardMaterial({ map, metalness: 0, side: T.DoubleSide, ...(clear ? { transparent: true, depthWrite: false, roughness: haze ? .4 : .07 } : { roughness: coat === 1 ? .66 : .5 }), ...(worn && aging(worn, clear)) }), 'head', { uFilm: new T.Vector4(r * 1000, coat, alpha, haze), uBase: rgb(base), uSpray: shared('spray'), uBand: Array.from({ length: 5 }, (_, i) => new T.Vector4(...list?.[i] ?? [0, 0, 0, 0])), uDots: new T.Vector2(p.mesh ?? 0, p.holes ?? 0), uTorn: new T.Vector2(worn?.tears.length ? 1 : 0, p.tint ? 2 : p.ply > 1 ? 1 : 0) });
  };
  return worn ? make() : once(`skin:${name}:${r}`, make);
}
/** 찢어진 가장자리. 길 양쪽의 필름이 한쪽은 말려 올라가고 한쪽은 안으로 처진다. 그림의 자리에 10을 더해 두면 틈에 잘리지 않는다(surface.js) */
function lips(k, r, tears, seed, height, material) {
  const next = rolls(seed + 5), M = 72, J = 7, R = 2 * r * SPREAD;
  for (const tear of tears) for (const side of [1, -1]) {
    const { line, wide } = tear, open = opened(tear);
    const g = new T.PlaneGeometry(1, 1, J, M), pos = g.attributes.position, uv = g.attributes.uv, n = line.length - 1, back = side * (line[n][0] - line[0][0]) < 0 ? 1 : -1, up = back > 0 ? .0040 + next() * .0014 : -.0020; let ragged = 0;
    for (let i = 0, o = 0; i <= M; i++) {
      const s = i / M * n, a = Math.min(n - 1, Math.floor(s)), f = s - a, [x0, y0] = line[a], [x1, y1] = line[a + 1], l = hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * side, ny = (x1 - x0) / l * side, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, half = open(i / M), part = (half / wide) ** .7; ragged = ragged * .55 + (next() - .5) * .9;
      for (let j = 0; j <= J; j++, o++) {
        const c = (side > 0 ? j : J - j) / J, off = half * (1 + ragged * .34) + (7 * part + .6) * (1 - c), curl = up > 0 ? part * 2.2 * Math.max(0, c - .55) ** 1.4 : 0, u = (x + nx * off) / 1000, v = (y + ny * off) / 1000, p = (x + nx * (off + curl)) / 1000, q = (y + ny * (off + curl)) / 1000;
        pos.setXYZ(o, p, height(hypot(p, q)) + .00006 + up * part * c ** 1.9, q); uv.setXY(o, 10.5 + u / R, .5 - v / R);
      }
    }
    g.computeVertexNormals(); k.add(g, material);
  }
}
/** 틈의 턱에서 속으로 스러지는 빛. 말린 가장자리 바로 밑에 비스듬히 드리운다 */
function throat(k, tears, height) {
  const M = 48, J = 4;
  for (const tear of tears) for (const side of [1, -1]) {
    const { line } = tear, open = opened(tear), g = new T.PlaneGeometry(1, 1, J, M), pos = g.attributes.position, uv = g.attributes.uv, n = line.length - 1, back = side * (line[n][0] - line[0][0]) < 0;
    for (let i = 0, o = 0; i <= M; i++) {
      const s = i / M * n, a = Math.min(n - 1, Math.floor(s)), f = s - a, [x0, y0] = line[a], [x1, y1] = line[a + 1], l = hypot(x1 - x0, y1 - y0), half = open(i / M);
      for (let j = 0; j <= J; j++, o++) { const c = j / J, off = (half * (1.5 - 1.3 * c) + .8 * (1 - c)) * side, x = (x0 + (x1 - x0) * f - (y1 - y0) / l * off) / 1000, z = (y0 + (y1 - y0) * f + (x1 - x0) / l * off) / 1000; pos.setXYZ(o, x, height(hypot(x, z)) - .0022 - c * .009, z); uv.setXY(o, back ? .9 : .1, 1 - c * .97); }
    }
    k.add(g, mat('cave'));
  }
}
/** 헤드를 끼운다. 원판의 무늬는 위에서 곧게 내려다본 자리에 맞춘다. 많이 친 헤드는 가운데가 서서히 꺼진다. cave면 헤드 밑에 어둠이 한 겹 깔려, 찢어진 틈으로 통 속의 벽과 하피가 어둡게 비친다. 찢어지는 순간에 셰이더를 새로 만들지 않게 닳기 시작할 때부터 깔아 둔다. */
function film(k, r, p, brand, wear = 0, cave = false, top = .0032) {
  const worn = wornFilm(p, r, wear), dish = (worn?.dish ?? 0) / 1000, skin = skinOf(p, brand, r, worn);
  const pts = [[0, top - dish], ...[[.08, .96], [.16, .84], [.26, .60], [.38, .31], [.52, .10]].map(([a, d]) => [r * a, top - a * .0004 - dish * d]), [r * .7, top - .0005], [r * .93, top - .001], [r * .97, top - .0016], [r * .985, top - .0027], [r * .996, top - .0052], [r + .002, -.006], [r + .003, -.014]];
  const g = new T.LatheGeometry(pts.map(([a, y]) => new T.Vector2(Math.max(a, .00001), y)), 96), pos = g.attributes.position, uv = g.attributes.uv, R = 2 * r * SPREAD;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / R, .5 - pos.getZ(i) / R);
  k.add(g, skin);
  const lie = q => { let i = 1; while (i < pts.length - 1 && pts[i][0] < q) i++; const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (q - a) / (b - a); };
  if (worn && cave && !SHEER.has(p.film)) { const g = new T.CircleGeometry(r * .94, 48); g.attributes.uv.array.fill(0); k.add(g, mat('cave'), new T.Matrix4().makeRotationX(-PI / 2).setPosition(0, -.014, 0)); throat(k, worn.tears, lie); }
  if (worn) lips(k, r, worn.tears, wear.seed ?? 1, lie, skin);
  const ink = p.print && once(`headink:${brand}:${JSON.stringify(p.print)}`, () => headInk(p, brand) ?? {}); if (ink?.c) { const [x, y, w, h] = ink.at; k.patch((u, v) => { const a = (x + u * w) * r, b = (y + v * h) * r, q = hypot(a, b) / r; return [a, top - .0002 - Math.max(0, q - .5) * .0019 + .00012, b]; }, letters(`head:${brand}:${JSON.stringify(p.print)}:${p.tint ? 1 : 0}`, () => ink.c, p.tint ? LIGHT_INK : DARK_INK), 6, 6); }
  if (p.foam) { k.lathe([[r * .955, top], [r * .953, top + .007], [r * .947, top + .008], [r * .862, top + .008], [r * .857, top + .007], [r * .855, top]], mat('foam')); k.lathe([[r * .856, top + .0012], [r * .825, top + .0006]], mat('collar')); }
}
/** 북에 원래 끼워져 오는 필름. 상피는 흰 코팅, 하피는 스네어만 뿌옇고 톰은 맑다. */
export const stock = (kind, side = 'top') => ({ film: side === 'top' ? 'coated' : kind === 'snare' ? 'hazy' : 'clear' });

// ── 북 ────────────────────────────────────────────────
/** 통에 붙은 쇠. 테에서 dir 쪽으로 가며 [거리, 반폭, 두께]를 이어 부풀린다(mm). null은 모가 꺾이는 곳, pow는 단면의 모남(2 둥긂, 4 네모) */
function pod(k, m, r, y0, dir, stations, pow = 2.6, n = 12, fine = 3) {
  for (const list of stations.reduce((all, s) => (s ? all.at(-1).push(s) : all.push([]), all), [[]])) {
    const e = 2 / pow, steps = (list.length - 1) * fine, at = q => { const j = Math.min(list.length - 2, Math.max(0, Math.floor(q))), f = q - j, [a, b, c, d] = [j - 1, j, j + 1, j + 2].map(i => list[Math.min(list.length - 1, Math.max(0, i))]); return b.map((v, i) => { const p = i ? (c[i] - a[i]) / 2 : c[0] - b[0], o = i ? (d[i] - b[i]) / 2 : p, h = f * f, g = h * f; return v * (2 * g - 3 * h + 1) + p * (g - 2 * h + f) + c[i] * (3 * h - 2 * g) + o * (g - h); }); };
    const put = (q, u, v) => { const [s, w, h] = at(q), a = PI * u, z = -Math.sign(cos(a)) * Math.abs(cos(a)) ** e * Math.max(.05, w) / 1000 * dir; return v.set(sqrt(Math.max(0, r * r - z * z)) + Math.max(0, sin(a)) ** e * Math.max(.05, h) / 1000 - .0004, y0 + dir * s / 1000, z); };
    const g = new T.PlaneGeometry(1, 1, n, steps), pos = g.attributes.position, nor = g.attributes.normal, [p, a, b, c, d] = Array.from({ length: 5 }, () => new T.Vector3()), one = i => (i / n + .5 * sin(PI * i / n) * cos(PI * i / n) * -.3);
    for (let j = 0, o = 0; j <= steps; j++) for (let i = 0; i <= n; i++, o++) { const q = j / fine, u = one(i), lo = Math.max(0, q - .04), hi = Math.min(list.length - 1, q + .04); put(q, u, p); pos.setXYZ(o, p.x, p.y, p.z); put(q, Math.min(.999, u + .012), a).sub(put(q, Math.max(.001, u - .012), b)); put(hi, u, c).sub(put(lo, u, d)); a.cross(c).normalize(); nor.setXYZ(o, -a.x, -a.y, -a.z); }
    k.add(g, m);
  }
}
const mouth = (w, h) => [[7, .1, h * .5], [7, w - 2.4, h - 3.2], null, [7, w - 2.2, h - 3], [.5, w - 1.3, h - 1.6], [0, w - .6, h - .7], [.6, w, h]]; // 볼트가 들어가는 오목한 입
const PODS = { // 러그의 옆모습. l은 길이
  box: l => [3, [...mouth(8.6, 17), [l * .35, 8.6, 16.4], [l * .62, 7.4, 13.4], [l * .84, 5.2, 9], [l * .96, 2.8, 5], [l, .2, 1]]],
  drop: l => [1.9, [...mouth(8.6, 17), [l * .4, 8.4, 15.5], [l * .7, 6.2, 10.5], [l * .9, 3, 5], [l * 1.06, .2, .8]]],
  slim: l => [3.6, [...mouth(6.4, 16.5), [l * .5, 6.4, 15], [l * .85, 5.8, 12], [l * .97, 4.6, 7.6], [l, 2.2, .6]]],
};
/** 나사산이 선 볼트. 보이는 만큼만 */
function thread(k, x, y0, y1, m) {
  const n = Math.max(2, Math.round(Math.abs(y1 - y0) / .0011)), pts = [];
  for (let i = 0; i <= n * 2; i++) pts.push(new T.Vector2(i % 2 ? .0023 : .00285, y0 + (y1 - y0) * i / n / 2));
  k.add(new T.LatheGeometry(y1 > y0 ? pts : pts.reverse(), 8), m, new T.Matrix4().makeTranslation(x, 0, 0));
}
function lugs(k, r, d, p, m, hoop) {
  const claw = hoop === 'claw', ro = r + (claw ? .022 : hoop === 'cast' ? .0125 : .0122), l = Math.min(.055, d * .32) * 1000, style = p.lug ?? 'box', gap = 33, bolt = claw && p.metal !== 'black' ? mat('rod') : m, pad = mat('rubber');
  const all = k; k = new Kit(); // 하나만 만들어 돌려 가며 붙인다
  for (const [s, y0] of [[1, 0], [-1, -d]]) {
      const at = y0 - s * gap / 1000; let end = y0 - s * .036;
      if (PODS[style]) { const [pow, list] = PODS[style](l), body = list.slice(list.indexOf(null) + 1); pod(k, m, r, at, -s, list, pow); pod(k, pad, r, at, -s, [[-1.4, .1, .9], ...body.filter((_, j) => j > 2).map(([q, w]) => [q + (q > l * .9 ? 1.4 : -.6), w + 1.3, 1.1])], pow, 6); end = at - s * .005; k.tube([ro, end - s * .002, 0], [ro, at + s * .0008, 0], .0038, m, .0036, 12); }
      else if (style === 'full') { if (s > 0) { const h = d * 1000 - gap * 2, w = [[0, 7.6, 16.5], [h * .16, 7.4, 15], [h * .34, 5, 9], [h * .5, 4.4, 8.4], [h * .66, 5, 9], [h * .84, 7.4, 15], [h, 7.6, 16.5]]; pod(k, m, r, at, -1, [[1, .1, 6], [0, 7, 15.8], null, ...w, null, [h, 7, 15.8], [h - 1, .1, 6]], 2.4); pod(k, m, r, at, -1, [[-3, 4, 2], [0, 10, 2.6], [h * .3, 9, 2.6], [h * .5, 7.5, 2.6], [h * .7, 9, 2.6], [h, 10, 2.6], [h + 3, 4, 2]], 5, 8); pod(k, pad, r, at, -1, [[-4.4, 5, 1], [0, 11.2, 1.2], [h * .3, 10.2, 1.2], [h * .5, 8.7, 1.2], [h * .7, 10.2, 1.2], [h, 11.2, 1.2], [h + 4.4, 5, 1]], 5, 6); } end = at; }
      else if (style === 'round') { const yc = y0 - s * (l / 2000 + .035); k.at(new T.Matrix4().makeTranslation(r - .0008, yc, 0).multiply(new T.Matrix4().makeRotationZ(-PI / 2)), () => { k.lathe([[.0172, 0], [.0172, .0018], [.0155, .002]], pad, 32); k.lathe([[.0158, .0008], [.0160, .0042], [.0152, .0062], [.0128, .0070], [.0122, .0098], [.0112, .0116], [.0090, .0124], [0, .0128]], m, 32); }); k.tube([ro, yc - s * .004, 0], [ro, yc + s * .022, 0], .0062, m, .0058, 20); end = yc + s * .02; }
      else { if (s > 0) { k.tube([ro, -.03, 0], [ro, -d + .03, 0], .0052, m, .0052, 20); for (const q of [-.03, -d + .03]) k.tube([ro, q - .003, 0], [ro, q + .003, 0], .0062, m, .0062, 20); for (const q of d > .1 ? [-1, 1] : [0]) { const y = -d / 2 + q * d * .2; pod(k, m, r, y + .008, -1, [[0, 1, 1], [1.4, 5.4, 6], [8, 6.2, 12], [14.6, 5.4, 6], [16, 1, 1]], 2.4, 10); pod(k, pad, r, y + .008, -1, [[-1.2, 5, 1], [0, 7.4, 1.1], [16, 7.4, 1.1], [17.2, 5, 1]], 5, 4); } } end = y0 - s * .03; }
      thread(k, ro, Math.min(end, y0 - s * .011), Math.max(end, y0 - s * .011), bolt);
      if (claw) { k.tube([ro, y0 - s * .012, 0], [ro, y0 + s * .03, 0], .0028, bolt, .0028, 8); k.box([r + .0125, y0 + s * .0195, 0], [.027, .0045, .018], m, .002); k.box([r + .0225, y0 + s * .006, 0], [.0065, .028, .016], m, .0028); k.tube([ro, y0 + s * .02, 0], [ro, y0 + s * .026, 0], .0056, m, .0052, 16); k.tube([ro, y0 + s * .025, 0], [ro, y0 + s * .036, 0], .004, m, .0036, 4); }
      else { const low = hoop === 'cast' ? .010 : -.0105; k.tube([ro, y0 - s * .012, 0], [ro, y0 + s * .012, 0], .0028, m, .0028, 8); k.tube([ro, y0 + s * low, 0], [ro, y0 + s * (low + .0014), 0], .0066, mat('steel'), .0066, 18); k.tube([ro, y0 + s * (low + .0014), 0], [ro, y0 + s * (low + .0070), 0], .0056, m, .0050, 18); k.tube([ro, y0 + s * (low + .0065), 0], [ro, y0 + s * (low + .0145), 0], .0044, m, .0042, 4); } // 와셔, 볼트 머리, 네모난 끝
  }
  for (const [mat_, list] of k.parts) { const g = T.mergeGeometries(list); for (let i = 0; i < p.lugs; i++) all.add(g.clone(), mat_, spin(PI / p.lugs + 2 * PI * i / p.lugs)); }
}
/** 돌려 깎은 도형의 꼭짓점을 옮긴 뒤: 법선을 다시 셈하고, 한 바퀴가 만나는 줄은 양쪽을 고르게 */
function smooth(g, rows) {
  g.computeVertexNormals(); const n = g.attributes.normal, last = n.count - rows, v = new T.Vector3();
  for (let i = 0; i < rows; i++) { v.set(n.getX(i) + n.getX(last + i), n.getY(i) + n.getY(last + i), n.getZ(i) + n.getZ(last + i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(last + i, v.x, v.y, v.z); }
  return g;
}
function hoops(k, r, d, hoop, m, wood, count) {
  const RIMS = { claw: [[.003, -.022], [.0165, -.0215], [.0185, -.0195], [.019, -.004], [.0185, .0145], [.0165, .0175], [.006, .018], [.0035, .016], [.003, .012]], cast: [[.0035, -.017], [.0142, -.017], [.0158, -.0158], [.016, -.012], [.0145, -.0085], [.0125, -.006], [.0115, .010], [.0117, .0172], [.0108, .0192], [.0085, .0200], [.005, .0194], [.0036, .017]], flanged: [[.0040, -.0165], [.0110, -.0170], [.0138, -.0172], [.0146, -.0160], [.0138, -.0148], [.0085, -.0140], [.0068, -.0118], [.0062, .008], [.0066, .0128], [.0092, .0152], [.0124, .0160], [.0136, .0174], [.0126, .0190], [.0095, .0192], [.0052, .0172], [.0038, .0135]] };
  const rim = RIMS[hoop], closed = [...rim, rim[0]], ear = hoop === 'flanged' ? [.0042, .0036, -.010] : hoop === 'cast' ? [.0034, 0, .012] : null, per = 14, seg = ear ? count * per : 96;
  for (const [s, y0] of [[1, 0], [-1, -d]]) {
    const pts = closed.map(([a, b]) => new T.Vector2(r + a, y0 + s * b)), g = new T.LatheGeometry(s > 0 ? pts : pts.reverse(), seg), pos = g.attributes.position;
    if (ear) { // 볼트가 지나는 자리마다 테가 귀처럼 벌어진다. 그 둘레를 촘촘히 나눈다
      for (let i = 0; i <= seg; i++) { const t = i / per % 1 - .5, u = Math.sign(t) * (Math.abs(t) * .3 + .7 * (2 * Math.abs(t)) ** 2.2 / 2), a = (Math.floor(i / per) + .5 + u) / count * 2 * PI + PI / 2, w = Math.exp(-((u / count * 2 * PI * r / .0115) ** 4));
        for (let j = 0; j < pts.length; j++) { const o = i * pts.length + j, q = pts[j], b = (q.y - y0) * s, on = b < ear[2] && q.x > r + .006 ? w * Math.min(1, (q.x - r - .006) / .006) : 0, x = q.x + on * ear[0]; pos.setXYZ(o, x * sin(a), q.y - s * on * ear[1], x * cos(a)); } }
      smooth(g, pts.length);
    }
    k.add(g, hoop === 'claw' ? wood : m);
    if (ear) k.lathe([[r + .001, y0 - s * .0232], [r + .0056, y0 - s * .0232], [r + .0062, y0 - s * .0222], [r + .0062, y0 - s * .016]][s > 0 ? 'slice' : 'reverse'](), mat('alu')); // 헤드의 쇠테
  }
}
/** 스네어 줄을 당겼다 놓는 쇠와, 맞은편의 붙박이 쇠. 줄은 스무 가닥 */
function strainer(k, r, d, s, m) {
  const pad = mat('rubber'), h = Math.min(66, d * 560), top = -d + .016 + h / 1000, wire = mat('rod'), n = 20;
  k.at(spin(PI / s.lugs + PI / 2 + PI / s.lugs * (s.lugs % 4 ? 0 : 1)), () => {
    pod(k, pad, r, top + .0012, -1, [[0, 10, 1], [2, 14.4, 1.2], [h, 14.4, 1.2], [h + 2.4, 10, 1]], 6, 6); pod(k, m, r, top, -1, [[0, 9, 1], [1, 12.6, 3.4], [h * .5, 13.2, 4], [h - 1, 12.6, 3.4], [h, 9, 1]], 5, 10);
    pod(k, m, r, top - .006, -1, [[0, 5, 6], [1.2, 7.6, 14], [h * .42, 7.6, 15], [h * .5, 7, 13], [h * .56, 5, 6]], 4, 12); const x = r + .010;
    k.tube([x, top - .005, 0], [x, top + .003, 0], .0045, m, .0045, 14); // 조임 손잡이: 잔 골이 파였다
    const knob = new T.LatheGeometry([[0, .003], [.0082, .003], [.0088, .0042], [.0088, .0122], [.0080, .0136], [0, .0140]].map(p => new T.Vector2(...p)), 44), pos = knob.attributes.position; for (let i = 0; i < pos.count; i++) { const q = i / 6 | 0, y = pos.getY(i), a = q % 2 && y > .004 && y < .0125 ? .93 : 1; pos.setXYZ(i, pos.getX(i) * a, y, pos.getZ(i) * a); } smooth(knob, 6); k.add(knob, m, new T.Matrix4().makeTranslation(x, top, 0));
    k.at(new T.Matrix4().makeTranslation(r + .0165, top - .022, .003).multiply(new T.Matrix4().makeRotationX(-.13)), () => { k.box([0, .006, 0], [.0042, .034, .0095], m, .002); k.box([.002, .0245, 0], [.0052, .010, .0125], m, .0024); k.tube([-.004, -.008, 0], [.0036, -.008, 0], .0062, m, .0055, 20); });
    const low = -d + .010; k.box([r + .006, low + .003, 0], [.0115, .011, .026], m, .002); for (const z of [-.0075, .0075]) k.tube([r + .010, low + .003, z], [r + .0134, low + .003, z], .0031, mat('steel'), .0027, 14);
  });
  k.at(spin(PI / s.lugs + PI / 2 + PI / s.lugs * (s.lugs % 4 ? 0 : 1) + PI), () => { const at = -d + .034; pod(k, pad, r, at + .001, -1, [[0, 9, 1], [2, 15, 1.2], [24, 15, 1.2], [26, 9, 1]], 6, 6); pod(k, m, r, at, -1, [[0, 8, 1], [1.4, 13.4, 5.4], [12, 13.8, 7.4], [22, 13.4, 9.6], [24, 11, 6]], 4.4, 12); for (const z of [-.0075, .0075]) k.tube([r + .0075, at - .015, z], [r + .0112, at - .015, z], .0031, mat('steel'), .0027, 14); });
  const turn = spin(PI / s.lugs + PI / 2 + PI / s.lugs * (s.lugs % 4 ? 0 : 1)), y = -d - .0052, end = r * .74;
  k.at(turn, () => {
    for (let i = 0; i < n; i++) k.tube([-end, y, (i - (n - 1) / 2) * .00225], [end, y, (i - (n - 1) / 2) * .00225], .00078, wire, .00078, 5);
    for (const q of [-1, 1]) { k.box([q * (end + .003), y, 0], [.014, .0016, .046], m, .0006); for (const z of [-.012, .012]) k.tube([q * (end + .004), y + .0002, z], [q * (end + .004), y - .0016, z], .0018, mat('steel'), .0016, 8); const a = end + .009, w = r + .008 - a; k.box([q * (a + w / 2), y + .0009, 0], [w, .0004, .019], mat('strap'), 0); }
  });
}
/** 러그가 통에 닿은 자리(mm): [반폭, 테에서 잰 시작, 끝]. 그 둘레에 그늘이 진다 */
const LUG = { box: d => [8.5, 35, 35 + Math.min(55, d * .32)], tube: d => [6, d / 2 - d * .2 - 5, d / 2], full: d => [7.5, 33, d / 2], drop: d => [8, 35, 35 + Math.min(55, d * .32)], round: d => [16, 19 + Math.min(27, d * .16), 51 + Math.min(27, d * .16)], slim: d => [6, 33, 37 + Math.min(55, d * .34)] };
/** 놀이방에서 만든 악기의 모형은 play/made.js가 여기에 끼워 준다 */
export const makers = { made: null };
export const sizeOf = p => { if (p.made) return { r: p.made.inch * IN / 2, d: p.made.depth }; const s = SHAPES[p.id]; return { r: s.size * IN / 2, d: (s.depth ?? 0) * IN }; };
const wrapOf = (s, finishId) => s.finishes[finishId] ?? Object.values(s.finishes)[0];
function shellOf(p, finishId) { const s = SHAPES[p.id], { r, d } = sizeOf(p); return finish(wrapOf(s, finishId), { r: r * 1000, d: d * 1000, lugs: s.lugs, hoop: s.hoop === 'claw' ? 22 : 17, lug: [...(LUG[s.lug ?? 'box'](d * 1000)), .5] }); }
/** 하피나 찢어진 틈으로 들여다보이는 통 속 */
function lining(k, p, finishId) { const { r, d } = sizeOf(p), shell = shellOf(p, finishId); if (!shell.transparent) k.lathe([[r - .008, -.004], [r - .008, -d + .004]], shell.metalness > .5 ? shell : mat('inside')); }
/** 북의 몸. 헤드는 닳을 때마다 바뀌므로 따로 만들어 얹는다 */
function drum(k, p, finishId) {
  const s = SHAPES[p.id], { r, d } = sizeOf(p), hoop = s.hoop ?? 'flanged', m = mat(s.metal ?? 'chrome'), f = wrapOf(s, finishId), shell = shellOf(p, finishId);
  const wall = [[r - .006, -.004], [r, -.012], ...(s.bead ? [[r, -d / 2 + .0085], [r + .0035, -d / 2 + .0045], [r + .0035, -d / 2 - .0045], [r, -d / 2 - .0085]] : []), [r, -d + .012], [r - .006, -d + .004]];
  k.lathe(wall.reverse(), shell, 128);
  hoops(k, r, d, hoop, m, finish(s.hoopwood ?? f.filter(x => x !== 'up')), s.lugs);
  lugs(k, r, d, s, m, hoop);
  if (p.kind !== 'kick') lining(k, p, finishId); else k.lathe([[r + .002, -d + .006], [r * .985, -d - .0005], [r * .93, -d - .0022], [0, -d - .0032]], mat(s.front === 'black' ? 'blackfilm' : 'white'));
  if (p.kind === 'kick') { const w = r * 1.12, black = s.front === 'black'; k.patch((u, v) => [(.5 - u) * w, -d - .0036, (v - .5) * w / 2 - r * .3], letters(`front:${p.brand}:${black}`, () => frontInk(p.brand), black ? [.83, .82, .78] : DARK_INK, { opacity: 1 }), 1, 1); }
  else { const step = 2 * PI / s.lugs, a = Math.round((-PI / 2 - .15) / step) * step, w = Math.min(.052, r * .36), y = d > .2 ? -d * .3 : -d * .5, out = s.bead ? .0042 : .0007; k.patch((u, v) => { const q = a + (u - .5) * w / r; return [cos(q) * (r + out), y - (v - .5) * w / 2, -sin(q) * (r + out)]; }, print(`badge:${p.brand}`, () => badge(p.brand), { metalness: .55, roughness: .3 }), 8, 1); }
  if (p.kind === 'snare') strainer(k, r, d, s, m);
  if (p.kind !== 'kick') k.at(spin(PI / s.lugs * 2 * Math.round((PI / 2 + .9) / (PI / s.lugs * 2))), () => k.at(new T.Matrix4().makeTranslation(r + (s.bead ? .0035 : 0) - .0003, d > .2 ? -d * .3 : -d * .5, 0).multiply(new T.Matrix4().makeRotationZ(-PI / 2)), () => { k.lathe([[.0068, 0], [.0066, .0012], [.0054, .0020], [.0042, .0017], [.0038, .0004]], m, 24); k.lathe([[.0039, .0005], [0, .0005]], mat('seat'), 16); })); // 숨구멍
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
/** 심벌 한 장. 세게 두드린 것은 가장자리가 머리카락만큼 물결친다(위로만. 벽에 기대도 파묻히지 않게). 테두리에는 1mm의 두께가 보인다. */
function plate(k, R, m, s, y = 0, flip = false) {
  const up = flip ? -1 : 1, top = bow(R, s), rough_ = struck(s).how === 'rows' ? .00006 : .00022, next = rolls(s.size * 31 + (flip ? 7 : 1)), waves = [5, 7, 11, 16, 23].map(n => [n, next() * 6.28, rough_ * (.4 + next() * .6) / sqrt(n / 5)]);
  const drift = (g, x, z, q) => { const a = Math.atan2(z, x); let d = 0; if (q > .4) for (const [n, at, w] of waves) d += w * (1 + sin(n * a + at)) * ((q - .4) / .6) ** 2; return d + (s.wave && flip ? .0042 * Math.max(0, (q - .88) / .12) * sin(18 * a) : 0); };
  const shape = (list, seg) => { const g = new T.LatheGeometry(list.map(([a, b]) => new T.Vector2(a, y + up * b)), seg), { position: pos, uv } = g.attributes; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), q = hypot(x, z) / R; pos.setY(i, pos.getY(i) + drift(g, x, z, q)); uv.setY(i, q); } return s.wave && flip ? smooth(g, list.length) : g; };
  k.add(shape(top, 160), m); const [r, h] = top.at(-1); k.add(shape([[r, h], [r + .00025, h - up * .0005], [r, h - up * .001], [r - .003, h - up * .0011]], 160), m);
}
function cymbal(k, p) {
  const s = SHAPES[p.id], R = s.size * IN / 2, m = bronze(s), y = p.kind === 'hihat' ? .012 : 0;
  plate(k, R, m, s, y); if (y) plate(k, R, m, s, -.014, true);
  // 브랜드는 드러머에게서 먼 쪽, 모델 이름은 가까운 쪽. 둘 다 드러머가 읽는 방향이다. 글자도 망치 자국을 따라 굽이친다. ink는 구멍을 비켜 앉은 자리와 크기 [가운데에서, 배율]
  const top = bow(R, s), map = once(`ink:${p.id}`, () => stamp(cymbalInk(p, s.finish, 1.5))), w = R * .46, h = w * 2 / 3, color = PALE_INK.has(s.finish) ? [.74, .66, .50] : [.012, .010, .008];
  const [[up, big], [low, small]] = s.ink ?? [[.62, 1], [.62, 1]];
  for (const [z, a, b, f] of [[-up, 0, 2 / 3, big], [low, 2 / 3, 1, small]]) k.patch((u, v) => { const x = (u - .5) * w * f, q = R * z + (v - .5) * h * 1.125 * (b - a) * f; return [x, y + heightAt(top, hypot(x, q)) + .0002, q]; }, bronze(s, { key: p.id, map, color }), 14, 8, a, b);
}
/** 카우벨의 겉면. 새것은 이음매나 망치 자국뿐이다. mm은 [둘레, 길이], worn은 그 위에 얹을 닳은 자국(wear.js). inner면 종의 속이라 틈만 뚫린다 */
function bellSkin(paint, mm, worn = null, inner = 0) {
  const make = () => {
    const [kind, tone, rough = .3, dents = 0] = paint, solid = kind === 'solid', field = !worn && (solid || dents) && bellField({ mm, paint: solid, dents }), copper = coatOf(paint) === 'copper';
    return clad(new T.MeshStandardMaterial({ metalness: 1, roughness: rough, side: T.DoubleSide, normalMap: field ? texture(field.bake()) : null, ...(worn && aging(worn)) }), 'bell', { uSpray: shared('spray'), uBell: new T.Vector4(...mm, solid ? 1 : 0, inner && inner < 1 ? inner : dents && !solid ? 1.5 : 1), uCore: rgb(solid ? [.27, .265, .26] : copper ? [.34, .33, .32] : tone.map(x => Math.min(1, x * 1.28))), uWorn: new T.Vector3(inner ? 0 : 1, copper ? 1 : 0, worn?.crack ? 1 : 0), uTone: (solid ? [tone, [.42, .43, .45], [.42, .43, .45]] : [tone, tone.map(x => x * .8), dents ? tone.map((x, i) => x * [.52, .42, .42][i]) : tone]).map(rgb) });
  };
  return worn ? make() : once(`bell:${JSON.stringify([paint, mm])}`, make);
}
/** 닳으면 무엇이 벗겨지는가: 칠, 구리 도금, 없음(맨 쇠) */
const coatOf = ([kind, tone]) => (kind === 'solid' ? 'paint' : tone[0] > tone[2] * 1.8 ? 'copper' : null);
const roundOf = p => { const q = SHAPES[p.id].size / 5.5; return [4 * (.035 + .0475) * q * .93, .17 * q].map(x => Math.round(x * 1000)); }, bellOf = (p, wear) => { const { paint } = SHAPES[p.id]; return ['bell', { seed: wear.seed ?? 1, wear: +wear, mm: roundOf(p), coat: coatOf(paint), dents: paint[3] ?? 0 }]; };
/** 카우벨: 모서리가 둥근 납작한 종. 뒤가 좁고 앞의 입은 뚫려 있다. */
function cowbell(k, p, wear = 0) {
  const s = SHAPES[p.id], q = s.size / 5.5, mm = roundOf(p), worn = wear > 0 ? cast(...bellOf(p, wear)) : null, crack = worn?.crack && crackAt(worn.crack), N = crack ? 168 : 72, skinM = bellSkin(s.paint, mm, worn), steel = mat(s.paint[0] === 'solid' ? 'black' : 'chrome'), chrome = mat('chrome');
  const topAt = z => (.0150 + .0765 * (z + .07)) * q; // 윗면의 높이. z는 5½인치 종에서 잰 자리
  const ring = (z, inset = 0) => { const t = (z + .07) / .17, w = (.026 + .018 * t) * q - inset, h = topAt(z) - inset, out = []; // 둥근 네모. 밑면 가운데에서 시작해 이음매가 보이지 않는다
    for (let i = 0; i <= N; i++) { const a = i / N * 2 * PI - PI / 2, x = cos(a), y = sin(a), n = Math.abs(x) ** 5 + Math.abs(y) ** 5, e = n ** -.2, X = Math.max(-w, Math.min(w, x * e * w)), Y = Math.max(-h, Math.min(h, y * e * h)), g = split(i / N, (1 - t) * mm[1]), a5 = (X / w) ** 5, b5 = (Y / h) ** 5, l = hypot(a5, b5) || 1; out.push([X + a5 / l * g, Y + b5 / l * g, z * q]); } return out; };
  const split = (u, e) => { if (!crack || e >= crack.long) return 0; const x = (u - crack.u(Math.max(0, e))) * mm[0], open = crack.wide(Math.max(0, e)) / crack.wide(0); return open * Math.exp(-Math.abs(x) / 24) * (x > 0 ? .0036 : -.0012); }; // 깨진 자리의 한쪽은 벌어져 나오고 한쪽은 들어간다
  const skin = (rings, material) => { const g = new T.PlaneGeometry(1, 1, N, rings.length - 1), pos = g.attributes.position, uv = g.attributes.uv; rings.forEach((r, j) => r.forEach((v, i) => { const o = j * (N + 1) + i; pos.setXYZ(o, ...v); uv.setXY(o, i / N, (v[2] / q + .07) / .17); })); g.computeVertexNormals();
    const n = g.attributes.normal, v = new T.Vector3(); rings.forEach((_, j) => { const a = j * (N + 1), b = a + N; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }); k.add(g, material); };
  skin([ring(-.066, .4 * topAt(-.07)).map(([x, y, z]) => [x * .02, y * .02, z - .004 * q]), ring(-.0695, .0055 * q), ring(-.0697, .003 * q), ring(-.0690, .001 * q), ...[-.0672, -.045, -.02, .005, .03, .05, .07, .085, .0975, .0992].map(z => ring(z)), ring(.0999, .0003), ring(.1, .0008), ring(.0996, .0014)], skinM);
  const inner = [ring(.0996, .0014), ring(.098, .0017), ring(.03, .0018), ring(-.06, .0020)]; if (s.paint[3] && !crack) skin(inner.map(r => r.reverse()), mat('black')); else skin(inner, worn ? bellSkin(s.paint[3] ? ['black', [.024, .024, .027], .26] : s.paint, mm, worn, s.paint[3] ? .05 : 1) : skinM); // 두드린 구리 종은 속이 검다
  const y = -topAt(-.05), z = -.047 * q; // 받침: 구부린 쇠띠를 붙이고 나비 나사로 봉을 문다
  for (const x of [-1, 1]) k.box([x * .0112, y - .0055, z], [.0026, .0165, .024], steel, .0011); k.box([0, y - .0128, z], [.025, .0026, .024], steel, .0011);
  k.tube([-.0125, y - .0065, z], [-.021, y - .0065, z], .0034, chrome, .0034, 16); k.tube([-.0125, y - .0065, z], [-.0145, y - .0065, z], .0058, chrome, .0058, 6); k.tube([-.0205, y - .0065, z], [-.0245, y - .0065, z], .005, chrome, .0044, 18); for (const a of [-1, 1]) k.box([-.0235, y - .0065 + a * .0072, z], [.0036, .0105, .0072], chrome, .0017);
  if (s.ridge) k.box([0, topAt(.09) + .0025, .088 * q], [.062 * q, .007, .011], mat(s.metal ?? 'chrome'), .003); // 입 가까이에 붙인 치는 턱
  const w = .030 * q; k.patch((u, v) => { const at = .030 + (v - .5) * w * .5 / q; return [(u - .5) * w, topAt(at) + .0005, at * q]; }, letters(`front:${p.brand}:${s.paint[0]}`, () => frontInk(p.brand), s.paint[0] === 'solid' ? [.80, .79, .76] : DARK_INK, { opacity: 1 }), 1, 1);
}

/** 새것은 한 번 만들어 모두가 나눠 쓴다 */
const built = new Map(), whole = (key, make) => { if (!built.has(key)) { const k = new Kit(); make(k); built.set(key, k.build()); } return built.get(key).clone(); };
/** 닳은 것은 그 악기만의 것이고 모습이 언제나 하나다. 새 모습을 만들면 앞의 도형과 그림은 그래픽 메모리에서 내린다(아직 화면에 있으면 저절로 다시 올라간다). 재질은 내리지 않는다. 내리면 셰이더까지 지워져 다음 모습에서 다시 만드느라 멈칫한다 */
const aged = new Map();
function owned(wear, key, make) {
  const { seed = 1 } = wear, look = `${wear}|${key}`, was = aged.get(seed); if (was?.look === look) return was.part.clone();
  was?.part.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); const { normalMap, bumpMap } = o.material; if (bumpMap) { normalMap.dispose(); bumpMap.dispose(); } });
  const k = new Kit(); make(k); const part = k.build(); aged.set(seed, { look, part }); return part.clone();
}
const specOf = x => ({ ...SHAPES[x.id], ply: plyOf(x) });
/** 북에 끼운 헤드 한 장. 하피는 아래에서 보면 글자가 바로 읽힌다 */
function fitted(p, finishId, x, side, wear) {
  const { r, d } = sizeOf(p), low = side === 'bottom', spec = x ? specOf(x) : stock(p.kind, side), key = `film:${x?.id ?? JSON.stringify(spec)}:${r}:${low ? d : ''}`, make = k => k.at(low ? new T.Matrix4().makeTranslation(0, -d, 0).multiply(new T.Matrix4().makeRotationX(PI)) : new T.Matrix4(), () => film(k, r, spec, x?.brand, wear, true));
  if (!(wear > 0)) return whole(key, make);
  const open = wear >= 1 && p.kind === 'kick' && !SHEER.has(spec.film); return owned(wear, `${key}:${open ? `${p.id}:${finishId}` : ''}`, k => { make(k); if (open) lining(k, p, finishId); });
}
/** 악기 하나. head와 reso는 끼운 상피와 하피의 상품. size는 헤드만 보일 때의 지름(인치), wear와 low는 상피와 하피가 닳은 모습(store.js의 wornLook. 0 새것, 1 찢어지거나 깨짐) */
export function model(id, finishId = null, head = null, size = null, wear = 0, reso = null, low = 0) {
  const p = product(id); if (p.made) return makers.made(p);
  if (isDrum(p)) {
    const g = whole(`${id}|${finishId}`, k => drum(k, p, finishId)); g.add(...fitted(p, finishId, head, 'top', wear).children);
    if (p.kind !== 'kick') g.add(...fitted(p, finishId, reso, 'bottom', low).children); else if (SHEER.has(SHAPES[head?.id]?.film)) g.add(...whole(`lining:${id}:${finishId}`, k => lining(k, p, finishId)).children);
    return g;
  }
  const key = `${id}|${finishId}|${size}`, make = k => {
    if (p.kind === 'head') { const r = size * IN / 2; film(k, r, specOf(p), p.brand, wear); k.lathe([[r + .001, -.013], [r + .007, -.013], [r + .008, -.010], [r + .007, -.006], [r + .001, -.006], [r + .001, -.013]], mat(p.brand === 'Aquarian' ? 'brim' : 'alu')); }
    else if (p.kind === 'cowbell') cowbell(k, p, wear);
    else if (p.kind === 'stick') pairOf(k, p, finishId);
    else cymbal(k, p);
  };
  return wear > 0 ? owned(wear, key, make) : whole(key, make);
}
/** 곧 보일 닳은 모습을 화면 뒤에서 미리 셈해 둔다. 다 되면 model()이 바로 나온다 */
export function foresee(id, head, wear, size = null) {
  const p = product(id); if (!(wear > 0) || p.made) return Promise.resolve();
  return foretell(...(p.kind === 'cowbell' ? bellOf(p, wear) : p.kind === 'head' ? filmOf(specOf(p), size * IN / 2, wear) : filmOf(head ? specOf(head) : stock(p.kind), sizeOf(p).r, wear)));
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
/** 돌려 깎은 나무 한 토막. 그림의 세로는 뒤끝 0에서 팁 1까지 */
function turned(k, profile, m, len, seg) { const g = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(Math.max(r, .00001), y)), seg), { position: pos, uv } = g.attributes; for (let i = 0; i < pos.count; i++) uv.setY(i, pos.getY(i) / len * 1000); k.add(g, m); }
/** 스틱의 나무. 결이 뒤끝에서 팁까지 곧게 선다 */
const timber = (tone, len, burnt) => finish(['satin', tone.map((x, i) => x * (burnt ? [.30, .22, .20] : [.74, .68, .60])[i]), tone, tone.map(x => Math.min(1, x * (burnt ? 1.45 : 1.16))), 'up'], { ...FAR, r: 7.2, d: len, lugs: -1 });
/** 파는 스틱 한 자루. 실제로 잰 굵기 그대로 깎고, 손잡이 코팅과 글자를 입힌다. */
function realStick(k, p, finishId) {
  const s = SHAPES[p.id], body = timber(s.tone, s.len, s.burnt), cut = s.nylon, mm = list => list.map(([a, d]) => [d / 2000, (s.len - a) / 1000]).reverse();
  const part = (a, b, m) => { const at = q => { let i = 1; while (s.profile[i][0] < q) i++; const [x, u] = s.profile[i - 1], [y, v] = s.profile[i]; return u + (v - u) * (q - x) / (y - x); }; turned(k, mm([[a, at(a)], ...s.profile.filter(q => q[0] > a && q[0] < b), [b, at(b)]]), m, s.len, 28); };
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
  const { d, len, wood, tip, shape } = { ...STICK, ...spec }, r = d / 2, body = timber(WOODS[wood] ?? WOODS.히코리, len), end = TIPS[shape] ?? TIPS.acorn, neck = end[0][1];
  const mm = list => list.map(([a, b]) => [a / 1000, b / 1000]), head = end.map(([a, b]) => [a, len - b]);
  turned(k, mm([[0, 0], [r * .62, .4], [r * .92, 2], [r, 5], [r, len * .735], [r * .92, len * .80], [r * .68, len * .865], [r * .46, len - neck - 10], [head[0][0], len - neck]]), body, len, 28);
  turned(k, mm([...head, [0, len]]), tip === '나일론' ? mat('white') : body, len, 24);
  return k.build();
}
export { T };
