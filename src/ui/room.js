// 내 드럼의 방: 가구 앞을 옆으로 걸어 다니고, 악기를 꺼내 손에 들고 친다. 가구의 빛은 미리 구워 두었고(art/room.py) 악기는 어디서나 쓰는 모형 그대로다.
import { h, calm } from './dom.js';
import { renderer, takeOver, holds, topper } from './stage.js';
import { T, model, foresee, halves } from '../models.js';
import { product } from '../gear.js';
import { arrange, lay, dropAt, free, stack, suits, tierOf, TIERS, KIN, RACK, PITCH, STOOP, isCymbal, canStrike, strokeAt, apart } from '../room.js';
import { foley } from '../foley.js';
import * as S from '../store.js';

const DEG = Math.PI / 180, { sin, cos, tan, min, max, abs, hypot, round, floor, exp, PI } = Math;
const FOV = 30, HALF = tan(FOV * DEG / 2), OPEN = { head: .56, snare: .43 }, WIDE = 97, AJAR = .94, CLEAR = .34; // OPEN 서랍이 나오는 길이, WIDE 문이 열리는 각도, AJAR 문이 옆으로 다 비켜난 때, CLEAR 악기가 가구를 다 빠져나오는 때
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = t => t * t * t * (t * (6 * t - 15) + 10), soft = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;

// ── 가구와 무늬: 한 번 불러 두고 계속 쓴다 ────────────
let loading = null, lit = null;
const file = name => `room/${name}`, pictures = {};
function picture(name, { tile = true, flip = true } = {}) {
  return pictures[name] ??= new Promise((ok, no) => new T.TextureLoader().load(file(`${name}.webp`), t => {
    t.colorSpace = T.SRGBColorSpace; t.flipY = flip; t.anisotropy = tile ? 8 : 1;
    if (tile) t.wrapS = t.wrapT = T.RepeatWrapping; else { t.channel = 1; t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
    ok(t);
  }, undefined, () => { delete pictures[name]; no(new Error(name)); }));
}
/** 도형 파일: 머리말(JSON) 뒤에 정수로 줄인 좌표들이 이어진다. */
const shapes = () => loading ??= fetch(file('room.bin')).then(r => { if (!r.ok) throw new Error('room.bin'); return r.arrayBuffer(); }).then(buf => {
  const size = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), base = 4 + size, out = { light: head.light, bays: {} };
  for (const q of head.parts) {
    const g = new T.BufferGeometry(), wide = (Kind, at, n) => new Kind(buf, base + at, n), spread = (src, lo, span, n) => { const a = new Float32Array(src.length); for (let i = 0; i < a.length; i++) a[i] = lo[i % n] + src[i] / 65535 * span[i % n]; return new T.BufferAttribute(a, n); };
    g.setAttribute('position', spread(wide(Uint16Array, q.p, q.n * 3), q.lo, q.span, 3)); g.setAttribute('normal', new T.BufferAttribute(wide(Int8Array, q.q, q.n * 3), 3, true));
    g.setAttribute('uv', spread(wide(Uint16Array, q.a, q.n * 2), q.u0, q.us, 2)); g.setAttribute('uv1', new T.BufferAttribute(wide(Uint16Array, q.b, q.n * 2), 2, true)); g.setIndex(new T.BufferAttribute(wide(Uint16Array, q.i, q.k), 1));
    (out.bays[q.bay] ??= []).push({ ...q, g });
  }
  return out;
}).catch(e => { loading = null; throw e; });

