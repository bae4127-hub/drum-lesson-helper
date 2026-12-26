// 3D 무대. 악기를 어디든 놓을 수 있고, 받침은 놓인 자리에 맞춰 저절로 바뀐다. 화면에 그리는 도구는 하나만 두고 돌려 쓴다.
import { h, calm } from './dom.js';
import { T, Kit, model, mat, sizeOf, halves } from '../models.js';
import { Drummer, readyArms, gripOf, seatOf, SIT } from './hands.js';
import { HAT_OPEN } from '../motion.js';
import { product, isDrum, PART_OF, LEGACY, WIDE } from '../gear.js';
import * as S from '../store.js';
import { spotOf } from '../gear.js';

const stickInHand = state => { const g = S.gearOf(state, state.stick), p = product(g?.id); return p?.stick && { ...p.stick, id: p.id, finish: g.finish }; };

const DEG = Math.PI / 180, { sin, cos, tan, atan2, hypot, min, max, abs, PI } = Math;
const SEAT = { x: 0, z: .62 };
const BASIC = { snare: LEGACY.snare, kick: LEGACY.kick, tom: LEGACY.tom1, floor: LEGACY.tom2, hihat: LEGACY.hihat, crash: LEGACY.crash, ride: LEGACY.ride };

let gl; // undefined: 아직, null: 이 기기에서는 안 됨
let active = null;
function renderer() {
  if (gl !== undefined) return gl;
  try {
    gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
    gl.debug.checkShaderErrors = false; // 확인하려고 기다리면 화면이 멈춘다
    gl.domElement.addEventListener('webglcontextrestored', () => active?.draw());
  } catch { gl = null; }
  return gl;
}

/** 화면을 바꾸기 전에 지금 그림을 사진처럼 남긴다. 그리는 판은 하나라서 새 화면으로 옮겨 간다. */
export function freeze() {
  const c = gl?.domElement;
  if (!active?.paint || !c?.isConnected || !c.width) return;
  active.paint();
  const still = document.createElement('canvas');
  still.width = c.width; still.height = c.height;
  still.getContext('2d').drawImage(c, 0, 0);
  c.after(still);
  c.remove();
}

/** 다른 파일의 3D 화면(보관함)이 그리는 판을 넘겨받는다. api는 draw, paint, free를 가진다. */
export { renderer };
export function takeOver(api) { if (active !== api) active?.free?.(); active = api; }
export const holds = api => active === api;

// ── 빛: 스튜디오의 네모난 조명이 금속에 비친다 ────────
const envs = {};
export function light(scene, mood = 'hall') {
  if (!envs[mood]) {
    const room = new T.Scene(), panel = (x, y, z, w, d, v, c = [1, 1, 1]) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: new T.Color().setRGB(c[0] * v, c[1] * v, c[2] * v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .6, 0); room.add(m); };
    const shop = mood === 'shop'; // 상품은 흰 방에서, 무대는 어두운 홀에서 비춘다
    room.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: new T.Color().setRGB(...(shop ? [.44, .46, .50] : [.30, .32, .38])), side: T.BackSide })));
    const under = new T.Mesh(new T.CircleGeometry(14, 24), new T.MeshBasicMaterial({ color: new T.Color().setRGB(...(shop ? [.56, .56, .58] : [.20, .19, .21])) })); under.rotation.x = -PI / 2; under.position.y = -2; room.add(under);
    panel(-5, 6, 4, 5, 3.4, 9, [1, .95, .87]); panel(6, 5, 2, 3, 3, 6, [1, .87, .72]); panel(0, 5, -8, 10, 1.8, 6, [.72, .82, 1]); panel(-8, 2.5, -2, 1.2, 5, 5, [.6, .72, 1]); panel(0, 9, 0, 4, 4, 5); panel(7, .8, 5, 2, 3, 2.2); panel(-7, .6, 5, 2, 3, 2.2); panel(5, .5, -7, 2.4, 2.4, 1.8);
    if (shop) { for (const [x, z] of [[-3, 6], [3.4, 5.4], [-6.5, 1.5], [6.6, -.5], [0, -7]]) panel(x, .2, z, .9, 5, .03); panel(-1, 1, 7, 1.6, 5, 4); panel(5.4, 1, 3.6, 1.4, 5, 3.5); }
    const pm = new T.PMREMGenerator(gl);
    envs[mood] = pm.fromScene(room, .02).texture;
  }
  scene.environment = envs[mood];
}
let boards = null;
function floorMap() {
  if (boards) return boards;
  const N = 1024, c = document.createElement('canvas'), g = (c.width = c.height = N, c.getContext('2d'));
  let q = 9; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647;
  for (let y = 0; y < N; y += 32) for (let x = -rnd() * 300; x < N; x += 300) {
    const l = 16 + rnd() * 9; g.fillStyle = `hsl(24 46% ${l}%)`; g.fillRect(x, y, 299, 31);
    for (let i = 0; i < 26; i++) { g.fillStyle = `hsl(22 50% ${l - 5 + rnd() * 8}% / .35)`; g.fillRect(x + rnd() * 260, y + rnd() * 30, 40 + rnd() * 160, 1); }
  }
  const M = N / 2, rug = g.createRadialGradient(M, M, 0, M, M, N * .36); // 드럼 밑의 둥근 러그
  rug.addColorStop(0, '#24283c'); rug.addColorStop(.93, '#1d2032'); rug.addColorStop(.935, '#59523f'); rug.addColorStop(.965, '#59523f'); rug.addColorStop(.97, '#1d2032'); rug.addColorStop(1, '#1d2032');
  g.fillStyle = rug; g.beginPath(); g.arc(M, M, N * .36, 0, 7); g.fill();
  for (let i = 0; i < 9000; i++) { const a = rnd() * 7, r = rnd() ** .5 * N * .357; g.fillStyle = `rgb(255 255 255 / ${rnd() * .045})`; g.fillRect(M + cos(a) * r, M + sin(a) * r, 2, 1); }
  boards = new T.CanvasTexture(c); boards.colorSpace = T.SRGBColorSpace; boards.anisotropy = 4;
  return boards;
}
let fade = null;
function fadeMap() { // 바닥 끝이 어둠 속으로 사라지게
  if (fade) return fade;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 60, 128, 128, 128);
  r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return (fade = new T.CanvasTexture(c));
}

