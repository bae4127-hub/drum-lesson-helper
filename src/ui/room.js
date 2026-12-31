// 내 드럼의 방: 가구 앞을 옆으로 걸어 다니고, 악기를 꺼내 손에 들고 친다. 가구의 빛은 미리 구워 두었고(art/room.py) 악기는 어디서나 쓰는 모형 그대로다.
import { h, calm } from './dom.js';
import { renderer, takeOver, holds, topper } from './stage.js';
import { T, model, halves } from '../models.js';
import { product } from '../gear.js';
import { arrange, signs, rack, fits, stack, RACK, PITCH, LEAN_IN, isCymbal, canStrike, strokeAt, apart } from '../room.js';
import { foley } from '../foley.js';
import * as S from '../store.js';

const DEG = Math.PI / 180, { sin, cos, tan, min, max, abs, hypot, round, floor, exp, PI } = Math;
const FOV = 30, HALF = tan(FOV * DEG / 2), OPEN = { head: .50, snare: .37 }, WIDE = 97, CLEAR = .34; // OPEN 서랍이 나오는 길이, WIDE 문이 열리는 각도, CLEAR 악기가 가구를 다 빠져나오는 때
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
  rug: ['rug', [.80, .78, .76], 1, 0], shade: [null, [1, .70, .42], 1, 0], brass: [null, [.70, .52, .25], .28, 1, 1], glow: [null, [1, .74, .46], 1, 0],
};
const skins = {};
function skin(name, type, env, power) {
  const [pic, color, roughness, shine, metalness = 0] = SURFACE[name], tint = new T.Color().setRGB(...color);
  return skins[`${name}|${type}`] ??= (async () => {
    if (name === 'glow') return new T.MeshBasicMaterial({ color: tint.multiplyScalar(4) });
    const [map, lightMap] = await Promise.all([pic && picture(pic), picture(`light-${type}`, { tile: false })]);
    if (name === 'shade') return new T.MeshBasicMaterial({ map: halo(), color: tint.multiplyScalar(2.6) });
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
  panel(0, 6, 3.2, 9, .9, 13, warm); panel(0, 7, -1, 7, 2.4, 3.2, warm); panel(-7, 2.6, 3.4, 2.2, 4.6, 4.6, day); panel(-7.4, 2.4, .2, 1.2, 4.2, 2.6, day); panel(6.6, 2.2, 4, 1.5, 4.4, 3.4, warm); panel(1.8, .6, 9, 4.6, 1.6, .95, warm); panel(4, 1, -7, 3, 2, 1.6, warm); panel(-3.2, .4, 7.5, 1.4, 5, .02, day); panel(4.6, .2, 6.2, 1.2, 5, .02, day);
  const pm = new T.PMREMGenerator(gl); lit = pm.fromScene(room, .025).texture; pm.dispose();
  return lit;
}
/** 전등갓은 전구에서 먼 위쪽으로 갈수록 어둡다. */
function halo() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), r = g.createLinearGradient(0, 128, 0, 0);
  [[0, '#ffe9cf'], [.35, '#fff4e4'], [.7, '#d8b88f'], [1, '#a98962']].forEach(([k, v]) => r.addColorStop(k, v)); g.fillStyle = r; g.fillRect(0, 0, 4, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
let round_ = null; // 바닥에 드리우는 부드러운 그림자
function shade() {
  if (round_) return round_;
  const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const q = hypot(i % n - 63.5, floor(i / n) - 63.5) / 64; im.data[i * 4 + 3] = 255 * (q >= 1 ? 0 : soft(1 - q) ** 1.15); }
  g.putImageData(im, 0, 0);
  return (round_ = new T.CanvasTexture(c));
}
const panes = { snare: [.507, 1.168, .47], cymbal: [.547, 1.623, .47], head: [.477, .971, .40] }; // 문 한 짝: 너비, 높이, 손잡이 높이의 몫
const fronts = { head: { drawer0: [.12, .74, .63] }, snare: { drawer0: [.307, .489, .482], drawer1: [.117, .299, .482] } }; // 서랍 앞판: 아래, 위, z
/** 문과 서랍은 사람이 여닫은 그대로 남는다. 다른 화면에 다녀와도 그대로다. 0 닫힘 ~ 1 다 열림 */
const LEAVES = { snare: { doorL: '왼쪽 문', doorR: '오른쪽 문', drawer0: '위 서랍', drawer1: '아래 서랍' }, cymbal: { doorL: '왼쪽 문', doorR: '오른쪽 문' }, head: { doorL: '위 장 왼쪽 문', doorR: '위 장 오른쪽 문', drawer0: '아래 서랍' } };
const ajar = { now: {}, want: {} }, leaf = (b, d) => `${b.type}${b.n}${d}`, isDoor = d => d.startsWith('door'), isTray = d => d.startsWith('drawer');
const glass = () => glass.m ??= new T.MeshStandardMaterial({ color: 0, roughness: .03, envMap: lit, envMapIntensity: .75, transparent: true, blending: T.AdditiveBlending, depthWrite: false });

// ── 악기 하나 ─────────────────────────────────────────
/**
 * 방 하나. onpick(uid) 악기를 골랐을 때, onwalk(가구) 다른 가구 앞에 섰을 때, onstrike(uid, 친 자리) → 울림을 잡는 함수의 약속,
 * onfail() 가구를 불러오지 못했을 때, onstash(uid) 편집하며 보관함에 넣을 때, onrack(자리) 심벌을 옮겨 놓았을 때.
 */
export function roomStage(state, { onpick, onwalk, onstrike, onfail, onstash, onrack, start = null }) {
  const gl = renderer();
  if (!gl) return null;
  const pad = h('div', { class: 'room-pads' }), box = h('div', { class: 'gl room-gl' }, pad), names = h('div', { class: 'room-names', role: 'group', 'aria-label': '가구' });
  const scene = new T.Scene(), front = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .05, 24), env = surroundings(gl);
  scene.environment = front.environment = env;
  const key = new T.DirectionalLight(0xffeedb, 0); key.position.set(-.9, 1.6, 1.8); front.add(key, key.target);
  let bays = [], ready = false, size = '', aspect = .7, wide = 390, tall = 584, asked = false, before = 0;
  let at = 0, goal = 0, speed = 0, drag = null, moved = false, stood = -1; // at: 지금 선 자리(가구 번호, 걷는 중에는 소수)
  let held = null; // 꺼낸 악기: { it, t 0(가구)~1(손), dir, az, el, zoom, … }
  let moving = null, editing = false; const flying = [], fresh = new Set(), peeks = new Map(), veil = { r: 0, b: 0 }; let cover = null; // moving 옮기는 심벌, flying 보관함을 오가는 악기, fresh 편집하며 방금 넣어 자리를 비워 둔 것, peeks 편집하려고 열어 둔 문, veil 보관함이 가린 너비와 높이(px). 그만큼 물러서서 다 보이게 한다
  const noise = foley();
  const opened = (b, d) => ajar.now[leaf(b, d)] ?? 0;

  // ── 방 짓기 ──
  const layout = () => arrange(state.gear, state.racks, fresh);
  /** 자리를 다시 정한다. 남아 있는 가구와 모형은 그대로 쓰고, 같은 장 안에서 옮긴 심벌은 미끄러져 간다. */
  function plan() {
    const old = new Map(bays.flatMap(b => b.items.map(it => [it.uid, it]))), was = new Map(bays.map(b => [b.type + b.n, b])), stay = new Set();
    bays = layout().map((b, i) => {
      const id = b.type + b.n, same = was.get(id), items = b.slots.map(slot => {
        const it = old.get(slot.uid) ?? { uid: slot.uid }; it.now = it.home === id && it.set && slot.row !== undefined ? it.now ?? [...it.slot.at] : null;
        Object.assign(it, { home: id, slot, bay: i, set: false, want: null, gone: Boolean(S.gearOf(state, slot.uid)?.stored) }); stay.add(it); return it;
      });
      was.delete(id); if (same?.group) same.group.position.x = i * PITCH;
      return Object.assign(same ?? { group: null, pads: h('div', { role: 'group' }) }, b, { i, items, done: false });
    });
    for (const b of was.values()) { b.group?.removeFromParent(); b.pads.remove(); b.blobs?.dispose(); }
    for (const it of old.values()) if (!stay.has(it) && !flying.some(f => f.it === it)) it.g?.removeFromParent();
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
      ends ??= [-1, 1].map(s => { const e = new T.Group(); for (const q of parts.filter(x => x.node === 'shell')) {
        const g = q.g.clone(), u = g.attributes.uv1.clone(); for (let i = 0; i < u.count; i++) u.setX(i, s < 0 ? .012 : .328); g.setAttribute('uv1', u);
        for (let k = 1; k < 3; k++) { const m = new T.Mesh(g, mats[q.mat]); m.position.x = s * PITCH * k; e.add(m); }
      } if (s > 0) e.position.x = (bays.length - 1) * PITCH; scene.add(e); return e; });
    }
    const list = b.slots.filter(x => x.blob); if (b.blobs?.count === list.length) return;
    if (b.blobs) { b.blobs.removeFromParent(); b.blobs.dispose(); b.blobs = null; }
    if (list.length) { const m = b.blobs = new T.InstancedMesh(shade.g ??= new T.PlaneGeometry(2, 2), shade.m ??= new T.MeshBasicMaterial({ map: shade(), color: 0, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), list.length); m.renderOrder = 1; m.frustumCulled = false; b.group.add(m); }
  }
  const M = new T.Matrix4(), Q = new T.Quaternion();
  /** 악기 밑의 그림자. tilt는 그림자가 놓인 면의 기울기: 0 바닥, 66 심벌장의 받침 */
  function blot(b, it, k) {
    const i = b.slots.filter(x => x.blob).indexOf(it.slot); if (i < 0 || !b.blobs) return;
    const [x, y, z, r, tilt = 0, long = 1] = it.slot.blob, a = it.slot.at, n = it.now ?? a, s = max(.001, it.gone ? 0 : k);
    b.blobs.setMatrixAt(i, M.compose(V(x + n[0] - a[0], y + n[1] - a[1] + (tilt ? 0 : .003), z + n[2] - a[2]), Q.setFromAxisAngle(V(1), (tilt - 90) * DEG), V(r * s, r * long * s, 1))); b.blobs.instanceMatrix.needsUpdate = true;
  }

  /** 모형을 (다시) 만든다. 헤드를 갈거나 더 닳으면 모습이 달라진다. */
  function dress(it) {
    const g = S.gearOf(state, it.uid); if (!g) return;
    const p = product(g.id), head = S.headOf(state, g), wear = S.wornLook(state, g), look = [g.id, g.finish, head?.id, g.size, wear].join('|');
    if (it.look === look) return;
    it.look = look; it.p = p;
    if (!it.g) { it.g = new T.Group(); it.lay = new T.Group(); it.swing = new T.Group(); it.g.add(it.lay); it.lay.add(it.swing); }
    it.swing.clear(); it.top = it.low = null;
    const m = model(g.id, g.finish, head, g.size, wear), box3 = new T.Box3().setFromObject(m);
    if (p.kind === 'hihat') { [it.top, it.low] = halves(m); it.swing.add(it.top, it.low); } else it.swing.add(m);
    it.lay.position.y = it.slot?.rest ? -box3.min.y : 0; // 스틱과 카우벨은 바닥에 앉힌다
    it.lay.updateMatrixWorld(true); it.box = new T.Box3().setFromObject(it.lay); it.mid = it.box.getCenter(V()); it.dim = it.box.getSize(V()); it.r = max(it.dim.x, it.dim.z) / 2; it.flatBox = box3;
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
  function place(it) { home(it, it.g.position, it.g.quaternion); it.g.position.x -= it.bay * PITCH; if (it.slot.row !== undefined) nest(it, 1); } // 가구 묶음 안에서의 자리

  // ── 악기 만들기: 보이는 가구부터, 화면을 멈추지 않게 조금씩 ──
  let working = false;
  const span = more => .5 + (camera.position.z * HALF * aspect + more) / PITCH; // 화면에 드는 거리(칸)
  const near = () => bays.filter(b => abs(b.i - at) < span(0) || b.i === goal).sort((a, b) => abs(a.i - at) - abs(b.i - at)), next = () => bays.filter(b => abs(b.i - at) <= max(1, span(.2)));
  const missing = b => b.items.filter(it => !it.g || !it.set), idle = () => ready && !drag && !held && !moving && at === goal;
  const away = it => it === moving?.it || flying.some(f => f.it === it);
  /** 한 번에 한 걸음씩: 모형 만들기, 그림 한 장 올리기, 놓기. 처음 보는 재질은 셰이더가 준비된 뒤에 놓아야 걷다가 멈칫하지 않는다. */
  function seat(b, it) {
    if (!it.load) { dress(it); it.load = [...it.res].filter(x => x.isTexture); return; }
    if (it.load.length) return gl.initTexture(it.load.pop());
    it.load = null; it.set = true; if (held?.it === it || away(it)) return; if (it.gone) return it.g.removeFromParent(); place(it); b.group.add(it.g);
  }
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
        if (!missing(b).length) { b.done = true; b.items.forEach(it => blot(b, it, held?.it === it || away(it) ? 0 : 1)); if (held?.it.bay === b.i) held.blur = false; }
        if (b.done && !ready && abs(b.i - at) < .6) { if (held && !held.it.g) dress(held.it); ready = true; box.classList.add('on'); gl.domElement.style.opacity = 1; performance.mark('room'); }
        draw(); await new Promise(ok => setTimeout(ok, 0));
      }
    } catch { if (holds(api) && !ready) onfail?.(); } finally { working = false; }
    if (!holds(api)) return;
    if (near().some(b => !b.done) && loading) work(); else rest();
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
    for (const it of b.items) { it.pad = h('button', { class: `room-pad${isCymbal(it.slot.kind) || it.slot.gates && it.slot.kind === 'head' ? ' disc' : ''}`, 'aria-label': nameOf(it), onclick: tap(() => { if (editing) return onstash(it.uid); if (abs(b.i - at) > .5) walk(b.i); onpick(it.uid); }), onfocus: () => { if (!drag && !held && abs(goal - b.i) > .5) walk(b.i); } }, h('i', { class: 'room-cut', style: mark(it) })); it.pad.it = it; }
    for (const d of Object.keys(LEAVES[b.type] ?? {})) if (ajar.want[leaf(b, d)] === undefined) ajar.want[leaf(b, d)] = ajar.now[leaf(b, d)] = Number(b.slots[0]?.drawer === d && b.slots.every(x => x.drawer)); // 서랍에 든 것뿐이면 처음부터 열려 있다
    b.fronts = Object.entries(LEAVES[b.type] ?? {}).map(([d, name]) => ({ b, d, el: h('button', { class: `room-pad leaf${isTray(d) ? ' tray' : ''}`, 'aria-label': name, 'aria-expanded': String(ajar.want[leaf(b, d)] > .5), onclick: tap(() => pull(b, d, ajar.want[leaf(b, d)] > .5 ? 0 : 1)) }) }));
    b.pads.replaceChildren(...b.fronts.map(f => f.el), ...b.items.map(it => it.pad)); pad.append(b.pads);
  }
  /** 문이나 서랍 하나를 여닫는다. 다른 것은 건드리지 않는다. 다만 위 서랍이 나와 있으면 아래 서랍을 볼 수 없으니 함께 넣는다. */
  function pull(b, d, to, now = false) { const k = leaf(b, d); if (d === 'drawer1' && to === 1 && ajar.want[leaf(b, 'drawer0')]) pull(b, 'drawer0', 0, now); ajar.want[k] = to; if (now || calm()) ajar.now[k] = to; b.fronts?.find(f => f.d === d)?.el.setAttribute('aria-expanded', String(to > .5)); draw(); }
  const under = (b, d) => d === 'drawer1' && opened(b, 'drawer0') > .45; // 위 서랍에 가린 아래 서랍
  /** 편집하는 동안에는 앞에 선 장의 유리문을 열어 둔다. 끝나면 열기 전으로 돌아간다. */
  function peek() { const b = bays[goal]; if (editing) for (const { d } of b.fronts) if (isDoor(d) && !peeks.has(leaf(b, d))) { peeks.set(leaf(b, d), [b, d, ajar.want[leaf(b, d)] ?? 0]); pull(b, d, 1); } }
  const corner = V(), flat = (v, out) => { v.project(camera); out.x = (v.x + 1) / 2 * wide; out.y = (1 - v.y) / 2 * tall; return out; }, dot = {};
  /** slack: 44보다 낮을 때 위와 아래로 더 넓힐 수 있는 만큼(서로 붙은 서랍은 바깥쪽으로만). edge: 왼쪽 끝을 지키고 오른쪽으로만 넓힌다(겹친 심벌은 왼쪽이 보인다) */
  function lay(el, points, matrix, slack = null, edge = false) {
    let x0 = 1e5, x1 = -1e5, y0 = 1e5, y1 = -1e5;
    for (let i = 0; i < 8; i++) { corner.set(points[i & 1 ? 'max' : 'min'].x, points[i & 2 ? 'max' : 'min'].y, points[i & 4 ? 'max' : 'min'].z); flat(corner.applyMatrix4(matrix), dot); x0 = min(x0, dot.x); x1 = max(x1, dot.x); y0 = min(y0, dot.y); y1 = max(y1, dot.y); }
    if (slack) { const s = max(0, 44 - y1 + y0); y0 -= min(s, slack[0]); y1 += min(s, slack[1]); }
    const w = max(44, x1 - x0), hh = slack ? y1 - y0 : max(44, y1 - y0); el.style.cssText = `width:${w.toFixed(1)}px;height:${hh.toFixed(1)}px;transform:translate(${(edge ? x0 : (x0 + x1 - w) / 2).toFixed(1)}px,${((y0 + y1 - hh) / 2).toFixed(1)}px)`;
    return { x0, x1, y0, y1 };
  }
  function pads() {
    for (const b of bays) {
      const on = b.done && abs(b.i - at) < .75 && !held; b.pads.classList.toggle('far', !on); if (!on) continue;
      for (const it of b.items) {
        const { slot } = it, shut = it.gone || away(it) || (slot.drawer ? opened(b, slot.drawer) < .6 || under(b, slot.drawer) : b.type === 'head' && opened(b, slot.at[0] < 0 ? 'doorL' : 'doorR') < .5);
        it.pad.classList.toggle('far', shut); if (!shut) { it.g.updateMatrixWorld(true); lay(it.pad, it.box, it.g.matrixWorld, null, slot.row !== undefined); }
      }
      for (const f of b.fronts) { const n = b.nodes[f.d]; n.updateMatrixWorld(true); f.el.classList.toggle('far', under(b, f.d)); f.box = lay(f.el, faceOf(b, f.d), n.matrixWorld, isTray(f.d) && b.type === 'snare' ? (f.d === 'drawer0' ? [5, 0] : [0, 24]) : null); }
    }
  }
  function faceOf(b, d) { if (isTray(d)) { const [lo, hi, z] = fronts[b.type][d]; return { min: V(-.48, lo, z - .01), max: V(.48, hi, z + .01) }; } const [w, tall_] = panes[b.type], s = d === 'doorR' ? -w : 0; return { min: V(s, 0, 0), max: V(s + w, tall_, .025) }; }

  // ── 아래 이름줄: 종류마다 하나 ──
  let words = [];
  function label() { words = signs(bays); words.forEach(w => { w.el = h('button', { onclick: () => visit(w) }, w.name); }); names.replaceChildren(...words.map(w => w.el)); names.hidden = words.length < 2; }
  /** 서랍에 든 것은 서랍까지 열어 보인다. */
  function visit(w) { const b = bays[w.first]; for (const { d } of b.fronts) if (isTray(d) && b.type === 'snare' && d !== w.drawer && ajar.want[leaf(b, d)]) pull(b, d, 0); walk(w.first); if (w.drawer) pull(b, w.drawer, 1); }
  function point() {
    const i = clamp(round(at), 0, bays.length - 1), b = bays[i], on = words.filter(w => w.first <= i && i <= w.last), w = on.find(x => x.drawer && ajar.want[leaf(b, x.drawer)] > .5 && x.first === i) ?? on.find(x => !x.drawer) ?? on[0];
    for (const x of words) if (x !== w) x.el.removeAttribute('aria-current'); else if (!x.el.hasAttribute('aria-current')) x.el.setAttribute('aria-current', 'true');
  }

  // ── 걷기 ──
  const reach = e => max(e.w / (2 * HALF * aspect) * wide / (wide - veil.r), e.h / (2 * HALF) * tall / (tall - veil.b));
  /** 서랍을 여는 만큼 몸을 숙인다. */
  function gaze(b) { let eye = b.eye; for (const [d, to] of Object.entries(LEAN_IN[b.type] ?? {}).reverse()) { const k = soft(opened(b, d)); if (k) eye = Object.fromEntries(Object.keys(to).map(q => [q, mix(eye[q], to[q], k)])); } return eye; }
  function stand() {
    const s = clamp(at, 0, bays.length - 1), i = floor(s), t = soft(s - i), [a, b] = [i, min(i + 1, bays.length - 1)].map(n => gaze(bays[n])), k = n => mix(a[n], b[n], t), d = mix(reach(a), reach(b), t), el = k('el') * DEG;
    camera.position.set(at * PITCH, k('y') + sin(el) * d, k('z') + cos(el) * d); camera.rotation.set(-el, 0, 0); camera.setViewOffset(wide, tall, veil.r / 2, veil.b / 2, wide, tall); camera.updateMatrixWorld(true);
    return d;
  }
  /** 한 칸은 걸어가고, 먼 곳은 어두워졌다 밝아지며 바로 선다. */
  function walk(i, quick = false) { const far = abs(clamp(i, 0, bays.length - 1) - at) > 1.6; goal = clamp(i, 0, bays.length - 1); if (quick) { at = goal; speed = 0; } if ((calm() || far) && at !== goal) return dip(() => { at = goal; speed = 0; }, () => bays[goal].done); work(); draw(); }
  function dip(run, until = () => true) { const c = gl.domElement; c.style.opacity = 0; setTimeout(() => { run(); work(); draw(); (function lit() { if (!holds(api)) return; if (until()) requestAnimationFrame(() => { c.style.opacity = 1; }); else setTimeout(lit, 30); })(); }, 180); }

  // ── 겹쳐 놓기: 심벌을 들어 다른 심벌 위나 다른 단에 놓는다 ──
  /** 꺼낸 것이 있던 자리는 좁혀지고, 옮겨 올 것이 있으면 비켜 준다. */
  function tidy() {
    for (const b of bays) if (b.type === 'cymbal') for (let t = 0; t < 3; t++) {
      const row = b.n * 3 + t, list = b.items.filter(it => it.slot.row === row && it !== moving?.it && !(it === held?.it && held.dir > 0) && !it.gone).map(it => ({ ...it.slot, it }));
      if (moving?.row === row) list.push({ ...moving.it.slot, x: moving.x, it: moving.it });
      for (const q of rack(row, list)) q.it.want = q;
    }
    draw();
  }
  const spotOn = (x, y, z) => { ray.setFromCamera(spot.set(x / wide * 2 - 1, 1 - y / tall * 2), camera); const { origin: o, direction: d } = ray.ray; return o.clone().addScaledVector(d, (z - o.z) / d.z); };
  function lift(it, f) {
    if (moving || !it.g || it.gone || !bays[it.bay].done) return;
    const c = flat(it.g.getWorldPosition(V()), {}); moving = { it, k: 0, dx: c.x - f.x, dy: c.y - f.y, f, row: it.slot.row, x: it.slot.x, from: it.g.getWorldPosition(V()), edge: 0 }; moved = true; drag = null; it.tip = 0; it.now ??= [...it.slot.at];
    scene.attach(it.g); blot(bays[it.bay], it, 0); noise.felt(.2); tidy();
  }
  function follow(dt) {
    const m = moving, { it, f } = m, x = f.x + m.dx, y = f.y + m.dy; m.k = calm() ? 1 : m.k + (1 - m.k) * (1 - exp(-dt * 13));
    it.g.position.lerpVectors(m.from, spotOn(x, y, .66), m.k);
    const p = spotOn(x, y, .30), b = bays[clamp(round(p.x / PITCH), 0, bays.length - 1)], bx = p.x - b.i * PITCH, rise = it.slot.r * sin(RACK.lean * DEG), t = RACK.floors.reduce((best, v, i) => (abs(p.y - v - rise) < abs(p.y - RACK.floors[best] - rise) ? i : best), 0), row = b.n * 3 + t, to = clamp(bx, it.slot.r - RACK.half, RACK.half - it.slot.r);
    if (b.type === 'cymbal' && b !== m.b) { m.b = b; pull(b, 'doorL', 1); pull(b, 'doorR', 1); }
    const ok = b.type === 'cymbal' && fits([...b.items.filter(q => q.slot.row === row && q !== it && !q.gone).map(q => q.slot), { ...it.slot, x: to }]);
    if ((ok ? row : null) !== m.row || abs(to - m.x) > .004) { m.row = ok ? row : null; m.x = to; tidy(); }
    const side = f.x - view.left < 26 ? -1 : f.x - view.left > wide - 26 ? 1 : 0; m.edge = side ? m.edge + dt : 0; // 화면 끝에 대고 있으면 옆 장으로
    if (m.edge > .45 && bays[goal + side]?.type === 'cymbal') { m.edge = -.5; goal += side; work(); }
  }
  function drop() {
    const m = moving, { it } = m, here = it.g.position.clone(), changed = m.row !== null && (m.row !== it.slot.row || abs(m.x - it.slot.x) > .004);
    if (m.row === null) { m.row = it.slot.row; m.x = it.slot.x; tidy(); }
    const all = bays.flatMap(b => (b.type === 'cymbal' ? b.items : [])).filter(q => !q.gone).map(q => ({ uid: q.uid, row: (q.want ?? q.slot).row, x: (q.want ?? q.slot).x }));
    moving = null; if (changed) { onrack(stack(state.racks, state.gear, all)); api.sign = JSON.stringify(layout()); const n = bays[goal].type + bays[goal].n; plan(); const i = bays.findIndex(b => b.type + b.n === n); if (i >= 0 && i !== goal) { at += i - goal; goal = i; } }
    it.now = [here.x - it.bay * PITCH, here.y, here.z]; it.land = true; bays[it.bay].group.add(it.g); place(it); noise.felt(.4); noise.ting(.05); work(); draw();
  }
  /** 심벌장의 심벌이 제자리로 미끄러진다. 뒤에서 하나가 드나드는 동안 앞의 것들은 앞으로 조금 숙인다. */
  function slip(dt) {
    let more = false;
    for (const b of bays) if (b.type === 'cymbal' && b.done) {
      const out = held?.up && held.it.home === b.type + b.n && held.t > 0 && held.t < .62 ? held.it : b.items.find(q => q.land) ?? null;
      for (const it of b.items) {
        if (it === moving?.it || it === held?.it || !it.g) continue;
        const to = (it.want ?? it.slot).at, tip = out && it !== out && it.slot.row === out.slot.row && it.slot.x > out.slot.x && it.slot.x - out.slot.x < it.slot.r + out.slot.r ? 1 : 0; let busy = false;
        if (it.now || it.want) { const n = it.now ??= [...it.slot.at], k = calm() ? 1 : 1 - exp(-dt * 9); let gap = 0; for (let i = 0; i < 3; i++) { const d = to[i] - n[i]; gap = max(gap, abs(d)); n[i] += d * k; } if (gap < .0006) { n.splice(0, 3, ...to); if (to === it.slot.at || !it.want) it.now = null; } else busy = true; if (it.land && gap < .02) it.land = false; }
        const was = it.tip ?? 0; it.tip = calm() || abs(tip - was) < .004 ? tip : was + (tip - was) * (1 - exp(-dt * 13)); if (it.tip !== was) busy = true;
        if (busy || it.moved_) { if (it.g.parent === b.group) place(it); blot(b, it, 1); it.moved_ = busy; more ||= busy; }
      }
    }
    return more;
  }

  // ── 보관함: 아래로 내려가고 아래에서 올라온다 ──
  function fly(it, dir) { it.gone = dir > 0; flying.splice(0, flying.length, ...flying.filter(f => f.it !== it)); if (calm()) { if (dir > 0) it.g?.removeFromParent(); else it.set = false; work(); draw(); } else flying.push({ it, dir, t: dir > 0 ? 0 : 1 }); blot(bays[it.bay], it, 0); if (it.slot.row !== undefined) tidy(); draw(); }
  function drift(dt) {
    for (const f of [...flying]) {
      const { it } = f, b = bays[it.bay]; if (!it.g || !b.done || f.dir < 0 && abs(at - it.bay) > .1) continue;
      f.t = clamp(f.t + f.dir * dt / .62); const e = soft(f.t), u = 1 - e; home(it, P0, Q0);
      P1.set(0, -1.35 * HALF * 1.2, -1.2).applyQuaternion(camera.quaternion).add(camera.position); PC.copy(P0); PC.z += .46; PC.y += .06;
      const out = e > .22; if (it.g.parent !== (out ? front : scene)) (out ? front : scene).add(it.g);
      it.g.position.set(0, 0, 0).addScaledVector(P0, u * u).addScaledVector(PC, 2 * u * e).addScaledVector(P1, e * e); it.g.quaternion.copy(Q0); it.g.scale.setScalar(mix(1, .42, e)); if (it.slot.row !== undefined) nest(it, 1);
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
    let it = itemOf(uid), ways = [];
    if (!it) { it = { uid, bay: goal }; } else if (abs(at - it.bay) > .02) { goal = it.bay; if (quick || abs(at - it.bay) > .6) at = goal; speed = 0; }
    for (const d of it.slot?.gates ?? []) { ways.push([bays[it.bay], d, ajar.want[leaf(bays[it.bay], d)] ?? 0]); pull(bays[it.bay], d, 1, quick); }
    dress(it);
    const [az, el] = FIRST[it.kind] ?? (isCymbal(it.kind) ? [-18, 46] : [-22, 50]);
    held = { it, ways, t: quick ? 1 : 0, dir: 1, az, el, zoom: 1, vaz: 0, vel: 0, gap: 0, part: 0, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, rings: [], blur: false };
    if (isCymbal(it.kind) || it.kind === 'hihat') { const k = held.post = topper(it.kind), rod = new T.Mesh(new T.CylinderGeometry(.0052, .0052, 1.6, 14), k.children[0].material); rod.position.y = -.81; k.add(rod); it.g.add(k); }
    if (calm() && !quick) { held.t = 0; dip(() => { if (held?.it === it) held.t = 1; }); }
    if (it.slot?.row !== undefined) tidy();
    work(); draw();
  }
  function put(it, quick = false) { // 제자리로. 꺼내려고 연 문은 도로 닫힌다
    if (held.post) { it.g.remove(held.post); held.post.traverse(o => o.geometry?.dispose()); }
    it.swing.position.set(0, 0, 0); it.swing.rotation.set(0, 0, 0); if (it.top) it.top.position.y = 0;
    front.remove(it.g); const { ways } = held; held = null; key.intensity = 0;
    const b = bays[it.bay]; if (it.slot && b?.group && itemOf(it.uid) === it) { dress(it); place(it); b.group.add(it.g); blot(b, it, 1); if (!quick) noise.felt(.22); }
    for (const [c, d, to] of ways) if (bays.includes(c) && ajar.want[leaf(c, d)] === 1) pull(c, d, to);
    if (!quick) box.dispatchEvent(new Event('home'));
  }
  function release(quick = false) { if (!held) return; hush(); held.dir = -1; if (held.it.slot?.row !== undefined) tidy(); if (quick) put(held.it); else if (calm()) dip(() => { if (held?.dir < 0) put(held.it); }); draw(); }
  /** 꺼내는 동안의 한 장면. t가 앞뒤로 흐르면 그대로 되감긴다. */
  function carry(b) {
    const { it, t } = held, e = ease(clamp(t)), { slot } = it;
    home(it, P0, Q0); grip(it, P1, Q1); PC.copy(P0); PC.y += .05; PC.z += .50; if (slot?.drawer) { PC.y += .42; PC.z -= .50; } else if (slot?.row !== undefined) PC.x -= .10; // 겹친 심벌은 보이는 쪽으로 빼낸다
    const u = 1 - e; it.g.position.set(0, 0, 0).addScaledVector(P0, u * u).addScaledVector(PC, 2 * u * e).addScaledVector(P1, e * e); it.g.quaternion.slerpQuaternions(Q0, Q1, soft(clamp((e - .12) / .88)));
    const out = e > CLEAR; if (out !== (it.g.parent === front)) (out ? front : b.group).add(it.g);
    if (!out && it.g.parent === b.group) it.g.position.x -= it.bay * PITCH;
    if (slot?.row !== undefined) nest(it, 1 - soft(clamp((e - .3) / .4)));
    if (held.post) { held.post.visible = e > .55; held.post.position.y = -.9 * (1 - soft(clamp((e - .55) / .45))); held.post.children.forEach(m => { m.castShadow = false; }); }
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
    if (round(at) !== stood && bays[round(clamp(at, 0, bays.length - 1))]) { stood = round(at); onwalk?.(bays[clamp(stood, 0, bays.length - 1)]); peek(); }
    let rub = 0;
    const hide = editing && cover ? cover() : { r: 0, b: 0 }; for (const k of ['r', 'b']) if (veil[k] !== hide[k]) { const d = hide[k] - veil[k]; veil[k] = calm() || abs(d) < .4 ? hide[k] : veil[k] + d * (1 - exp(-real * 9)); more = true; }
    if (moving) { follow(dt); more = true; }
    if (slip(dt)) more = true;
    if (drift(real)) more = true;
    for (const b of bays) if (b.nodes?.body) for (const { d } of b.fronts) { // 문과 서랍
      const k = leaf(b, d), to = ajar.want[k] ??= 0, v = ajar.now[k] ??= 0, n = abs(to - v) < .002 ? to : v + (to - v) * (1 - exp(-dt * (drag?.part?.on && drag.part.k === k ? 34 : 8)));
      if (n !== to) more = true;
      if (n !== v) { if (isTray(d)) rub = max(rub, abs(n - v) / dt); if (v > .04 && n <= .04) noise.shut(isTray(d) ? .5 : .24); else if (isDoor(d) && !v) noise.latch(.22); }
      ajar.now[k] = n; b.shown ??= {}; if (b.shown[d] === n) continue;
      b.shown[d] = n; if (isDoor(d)) b.nodes[d].rotation.y = n * (d === 'doorL' ? -1 : 1) * WIDE * DEG; else { b.nodes[d].position.z = OPEN[b.type] * n; b.items.forEach(it => { if (it.g && it.slot.drawer === d && held?.it !== it && !away(it)) { place(it); blot(b, it, 1); } }); }
    }
    if (rub !== wasRub) { noise.slide(min(.5, rub * .16)); wasRub = rub; if (rub) more = true; }
    if (held) {
      const H = held, { it } = H;
      H.up ||= bays[it.bay].done && (it.slot?.gates ?? []).every(d => opened(bays[it.bay], d) > (isDoor(d) ? .5 : .97)); // 가구가 다 놓인 뒤에 꺼내기 시작한다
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
      } else if (H.y || H.vy) { H.vy += (-H.y * 5200 - H.vy * 38) * dt; H.y += H.vy * dt; if (abs(H.y) < 2e-5 && abs(H.vy) < .003) H.y = H.vy = 0; else more = true; it.swing.position.y = H.y; it.swing.rotation.set(H.y * H.tz * 6, 0, -H.y * H.tx * 6); }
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
    if (['snare', 'kick', 'tom', 'floor'].includes(it.kind)) { const w = it.look; dress(it); if (w !== it.look) it.disc = discOf(it); }
    draw(); return true;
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
    const it = e.target.closest('.room-pad')?.it; if (it?.slot.row !== undefined && at === goal) { drag.it = it; noise.wake(); drag.wait = setTimeout(() => { if (drag?.it === it && !drag.on && !drag.part?.on) lift(it, f); }, 280); } // 심벌은 잠깐 누르고 있거나 위아래로 끌면 들린다. 유리문에 가린 자리에서는 옆으로 끌면 문이 움직인다
  });
  /** 닫힌 문의 손잡이. x, y는 그림 안의 자리 */
  const byKnob = (f, x, y, w, hh) => { if (!f.box || !isDoor(f.d) || opened(f.b, f.d) >= .3) return false; const s = f.d === 'doorL' ? 1 : -1, d = ((s > 0 ? f.box.x1 : f.box.x0) - x) * s; return d >= -2 && d < w && abs(y - f.box.y1 + (f.box.y1 - f.box.y0) * panes[f.b.type][2]) < hh; };
  const knob = e => { const r = box.getBoundingClientRect(); return bays[goal].fronts.find(f => byKnob(f, e.clientX - r.left, e.clientY - r.top, 20, 30)); };
  /** 손가락이 문손잡이나 서랍 앞판, 열린 문에 닿았는지. 닫힌 문은 손잡이 둘레만 잡힌다: 나머지를 쓸면 옆으로 걷는다. */
  function grab(e) {
    const b = bays[goal], x = e.clientX - view.left, y = e.clientY - view.top, on = q => q && x > q.x0 - 4 && x < q.x1 + 4 && y >= q.y0 && y < q.y1;
    const f = b.done && b.fronts.find(q => (isTray(q.d) ? on(q.box) && !under(b, q.d) : opened(b, q.d) < .04 ? q.box && byKnob(q, x, y, min(48, (q.box.x1 - q.box.x0) * .45), min(64, (q.box.y1 - q.box.y0) * .3)) : on(q.box))); if (!f) return null;
    return { ...f, k: leaf(b, f.d), from: opened(b, f.d), s: f.d === 'doorL' ? 1 : -1, on: false, v: 0 };
  }
  /** 서랍은 아래로 당기면 나오고, 문은 바깥쪽으로 젖히면 열린다. 놓은 자리에 그대로 멈춘다. 닫힌 문을 닫는 쪽으로 쓸면 걷는다. */
  function tug(e, f) {
    const p = drag.part, drawer = isTray(p.d), dx = f.x - f.x0, dy = f.y - f.y0;
    if (!p.on) { if (hypot(dx, dy) < 7) return true; const way = drawer ? dy : -dx * p.s; if ((drawer ? abs(dy) <= abs(dx) : abs(dx) < abs(dy)) || p.from < .03 && way < 0 || p.from > .97 && way > 0) { drag.part = null; return false; } p.on = moved = true; clearTimeout(drag.wait); p.x0 = f.x; p.y0 = f.y; p.far = drawer ? tall * .24 : panes[p.b.type][0] * 1.06 / (2 * HALF * stand() * aspect) * wide; box.setPointerCapture(e.pointerId); }
    const to = clamp(p.from + (drawer ? f.y - p.y0 : (p.x0 - f.x) * p.s) / p.far), ms = max(4, e.timeStamp - drag.t); p.v = mix(p.v, (to - ajar.want[p.k]) / ms * 1000, .5); drag.t = e.timeStamp; ajar.want[p.k] = to; draw(); return true;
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
    if (drag?.part?.on && drag.id === e.pointerId) { const p = drag.part, v = e.timeStamp - drag.t > 90 ? 0 : p.v, w = ajar.want[p.k]; drag = null; return pull(p.b, p.d, v > 1.2 ? 1 : v < -1.2 ? 0 : w < .10 ? 0 : w > .92 ? 1 : w); }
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
    /** 편집: 가구 앞의 유리문이 열리고, 악기를 누르면 보관함으로 간다. 끝나면 빈자리를 정리한다. over()는 보관함이 가리는 { r, b } */
    edit(on, over) {
      if (editing === on) return; editing = on; cover = over; draw(); box.classList.toggle('editing', on); for (const b of bays) for (const it of b.items) it.pad.setAttribute('aria-label', nameOf(it));
      if (on) return peek(); for (const [b, d, to] of peeks.values()) if (bays.includes(b)) pull(b, d, to); peeks.clear();
      const gaps = fresh.size; fresh.clear(); if (gaps) dip(() => api.sync());
    },
    /** 보관함에 넣은 것이 내려가고, 도로 꺼낸 것이 제자리로 올라온다. */
    stash(uid) { const it = itemOf(uid); if (it) { fresh.add(uid); fly(it, 1); } },
    unstash(uid) { if (!fresh.delete(uid)) api.sync(); const it = itemOf(uid); if (!it) return; fly(it, -1); if (goal !== it.bay) walk(it.bay); work(); },
    get holding() { return held?.dir > 0 ? held.it.uid : null; }, get at() { return bays[goal]; },
    free() { noise.stop(); fingers.forEach(f => clearTimeout(f.wait)); if (held?.post) held.post.traverse(o => o.geometry?.dispose()); clearTimeout(drag?.wait); ends?.forEach(e => e.traverse(o => o.geometry?.dispose())); for (const b of bays) { b.blobs?.dispose(); for (const it of b.items) for (const x of it.res ?? []) x.dispose(); } for (const k of ['a', 'b', 'pass', 'back', 'g']) mist[k]?.dispose(); key.dispose(); },
  };
  api.sign = JSON.stringify(layout()); plan();
  if (start) { const i = start.uid ? itemOf(start.uid)?.bay : bays.findIndex(b => b.type === start.type && b.n === start.n); if (i > 0) at = goal = i; }
  takeOver(api); gl.domElement.style.opacity = 0; box.prepend(gl.domElement);
  new ResizeObserver((_, me) => { if (!holds(api)) return me.disconnect(); draw(); }).observe(box);
  work();
  return api;
}