const SURFACE = { // 그림, 곱하는 색(선형), 거칠기, 비치는 정도, 금속
  wood: ['wood', [.62, .50, .42], .40, .55], floor: ['floor', [.62, .55, .50], .34, .8], wall: ['wall', [.42, .44, .43], .95, 0], felt: [null, [.036, .034, .033], 1, 0],
  brass: [null, [.70, .52, .25], .28, 1, 1], glow: [null, [1, .74, .46], 1, 0],
};
const skins = {};
function skin(name, type, env, power) {
  const [pic, color, roughness, shine, metalness = 0] = SURFACE[name], tint = new T.Color().setRGB(...color);
  return skins[`${name}|${type}`] ??= (async () => {
    if (name === 'glow') return new T.MeshBasicMaterial({ color: tint.multiplyScalar(4) });
    const [map, lightMap] = await Promise.all([pic && picture(pic), picture(`light-${type}`, { tile: false })]);
    if (metalness) return new T.MeshStandardMaterial({ color: tint, roughness, metalness, envMap: env, envMapIntensity: .8 });
    const m = new T.MeshStandardMaterial({ map, color: tint, roughness, envMap: env, envMapIntensity: shine });
    m.lightMap = lightMap; m.lightMapIntensity = power * PI; // 구운 빛은 이미 밝기라서 PI를 곱해 되돌린다
    // 밝기는 구운 빛만 쓴다. 비치는 빛도 그늘진 곳에서는 약하게.
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance = lightMapIrradiance; radiance *= clamp( dot( lightMapIrradiance, vec3( .16 ) ), 0., 1.1 );'); };
    m.customProgramCacheKey = () => 'room';
    return m;
  })().catch(e => { delete skins[`${name}|${type}`]; throw e; });
}
/** 악기에 비치는 방: 따뜻한 띠 조명, 왼쪽 창, 어두운 벽 */
export function surroundings(gl) {
  if (lit) return lit;
  const room = new T.Scene(), glow = (c, v) => new T.MeshBasicMaterial({ color: new T.Color().setRGB(c[0] * v, c[1] * v, c[2] * v), side: T.DoubleSide });
  const panel = (x, y, z, w, d, v, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), glow(c, v)); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); }, warm = [1, .84, .64], day = [.80, .89, 1];
  room.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), glow([.20, .188, .18], 1)));
  const under = new T.Mesh(new T.CircleGeometry(14, 24), glow([.13, .098, .074], 1)); under.rotation.x = -PI / 2; under.position.y = -3; room.add(under);
  panel(0, 6, 3.2, 9, .9, 13, warm); panel(0, 7, -1, 7, 2.4, 3.2, warm); panel(-7, 2.6, 3.4, 2.2, 4.6, 4.6, day); panel(-7.4, 2.4, .2, 1.2, 4.2, 2.6, day); panel(6.6, 2.2, 4, 1.5, 4.4, 3.4, warm); panel(1.8, .6, 9, 4.6, 1.6, .95, warm); panel(4, 1, -7, 3, 2, 1.6, warm); panel(-3.2, .4, 7.5, 1.4, 5, .02, day); panel(4.6, .2, 6.2, 1.2, 5, .02, day); panel(0, 2.7, 5.6, 8, .5, 7, warm); panel(0, -.6, 9.5, 16, 2.2, .035, warm); // 끝의 둘은 장의 띠 조명과 어두운 앞쪽. 닦은 심벌은 이것이 비쳐야 거울처럼 보인다
  const pm = new T.PMREMGenerator(gl); lit = pm.fromScene(room, .025).texture; pm.dispose();
  return lit;
}
let round_ = null; // 바닥에 드리우는 부드러운 그림자
function shade() {
  if (round_) return round_;
  const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const q = hypot(i % n - 63.5, floor(i / n) - 63.5) / 64; im.data[i * 4 + 3] = 255 * (q >= 1 ? 0 : soft(1 - q) ** 1.15); }
  g.putImageData(im, 0, 0);
  return (round_ = new T.CanvasTexture(c));
}
/** 베이스 드럼이 구르지 않게 양옆에 괴는 펠트 쐐기. 22인치에 맞춘 크기이고 앞뒤 길이는 1m */
function wedges() {
  const R = .299, up = .312, side = s => { const p = new T.Shape(); p.moveTo(s * .10, 0); for (let a = 22; a <= 48; a += 4) p.lineTo(s * R * sin(a * DEG), up - R * cos(a * DEG)); p.lineTo(s * .250, 0); return p; };
  const g = new T.ExtrudeGeometry([side(1), side(-1)], { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g;
}
const panes = { snare: [.507, 1.168, .47], cymbal: [.547, 1.623, .47], kick: [.687, 1.436, .5], tom: [.547, 1.653, .47], head: [.477, .971, .40] }; // 문 한 짝: 너비, 높이, 손잡이 높이의 몫
const fronts = { head: { drawer0: [.12, .776, .63] }, snare: { drawer0: [.307, .489, .482], drawer1: [.117, .299, .482] } }; // 서랍 앞판: 아래, 위, z
const FACE = { snare: .51, cymbal: .57, kick: .65, tom: .57, head: .38 }; // 닫힌 문의 바깥 면(손잡이 빼고)
const DOOR = { doorL: '왼쪽 문', doorR: '오른쪽 문' };
/** 문과 서랍은 사람이 여닫은 그대로 남는다(state.doors). 0 닫힘 ~ 1 다 열림. 저절로 닫히는 것은 없다. */
const LEAVES = { snare: { ...DOOR, drawer0: '위 서랍', drawer1: '아래 서랍' }, cymbal: DOOR, kick: DOOR, tom: DOOR, head: { doorL: '위 장 왼쪽 문', doorR: '위 장 오른쪽 문', drawer0: '아래 서랍' } };
const leaf = (b, d) => `${b.type}${b.n}${d}`, isDoor = d => d.startsWith('door'), isTray = d => d.startsWith('drawer');
const glass = () => glass.m ??= new T.MeshStandardMaterial({ color: 0, roughness: .03, envMap: lit, envMapIntensity: .75, transparent: true, blending: T.AdditiveBlending, depthWrite: false });

// ── 악기 하나 ─────────────────────────────────────────
/**
 * 방 하나. onpick(uid) 악기를 골랐을 때, onwalk(가구) 다른 가구 앞에 섰을 때, onstrike(uid, 친 자리) → 울림을 잡는 함수의 약속,
 * onfail() 가구를 불러오지 못했을 때, onstash(uid) 편집하며 보관함에 넣을 때, onrack(자리, uid) 악기를 옮겨 놓았을 때, ondoor() 문이나 서랍을 여닫았을 때.
 */
export function roomStage(state, { onpick, onwalk, onstrike, onfail, onstash, onrack, ondoor, start = null }) {
  const gl = renderer();
  if (!gl) return null;
  const pad = h('div', { class: 'room-pads' }), box = h('div', { class: 'gl room-gl' }, pad), bar = h('i'), names = h('nav', { class: 'room-pages', 'aria-label': '가구' });
  const scene = new T.Scene(), front = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .05, 24), env = surroundings(gl);
  scene.environment = front.environment = env;
  const key = new T.DirectionalLight(0xffeedb, 0); key.position.set(-.9, 1.6, 1.8); front.add(key, key.target);
  let bays = [], ready = false, size = '', aspect = .7, wide = 390, tall = 584, asked = false, before = 0;
  let at = 0, goal = 0, speed = 0, drag = null, moved = false, stood = -1; // at: 지금 선 자리(가구 번호, 걷는 중에는 소수)
  let held = null; // 꺼낸 악기: { it, t 0(가구)~1(손), dir, az, el, zoom, … }
  let moving = null, editing = false; const flying = [], fresh = new Set(), veil = { r: 0, b: 0 }; let cover = null; // moving 옮기는 악기, flying 보관함을 오가는 악기, fresh 편집하며 방금 넣어 자리를 비워 둔 것, veil 보관함이 가린 너비와 높이(px). 그만큼 물러서서 다 보이게 한다
  const noise = foley();
  const { doors } = state, ajar = { ...doors }; // doors 사람이 여닫은 자리, ajar 지금 그려진 자리
  const opened = (b, d) => ajar[leaf(b, d)] ?? 0, want = (b, d) => doors[leaf(b, d)] ?? 0;

  // ── 방 짓기 ──
  const layout = () => arrange(state.gear, state.racks, fresh);
  /** 자리를 다시 정한다. 남아 있는 가구와 모형은 그대로 쓰고, 자리가 바뀐 악기는 미끄러지거나 꺼내져 옮겨 간다. */
  function plan() {
    const old = new Map(bays.flatMap(b => b.items.map(it => [it.uid, it]))), was = new Map(bays.map(b => [b.type + b.n, b])), here = bays[goal], here_ = here?.i, stay = new Set(), rides = [], seen = new Map([...old.values()].filter(it => it.home && it.set && it.g?.parent && !away(it) && it !== held?.it && abs(it.bay - at) < 1.6).map(it => [it.uid, { b: bays[it.bay], slot: it.slot, n: [...it.now ?? it.slot.at], p: it.g.getWorldPosition(V()) }]));
    const next = layout(), kept = new Set(next.map(b => b.type + b.n)), side = s => (s.lean === 80 ? 2 : 0), mate = (a, id, row) => a && a.b.type + a.b.n === id && a.slot.row === row;
    bays = next.map((b, i) => {
      const id = b.type + b.n, same = was.get(id), items = b.slots.map(slot => {
        const it = old.get(slot.uid) ?? { uid: slot.uid }, from = seen.get(slot.uid), x = side(slot); // 같은 단에서도 옆의 것과 순서가 바뀌면 서로 지나가야 하므로 꺼내서 옮긴다
        const still = mate(from, id, slot.row) && !b.slots.some(o => { const a = seen.get(o.uid); return mate(a, id, slot.row) && (a.n[x] - from.n[x]) * (o.at[x] - slot.at[x]) < 0; });
        if (from && !still && kept.has(it.home)) rides.push([it, from]); it.now = still ? from.n : null; it.sliding = false;
        Object.assign(it, { home: id, slot, bay: i, set: false, want: null, gone: Boolean(S.gearOf(state, slot.uid)?.stored) }); stay.add(it); return it;
      });
      was.delete(id); if (same?.group) same.group.position.x = i * PITCH;
      return Object.assign(same ?? { group: null, pads: h('div', { role: 'group' }) }, b, { i, items, done: false });
    });
    for (const b of was.values()) { b.group?.removeFromParent(); b.pads.remove(); b.blobs?.dispose(); b.chocks?.dispose(); }
    for (const it of old.values()) if (!stay.has(it) && !flying.some(f => f.it === it)) it.g?.removeFromParent();
    const shift = bays.includes(here) ? here.i - here_ : 0; at += shift; goal += shift; // 앞의 가구가 생기거나 없어져도 서 있던 가구 앞에 그대로 선다
    goal = clamp(goal, 0, bays.length - 1); at = clamp(at, 0, bays.length - 1);
    for (const it of stay) if (it.trip) { it.trip.p.x += shift * PITCH; it.trip.nth = rides.length; }
    for (const [i, [it, from]] of rides.entries()) if (!it.gone) { from.p.x += shift * PITCH; it.trip = { p: from.p, from, step: 0, nth: i }; }
    const known = new Set(bays.flatMap(b => Object.keys(LEAVES[b.type]).map(d => leaf(b, d)))); for (const k of Object.keys(doors)) if (!known.has(k)) { delete doors[k]; delete ajar[k]; } // 없어진 가구의 문은 잊는다
    bays.forEach(wire); label(); if (ends) ends[1].position.x = (bays.length - 1) * PITCH;
  }
  const itemOf = uid => { for (const b of bays) for (const it of b.items) if (it.uid === uid) return it; return null; };

  let ends = null; // 줄의 양 끝에서도 벽과 마루가 이어진다
  async function furnish(b) {
    if (!b.group) {
      const group = b.group = new T.Group(); group.position.x = b.i * PITCH; group.visible = false; scene.add(group);
      b.nodes = {};
      const kit = await shapes(), parts = kit.bays[b.type], mats = {};
      await Promise.all([...new Set(parts.map(q => q.mat))].map(async m => { mats[m] = await skin(m, b.type, env, kit.light[b.type]); }));
      for (const q of parts) { const n = b.nodes[q.node] ??= new T.Group(); n.position.set(...q.pivot); n.add(new T.Mesh(q.g, mats[q.mat])); group.add(n); }
      for (const side of ['doorL', 'doorR']) if (b.nodes[side]) { const [w, tall_] = panes[b.type], m = new T.Mesh((glass.g ??= {})[b.type] ??= new T.PlaneGeometry(w - .046, tall_ - .046), glass()); m.position.set(side === 'doorL' ? w / 2 : -w / 2, tall_ / 2, .010); m.renderOrder = 3; b.nodes[side].add(m); }
      ends ??= [-1, 1].map(s => { const e = new T.Group(); for (const q of parts.filter(x => ['shell', 'skirt'].includes(x.node))) { // 끝의 빛을 그대로 늘인다
        const g = q.g.clone(), p = g.attributes.position, u = g.attributes.uv1.clone(), n = [...Array(u.count).keys()], near_ = (i, k) => abs(p.getX(k) - s * PITCH / 2) + abs(p.getY(k) - p.getY(i)) + abs(p.getZ(k) - p.getZ(i));
        for (const i of n) { const k = n.reduce((a, b) => (near_(i, b) < near_(i, a) ? b : a)); u.setXY(i, q.g.attributes.uv1.getX(k), q.g.attributes.uv1.getY(k)); } g.setAttribute('uv1', u);
        for (let k = 1; k < 3; k++) { const m = new T.Mesh(g, mats[q.mat]); m.position.x = s * PITCH * k; e.add(m); }
      } if (s > 0) e.position.x = (bays.length - 1) * PITCH; scene.add(e); return e; });
    }
    const list = b.slots.filter(x => x.blob); if ((b.blobs?.count ?? 0) === list.length && (b.chocks?.count ?? 0) === b.slots.filter(x => x.kind === 'kick').length) return;
    if (b.blobs) { b.blobs.removeFromParent(); b.blobs.dispose(); b.blobs = null; }
    const kicks = b.slots.filter(x => x.kind === 'kick').length; b.chocks?.removeFromParent(); b.chocks?.dispose(); b.chocks = null;
    if (kicks) { const m = b.chocks = new T.InstancedMesh(wedges.g ??= wedges(), wedges.m ??= new T.MeshStandardMaterial({ color: new T.Color().setRGB(.030, .028, .027), roughness: 1 }), kicks); m.frustumCulled = false; b.group.add(m); }
    if (list.length) { const m = b.blobs = new T.InstancedMesh(shade.g ??= new T.PlaneGeometry(2, 2), shade.m ??= new T.MeshBasicMaterial({ map: shade(), color: 0, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), list.length); m.renderOrder = 1; m.frustumCulled = false; b.group.add(m); }
  }
  const M = new T.Matrix4(), Q = new T.Quaternion();
  /** 악기 밑의 그림자. tilt는 그림자가 놓인 면의 기울기: 0 바닥, 66 심벌장의 받침 */
  function blot(b, it, k) {
    const i = b.slots.filter(x => x.blob).indexOf(it.slot); if (i < 0 || !b.blobs) return;
    const [x, y, z, r, tilt = 0, long = 1] = it.slot.blob, a = it.slot.at, n = it.now ?? a, s = max(.001, it.gone ? 0 : k);
    b.blobs.setMatrixAt(i, M.compose(V(x + n[0] - a[0], y + n[1] - a[1] + (tilt ? 0 : .003), z + n[2] - a[2]), Q.setFromAxisAngle(V(1), (tilt - 90) * DEG), V(r * s, r * long * s, 1))); b.blobs.instanceMatrix.needsUpdate = true;
    if (it.slot.kind !== 'kick') return; const u = it.slot.r / .2794 * (it.gone || moving?.it === it || it.trip ? .001 : 1);
    b.chocks.setMatrixAt(b.slots.filter(x => x.kind === 'kick').indexOf(it.slot), M.compose(V(n[0], y, z0(it, n)), Q.identity(), V(u, u, it.slot.d * .66))); b.chocks.instanceMatrix.needsUpdate = true;
  }
  const z0 = (it, n) => n[2] + it.slot.d / 2;

  /** 모형을 (다시) 만든다. 헤드를 갈거나 더 닳으면 모습이 달라진다. */
  function dress(it) {
    const g = S.gearOf(state, it.uid); if (!g) return;
    const p = product(g.id), [head, reso] = ['top', 'bottom'].map(side => S.headOf(state, g, side)), [wear, low] = ['top', 'bottom'].map(side => S.wornLook(state, g, side)), look = [g.id, g.finish, head?.id, g.size, wear, reso?.id, low].join('|');
    if (it.look === look) return;
    it.look = look; it.wear = wear; it.p = p;
    if (!it.g) { it.g = new T.Group(); it.lay = new T.Group(); it.swing = new T.Group(); it.g.add(it.lay); it.lay.add(it.swing); }
    it.swing.clear(); it.top = it.low = null;
    const m = model(g.id, g.finish, head, g.size, wear, reso, low), box3 = new T.Box3().setFromObject(m);
    if (p.kind === 'hihat') { [it.top, it.low] = halves(m); it.swing.add(it.top, it.low); } else it.swing.add(m);
    it.lay.position.y = it.slot?.rest ? -box3.min.y : 0; // 스틱과 카우벨은 바닥에 앉힌다
    it.swing.position.set(0, 0, 0); it.swing.rotation.set(0, 0, 0); it.g.matrixWorld.identity(); it.lay.updateMatrixWorld(true); it.box = new T.Box3().setFromObject(it.lay); it.mid = it.box.getCenter(V()); it.dim = it.box.getSize(V()); it.r = max(it.dim.x, it.dim.z) / 2; it.flatBox = box3;
    it.kind = p.kind; it.res = new Set(); it.swing.traverse(o => { if (o.isMesh) { it.res.add(o.geometry); for (const k of ['map', 'bumpMap', 'normalMap', 'alphaMap']) if (o.material[k]) it.res.add(o.material[k]); } });
  }
  /** 장에서는 하이햇의 아래 장을 위 장 밑에 포개 둔다. 손에 들면 마주 본다. k: 1 포갬, 0 마주 봄 */
  function nest(it, k) { if (!it.top) return; const q = 1 - 2 * k; it.top.position.y = mix((held?.it === it ? held.part : 0) * .026, -.012, k); it.low.scale.y = abs(q) < .03 ? .03 : q; it.low.position.y = -.019 * k; }
  /** 가구 안에서의 자리와 방향 */
  function home(it, pos, turn) {
    const { slot } = it, b = bays[it.bay];
    if (!slot) return pos.set(camera.position.x, camera.position.y - 1.4, camera.position.z - 1), turn.identity();
    const [x, y, z] = it.now ?? slot.at, lean = slot.lean + (it.tip ?? 0) * 11, up = slot.r * (sin(lean * DEG) - sin(slot.lean * DEG)), out = slot.r * (cos(slot.lean * DEG) - cos(lean * DEG)); // 앞으로 숙일 때는 발을 딛고 선다
    pos.set(x + it.bay * PITCH, y + (it.tip ? up : 0), z + (it.tip ? out : 0) + (slot.drawer ? OPEN[b.type] * opened(b, slot.drawer) : 0));
    const lie = new T.Quaternion().setFromAxisAngle(V(1), lean * DEG), own = new T.Quaternion().setFromAxisAngle(V(0, 1), slot.turn * DEG);
    if (slot.lean === 90) turn.copy(own).multiply(lie); else turn.copy(lie).multiply(own);
  }
  function place(it) { home(it, it.g.position, it.g.quaternion); it.g.position.x -= it.bay * PITCH; nest(it, 1); } // 가구 묶음 안에서의 자리

  // ── 악기 만들기: 보이는 가구부터, 화면을 멈추지 않게 조금씩 ──
  let working = false;
  const span = more => .5 + (camera.position.z * HALF * aspect + more) / PITCH; // 화면에 드는 거리(칸)
  const near = () => bays.filter(b => abs(b.i - at) < span(0) || b.i === goal).sort((a, b) => abs(a.i - at) - abs(b.i - at)), next = () => bays.filter(b => abs(b.i - at) <= max(1, span(.2)));
  const missing = b => b.items.filter(it => !it.g || !it.set), idle = () => ready && !drag && !held && !moving && at === goal;
  const away = it => it === moving?.it || Boolean(it.trip) || flying.some(f => f.it === it);
  /** 한 번에 한 걸음씩: 모형 만들기, 그림 한 장 올리기, 놓기. 처음 보는 재질은 셰이더가 준비된 뒤에 놓아야 걷다가 멈칫하지 않는다. */
  function seat(b, it) {
    if (!it.load) { dress(it); it.load = [...it.res].filter(x => x.isTexture); return; }
    if (it.load.length) return gl.initTexture(it.load.pop());
    it.load = null; it.set = true; if (held?.it === it || away(it)) return; if (it.gone) return it.g.removeFromParent(); place(it); b.group.add(it.g);
  }
  let tripped = 0; // 이어서 실패한 횟수. 세 번이면 다시 부를 때까지 쉰다
  async function work() {
    if (working) return; working = true;
    try {
      for (;;) {
        const b = near().find(x => !x.done) ?? (idle() && next().find(x => !x.done)); if (!holds(api)) break;
        if (!b) { const c = idle() && bays[goal]; if (!c || c.keen) break; c.keen = true; await keen(c); continue; }
        const cold = !ready;
        await furnish(b); if (!holds(api)) break;
        for (const t0 = performance.now(); missing(b).length && performance.now() - t0 < (cold ? 40 : 7);) { const it = missing(b)[0]; if (!cold && it.load && !it.load.length) { await gl.compileAsync(it.g, camera, scene).catch(() => {}); if (missing(b)[0] !== it) continue; } seat(b, it); }
        b.group.visible = true;
        if (cold && !missing(b).length) { await gl.compileAsync(scene, camera).catch(() => {}); if (!holds(api)) break; }
        if (!missing(b).length) { b.done = true; tripped = 0; b.items.forEach(it => blot(b, it, held?.it === it || away(it) ? 0 : 1)); if (held?.it.bay === b.i) held.blur = false; }
        if (b.done && !ready && abs(b.i - at) < .6) { if (held && !held.it.g) dress(held.it); ready = true; box.classList.add('on'); gl.domElement.style.opacity = 1; performance.mark('room'); }
        draw(); await new Promise(ok => setTimeout(ok, 0));
      }
    } catch (e) { tripped += 1; console.error(e); if (holds(api) && !ready) onfail?.(); } finally { working = false; }
    if (!holds(api)) return;
    if (near().some(b => !b.done) && loading && tripped < 3) work(); else { tripped = 0; rest(); }
  }
  /** 앞에 선 가구의 악기를 꺼낼 때 쓸 셰이더를 미리 만든다: 흐린 배경, 손에 든 장면의 빛 */
  async function keen(b) {
    blurKit(); gl.setRenderTarget(mist.a); const jobs = [gl.compileAsync(scene, camera), gl.compileAsync(mist.scene, camera)]; gl.setRenderTarget(null);
    await Promise.all([...jobs, gl.compileAsync(mist.veil, camera), gl.compileAsync(b.group, camera, front)]).catch(() => {});
  }
  /** 멀리 떨어진 가구의 악기는 그래픽 메모리에서 내려놓는다. 다시 다가가면 하나씩 도로 올린다. */
  function rest() {
    const far = bays.filter(b => b.done && abs(b.i - at) > span(.2) + 1); if (!far.length) return;
    const live = new Set(bays.filter(b => !far.includes(b)).flatMap(b => b.items).concat(held?.it ?? []).flatMap(it => [...it.res ?? []]));
    for (const b of far) { b.done = false; for (const it of b.items) { it.set = false; if (it.g?.parent === b.group) it.g.removeFromParent(); for (const x of it.res ?? []) if (!live.has(x)) x.dispose(); } }
  }

  // ── 누를 수 있는 자리: 악기마다 진짜 단추가 따라다닌다 ──
  const nameOf = it => { const g = S.gearOf(state, it.uid), p = product(g.id); return [p.brand, p.name, g.size ? `${g.size}″` : p.size, editing && '보관함에 넣기'].filter(Boolean).join(' '); };
  function wire(b) {
    const tap = run => e => { if (moved) return; const f = e.detail && knob(e); if (f) return pull(b, f.d, 1); run(); };
    b.pads.className = `room-bay ${b.type}`; b.pads.setAttribute('aria-label', b.name);
    const mark = ({ slot }) => (slot.drawer && slot.kind === 'head' ? `left:${(26 + 48 * slot.k / max(1, b.slots.filter(x => x.drawer).length - 1)).toFixed(1)}%;top:14px` : `left:${slot.drawer ? '50%' : '20px'};top:50%`);
    for (const it of b.items) { it.pad = h('button', { class: `room-pad${isCymbal(it.slot.kind) || ['head', 'kick'].includes(it.slot.kind) ? ' disc' : ''}`, 'aria-label': nameOf(it), onclick: tap(() => { if (editing) return onstash(it.uid); if (abs(b.i - at) > .5) walk(b.i); onpick(it.uid); }), onfocus: () => { if (!drag && !held && abs(goal - b.i) > .5) walk(b.i); } }, h('i', { class: 'room-cut', style: mark(it) })); it.pad.it = it; }
    for (const d of Object.keys(LEAVES[b.type])) if (doors[leaf(b, d)] === undefined && only(b, d)) doors[leaf(b, d)] = ajar[leaf(b, d)] = 1;
    b.fronts = Object.entries(LEAVES[b.type]).map(([d, name]) => ({ b, d, el: h('button', { class: `room-pad leaf${isTray(d) ? ' tray' : ''}`, 'aria-label': name, 'aria-expanded': String(want(b, d) > .5), onclick: tap(() => pull(b, d, want(b, d) > .5 ? 0 : 1)) }) }));
    b.pads.replaceChildren(...b.fronts.map(f => f.el), ...b.items.map(it => it.pad)); pad.append(b.pads);
  }
  /** 문이나 서랍 하나를 여닫는다. 다른 것은 건드리지 않는다. 닫힌 것은 적지 않는다(서랍에 든 것뿐인 장의 서랍만 빼고) */
  function pull(b, d, to, now = false) { const k = leaf(b, d); if (to || only(b, d)) doors[k] = to; else delete doors[k]; if (now || calm()) ajar[k] = to; b.fronts?.find(f => f.d === d)?.el.setAttribute('aria-expanded', String(to > .5)); ondoor?.(); draw(); }
  const only = (b, d) => b.slots[0]?.drawer === d && b.slots.every(x => x.drawer); // 서랍에 든 것뿐이면 처음부터 열려 있다
  const under = (b, d) => d === 'drawer1' && opened(b, 'drawer0') > .45; // 위 서랍에 가린 아래 서랍
  const corner = V(), flat = (v, out) => { v.project(camera); out.x = (v.x + 1) / 2 * wide; out.y = (1 - v.y) / 2 * tall; return out; }, dot = {};
  /** slack: 44보다 낮을 때 위와 아래로 더 넓힐 수 있는 만큼(서로 붙은 서랍은 바깥쪽으로만). edge: 왼쪽 끝을 지키고 오른쪽으로만 넓힌다(겹친 심벌은 왼쪽이 보인다). least: 가장 좁은 너비 */
  function cling(el, points, matrix, slack = null, edge = false, least = 44) {
    let x0 = 1e5, x1 = -1e5, y0 = 1e5, y1 = -1e5;
    for (let i = 0; i < 8; i++) { corner.set(points[i & 1 ? 'max' : 'min'].x, points[i & 2 ? 'max' : 'min'].y, points[i & 4 ? 'max' : 'min'].z); flat(corner.applyMatrix4(matrix), dot); x0 = min(x0, dot.x); x1 = max(x1, dot.x); y0 = min(y0, dot.y); y1 = max(y1, dot.y); }
    if (slack) { const s = max(0, 44 - y1 + y0); y0 -= min(s, slack[0]); y1 += min(s, slack[1]); }
    const l = max(0, x0), r = min(wide, x1), side = edge || l === 0 || r === wide, w = max(least, side ? r - l : x1 - x0), hh = slack ? y1 - y0 : max(44, y1 - y0); // 화면 밖으로 나간 문도 보이는 쪽에서 44px은 잡힌다
    el.style.cssText = `width:${w.toFixed(1)}px;height:${hh.toFixed(1)}px;transform:translate(${(!side ? (x0 + x1 - w) / 2 : r === wide && !edge ? r - w : l).toFixed(1)}px,${((y0 + y1 - hh) / 2).toFixed(1)}px)`;
    return { x0, x1, y0, y1 };
  }
  /** 서랍에 촘촘히 누운 스틱은 옆의 것과 겹치지 않는 너비까지만 넓힌다. 겹치면 옆의 것이 잡힌다. */
  function roomy({ g, slot }, b) { if (tierOf(b.type, slot.row).how !== 'tray') return 44; const gap = min(...b.slots.filter(q => q.row === slot.row && q !== slot).map(q => abs(q.x - slot.x))); return min(44, gap * tall / (2 * HALF * g.getWorldPosition(corner).sub(camera.position).dot(camera.getWorldDirection(aim)))); }
  function pads() {
    for (const b of bays) {
      const on = b.done && abs(b.i - at) < .75 && !held; b.pads.classList.toggle('far', !on); if (!on) continue;
      for (const it of b.items) {
        const { slot } = it, shut = it.gone || away(it) || Boolean(slot.drawer) && (opened(b, slot.drawer) < .6 || under(b, slot.drawer)); // toggle에 undefined를 주면 매번 뒤집힌다
        it.pad.classList.toggle('far', shut); if (!shut) { it.g.updateMatrixWorld(true); cling(it.pad, it.box, it.g.matrixWorld, null, fanned(slot), roomy(it, b)); }
      }
      for (const f of b.fronts) { const n = b.nodes[f.d]; n.updateMatrixWorld(true); f.el.classList.toggle('far', under(b, f.d)); f.box = cling(f.el, faceOf(b, f.d), n.matrixWorld, isTray(f.d) && b.type === 'snare' ? (f.d === 'drawer0' ? [5, opened(b, f.d) > .5 ? 24 : 0] : [0, 24]) : null); }
    }
  }
  function faceOf(b, d) { if (isTray(d)) { const [lo, hi, z] = fronts[b.type][d]; return { min: V(-.48, lo, z - .01), max: V(.48, hi, z + .01) }; } const [w, tall_] = panes[b.type], s = d === 'doorR' ? -w : 0; return { min: V(s, 0, 0), max: V(s + w, tall_, .025) }; }

  // ── 쪽번호: 가구가 선 순서대로 하나씩 ──
  const STEP = 44, track = h('div', {}); let page = -1, along = -1; names.append(track);
  function label() { track.replaceChildren(bar, ...bays.map((b, i) => h('button', { 'aria-label': `${i + 1} ${b.name}`, onclick: () => walk(i) }, String(i + 1)))); names.hidden = bays.length < 2; page = along = -1; }
  /** 밑줄은 걷는 만큼 따라 움직이고, 번호가 넘치면 지금 번호가 가운데 온다. 사람이 번호줄을 밀어 두었으면 걸을 때까지 그대로 둔다. */
  function point() {
    const s = clamp(at, 0, bays.length - 1), i = round(s); if (along === s && page === i) return; along = s; bar.style.transform = `translateX(${s * STEP}px)`; names.scrollLeft = (s + .5) * STEP - names.clientWidth / 2;
    if (page === i) return; page = i; [...track.children].slice(1).forEach((el, k) => (k === i ? el.setAttribute('aria-current', 'page') : el.removeAttribute('aria-current')));
  }

  // ── 걷기 ──
  const reach = e => max(e.w / (2 * HALF * aspect) * wide / (wide - veil.r), e.h / (2 * HALF) * tall / (tall - veil.b));
  /** 서랍을 여는 만큼 위에서 내려다본다. */
  function gaze(b) { const to = STOOP[b.type], k = to ? soft(max(...Object.keys(fronts[b.type]).map(d => opened(b, d)))) : 0; return k ? Object.fromEntries(Object.keys(to).map(q => [q, mix(b.eye[q], to[q], k)])) : b.eye; }
  function stand() {
    const s = clamp(at, 0, bays.length - 1), i = floor(s), t = soft(s - i), [a, b] = [i, min(i + 1, bays.length - 1)].map(n => gaze(bays[n])), k = n => mix(a[n], b[n], t), d = mix(reach(a), reach(b), t), el = k('el') * DEG;
    camera.position.set(at * PITCH, k('y') + sin(el) * d, k('z') + cos(el) * d); camera.rotation.set(-el, 0, 0); camera.setViewOffset(wide, tall, veil.r / 2, veil.b / 2, wide, tall); camera.updateMatrixWorld(true);
    return d;
  }
  /** 한 칸은 걸어가고, 먼 곳은 어두워졌다 밝아지며 바로 선다. */
  function walk(i, quick = false) { const far = abs(clamp(i, 0, bays.length - 1) - at) > 1.6; goal = clamp(i, 0, bays.length - 1); if (quick) { at = goal; speed = 0; } if ((calm() || far) && at !== goal) return dip(() => { at = goal; speed = 0; }, () => bays[goal].done); work(); draw(); }
  function dip(run, until = () => true) { const c = gl.domElement; c.style.opacity = 0; setTimeout(() => { run(); work(); draw(); (function lit() { if (!holds(api)) return; if (until()) requestAnimationFrame(() => { c.style.opacity = 1; }); else setTimeout(lit, 30); })(); }, 180); }

  // ── 옮기기: 악기를 들어 다른 자리, 다른 가구에 놓는다 ──
  // 무엇도 선반이나 문을 뚫지 않는다. 가구에서는 곧장 앞으로(서랍에서는 위로) 빠져나오고, 열린 문은 그 끝을 돌아서 지난다.
  const fanned = s => s.lean > 60 && s.lean < 85 && !s.drawer; // 받침이나 선반에 겹쳐 기댄 것
  const rowOf = (b, row) => b.items.filter(it => it.slot.row === row && it !== moving?.it && !(it === held?.it && held.dir > 0) && !it.gone).map(it => ({ ...it.slot, it }));
  /** 꺼낸 것이 있던 자리는 좁혀지고, 옮겨 올 것이 있으면 비켜 준다. */
  function tidy() {
    const s = moving?.spot; for (const b of bays) for (const it of b.items) it.want = null;
    for (const b of bays) if (b.done || s?.b === b) for (const t of TIERS[b.type].keys()) {
      const row = b.n * TIERS[b.type].length + t, on = s?.b === b && s.row === row, list = rowOf(b, row).filter(q => !on || q.it !== s.swap);
      if (on) list.push({ ...moving.it.slot, x: s.x, it: moving.it });
      for (const q of lay(b.type, row, list) ?? []) q.it.want = q;
    }
    draw();
  }
  const facing = ({ lean, turn }, out) => { const lie = new T.Quaternion().setFromAxisAngle(V(1), lean * DEG), own = new T.Quaternion().setFromAxisAngle(V(0, 1), turn * DEG); return lean === 90 ? out.copy(own).multiply(lie) : out.copy(lie).multiply(own); };
  /** 놓인 방향으로 잰 크기. 악기의 자리에서 앞뒤, 위아래, 옆으로 얼마나 나와 있는지 */
  const bulk = it => it.box.clone().applyMatrix4(M.makeRotationFromQuaternion(facing(it.slot, Q)));
  const inFront = b => FACE[b.type] + .025, lid = (b, d) => fronts[b.type][d][1] + .03, reached = (b, d, o) => fronts[b.type][d][2] + OPEN[b.type] * o + .05; // 문 앞, 서랍 위, 나와 있는 서랍의 앞
  /** 가운데가 x인 것이 서 있어도 되는 앞자리: 닫힌 문 앞, 열렸거나 움직이는 문 끝의 바깥. q는 bulk(), y를 주면 나와 있는 서랍 앞까지 */
  function aisle(x, q, y = 9, now = opened) {
    let z = .45;
    for (const b of bays) {
      const c = x - b.i * PITCH, l = c + q.min.x, r = c + q.max.x, w = panes[b.type][0]; if (l > w + .1 || r < -w - .1) continue; z = max(z, inFront(b));
      for (const [d, s] of [['doorL', -1], ['doorR', 1]]) { const o = now(b, d); if (o > .02 && (o < AJAR ? (s < 0 ? l < 0 : r > 0) : s < 0 ? l < .004 - w : r > w - .004)) z = max(z, FACE[b.type] + w + .02); }
      for (const d of Object.keys(fronts[b.type] ?? {})) { const o = max(now(b, d), want(b, d)); if (o > .04 && y + q.min.y < lid(b, d)) z = max(z, reached(b, d, o)); }
    }
    return z - q.min.z;
  }
  /** a에서 b까지 옆으로 가는 동안 가장 앞으로 나와야 하는 자리 */
  const sweep = (a, b, need) => { const n = floor(abs(b - a) / .06) + 1; let z = need(b); for (let i = 0; i < n; i++) z = max(z, need(a + (b - a) * i / n)); return z; }, ahead = (a, b) => a + clamp(b - a, -.42, .42); // ahead 한 장면에 옆으로 가는 것도 여기까지
  const agape = (b, gates) => gates.every(d => opened(b, d) > (isDoor(d) ? AJAR : .97)), unbar = (b, gates) => { for (const d of gates) if (want(b, d) < .97) pull(b, d, 1); };
  /** 있던 데서 빠져나온다: 문이 비켜나면 곧장 앞으로, 서랍에서는 위로. from { b 가구, slot 자리, n 놓여 있던 곳 }. 다 나왔으면 true */
  function exit(p, q, { b, slot, n }, k) {
    if (!bays.includes(b)) { p.z = max(p.z, aisle(p.x, q)); return true; }
    const d = slot.drawer; unbar(b, slot.gates); if (!agape(b, slot.gates)) { p.set(b.i * PITCH + n[0], n[1], n[2] + (d ? OPEN[b.type] * opened(b, d) : 0)); return false; }
    if (d) return rise(p, q, lid(b, d), k); const z = aisle(p.x, q); p.z += (z + .02 - p.z) * k; return p.z > z;
  }
  /** 열린 서랍에서 위로 나온다. 스틱처럼 긴 것은 뒤끝이 위의 닫힌 문에 닿지 않게, 앞판 바로 위에서 앞으로 나온 다음에 더 오른다. k 이번 장면에 다가가는 몫. 다 나왔으면 true */
  function rise(p, q, up, k) { const z = aisle(p.x, q), brim = up - .026 - q.min.y, clear = p.z > z - .004; p.y += ((clear ? up + .02 - q.min.y : brim + .001) - p.y) * k; if (!clear && p.y > brim) p.z += (z + .01 - p.z) * k; return p.y > up - q.min.y; }
  const spotOn = (x, y, z) => { ray.setFromCamera(spot.set(x / wide * 2 - 1, 1 - y / tall * 2), camera); const { origin: o, direction: d } = ray.ray; return o.clone().addScaledVector(d, (z - o.z) / d.z); };
  const flatOn = (x, y, h_) => { ray.setFromCamera(spot.set(x / wide * 2 - 1, 1 - y / tall * 2), camera); const { origin: o, direction: d } = ray.ray; return o.clone().addScaledVector(d, d.y < -.02 ? (h_ - o.y) / d.y : 9); };
  function lift(it, f) {
    const b = bays[it.bay]; if (moving || it.trip || !it.g || it.gone || !b.done) return;
    const p = it.g.getWorldPosition(V()), c = flat(p.clone(), {}); moving = { it, f, dx: c.x - f.x + view.left, dy: c.y - f.y + view.top, p, k: 0, out: false, spot: null, row: null, x: 0, edge: 0, from: { b, type: b.type, row: it.slot.row, x: it.slot.x, slot: it.slot, n: [...it.now ?? it.slot.at] } }; moved = true; drag = null; it.tip = 0;
    scene.attach(it.g); blot(b, it, 0); noise.felt(.2); tidy();
  }
  /** 손가락 밑에서 가장 가까운 단과 자리. x는 가지런한 자리에 살짝 붙는다 */
  function seek(it, x, y) {
    const b = bays[clamp(round(spotOn(x, y, .4).x / PITCH), 0, bays.length - 1)], X = b.i * PITCH; let best = null;
    for (const [t, tier] of TIERS[b.type].entries()) {
      if (!suits(tier, it.slot) || tier.drawer && under(b, tier.drawer)) continue;
      const open = tier.drawer && opened(b, tier.drawer), out = OPEN[b.type] * open || 0, deep = tier.how === 'file', p = open > .5 ? flatOn(x, y, deep ? .45 : tier.y) : spotOn(x, y, tier.drawer ? fronts[b.type][tier.drawer][2] : tier.z ?? RACK.foot);
      let to = deep ? (open > .5 ? clamp(p.z - out, .1, .5) : .5) : clamp(p.x - X, -.52, .52); if (tier.col) for (const c of [-tier.col, 0, tier.col]) if (abs(to - c) < .06) to = c;
      const row = b.n * TIERS[b.type].length + t, alone = lay(b.type, row, [{ ...it.slot, x: to }])?.[0]; if (!alone) continue;
      const [lo, hi, z] = open > .5 ? [] : fronts[b.type]?.[tier.drawer] ?? [], q = flat(lo ? V(X, (lo + hi) / 2, z) : V(X + alone.at[0], alone.at[1], alone.at[2] + out), dot), far = abs(q.y - y); if (!best || far < best.far) best = { b, row, x: to, far };
    }
    return best;
  }
  /** 쪽번호 위에 놓으면 그 가구의 빈자리로 간다. */
  function vacant(it, b) { for (const t of TIERS[b.type].keys()) { const row = b.n * TIERS[b.type].length + t, x = free(b.type, row, rowOf(b, row), it.slot); if (x !== null) return { b, row, x }; } return null; }
  /** 화면 끝이나 쪽번호 위에 잠시 대고 있으면 그 가구로 걸어간다. 쪽번호 위면 그 가구를 돌려준다. */
  function stroll(m, dt) {
    const { f } = m, x = f.x - view.left, side = x < 26 ? -1 : x > wide - 26 ? 1 : 0, r = names.getBoundingClientRect(), in_ = !names.hidden && f.y > r.top && f.y < r.bottom && f.x > r.left && f.x < r.right, on = in_ && !(abs(f.x - m.jump) < 20), to = on ? floor((f.x - track.getBoundingClientRect().left) / STEP) : goal + side;
    m.edge = (side || on) && bays[to] && to !== goal ? m.edge + dt : 0; if (!in_) m.jump = undefined; // 번호줄이 움직여 손가락 밑의 번호가 바뀌어도 다시 걷지 않는다
    if (m.edge > (on ? .3 : .45)) { m.edge = -.35; if (on) m.jump = f.x; walk(to); }
    return in_ ? bays[on ? to : goal] : null;
  }
  /** 보관함 위에 있는가. 놓으면 들어간다는 표시로 테두리가 선다. */
  const overTray = (f, on = true) => { const el = box.parentElement?.querySelector('.room-tray'), r = el?.getBoundingClientRect(), hit = Boolean(editing && r && f.y > r.top && f.x > r.left); el?.classList.toggle('over', hit && on); return hit; };
  function follow(dt) {
    const m = moving, { it, f, p, from } = m, q = bulk(it), x = f.x - view.left + m.dx, y = f.y - view.top + m.dy, k = v => (calm() ? 1 : 1 - exp(-dt * v));
    if (!m.out) { m.out = exit(p, q, from, k(16)); it.g.position.copy(p); return; }
    const over = stroll(m, dt), s = overTray(f) || over === from.b ? null : over ? vacant(it, over) : seek(it, x, y), row = s && `${s.b.type}${s.row}`;
    if (row !== m.row || s && abs(s.x - m.x) > .004) {
      m.row = row; m.x = s?.x; const got = s && dropAt(s.b.type, s.row, rowOf(s.b, s.row), it.slot, s.x, { ...from, list: rowOf(from.b, from.row) });
      m.spot = got && { b: s.b, row: s.row, x: got.x, swap: got.swap?.it ?? null }; tidy();
    }
    // 앞뒤 자리: 문이 열릴 때는 물러나 기다리고, 열린 서랍 위에서는 그보다 높이 든다
    const shut = m.spot ? (it.want?.gates ?? []).filter(d => want(m.spot.b, d) < .97) : [], will = (b, d) => (shut.includes(d) && b === m.spot.b ? .5 : opened(b, d));
    const need = X => {
      let z = aisle(X, q, 9, will);
      for (const b of bays) for (const d of Object.keys(fronts[b.type] ?? {})) { const o = shut.includes(d) && b === m.spot.b ? 1 : opened(b, d); if (o > .04 && abs(X - b.i * PITCH) < .5 + q.max.x) z = max(z, min(reached(b, d, o) - q.min.z, flatOn(x, y, lid(b, d) - q.min.y).z)); }
      return z;
    };
    m.k += (1 - m.k) * k(12); const to = spotOn(x, y, p.z), nx = ahead(p.x, p.x + (to.x - p.x) * m.k), z = sweep(p.x, ahead(p.x, to.x), need); // 문 너머로는 다 물러난 다음에 간다
    if (sweep(p.x, nx, need) < p.z + .015) p.x = nx; p.y += (to.y - p.y) * m.k; p.z += (z - p.z) * k(z > p.z ? 16 : 9);
    for (const b of bays) for (const d of Object.keys(fronts[b.type] ?? {})) if (opened(b, d) > .04 && abs(p.x - b.i * PITCH) < .5 + q.max.x && p.z + q.min.z < reached(b, d, opened(b, d)) - .03) p.y = max(p.y, lid(b, d) - q.min.y); it.g.position.copy(p);
    if (!over && p.z > need(p.x) - .04) unbar(m.spot?.b, shut);
    hint(m.spot && it.want ? m.spot.b : null, it.want);
  }
  /** 놓일 자리에 미리 드리우는 그림자 */
  let mark = null;
  function hint(b, slot) {
    if (!b || !slot?.blob) { if (mark) mark.visible = false; return; }
    mark ??= new T.Mesh(shade.g ??= new T.PlaneGeometry(2, 2), shade.m); if (!mark.parent) { mark.renderOrder = 1; scene.add(mark); }
    const [x, y, z, r, tilt = 0, long = 1] = slot.blob; mark.visible = true; mark.position.set(b.i * PITCH + x, y + (tilt ? 0 : .003), z + (slot.drawer ? OPEN[b.type] * opened(b, slot.drawer) : 0)); mark.rotation.x = (tilt - 90) * DEG; mark.scale.set(r, r * long, 1);
  }
  function drop() {
    const m = moving, { it, from, spot: s } = m, p = m.p.clone(); hint(null); if (overTray(m.f, false)) { moving = null; it.want = null; tidy(); return onstash(it.uid); }
    const same = !s || s.b === from.b && s.row === from.row && abs(s.x - from.x) < .004; it.trip = { p, from, step: m.out ? 1 : same ? 2 : 0, nth: 0 };
    if (!same) {
      const kin = KIN[from.type], all = bays.filter(b => KIN[b.type] === kin).flatMap(b => b.items).map(q => ({ ...(q.want ?? q.slot), uid: q.uid })).filter(q => q.uid !== s.swap?.uid);
      if (s.swap) { const list = [...rowOf(from.b, from.row).filter(q => q.it !== s.swap), { ...s.swap.slot, x: from.x, uid: s.swap.uid }]; for (const q of lay(from.type, from.row, list)) { const i = all.findIndex(a => a.uid === q.uid); if (i < 0) all.push(q); else all[i] = q; } }
      moving = null; onrack(stack(state.racks, state.gear, all), it.uid); api.sign = JSON.stringify(layout()); plan();
    } else moving = null;
    tidy(); scene.add(it.g); noise.felt(.4); if (isCymbal(it.kind)) noise.ting(.05); if (abs(it.bay - at) > .8) walk(it.bay); work(); draw();
  }
  const tripping = test => bays.some(b => b.items.some(o => o.trip && test(o.trip, o, b)));
  /** 옮겨 가는 한 장면. 0 빠져나온다, 1 옆으로 간다, 2 들어간다. 다 왔으면 true.
      trip: { p 지금 자리, from 나온 데, nth 여럿이 자리를 바꿀 때의 차례 }. 차례가 늦은 것은 앞선 것이 들어갈 때까지 그 앞으로 물러나 있다 */
  function ride(it, dt) {
    const { trip: s } = it, b = bays[it.bay], slot = it.want ?? it.slot, q = bulk(it), { p } = s, k = 1 - exp(-dt * 15), { drawer } = slot, HOVER = .004; if (calm()) { unbar(b, slot.gates); return true; }
    const x = slot.at[0] + b.i * PITCH, z = slot.at[2] + (drawer ? OPEN[b.type] * opened(b, drawer) : 0), y = drawer ? lid(b, drawer) - q.min.y : slot.at[1] + HOVER;
    const jam = at => { const w = q.clone().translate(at).expandByScalar(.006); return tripping((t, o) => o !== it && t.step < 2 && w.intersectsBox(bulk(o).translate(t.p))); }; // 옮겨 가는 다른 것과 부딪히는가
    if (s.step === 0) { const was = p.clone(), out = exit(p, q, s.from, k); if (jam(p) && !jam(was)) p.copy(was); else if (out) s.step = 1; } else if (s.step === 1) {
      const shut = slot.gates.filter(d => want(b, d) < .97), will = (c, d) => (c === b && shut.includes(d) ? (isDoor(d) ? .5 : 1) : opened(c, d)), need = X => aisle(X, q, p.y, will);
      const nx = ahead(p.x, p.x + (x - p.x) * k), ny = p.y + (y + (drawer ? .01 : 0) - p.y) * k, there = abs(x - p.x) < .006, above = drawer && there && p.y > y - .02, over = drawer ? max(z, aisle(x, q)) : z;
      let wait = 0; tripping((t, o) => { if (t.nth < s.nth && t.step < 2) { const w = bulk(o); wait = max(wait, max(t.p.z, t.to ?? aisle(t.p.x, w)) + w.max.z + .06 - q.min.z); } }); // 앞선 것이 나올 자리의 바로 앞
      if (above || !jam(corner.set(nx, ny, p.z)) && max(sweep(p.x, nx, need), wait - .02) < p.z + .015) { p.x = nx; p.y = ny; }
      s.to = above ? over : max(sweep(p.x, ahead(p.x, x), need), drawer ? z : 0, wait); const nz = p.z + (s.to + .004 - p.z) * k; if (nz < p.z || !jam(corner.set(p.x, p.y, nz)) || jam(p)) p.z = nz; if (p.z > need(p.x) - .04) unbar(b, shut);
      if (!wait && there && abs(y - p.y) < (drawer ? .014 : .003) && (!drawer || abs(over - p.z) < .012) && agape(b, slot.gates) && !b.items.some(o => o.sliding) && !tripping((t, o) => o !== it && t.step === 0 && t.from.b === b)) s.step = 2; // 그 단이 비고 옆의 것들이 다 비켜 준 다음에 들어간다
    } else { const deep = z - p.z, brim = drawer && deep < -.004 && y - .026; p.x += (x - p.x) * k; if (!brim || p.y < brim + .003) p.z += deep * k; p.y += ((brim || slot.at[1] + (!drawer && abs(deep) > .02 ? HOVER : 0)) - p.y) * k; if (hypot(x - p.x, slot.at[1] - p.y, z - p.z) < .002) return true; }
    it.g.position.copy(p); it.g.quaternion.copy(facing(slot, Q)); nest(it, 1); return false;
  }
  /** 가구 안의 악기가 제자리로 미끄러지고, 옮긴 것은 돌아서 간다. 겹쳐 선 뒤의 것이 드나드는 동안 앞의 것들은 앞으로 조금 숙인다. */
  function slip(dt) {
    let more = false;
    for (const b of bays) {
      for (const it of b.items) if (it.trip) {
        more = true; if (!b.group) continue;
        if (it.g.parent !== scene) scene.add(it.g); if (ride(it, dt)) { it.trip = null; it.now = null; it.set = true; b.group.add(it.g); place(it); blot(b, it, 1); noise.felt(.22); }
      }
      if (!b.done) continue;
      const out = held?.up && held.it.home === b.type + b.n && held.t > 0 && held.t < .62 ? held.it : moving && !moving.out && moving.from.b === b ? moving.it : b.items.find(q => q.trip?.step === 2) ?? null;
      const leaving = moving && !moving.out && moving.from.b === b || tripping(t => t.step === 0 && t.from.b === b); // 나가는 것이 다 빠져나간 다음에 자리를 좁힌다
      for (const it of b.items) {
        it.sliding = false; if (it === held?.it || !it.g || it.gone || away(it)) continue;
        const to = (it.want ?? it.slot).at, tip = fanned(it.slot) && (out && it !== out && it.slot.row === out.slot.row && it.slot.x > out.slot.x && it.slot.x - out.slot.x < it.slot.r + out.slot.r || moving?.spot?.swap === it) ? 1 : 0; let busy = false;
        if (it.now || it.want) { const n = it.now ??= [...it.slot.at], k = calm() ? 1 : 1 - exp(-dt * 9); let gap = 0; for (let i = 0; i < 3; i++) { const d = to[i] - n[i]; gap = max(gap, abs(d)); if (!leaving) n[i] += d * k; } it.sliding = gap > .008; if (gap < .0006) { n.splice(0, 3, ...to); if (to === it.slot.at || !it.want) it.now = null; } else busy = true; }
        const was = it.tip ?? 0; it.tip = calm() || abs(tip - was) < .004 ? tip : was + (tip - was) * (1 - exp(-dt * 13)); if (it.tip !== was) busy = true;
        if (busy || it.moved_) { if (it.g.parent === b.group) place(it); blot(b, it, 1); it.moved_ = busy; more ||= busy; }
      }
    }
    return more;
  }

  // ── 보관함: 아래로 내려가고 아래에서 올라온다 ──
  function fly(it, dir, from = null) { it.gone = dir > 0; it.trip = null; if (!from) for (const d of it.slot.gates) pull(bays[it.bay], d, 1); flying.splice(0, flying.length, ...flying.filter(f => f.it !== it)); if (calm()) { if (dir > 0) it.g?.removeFromParent(); else it.set = false; work(); draw(); } else flying.push({ it, dir, from, t: dir > 0 ? 0 : 1 }); blot(bays[it.bay], it, 0); tidy(); }
  function drift(dt) {
    for (const f of [...flying]) {
      const { it } = f, b = bays[it.bay]; if (!it.g || !b.done || !f.from && !it.slot.gates.every(d => opened(b, d) > .8) || f.dir < 0 && abs(at - it.bay) > .1) continue;
      f.t = clamp(f.t + f.dir * dt / .62); const e = soft(f.t), u = 1 - e; home(it, P0, Q0); if (f.from) P0.copy(f.from);
      P1.set(0, -1.35 * HALF * 1.2, -1.2).applyQuaternion(camera.quaternion).add(camera.position); PC.copy(P0); PC.z += f.from ? 0 : .8; PC.y += it.slot.drawer ? .42 : .16;
      const out = e > .22; if (it.g.parent !== (out ? front : scene)) (out ? front : scene).add(it.g);
      it.g.position.set(0, 0, 0).addScaledVector(P0, u * u).addScaledVector(PC, 2 * u * e).addScaledVector(P1, e * e); it.g.quaternion.copy(Q0); it.g.scale.setScalar(mix(1, .42, e)); nest(it, 1);
      if (f.t !== (f.dir > 0 ? 1 : 0)) continue;
      flying.splice(flying.indexOf(f), 1); it.g.scale.setScalar(1); it.g.removeFromParent(); if (f.dir < 0) { it.set = false; while (!it.set) seat(b, it); blot(b, it, 1); noise.felt(.25); }
    }
    return flying.length > 0;
  }

  // ── 꺼내기와 넣기 ──
  const P0 = V(), P1 = V(), PC = V(), Q0 = new T.Quaternion(), Q1 = new T.Quaternion(), aim = V();
  const FIRST = { kick: [-24, 14], head: [-14, 58], hihat: [-20, 30], cowbell: [-34, 26], stick: [-24, 78] };
  /** 손에 든 자세: 어느 쪽으로 얼마나 돌렸는지(az, el)와 얼마나 가까운지(zoom) */
  function grip(it, pos, turn) {
    const { az, el, zoom } = held, tilt = it.kind === 'kick' ? new T.Quaternion().setFromAxisAngle(V(1), PI / 2) : new T.Quaternion();
    turn.copy(camera.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(el * DEG, az * DEG, 0, 'XYZ'))).multiply(tilt);
    const { r } = it, long = hypot(it.dim.x, it.dim.y, it.dim.z) / 2, d = max(r * (it.kind === 'kick' ? 1.24 : 1.12) / (HALF * aspect) + r * .55, long * 1.12 / HALF) / zoom;
    pos.set(0, d * HALF * .07, -d).applyQuaternion(camera.quaternion).add(camera.position);
    pos.sub(aim.copy(it.mid).applyQuaternion(turn));
  }
  function hold(uid, quick = false) {
    if (held?.it.uid === uid) { held.dir = 1; return draw(); }
    if (held) put(held.it, true);
    let it = itemOf(uid);
    if (!it) { it = { uid, bay: goal }; } else if (abs(at - it.bay) > .02) { goal = it.bay; if (quick || abs(at - it.bay) > .6) at = goal; speed = 0; }
    it.trip = null; for (const d of it.slot?.gates ?? []) if (want(bays[it.bay], d) < .97) pull(bays[it.bay], d, 1, quick);
    dress(it);
    const [az, el] = FIRST[it.kind] ?? (isCymbal(it.kind) ? [-18, 46] : [-22, 50]);
    held = { it, t: quick ? 1 : 0, dir: 1, az, el, zoom: 1, vaz: 0, vel: 0, gap: 0, part: 0, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, rings: [], blur: false };
    if (isCymbal(it.kind) || it.kind === 'hihat') { const k = held.post = topper(it.kind), rod = new T.Mesh(new T.CylinderGeometry(.0052, .0052, 1.6, 14), k.children[0].material); rod.position.y = -.81; k.add(rod); it.g.add(k); }
    if (calm() && !quick) { held.t = 0; dip(() => { if (held?.it === it) held.t = 1; }); }
    if (it.slot) tidy();
    work(); draw();
  }
  function put(it, quick = false) { // 제자리로. 문은 사람이 닫을 때까지 열려 있다
    if (held.post) { it.g.remove(held.post); held.post.traverse(o => o.geometry?.dispose()); }
    it.swing.position.set(0, 0, 0); it.swing.rotation.set(0, 0, 0); if (it.top) it.top.position.y = 0;
    front.remove(it.g); held = null; key.intensity = 0;
    const b = bays[it.bay]; if (it.slot && b?.group && itemOf(it.uid) === it) { dress(it); place(it); b.group.add(it.g); blot(b, it, 1); if (!quick) noise.felt(.22); }
    if (!quick) box.dispatchEvent(new Event('home'));
  }
  function release(quick = false) { if (!held) return; hush(); held.dir = -1; if (held.it.slot) tidy(); if (quick) put(held.it); else if (calm()) dip(() => { if (held?.dir < 0) put(held.it); }); draw(); }
  /** 꺼내는 동안의 한 장면. t가 앞뒤로 흐르면 그대로 되감긴다. */
  function carry(b) {
    const { it, t } = held, e = ease(clamp(t)), { slot } = it;
    home(it, P0, Q0); grip(it, P1, Q1); PC.copy(P0); PC.y += .05; PC.z += .62; if (slot?.drawer) { if (!under(b, slot.drawer)) { PC.y += .42; PC.z -= .60; } } else if (slot && fanned(slot)) PC.x -= .10; // 겹친 심벌은 보이는 쪽으로 빼낸다
    const u = 1 - e; it.g.position.set(0, 0, 0).addScaledVector(P0, u * u).addScaledVector(PC, 2 * u * e).addScaledVector(P1, e * e); const board = slot && tierOf(b.type, slot.row).how === 'board', late = board ? .32 : .12; if (board) it.g.position.y = mix(P0.y, it.g.position.y, soft(clamp((e - .3) / .4))); it.g.quaternion.slerpQuaternions(Q0, Q1, soft(clamp((e - late) / (1 - late)))); // 선반의 북은 곧장 나온 다음에 떠오르며 돈다
    const out = e > CLEAR; if (out !== (it.g.parent === front)) (out ? front : b.group).add(it.g);
    if (!out && it.g.parent === b.group) it.g.position.x -= it.bay * PITCH;
    if (slot) nest(it, 1 - soft(clamp((e - .3) / .4)));
    if (held.post) { held.post.visible = e > .55; held.post.position.y = -.9 * (1 - soft(clamp((e - .55) / .45))) + (held.it.top ? held.part * .026 : 0); held.post.children.forEach(m => { m.castShadow = false; }); }
    blot(b, it, 1 - clamp(e * 3.2)); key.intensity = 1.1 * clamp((e - CLEAR) / (1 - CLEAR)); front.environmentIntensity = mix(scene.environmentIntensity, 1.05, clamp((e - CLEAR) / (1 - CLEAR)));
    return e;
  }

  // ── 흐린 뒤 배경: 꺼내기 시작할 때 한 번만 그려 흐린다 ──
  const mist = {}, FULL = 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
  function blurKit() {
    if (mist.a) return;
    const o = { type: T.HalfFloatType, depthBuffer: true }; mist.a = new T.WebGLRenderTarget(8, 8, o); mist.b = new T.WebGLRenderTarget(8, 8, { ...o, depthBuffer: false });
    mist.pass = new T.ShaderMaterial({ uniforms: { m: { value: null }, d: { value: new T.Vector2() } }, vertexShader: FULL, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: 'uniform sampler2D m; uniform vec2 d; varying vec2 u; void main() { vec4 c = vec4( 0. ); float s = 0.; for ( int i = -6; i <= 6; i ++ ) { float w = exp( - float( i * i ) / 15. ); c += min( texture2D( m, u + d * float( i ) ), 3. ) * w; s += w; } gl_FragColor = c / s; }' });
    mist.back = new T.ShaderMaterial({ uniforms: { m: { value: mist.a.texture }, k: { value: 0 }, dim: { value: .30 } }, vertexShader: FULL, depthTest: false, depthWrite: false, transparent: true,
      fragmentShader: 'uniform sampler2D m; uniform float k, dim; varying vec2 u; void main() { float v = 1. - .55 * dot( u - vec2( .5, .54 ), u - vec2( .5, .54 ) ) * 2.; gl_FragColor = vec4( texture2D( m, u ).rgb * dim * v, k );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const g = mist.g = new T.PlaneGeometry(2, 2); mist.quad = new T.Mesh(g, mist.pass); mist.quad.frustumCulled = false; mist.scene = new T.Scene(); mist.scene.add(mist.quad);
    mist.sheet = new T.Mesh(g, mist.back); mist.sheet.frustumCulled = false; mist.veil = new T.Scene(); mist.veil.add(mist.sheet);
  }
  function blur() {
    blurKit(); held.blur = true;
    const w = 220, hh = round(w / aspect), { it } = held; mist.a.setSize(w, hh); mist.b.setSize(w, hh);
    const was = it.g.parent; it.g.removeFromParent();
    gl.setRenderTarget(mist.a); gl.clear(); gl.render(scene, camera);
    for (const r of [1, 1.7]) for (const [from, to, x, y] of [[mist.a, mist.b, r / w, 0], [mist.b, mist.a, 0, r / hh]]) { mist.pass.uniforms.m.value = from.texture; mist.pass.uniforms.d.value.set(x, y); gl.setRenderTarget(to); gl.render(mist.scene, camera); }
    gl.setRenderTarget(null); was?.add(it.g);
  }

  // ── 그리기: 바뀐 때만 ──
  function draw() { if (ready && !asked && holds(api)) { asked = true; requestAnimationFrame(frame); } }
  function fit() {
    const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return false;
    const now = `${w}x${hh}x${devicePixelRatio}`; if (size !== now) { size = now; wide = w; tall = hh; aspect = w / hh; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = aspect; if (held) held.blur = false; }
    return true;
  }
  function frame(now) {
    asked = false;
    if (!holds(api) || !box.isConnected || !fit()) return;
    const real = min(.12, (now - before) / 1000 || .016), dt = min(.034, real); before = now;
    if (step(dt, before0 ? real : .016)) { before0 = true; draw(); } else before0 = false; // 쉬다가 그리는 첫 장면은 한 박자만 흐른다
    paint();
  }
  let before0 = false, wasRub = 0;
  function step(dt, real) {
    let more = false;
    if (!drag?.on) {
      if (at !== goal) { speed += ((goal - at) * 150 - speed * 23) * dt; at += speed * dt; if (abs(goal - at) < .0008 && abs(speed) < .01) { at = goal; speed = 0; work(); } more = true; }
    }
    if (round(at) !== stood && bays[round(clamp(at, 0, bays.length - 1))]) { stood = round(at); onwalk?.(bays[clamp(stood, 0, bays.length - 1)]); }
    let rub = 0;
    const hide = editing && cover ? cover() : { r: 0, b: 0 }; for (const k of ['r', 'b']) if (veil[k] !== hide[k]) { const d = hide[k] - veil[k]; veil[k] = calm() || abs(d) < .4 ? hide[k] : veil[k] + d * (1 - exp(-real * 9)); more = true; }
    if (moving) { follow(dt); more = true; }
    if (slip(dt)) more = true;
    if (drift(real)) more = true;
    for (const b of bays) if (b.nodes?.body) for (const { d } of b.fronts) { // 문과 서랍
      const k = leaf(b, d), to = doors[k] ?? 0, v = ajar[k] ??= 0, n = abs(to - v) < .002 ? to : v + (to - v) * (1 - exp(-dt * (drag?.part?.on && drag.part.k === k ? 34 : 8)));
      if (n !== to) more = true;
      if (n !== v) { if (isTray(d)) rub = max(rub, abs(n - v) / dt); if (v > .04 && n <= .04) noise.shut(isTray(d) ? .5 : .24); else if (isDoor(d) && !v) noise.latch(.22); }
      ajar[k] = n; b.shown ??= {}; if (b.shown[d] === n) continue;
      b.shown[d] = n; if (isDoor(d)) b.nodes[d].rotation.y = n * (d === 'doorL' ? -1 : 1) * WIDE * DEG; else { b.nodes[d].position.z = OPEN[b.type] * n; b.items.forEach(it => { if (it.g && it.slot.drawer === d && held?.it !== it && !away(it)) { place(it); blot(b, it, 1); } }); }
    }
    if (rub !== wasRub) { noise.slide(min(.5, rub * .16)); wasRub = rub; if (rub) more = true; }
    if (held) {
      const H = held, { it } = H;
      H.up ||= bays[it.bay].done && (it.slot?.gates ?? []).every(d => opened(bays[it.bay], d) > (isDoor(d) ? .72 : .97)); // 가구가 다 놓인 뒤에 꺼내기 시작한다
      if (H.up && H.t !== (H.dir > 0 ? 1 : 0) && !calm()) { H.t = clamp(H.t + H.dir * real / (H.dir > 0 ? .62 : .56)); more = true; }
      if (H.dir < 0 && (H.t <= 0 || !H.up) && !calm()) { stand(); put(it); return true; }
      if (H.vaz || H.vel) { H.az += H.vaz * dt; H.el = clamp(H.el + H.vel * dt, -80, 89); const k = exp(-dt * 5); H.vaz *= k; H.vel *= k; if (abs(H.vaz) + abs(H.vel) < 2) H.vaz = H.vel = 0; else more = true; }
      if (H.dir < 0) { const k = exp(-dt * 10); H.zoom = 1 + (H.zoom - 1) * k; }
      // 심벌은 맞은 쪽으로 기울었다가 천천히 가라앉고, 북은 아주 조금 눌린다
      if (isCymbal(it.kind)) {
        const k = it.kind === 'hihat' ? 420 : 118 + 14 / max(.1, it.r), c = H.grab ? 16 : it.kind === 'hihat' ? 9 : 1.9;
        for (const [a, v] of [['x', 'vx'], ['z', 'vz']]) { H[v] += (-H[a] * k - H[v] * c) * dt; H[a] = clamp(H[a] + H[v] * dt, -.42, .42); }
        const body = it.top ?? it.swing; body.rotation.set(H.x, 0, H.z); if (hypot(H.x, H.z) < .0006 && hypot(H.vx, H.vz) < .01) H.x = H.z = H.vx = H.vz = 0; else more = true;
        if (it.top) { const d = H.gap - H.part; H.part = abs(d) < .004 ? H.gap : H.part + d * (1 - exp(-dt * 26)); if (H.part !== H.gap) more = true; it.top.position.y = H.part * .026; }
      } else if (H.y || H.vy) { for (let n = Math.ceil(dt / .008), k = dt / n; n > 0; n--) { H.vy += (-H.y * 5200 - H.vy * 38) * k; H.y += H.vy * k; } if (abs(H.y) < 2e-5 && abs(H.vy) < .003) H.y = H.vy = 0; else more = true; it.swing.position.y = H.y; it.swing.rotation.set(H.y * H.tz * 6, 0, -H.y * H.tx * 6); }
    }
    return more;
  }
  function paint() {
    stand(); scene.environmentIntensity = .78;
    bays.forEach(x => { if (x.group) x.group.visible = abs(x.i - at) < span(.2); }); // 흐린 배경을 그리기 전에
    let e = 0; const b = held && bays[held.it.bay];
    if (held?.up) { if (!held.blur && ready && b.done) blur(); e = carry(b); }
    const k = held?.up ? soft(clamp((e - .22) / .66)) : 0, near_ = front.children.length > 2; if (!held && near_) { key.intensity = .9; front.environmentIntensity = .95; }
    const { autoClear } = gl; gl.info.autoReset = false; gl.info.reset();
    if (k < 1) gl.render(scene, camera);
    if (k > 0 || near_) { blurKit(); mist.back.uniforms.k.value = k; gl.autoClear = k >= 1; if (k > 0) gl.render(mist.veil, camera); gl.autoClear = false; gl.clearDepth(); gl.render(front, camera); gl.autoClear = autoClear; }
    gl.info.autoReset = true; api.info = { triangles: gl.info.render.triangles, calls: gl.info.render.calls };
    pads(); point();
  }

  // ── 치기: 소리가 먼저, 그림은 그다음 ──
  const ray = new T.Raycaster(), spot = new T.Vector2(), I = new T.Matrix4(), local = new T.Raycaster().ray, hitAt = V();
  /** 손가락이 닿은 곳: 가운데에서 떨어진 정도와 방향. 치는 면이 아니면 null */
  function touch(e) {
    const { it } = held, r = box.getBoundingClientRect(); if (!canStrike(it.kind) || held.t < .7) return null;
    ray.setFromCamera(spot.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); it.g.updateMatrixWorld(true); local.copy(ray.ray).applyMatrix4(I.copy(it.g.matrixWorld).invert());
    if (it.kind === 'cowbell') { // 몸통 어디든
      const grown = it.box.clone().expandByScalar(.008); if (!local.intersectBox(grown, hitAt)) return null; const q = (hitAt.z - it.box.min.z) / it.dim.z; return { far: clamp(q), x: 0, z: 0 };
    }
    const drum = !isCymbal(it.kind), R = drum ? it.disc : it.r;
    if (drum && local.direction.y > -.05) return null;
    if (!drum && abs(local.direction.y) < .02) return null;
    const y = drum ? .012 : -R * .03, s = (y - local.origin.y) / local.direction.y; if (s < 0) return null;
    local.at(s, hitAt); const far = hypot(hitAt.x, hitAt.z) / R; if (far > 1.10) return null;
    return { far, x: hitAt.x / R, z: hitAt.z / R };
  }
  function strike(e) {
    const q = touch(e); if (!q) return false;
    const H = held, { it } = H, s = { ...strokeAt(it.kind, min(1, q.far), H.gap), far: q.far }, ring = onstrike(it.uid, s);
    H.grab = false; ring?.then?.(stop => { if (stop) { H.rings.push(stop); if (H.rings.length > 12) H.rings.shift(); } });
    if (isCymbal(it.kind)) { const p = (it.kind === 'hihat' ? .5 + H.gap * 1.6 : 1.9 + q.far * 2.1) * s.force * (calm() ? .3 : 1); H.vx += q.z * p; H.vz -= q.x * p; if (it.kind !== 'hihat' && q.far < .3) H.vx += .5; }
    else { H.vy -= .11 * s.force; H.tx = q.x; H.tz = q.z; }
    if (S.wears(state, it.uid)) refine(it);
    draw(); return true;
  }
  /** 치는 사이에 한 단계 더 닳으면 자국을 화면 뒤에서 셈한 다음에 갈아입힌다. 끝이 가까우면 끝난 모습도 미리 셈해 둔다 */
  function refine(it) {
    const g = S.gearOf(state, it.uid), wear = S.wornLook(state, g), head = S.headOf(state, g), end = S.nearEnd(state, g); if (end) foresee(g.id, head, end, g.size);
    if (`${wear}` !== `${it.wear}`) foresee(g.id, head, wear, g.size).then(() => { if (held?.it !== it || !it.g) return; const was = it.look; dress(it); if (was !== it.look) { it.disc = discOf(it); draw(); } });
  }
  const discOf = it => { const g = S.gearOf(state, it.uid), p = product(g.id), n = parseFloat(p.size); return (n || it.r * 2 / .0254) * .0127 + .006; };
  function hush() { held?.rings.splice(0).forEach(stop => stop()); }
  function choke() { if (!held) return; hush(); held.grab = true; draw(); }
  /** 하이햇 페달. gap 0 닫힘, .5 반쯤, 1 열림 */
  function pedal(gap) { if (!held) return; const was = held.gap; held.gap = gap; if (!gap) { hush(); if (!was) { held.part = .5; } onstrike(held.it.uid, { part: 'pedal', force: .9 }); } draw(); }

  // ── 손가락 ──
  const fingers = new Map(); let pinch = null, view = { left: 0, top: 0 };
  box.addEventListener('pointerdown', e => {
    if (e.button || !ready) return;
    moved = false; view = box.getBoundingClientRect(); const f = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp };
    if (held) {
      if (held.dir < 0) return;
      e.preventDefault(); held.it.disc ??= discOf(held.it); f.hit = strike(e); fingers.set(e.pointerId, f); box.setPointerCapture(e.pointerId);
      if (f.hit && isCymbal(held.it.kind) && !(held.it.kind === 'hihat' && !held.gap)) f.wait = setTimeout(choke, 260);
      if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { far: apart(a, b), zoom: held.zoom, on: false }; }
      return;
    }
    if (moving) return;
    fingers.set(e.pointerId, f); if (fingers.size > 1) { if (drag?.on) settle(0); clearTimeout(drag?.wait); drag = null; return; }
    drag = { id: e.pointerId, x: e.clientX, from: at, on: false, v: 0, t: e.timeStamp, part: grab(e) }; if (drag.part) noise.wake();
    const { it } = e.target.closest('.room-pad') ?? {}; if (it && at === goal) { drag.it = it; noise.wake(); drag.wait = setTimeout(() => { if (drag?.it === it && !drag.on && !drag.part?.on) lift(it, f); }, 280); } // 악기는 잠깐 누르고 있거나 위아래로 끌면 들린다. 닫힌 문의 손잡이 둘레에서는 옆으로 끌면 문이 움직인다
  });
  /** 닫힌 문의 손잡이. x, y는 그림 안의 자리 */
  const byKnob = (f, x, y, w, hh) => { if (!f.box || !isDoor(f.d) || opened(f.b, f.d) >= .3) return false; const s = f.d === 'doorL' ? 1 : -1, d = ((s > 0 ? f.box.x1 : f.box.x0) - x) * s; return d >= -2 && d < w && abs(y - f.box.y1 + (f.box.y1 - f.box.y0) * panes[f.b.type][2]) < hh; };
  const knob = e => { const r = box.getBoundingClientRect(); return bays[goal].fronts.find(f => byKnob(f, e.clientX - r.left, e.clientY - r.top, 20, 30)); };
  /** 손가락이 문손잡이나 서랍 앞판, 열린 문에 닿았는지. 닫힌 문은 손잡이 둘레만 잡힌다: 나머지를 쓸면 옆으로 걷는다. */
  function grab(e) {
    const b = bays[goal], x = e.clientX - view.left, y = e.clientY - view.top, thing = e.target.closest('.room-pad')?.it, on = q => !thing && q && x > q.x0 - 4 && x < q.x1 + 4 && y >= q.y0 && y < q.y1;
    const f = b.done && b.fronts.find(q => (isTray(q.d) ? on(q.box) && !under(b, q.d) : opened(b, q.d) < .04 ? q.box && byKnob(q, x, y, min(48, (q.box.x1 - q.box.x0) * .45), min(64, (q.box.y1 - q.box.y0) * .3)) : on(q.box))); if (!f) return null;
    return { ...f, k: leaf(b, f.d), from: opened(b, f.d), s: f.d === 'doorL' ? 1 : -1, on: false, v: 0 };
  }
  /** 서랍은 아래로 당기면 나오고, 문은 바깥쪽으로 젖히면 열린다. 놓은 자리에 그대로 멈춘다. 닫힌 문을 닫는 쪽으로 쓸면 걷는다. */
  function tug(e, f) {
    const p = drag.part, drawer = isTray(p.d), dx = f.x - f.x0, dy = f.y - f.y0;
    if (!p.on) { if (hypot(dx, dy) < 7) return true; const way = drawer ? dy : -dx * p.s; if ((drawer ? abs(dy) <= abs(dx) : abs(dx) < abs(dy)) || p.from < .03 && way < 0 || p.from > .97 && way > 0) { drag.part = null; return false; } p.on = moved = true; clearTimeout(drag.wait); p.x0 = f.x; p.y0 = f.y; p.far = drawer ? tall * .24 : panes[p.b.type][0] * 1.06 / (2 * HALF * stand() * aspect) * wide; box.setPointerCapture(e.pointerId); }
    const to = clamp(p.from + (drawer ? f.y - p.y0 : (p.x0 - f.x) * p.s) / p.far), ms = max(4, e.timeStamp - drag.t); p.v = mix(p.v, (to - (doors[p.k] ?? 0)) / ms * 1000, .5); drag.t = e.timeStamp; doors[p.k] = to; draw(); return true;
  }
  box.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (held) {
      if (f.wait && hypot(f.x - f.x0, f.y - f.y0) > 14) { clearTimeout(f.wait); f.wait = 0; }
      if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()], d = apart(a, b); if (!pinch.on && abs(d - pinch.far) > 26) { pinch.on = true; pinch.far = d; [a, b].forEach(x => clearTimeout(x.wait)); } if (pinch.on) { held.zoom = clamp(pinch.zoom * d / max(20, pinch.far), .8, 2.6); draw(); } return; }
      if (f.hit) return;
      const ms = max(8, e.timeStamp - f.t); f.t = e.timeStamp; held.az += dx * .5; held.el = clamp(held.el + dy * .42, -80, 89); held.vaz = mix(held.vaz, dx * 500 / ms, .4); held.vel = mix(held.vel, dy * 420 / ms, .4); f.turn = true; draw(); return;
    }
    if (moving?.f === f) return draw();
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.part && tug(e, f)) return;
    if (!drag.on) { const x = abs(f.x - f.x0), y = abs(f.y - f.y0); if (drag.it && (y > 8 && y > x || x + y > 3 && e.timeStamp - drag.t > 280)) { clearTimeout(drag.wait); return lift(drag.it, f); } if (x < 7) return; clearTimeout(drag.wait); drag.on = moved = true; drag.x = e.clientX; drag.from = at; speed = 0; box.setPointerCapture(e.pointerId); work(); }
    const px = PITCH / (2 * HALF * stand() * aspect) * wide, to = drag.from - (e.clientX - drag.x) / px, end = bays.length - 1, ms = max(4, e.timeStamp - drag.t), was = at;
    at = to < 0 ? to * .28 : to > end ? end + (to - end) * .28 : to; drag.v = mix(drag.v, (at - was) / ms * 1000, .5); drag.t = e.timeStamp; draw();
  });
  function settle(v) { goal = clamp(abs(v) > .55 ? (v > 0 ? floor(at + 1) : -floor(1 - at)) : round(at), 0, bays.length - 1); goal = clamp(goal, round(drag?.from ?? at) - 1, round(drag?.from ?? at) + 1); speed = clamp(v, -6, 6); if (calm()) { at = goal; speed = 0; } work(); }
  const leave = e => {
    const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); clearTimeout(f.wait); clearTimeout(drag?.wait);
    if (moving?.f === f) return drop();
    if (held) { if (fingers.size < 2) pinch = null; if (held.grab && !fingers.size) held.grab = false; if (e.timeStamp - f.t > 60 || calm()) held.vaz = held.vel = 0; if (held.zoom < 1) held.zoom = 1; draw(); return; }
    if (drag?.part?.on && drag.id === e.pointerId) { const p = drag.part, v = e.timeStamp - drag.t > 90 ? 0 : p.v, w = doors[p.k] ?? 0; drag = null; return pull(p.b, p.d, v > 1.2 ? 1 : v < -1.2 ? 0 : w < .10 ? 0 : w > .92 ? 1 : w); }
    if (drag?.id === e.pointerId) { if (drag.on) settle(e.timeStamp - drag.t > 90 ? 0 : drag.v); drag = null; draw(); }
  };
  box.addEventListener('pointerup', leave); box.addEventListener('pointercancel', leave);
  box.addEventListener('scroll', () => { box.scrollLeft = box.scrollTop = 0; });
  box.addEventListener('wheel', e => {
    e.preventDefault(); if (held) { held.zoom = clamp(held.zoom * (1 - e.deltaY * .0012), 1, 2.6); return draw(); }
    const d = abs(e.deltaX) > abs(e.deltaY) ? e.deltaX : e.deltaY; if (abs(d) > 8 && at === goal) walk(goal + (d > 0 ? 1 : -1));
  }, { passive: false });
  // 자판으로도 걷고 친다
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && !held) { e.preventDefault(); walk(goal + d); } });

  const api = {
    el: box, names, draw, walk, release, pedal, hold, choke, info: null,
    paint() { if (ready && fit()) paint(); },
    /** 화면을 새로 그릴 때: 사진으로 바뀐 판을 되돌려 놓고, 달라진 악기를 다시 놓는다. */
    sync() {
      box.querySelectorAll('canvas').forEach(c => { if (c !== gl.domElement) c.remove(); }); box.prepend(gl.domElement); size = '';
      const sign = JSON.stringify(layout()); if (sign !== api.sign) { api.sign = sign; const uid = held?.it.uid; if (held && !S.gearOf(state, uid)) put(held.it, true); const was = held?.it; plan(); goal = clamp(goal, 0, bays.length - 1); at = clamp(at, 0, bays.length - 1); stood = -1; if (was && !itemOf(uid)) { was.slot = null; was.bay = goal; } }
      for (const b of bays) for (const it of b.items) if (it.g) dress(it);
      if (held) { dress(held.it); held.it.disc = null; held.blur = false; }
      work(); draw();
    },
    strikeAt(far = 0) { return held && onstrike(held.it.uid, strokeAt(held.it.kind, far, held.gap)); },
    /** 편집: 악기를 누르면 보관함으로 간다. 끝나면 빈자리를 정리한다. over()는 보관함이 가리는 { r, b } */
    edit(on, over) {
      if (editing === on) return; editing = on; cover = over; draw(); box.classList.toggle('editing', on); for (const b of bays) for (const it of b.items) it.pad.setAttribute('aria-label', nameOf(it));
      if (on) return; const gaps = fresh.size; fresh.clear(); if (gaps) dip(() => api.sync());
    },
    /** 보관함에 넣은 것이 내려가고, 도로 꺼낸 것이 제자리로 올라온다. */
    stash(uid) { const it = itemOf(uid); if (it) { fresh.add(uid); fly(it, 1, it.g?.parent === scene ? it.g.position.clone() : null); } },
    unstash(uid) { if (!fresh.delete(uid)) api.sync(); const it = itemOf(uid); if (!it) return; fly(it, -1); if (goal !== it.bay) walk(it.bay); work(); },
    find(uid) { const it = itemOf(uid); if (it && it.bay !== goal) walk(it.bay); },
    get holding() { return held?.dir > 0 ? held.it.uid : null; }, get at() { return bays[goal]; },
    free() { noise.stop(); fingers.forEach(f => clearTimeout(f.wait)); if (held?.post) held.post.traverse(o => o.geometry?.dispose()); clearTimeout(drag?.wait); ends?.forEach(e => e.traverse(o => o.geometry?.dispose())); for (const b of bays) { b.blobs?.dispose(); b.chocks?.dispose(); for (const it of b.items) for (const x of it.res ?? []) x.dispose(); } for (const k of ['a', 'b', 'pass', 'back', 'g']) mist[k]?.dispose(); key.dispose(); },
  };
  api.sign = JSON.stringify(layout()); plan();
  if (start) { const i = start.uid ? itemOf(start.uid)?.bay : bays.findIndex(b => b.type === start.type && b.n === start.n); if (i > 0) at = goal = i; }
  takeOver(api); gl.domElement.style.opacity = 0; box.prepend(gl.domElement);
  new ResizeObserver((_, me) => { if (!holds(api)) return me.disconnect(); draw(); }).observe(box);
  work();
  return api;
}