let warm = false;
/** 악기 모형은 만드는 데 시간이 걸린다. 화면을 먼저 보여 주고, 조금씩 만들어 다 되면 그린다. */
function prepare(jobs, scene, camera, alive, done) {
  gl.domElement.style.opacity = 0;
  const show = () => { if (!alive()) return; warm = true; gl.domElement.style.opacity = 1; done(); };
  const step = first => {
    if (!alive()) return;
    for (const t0 = performance.now(); jobs.length && performance.now() - t0 < 14;) jobs.shift()();
    if (jobs.length) return setTimeout(step, 0, false);
    if (first && warm) return show();
    gl.compileAsync(scene, camera).then(show, show);
  };
  if (warm) step(true); else setTimeout(step, 30, false);
}

// ── 받침 ──────────────────────────────────────────────
const V = (x, y, z) => new T.Vector3(x, y, z);
const normalOf = p => V(sin(p.lean * DEG) * sin(p.face * DEG), cos(p.lean * DEG), sin(p.lean * DEG) * cos(p.face * DEG));
const arr = v => [v.x, v.y, v.z];
function tripod(k, x, z, top, spread = .27, turn = .5, r = .0125) {
  const c = mat('chrome');
  k.tube([x, .1, z], [x, top * .58, z], r, c); k.tube([x, top * .5, z], [x, top, z], r * .72, c); k.tube([x, top * .56, z], [x, top * .59, z], r * 1.7, c); k.box([x + r * 2.3, top * .575, z], [.03, .012, .012], c);
  const hub = min(.32, top * .7); k.tube([x, hub - .02, z], [x, hub + .025, z], r * 1.7, c);
  for (let i = 0; i < 3; i++) {
    const a = turn + 2 * PI * i / 3, u = cos(a), v = sin(a), fx = x + u * spread, fz = z + v * spread;
    for (const s of [-1, 1]) { const nx = -v * .009 * s, nz = u * .009 * s; k.tube([x + u * .018 + nx, hub, z + v * .018 + nz], [fx + nx, .02, fz + nz], .0052, c, .0052, 8); k.tube([x + u * .015 + nx, .115, z + v * .015 + nz], [x + u * spread * .55 + nx, hub * .47, z + v * spread * .55 + nz], .0045, c, .0045, 8); }
    k.ball([fx, .014, fz], .015, mat('rubber'));
  }
}
const kickFrame = it => { const f = it.pose.face * DEG; return { f, back: V(-sin(f), 0, -cos(f)), side: V(cos(f), 0, -sin(f)) }; };
const lying = it => it.p.kind === 'kick' && abs(it.pose.lean - 90) < 30;
/** 베이스 드럼 위의 받침을 세울 곳. 너무 멀면 null */
function perch(it, all, clear) {
  let best = null;
  for (const kick of all) {
    if (!lying(kick)) continue;
    const { back } = kickFrame(kick), top = kick.pose.h + kick.r;
    if (it.pose.h < top + .05) continue;
    for (let i = 1; i < 9; i++) {
      const x = kick.pose.x + back.x * kick.d * i / 9, z = kick.pose.z + back.z * kick.d * i / 9, q = hypot(x - it.pose.x, z - it.pose.z);
      if (q > .46) continue;
      const cost = q < clear ? 1 + clear - q : q;
      if (!best || cost < best.cost) best = { x, z, top, cost };
    }
  }
  return best;
}
/** 심벌 스탠드의 발을 북과 겹치지 않는 곳에 둔다. */
function footing(it, all, u) {
  const out = atan2(it.pose.z - SEAT.z, it.pose.x - SEAT.x);
  let best = null;
  for (const da of [0, .5, -.5, 1.1, -1.1, 1.9, -1.9, PI]) for (const q of [.07, .16, .26, .38]) {
    const x = u.x + cos(out + da) * q, z = u.z + sin(out + da) * q;
    let cost = q + abs(da) * .06;
    for (const o of all) {
      if (o === it || !isDrum(o.p) || o.pose.h - o.d * .5 > u.y) continue;
      let gap;
      if (lying(o)) { const { back, side } = kickFrame(o), dx = x - o.pose.x, dz = z - o.pose.z, along = dx * back.x + dz * back.z, across = abs(dx * side.x + dz * side.z); gap = max(across - o.r, along - o.d, -along - .22); }
      else gap = hypot(x - o.pose.x, z - o.pose.z) - o.r;
      cost += gap < .04 ? 4 : gap < .2 ? (.2 - gap) * 2 : 0;
    }
    if (!best || cost < best.cost) best = { x, z, cost, a: out + da };
  }
  return best;
}
function stand(it, all, feet = false) { // feet: 페달은 따로 움직인다
  const k = new Kit(), c = mat('chrome'), { p, pose, r, d } = it, P = V(pose.x, pose.h, pose.z), N = normalOf(pose);
  if (lying(it)) {
    const { back, side, f } = kickFrame(it);
    for (const s of [-1, 1]) { const a = P.clone().addScaledVector(back, d * .7).addScaledVector(side, s * r * .82), b = P.clone().addScaledVector(back, d * .7 + .09).addScaledVector(side, s * (r + .11)); a.y = pose.h - r * .57; b.y = .012; k.tube(arr(a), arr(b), .0075, c); k.ball(arr(b), .013, mat('rubber')); k.box(arr(a), [.03, .05, .03], c, .005); }
    k.at(new T.Matrix4().makeTranslation(pose.x, 0, pose.z).multiply(new T.Matrix4().makeRotationY(f)), () => pedal(k, min(pose.h + .08, .42), feet));
  } else if (p.kind === 'floor' && abs(pose.lean) < 25) {
    for (const a of [-.4, 1.7, 3.8]) { const x = P.x + cos(a) * (r + .023), z = P.z + sin(a) * (r + .023), y = pose.h - d * .45; k.tube([x, y, z], [x, .06, z], .0055, c); k.tube([x, .06, z], [x + cos(a) * .03, .02, z + sin(a) * .03], .0055, c); k.ball([x + cos(a) * .03, .015, z + sin(a) * .03], .014, mat('rubber')); k.box([P.x + cos(a) * (r + .014), pose.h - d * .6, P.z + sin(a) * (r + .014)], [.03, .055, .03], c, .006); }
  } else if (isDrum(p)) {
    const on = p.kind === 'tom' && perch(it, all, r + .035), B = P.clone().addScaledVector(N, -d);
    if (on) {
      const M = P.clone().addScaledVector(N, -d * .6), to = V(on.x - M.x, 0, on.z - M.z).normalize(), y = max(on.top + .06, M.y + .06);
      to.addScaledVector(N, -to.dot(N)).normalize();
      const Q = M.clone().addScaledVector(to, r + .004);
      k.tube([on.x, on.top - .015, on.z], [on.x, y, on.z], .0125, c); k.tube([on.x, on.top - .01, on.z], [on.x, on.top + .035, on.z], .021, c); k.ball([on.x, y, on.z], .02, c); k.tube([on.x, y, on.z], arr(Q), .0095, c); k.ball(arr(Q), .018, c);
    } else {
      const top = max(.16, B.y - .075), ax = V(1, 0, 0).cross(N).normalize(), ay = N.clone().cross(ax);
      tripod(k, B.x, B.z, top, .25, .3);
      for (let i = 0; i < 3; i++) { const a = .9 + 2 * PI * i / 3, e = B.clone().addScaledVector(ax, cos(a) * (r + .008)).addScaledVector(ay, sin(a) * (r + .008)), low = e.clone().addScaledVector(N, -.018); k.tube([B.x, top, B.z], arr(low), .006, c); k.tube(arr(low), arr(e.addScaledVector(N, .035)), .009, mat('rubber')); }
    }
  } else if (p.kind === 'cowbell') {
    const on = perch(it, all, 0);
    if (on) { k.tube([on.x, on.top - .01, on.z], [on.x, pose.h - .05, on.z], .0055, c); k.tube([on.x, pose.h - .05, on.z], [P.x, pose.h - .03, P.z], .0055, c); }
    else { tripod(k, P.x, P.z - .05, pose.h - .05, .24); k.tube([P.x, pose.h - .05, P.z - .05], [P.x, pose.h - .03, P.z], .0055, c); }
  } else if (p.kind === 'hihat') {
    const a = atan2(SEAT.x - P.x, SEAT.z - P.z);
    tripod(k, P.x, P.z, pose.h - .05, .25, a + 1.6, .0115); k.tube([P.x, pose.h - .06, P.z], [P.x, pose.h + .125, P.z], .0035, c);
    k.at(new T.Matrix4().makeTranslation(P.x, 0, P.z).multiply(new T.Matrix4().makeRotationY(a)), () => { if (!feet) hatPlate(k); });
  } else {
    const u = P.clone().addScaledVector(N, -.045), b = footing(it, all, u), y = max(.35, u.y - .17);
    tripod(k, b.x, b.z, y, .27, b.a); k.tube([b.x, y, b.z], arr(u), .008, c); k.ball([b.x, y, b.z], .017, c);
  }
  return k.build();
}
function hatPlate(k) { k.box([0, .05, .12], [.075, .009, .22], mat('chrome')); for (let i = 0; i < 6; i++) k.box([0, .0565, .2 - i * .027], [.055, .003, .007], mat('black'), .001); }
/** 밟으면 움직이는 부분: 하이햇의 발판, 킥의 발판과 비터. move(밟은 정도, 비터) */
function footwork(it) {
  const g = new T.Group(), plate = new T.Group(), k = new Kit(), { pose } = it;
  if (it.p.kind === 'hihat') {
    hatPlate(k); const m = k.build(); m.position.set(0, -.05, -.23); plate.add(m); plate.position.set(0, .05, .23);
    g.position.set(pose.x, 0, pose.z); g.rotation.y = atan2(SEAT.x - pose.x, SEAT.z - pose.z); g.add(plate);
    return { g, move: down => { plate.rotation.x = (1 - down) * 11 * DEG; } };
  }
  const reach = min(pose.h + .08, .42), arm = new T.Group(), b = new Kit(), L = reach - .195;
  kickPlate(k); const m = k.build(); m.position.set(0, -.02, -.285); plate.add(m); plate.position.set(0, .02, .285);
  b.tube([0, 0, 0], [0, L, 0], .0038, mat('chrome')); b.tube([0, L, .024], [0, L, -.026], .024, mat('felt')); arm.add(b.build()); arm.position.set(0, .195, .035);
  g.position.set(pose.x, 0, pose.z); g.rotation.y = pose.face * DEG; g.add(plate, arm);
  const touch = atan2(-.009, L), back = 40 * DEG;
  return { g, move: (down, beat) => { plate.rotation.x = -down * 9 * DEG; arm.rotation.x = touch + (back - touch) * (1 - beat); } };
}
function kickPlate(k) {
  const c = mat('chrome');
  k.at(new T.Matrix4().makeTranslation(0, .062, .16).multiply(new T.Matrix4().makeRotationX(20 * DEG)), () => { k.box([0, 0, 0], [.082, .010, .245], c, .004); for (let i = 0; i < 7; i++) k.box([0, .0062, .085 - i * .027], [.06, .003, .007], mat('black'), .001); k.box([0, .001, .135], [.076, .012, .04], mat('steel'), .004); });
}
function pedal(k, reach, feet) { // 원점은 치는 면의 아래쪽, 드러머가 +z
  const c = mat('chrome'), s = mat('steel');
  k.box([0, .012, .16], [.10, .010, .27], s);
  if (!feet) kickPlate(k);
  for (const x of [-.062, .062]) k.tube([x, .012, .035], [x, .2, .035], .0075, c);
  k.tube([-.072, .195, .035], [.072, .195, .035], .006, c); k.tube([-.01, .195, .035], [.01, .195, .035], .026, s);
  if (feet) return;
  k.tube([0, .195, .035], [0, reach, .085], .0038, c); k.tube([0, reach - .008, .108], [0, reach + .007, .058], .024, mat('felt'));
}
export function topper(kind) { // 심벌을 누르는 펠트와 나비 너트
  const k = new Kit(), c = mat('chrome'), y = kind === 'hihat' ? .03 : .014;
  k.tube([0, -.02, 0], [0, .055, 0], .004, c); k.tube([0, y, 0], [0, y + .012, 0], .017, mat('felt')); k.tube([0, y + .012, 0], [0, y + .024, 0], .009, c); k.box([0, y + .022, 0], [.034, .01, .006], c);
  return k.build();
}
function stool() {
  const k = new Kit(); tripod(k, SEAT.x, SEAT.z, .44, .24, .5, .014);
  k.at(new T.Matrix4().makeTranslation(SEAT.x, 0, SEAT.z), () => k.lathe([[0, .50], [.13, .498], [.158, .488], [.165, .465], [.158, .445], [0, .44]], mat('seat'))); return k.build();
}

// ── 무대 ──────────────────────────────────────────────
export const VIEWS = [{ id: 'seat', name: '드러머 자리' }, { id: 'front', name: '앞' }, { id: 'top', name: '위' }];
const ANGLES = { seat: [0, 36], front: [180, 14], top: [0, 88] };
const FOV = 36;
const kept = { play: null, edit: null }; // 돌려 둔 시점은 화면을 다시 그려도 남는다

const NONE = () => h('p', { class: 'sub nogl' }, '이 기기에서는 3D를 그릴 수 없어.');

/**
 * watch: 두 팔이 악보를 연주한다 { score, flat(스네어 하나만), lead, source(지금 소리를 내는 Runner), onorbit(손으로 돌렸을 때) }.
 * full: 아직 없는 자리에 기본 악기를 놓는다. edit: 끌어서 옮길 수 있다. still: 시점을 고정한다(배우기).
 * onhit(uid, part, art) 쳤을 때, onselect(uid|null) 골랐을 때, onmove(pose, done) 옮겼을 때
 */
export function drumStage(state, { full = false, edit = false, still = false, watch = null, onhit, onselect, onmove, label = '내 드럼' } = {}) {
  const box = h('div', { class: `gl${edit || watch ? ' edit' : still ? ' still' : ''}`, role: 'img', 'aria-label': label });
  if (!renderer()) { box.append(NONE()); return { stage: box, strike() {}, select() {}, refresh() {}, view() {}, seat() {}, draw() {} }; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .05, 30), items = [], jobs = [], dirt = new Set();
  jobs.push(() => light(scene));
  const key = new T.SpotLight(0xfff0dc, 26, 0, .62, .7, 1.6); key.position.set(-1.5, 3.4, 1.5); key.target.position.set(0, .3, -.2); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 1; key.shadow.camera.far = 7; key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 5;
  scene.add(key, key.target);
  const ground = new T.Mesh(new T.CircleGeometry(3.2, 64), new T.MeshStandardMaterial({ alphaMap: fadeMap(), transparent: true, roughness: .75, envMapIntensity: .35 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true;
  jobs.push(() => { ground.material.map = floorMap(); });
  const chair = stool(); if (watch) { const to = watch.flat ? SIT.flat : SIT.kit; chair.position.set(to.x - SEAT.x, 0, to.z - SEAT.z); }
  scene.add(ground, chair);
  const ring = new T.Mesh(new T.TorusGeometry(1, .006, 10, 90), new T.MeshBasicMaterial({ color: 0xffc220 })); ring.visible = false; scene.add(ring);

  let drummer = null;
  function put(uid, p, finish, head, pose, wear = 0) {
    const { r, d } = p.kind === 'cowbell' ? { r: .07, d: 0 } : sizeOf(p), g = new T.Group(), swing = new T.Group();
    const it = { uid, p, pose, r, d, g, swing, stand: null, top: null, foot: null, vel: 0, ang: 0, lit: 0, axis: V(1, 0, 0) };
    jobs.push(() => { const m = model(p.id, finish, head, null, wear); if (watch && p.kind === 'hihat') { const [top, low] = halves(m); it.top = top; swing.add(top, low); } else swing.add(m); }); g.add(swing);
    if (!isDrum(p) && p.kind !== 'cowbell') g.add(topper(p.kind));
    if (isDrum(p)) { it.glow = new T.Mesh(new T.CircleGeometry(r * .97, 48), new T.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0, depthWrite: false })); it.glow.rotation.x = -PI / 2; it.glow.position.y = .006; g.add(it.glow); }
    it.solid = new T.Mesh(isDrum(p) ? new T.CylinderGeometry(r + .02, r + .02, d + .03, 24) : p.kind === 'cowbell' ? new T.BoxGeometry(.13, .09, .2) : new T.CylinderGeometry(r, r, .05, 32)); // 손가락이 닿는 넉넉한 모양
    it.solid.position.y = isDrum(p) ? -d / 2 : 0; it.solid.visible = false; it.solid.userData.it = it; g.add(it.solid);
    scene.add(g); items.push(it); seat(it);
    return it;
  }
  function seat(it) {
    const { pose } = it;
    it.g.position.set(pose.x, pose.h, pose.z);
    it.g.rotation.set(0, 0, 0); it.g.rotateY(pose.face * DEG); it.g.rotateX(pose.lean * DEG);
    it.g.updateMatrixWorld(true); dirt.add(it);
  }
  function prop(it) {
    if (it.stand) { scene.remove(it.stand); it.stand.traverse(o => o.geometry?.dispose()); }
    it.stand = stand(it, items, Boolean(watch)); scene.add(it.stand);
    if (watch && (lying(it) || it.p.kind === 'hihat')) { it.foot = footwork(it); it.stand.add(it.foot.g); }
  }
  if (watch?.flat) { const own = S.kindOnStage(state, 'snare')[0], g = own && S.gearOf(state, own.uid); put(own?.uid ?? 'basic:snare', product(g?.id ?? BASIC.snare), g?.finish ?? null, g ? S.headOf(state, g) : null, { x: 0, z: .06, h: .615, lean: 5, face: 0 }, g ? S.wornLook(state, g) : 0); }
  else for (const pose of state.setup) { const g = S.gearOf(state, pose.uid); put(pose.uid, product(g.id), g.finish, S.headOf(state, g), pose, S.wornLook(state, g)); }
  if (full && !watch?.flat) for (const [kind, id] of Object.entries(BASIC)) if (!items.some(it => it.p.kind === kind)) { const p = product(id); put(`basic:${kind}`, p, null, null, spotOf(p)); }
  items.forEach(prop); dirt.clear();
  const partItem = part => items.find(x => PART_OF[x.p.kind] === (part === 'pedal' ? 'hihat' : part));
  if (watch) jobs.push(() => {
    const targets = {}; for (const it of [...items].reverse()) { const n = normalOf(it.pose); targets[PART_OF[it.p.kind]] = { x: it.pose.x, y: it.pose.h, z: it.pose.z, r: it.r, nx: n.x, ny: n.y, nz: n.z }; }
    drummer = new Drummer({ ...watch, targets, grip: gripOf(state), stick: stickInHand(state), onhit: imp => { const it = partItem(imp.part); if (it && !isDrum(it.p)) sway(it, imp); } });
    scene.add(drummer.group); drummer.frame(performance.now() / 1000);
  });

  // ── 시점 ──
  const cam = { az: 0, el: 36, dist: 3, t: V(0, .6, -.3), fov: FOV }, mode = edit ? 'edit' : 'play';
  function fit(az, el) { // 놓인 악기가 모두 들어오는 거리
    const a = az * DEG, e = el * DEG, w = V(sin(a) * cos(e), sin(e), cos(a) * cos(e)), u = V(cos(a), 0, -sin(a)), up = w.clone().cross(u), pts = [];
    for (const it of items) { const { x, z, h: y } = it.pose, r = it.r + .03; for (let i = 0; i < 8; i++) pts.push(V(x + cos(i * PI / 4) * r, y + (it.p.kind === 'kick' ? sin(i * PI / 4) * r * .7 : 0), z + sin(i * PI / 4) * r * (it.p.kind === 'kick' ? .3 : 1))); if (el < 60 && isDrum(it.p)) pts.push(V(x, .1, z + (it.p.kind === 'kick' ? .2 : 0))); }
    if (pts.length < 9) pts.push(V(-.7, .1, .2), V(.7, .1, .2), V(-.5, 1.1, -.6), V(.5, 1.1, -.6));
    const t = V(0, 0, 0), lo = [9, 9], hi = [-9, -9];
    for (const q of pts) { const s = [q.dot(u), q.dot(up)]; for (let i = 0; i < 2; i++) { lo[i] = min(lo[i], s[i]); hi[i] = max(hi[i], s[i]); } }
    const deep = pts.reduce((n, q) => n + q.dot(w), 0) / pts.length;
    t.addScaledVector(u, (lo[0] + hi[0]) / 2).addScaledVector(up, (lo[1] + hi[1]) / 2).addScaledVector(w, deep);
    const ty = tan(FOV * DEG / 2), tx = ty * camera.aspect;
    let dist = 1.1;
    for (const q of pts) { const s = q.clone().sub(t), z = s.dot(w); dist = max(dist, z + abs(s.dot(u)) / tx, z + abs(s.dot(up)) / ty); }
    return { az, el, dist: dist * 1.05, t, fov: FOV };
  }
  // 연주를 보는 자리. 손가락으로 돌린 시점은 이 연습 안에서만 남는다
  let seated = watch && seatOf(state);
  const spot = watch && `watch${watch.flat ? 1 : 2}`;
  function sit(name) { const v = drummer.view(name); v.dist *= max(1, 1.3 / camera.aspect); return v; }
  function glide(to, quick = false) {
    if (quick || calm()) { Object.assign(cam, to); fly = null; return; }
    const from = { az: ((cam.az % 360) + 360) % 360, el: cam.el, dist: cam.dist, t: cam.t.clone(), fov: cam.fov };
    to.az = ((to.az % 360) + 360) % 360; if (to.az - from.az > 180) from.az += 360; else if (to.az - from.az < -180) from.az -= 360;
    fly = { from, to, at: performance.now(), ms: 620 };
  }
  function aim() { const a = cam.az * DEG, e = cam.el * DEG; camera.position.set(cam.t.x + sin(a) * cos(e) * cam.dist, cam.t.y + sin(e) * cam.dist, cam.t.z + cos(a) * cos(e) * cam.dist); camera.lookAt(cam.t); }
  const keep = () => { if (watch) { kept[spot] = { ...cam, t: cam.t.clone() }; if (seated) { seated = null; watch.onorbit?.(); } } else if (!still) kept[mode] = { az: cam.az, el: cam.el, dist: cam.dist, t: cam.t.clone(), fit: false }; };
  let fly = null;
  function view(name, quick = false) {
    glide(fit(...ANGLES[name]), quick);
    if (!still) kept[mode] = { fit: name };
    draw();
  }

  // ── 그리기: 바뀐 때만 ──
  let asked = false, before = 0, size = '', ready = false, odd = false;
  function draw() { if (ready && !asked) { asked = true; requestAnimationFrame(frame); } }
  function frame(now) {
    asked = false;
    if (active !== api || !box.isConnected) return;
    const w = box.clientWidth, hh = box.clientHeight, dt = min(.05, (now - before) / 1000 || .016); before = now;
    if (!w || !hh) return;
    if (size !== `${w}x${hh}`) {
      size = `${w}x${hh}`; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix();
      if (watch) Object.assign(cam, kept[spot] ? { ...kept[spot], t: kept[spot].t.clone() } : sit(seated)), seated = kept[spot] ? null : seated;
      const k = watch ? null : still ? { fit: 'seat' } : kept[mode] ?? { fit: 'seat' };
      if (k) Object.assign(cam, k.fit ? fit(...ANGLES[k.fit]) : { az: k.az, el: k.el, dist: k.dist, t: k.t.clone() });
    }
    let more = false;
    if (drummer) {
      if (drummer.frame(now / 1000)) { more = true; if (odd = !odd) gl.shadowMap.needsUpdate = true; } // 그림자는 두 번에 한 번이면 충분하다
      const { out } = drummer;
      for (const it of items) { if (it.top) it.top.position.y = out.hat * HAT_OPEN; it.foot?.move(it.top ? out.LF.pedal : out.RF.pedal, out.RF.beater); }
      if (seated && drummer.follows(seated)) { if (fly) drummer.goal(seated, fly.to.t); else drummer.chase(seated, cam.t, dt); }
    }
    if (fly) { const t = min(1, (now - fly.at) / (fly.ms ?? 420)), q = watch ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3, { from, to } = fly; cam.az = from.az + (to.az - from.az) * q; cam.el = from.el + (to.el - from.el) * q; cam.dist = from.dist + (to.dist - from.dist) * q; cam.t.lerpVectors(from.t, to.t, q); cam.fov = from.fov + (to.fov - from.fov) * q; if (t < 1) more = true; else fly = null; }
    for (const it of items) {
      if (it.vel || it.ang) { it.vel += (-it.ang * 260 - it.vel * 3.4) * dt; it.ang += it.vel * dt; if (abs(it.ang) < .002 && abs(it.vel) < .03) it.ang = it.vel = 0; else more = true; it.swing.quaternion.setFromAxisAngle(it.axis, it.ang); }
      if (it.lit > 0) { it.lit = max(0, it.lit - dt * 5); it.glow.material.opacity = it.lit * .6; more = more || it.lit > 0; }
    }
    if (dirt.size) { for (const it of dirt) prop(it); dirt.clear(); gl.shadowMap.needsUpdate = true; }
    if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    aim(); gl.render(scene, camera);
    if (more) draw();
  }
  const hit = (it, art) => { if (it.glow) it.lit = 1; else if (!calm()) it.vel = it.p.kind === 'hihat' ? .7 : art === 'bell' ? 1 : 2.4; draw(); };

  /** 맞은 쪽이 내려가며 흔들린다 */
  function sway(it, imp) {
    if (calm() || imp.part === 'pedal') return;
    const q = it.g.worldToLocal(V(imp.x, imp.y, imp.z)), far = hypot(q.x, q.z);
    if (far > .01) it.axis.set(q.z / far, 0, -q.x / far);
    it.ang *= .3; it.vel = (it.p.kind === 'hihat' ? .5 : .5 + 2.4 * min(1, far / it.r)) * (.3 + imp.force);
  }

  // ── 손가락 ──
  const ray = new T.Raycaster(), fingers = new Map();
  const cast = e => { const b = box.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); const x = ray.intersectObjects(items.map(it => it.solid), false)[0]; return x && { it: x.object.userData.it, point: x.point }; };
  let drag = null, chosen = null, pinch = 0;
  const select = uid => { chosen = items.find(it => it.uid === uid) ?? null; mark(); draw(); };
  function mark() { ring.visible = Boolean(chosen); if (!chosen) return; const { r, g } = chosen; ring.scale.setScalar(r + .022); ring.position.copy(g.position); ring.quaternion.copy(g.quaternion); ring.rotateX(PI / 2); }
  box.addEventListener('pointerdown', e => {
    if (e.button) return;
    if (!still) box.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && !still) { if (drag?.it) { onmove?.(drag.it.pose, true); } const [a, b] = [...fingers.values()]; pinch = hypot(a.x - b.x, a.y - b.y); drag = null; return; }
    if (watch) { drag = { orbit: true, x: e.clientX, y: e.clientY, tap: true }; return; }
    const x = cast(e);
    if (edit) {
      if (x) { const plane = new T.Plane(V(0, 1, 0), -x.point.y); drag = { it: x.it, plane, dx: x.it.pose.x - x.point.x, dz: x.it.pose.z - x.point.z, x: e.clientX, y: e.clientY, on: false }; if (chosen !== x.it) { select(x.it.uid); onselect?.(x.it.uid); } }
      else drag = { orbit: true, x: e.clientX, y: e.clientY, on: false };
      return;
    }
    if (x) strike(x);
    else if (!still) drag = { orbit: true, x: e.clientX, y: e.clientY };
  });
  function strike(x) {
      const { it } = x, q = it.g.worldToLocal(x.point.clone()), far = hypot(q.x, q.z) / it.r, art = it.p.kind === 'ride' && far < .25 ? 'bell' : it.p.kind === 'snare' && far > .93 ? 'cross' : 'tap';
      it.axis.set(1, 0, 0); hit(it, art); onhit?.(it.uid, PART_OF[it.p.kind], art);
  }
  box.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const last = fingers.get(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && pinch) { const [a, b] = [...fingers.values()], d = hypot(a.x - b.x, a.y - b.y); fly = null; cam.dist = min(6, max(watch ? .28 : .7, cam.dist * pinch / max(20, d))); pinch = d; keep(); return draw(); }
    if (!drag) return;
    if (!drag.on && hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    drag.on = true;
    if (drag.orbit) { fly = null; cam.az -= (e.clientX - last.x) * .45; cam.el = min(89, max(watch ? -80 : 3, cam.el + (e.clientY - last.y) * .35)); keep(); return draw(); }
    const b = box.getBoundingClientRect(), to = V(0, 0, 0);
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera);
    if (!ray.ray.intersectPlane(drag.plane, to)) return;
    const { pose } = drag.it, lim = v => Math.round(min(WIDE, max(-WIDE, v)) * 1000) / 1000;
    pose.x = lim(to.x + drag.dx); pose.z = lim(to.z + drag.dz);
    seat(drag.it); mark(); onmove?.(pose, false); draw();
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size < 2) pinch = 0;
    if (watch && drag?.tap && !drag.on && e.type === 'pointerup') { const x = cast(e); if (x) strike(x); }
    if (drag?.it && drag.on) { items.forEach(it => dirt.add(it)); onmove?.(drag.it.pose, true); draw(); }
    else if (drag?.orbit && !drag.on && edit && chosen) { select(null); onselect?.(null); }
    drag = null;
  };
  box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift);
  if (!still) box.addEventListener('wheel', e => { e.preventDefault(); fly = null; cam.dist = min(6, max(watch ? .28 : .7, cam.dist * (1 + e.deltaY * .001))); keep(); draw(); }, { passive: false });

  box.append(gl.domElement);
  active?.free?.();
  const api = {
    /** 이 무대만 쓰던 도형을 비운다. 악기 모형은 다음에도 쓴다. */
    free() { drummer?.free(); const kept = new Set(items.map(it => it.swing)), walk = o => { if (kept.has(o)) return; o.geometry?.dispose(); o.children.forEach(walk); }; walk(scene); key.dispose(); },
    stage: box, draw, view, select, paint() { if (ready) gl.render(scene, camera); },
    /** 보는 자리로 옮겨 앉는다. 연주는 그대로 이어진다 */
    seat(name) { seated = name; kept[spot] = null; if (drummer) glide(sit(name)); draw(); },
    get seated() { return kept[spot] ? null : seated; },
    /** 악보의 음이나 다른 곳에서 친 것을 보여 준다. */
    strike(part) { const it = partItem(part); if (it) hit(it); },
    /** 높이나 기울기를 바꾼 뒤 */
    refresh(uid) { const it = items.find(x => x.uid === uid); if (!it) return; seat(it); mark(); draw(); },
    settle() { items.forEach(it => dirt.add(it)); draw(); },
  };
  active = api;
  const begin = () => active === api && prepare(jobs, scene, camera, () => active === api, () => { ready = true; gl.shadowMap.needsUpdate = true; draw(); });
  if (watch) { gl.domElement.style.opacity = 0; readyArms().then(begin); } else begin();
  new ResizeObserver((_, me) => { if (active !== api) return me.disconnect(); draw(); }).observe(box);
  return api;
}

/** 악보의 악기 이름으로 지금 무대의 소리를 찾는다. 없으면 녹음 그대로. */
export function soundOf(state, part) {
  const kind = part === 'pedal' ? 'hihat' : Object.keys(PART_OF).find(k => PART_OF[k] === part), pose = S.kindOnStage(state, kind)[0];
  return pose && S.toneAt(state, pose.uid);
}

/** 상품 하나를 돌려 본다. onready는 처음 그릴 준비가 되었을 때 */
export function productStage(p, { finish = null, head = null, size = null, wear = 0, onready } = {}) {
  const box = h('div', { class: 'gl still turn', role: 'img', 'aria-label': `${p.brand} ${p.name}` });
  if (!renderer()) return null;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .05, 20), key = new T.DirectionalLight(0xfff2e2, 1.1), pivot = new T.Group();
  key.position.set(-1, 2, 1.4); scene.add(key, pivot); scene.environmentIntensity = .72; // 흰 바탕에서 나무와 금속이 바래 보이지 않게
  let ready = false, az = p.kind === 'stick' ? 32 : -24, el = p.kind === 'head' ? 58 : p.kind === 'stick' ? 40 : isDrum(p) ? 26 : 34, R = 1, asked = false;
  function show(o) {
    pivot.clear();
    const m = model(p.id, o.finish, o.head, o.size, o.wear), { r, d } = p.kind === 'head' ? { r: o.size * .0127, d: 0 } : p.kind === 'cowbell' ? { r: .09, d: 0 } : p.kind === 'stick' ? { r: .205, d: 0 } : sizeOf(p);
    if (p.kind === 'kick') { m.rotation.x = 90 * DEG; m.position.z = d / 2; } else m.position.y = d / 2;
    R = hypot(r, d / 2) * 1.08; pivot.add(m); draw();
  }
  function draw() { if (ready && !asked) { asked = true; requestAnimationFrame(frame); } }
  function frame() {
    asked = false;
    if (active !== api || !box.isConnected) return;
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w) return;
    gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix();
    const dist = R / sin(13 * DEG) / min(1, camera.aspect), a = az * DEG, e = el * DEG;
    camera.position.set(sin(a) * cos(e) * dist, sin(e) * dist, cos(a) * cos(e) * dist); camera.lookAt(0, 0, 0); gl.render(scene, camera);
  }
  /** 가까이 찍은 사진. at은 가운데 볼 곳(m), zoom은 화면에 담을 크기(1이면 전체) */
  function shoot(canvas, { az: a, el: e, at = [0, 0, 0], zoom = 1 }) {
    gl.setPixelRatio(1); gl.setSize(canvas.width, canvas.height, false); camera.aspect = canvas.width / canvas.height; camera.updateProjectionMatrix();
    const t = V(...at), dist = R * zoom / sin(13 * DEG) / min(1, camera.aspect);
    camera.position.set(sin(a * DEG) * cos(e * DEG), sin(e * DEG), cos(a * DEG) * cos(e * DEG)).multiplyScalar(dist).add(t); camera.lookAt(t); gl.render(scene, camera);
    const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(gl.domElement, 0, 0);
  }
  /** 돌려서 볼 수 있다는 것을 한 번 돌아 보여 준다. 손을 대면 바로 멈춘다. */
  function twirl() {
    if (calm()) return;
    const to = az, t0 = performance.now(), step = now => { if (last || active !== api) return; const t = min(1, (now - t0) / 1500); az = to - 70 * (1 - t) ** 3; draw(); if (t < 1) requestAnimationFrame(step); };
    az = to - 70; requestAnimationFrame(step);
  }
  let last = null;
  box.addEventListener('pointerdown', e => { last = e; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => { if (!last) return; az -= (e.clientX - last.clientX) * .6; el = min(88, max(-40, el + (e.clientY - last.clientY) * .4)); last = e; draw(); });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { last = null; });
  box.append(gl.domElement);
  active?.free?.();
  const api = { el: box, show, draw, twirl, shoot(...shots) { if (!ready || active !== api) return; for (const [canvas, view] of shots) shoot(canvas, view); frame(); }, paint() { if (ready) gl.render(scene, camera); } };
  active = api; prepare([() => light(scene, 'shop'), () => show({ finish, head, size, wear })], scene, camera, () => active === api, () => { ready = true; draw(); onready?.(api); });
  return api;
}
