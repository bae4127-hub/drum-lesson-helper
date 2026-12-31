// 3D 무대. 악기를 어디든 놓을 수 있고, 받침은 놓인 자리에 맞춰 저절로 바뀐다. 화면에 그리는 도구는 하나만 두고 돌려 쓴다.
import { h, calm } from './dom.js';
import { T, Kit, model, mat, sizeOf } from '../models.js';
import { product, isDrum, inches, PART_OF, WIDE } from '../gear.js';
import * as S from '../store.js';

const DEG = Math.PI / 180, { sin, cos, tan, atan2, hypot, min, max, abs, PI } = Math;
const SEAT = { x: 0, z: .62 };

let gl; // undefined: 아직, null: 이 기기에서는 안 됨
let active = null;
function renderer() {
  if (gl !== undefined) return gl;
  try {
    gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
    gl.debug.checkShaderErrors = false; // 확인하려고 기다리면 화면이 멈춘다
    const ready = gl.compileAsync; gl.compileAsync = (...a) => { const done = ready.apply(gl, a); gl.getContext().flush(); return done; }; // 바로 내보내지 않으면 마지막 셰이더 하나가 몇 초씩 밀린다
    gl.domElement.addEventListener('webglcontextrestored', () => { for (const mood in envs) delete envs[mood]; if (lit) light(...lit); active?.draw(); }); // 비치는 조명도 함께 사라져서 다시 만들지 않으면 까맣게 나온다
  } catch { gl = null; }
  return gl;
}

/** 그리는 판에 보이는 것을 옮겨 그린 한 장 */
function copy(c) { const still = h('canvas', { width: c.width, height: c.height }); still.getContext('2d').drawImage(c, 0, 0); return still; }
/** 화면을 바꾸기 전에 지금 그림을 사진처럼 남긴다. 그리는 판은 하나라서 새 화면으로 옮겨 간다. */
export function freeze() {
  const c = gl?.domElement;
  if (!active?.paint || !c?.isConnected || !c.width) return;
  active.paint();
  c.after(copy(c));
  c.remove();
}

/** 다른 파일의 3D 화면(보관함)이 그리는 판을 넘겨받는다. api는 draw, paint, free를 가진다. */
export { renderer };
export function takeOver(api) { if (active !== api) active?.free?.(); active = api; }
export const holds = api => active === api;

// ── 빛: 스튜디오의 네모난 조명이 금속에 비친다 ────────
const envs = {}; let lit = null;
export function light(scene, mood = 'hall') {
  lit = [scene, mood];
  if (!envs[mood]) {
    const room = new T.Scene(), panel = (x, y, z, w, d, v, c = [1, 1, 1]) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: new T.Color().setRGB(c[0] * v, c[1] * v, c[2] * v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .6, 0); room.add(m); };
    const shop = mood === 'shop'; // 상품은 흰 방에서, 무대는 어두운 홀에서 비춘다
    room.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: new T.Color().setRGB(...(shop ? [.44, .46, .50] : [.30, .32, .38])), side: T.BackSide })));
    const under = new T.Mesh(new T.CircleGeometry(14, 24), new T.MeshBasicMaterial({ color: new T.Color().setRGB(...(shop ? [.56, .56, .58] : [.20, .19, .21])) })); under.rotation.x = -PI / 2; under.position.y = -2; room.add(under);
    panel(-5, 6, 4, 5, 3.4, 9, [1, .95, .87]); panel(6, 5, 2, 3, 3, 6, [1, .87, .72]); panel(0, 5, -8, 10, 1.8, 6, [.72, .82, 1]); panel(-8, 2.5, -2, 1.2, 5, 5, [.6, .72, 1]); panel(0, 9, 0, 4, 4, 5); panel(7, .8, 5, 2, 3, 2.2); panel(-7, .6, 5, 2, 3, 2.2); panel(5, .5, -7, 2.4, 2.4, 1.8);
    if (shop) { for (const [x, z] of [[-3, 6], [3.4, 5.4], [-6.5, 1.5], [6.6, -.5], [0, -7]]) panel(x, .2, z, .9, 5, .03); panel(-1, 1, 7, 1.6, 5, 4); panel(5.4, 1, 3.6, 1.4, 5, 3.5);
      for (let i = 0; i < 10; i++) { const a = i * .628 + .3, w = [.35, 1.1, .6][i % 3]; for (const [r, y, tall] of [[4.2, -.9, 1.9], [2, -1.25, 1.5]]) panel(sin(a) * r, y, cos(a) * r, w * r / 4.2, tall, i % 2 ? .05 : 3); } } // 옆면이 비추는 아래쪽에도 밝고 어두운 판을 세워, 크롬 통이 밋밋한 회색이 되지 않게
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
function stand(it, all) {
  const k = new Kit(), c = mat('chrome'), { p, pose, r, d } = it, P = V(pose.x, pose.h, pose.z), N = normalOf(pose);
  if (lying(it)) {
    const { back, side, f } = kickFrame(it);
    for (const s of [-1, 1]) { const a = P.clone().addScaledVector(back, d * .7).addScaledVector(side, s * r * .82), b = P.clone().addScaledVector(back, d * .7 + .09).addScaledVector(side, s * (r + .11)); a.y = pose.h - r * .57; b.y = .012; k.tube(arr(a), arr(b), .0075, c); k.ball(arr(b), .013, mat('rubber')); k.box(arr(a), [.03, .05, .03], c, .005); }
    k.at(new T.Matrix4().makeTranslation(pose.x, 0, pose.z).multiply(new T.Matrix4().makeRotationY(f)), () => pedal(k, min(pose.h + .08, .42)));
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
    k.at(new T.Matrix4().makeTranslation(P.x, 0, P.z).multiply(new T.Matrix4().makeRotationY(a)), () => { k.box([0, .05, .12], [.075, .009, .22], c); for (let i = 0; i < 6; i++) k.box([0, .0565, .2 - i * .027], [.055, .003, .007], mat('black'), .001); });
  } else {
    const u = P.clone().addScaledVector(N, -.045), b = footing(it, all, u), y = max(.35, u.y - .17);
    tripod(k, b.x, b.z, y, .27, b.a); k.tube([b.x, y, b.z], arr(u), .008, c); k.ball([b.x, y, b.z], .017, c);
  }
  return k.build();
}
function pedal(k, reach) { // 원점은 치는 면의 아래쪽, 드러머가 +z
  const c = mat('chrome'), s = mat('steel');
  k.box([0, .012, .16], [.10, .010, .27], s);
  k.at(new T.Matrix4().makeTranslation(0, .062, .16).multiply(new T.Matrix4().makeRotationX(20 * DEG)), () => { k.box([0, 0, 0], [.082, .010, .245], c, .004); for (let i = 0; i < 7; i++) k.box([0, .0062, .085 - i * .027], [.06, .003, .007], mat('black'), .001); k.box([0, .001, .135], [.076, .012, .04], s, .004); });
  for (const x of [-.062, .062]) k.tube([x, .012, .035], [x, .2, .035], .0075, c);
  k.tube([-.072, .195, .035], [.072, .195, .035], .006, c); k.tube([-.01, .195, .035], [.01, .195, .035], .026, s);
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
let kept = { fit: 'seat' }; // 돌려 둔 시점은 화면을 다시 그려도 남는다

const NONE = () => h('p', { class: 'sub nogl' }, '3D를 그릴 수 없는 기기');

/** 악기를 끌어서 옮기는 무대. onselect(uid|null) 골랐을 때, onmove(pose, done) 옮겼을 때 */
export function drumStage(state, { onselect, onmove, label = '내 드럼' } = {}) {
  const box = h('div', { class: 'gl edit', role: 'img', 'aria-label': label });
  if (!renderer()) { box.append(NONE()); return { stage: box, select() {}, refresh() {}, settle() {}, view() {} }; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .05, 30), items = [], jobs = [], dirt = new Set();
  jobs.push(() => light(scene));
  const key = new T.SpotLight(0xfff0dc, 26, 0, .62, .7, 1.6); key.position.set(-1.5, 3.4, 1.5); key.target.position.set(0, .3, -.2); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 1; key.shadow.camera.far = 7; key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 5;
  scene.add(key, key.target);
  const ground = new T.Mesh(new T.CircleGeometry(3.2, 64), new T.MeshStandardMaterial({ alphaMap: fadeMap(), transparent: true, roughness: .75, envMapIntensity: .35 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true;
  jobs.push(() => { ground.material.map = floorMap(); });
  scene.add(ground, stool());
  const ring = new T.Mesh(new T.TorusGeometry(1, .006, 10, 90), new T.MeshBasicMaterial({ color: 0xffc220 })); ring.visible = false; scene.add(ring);

  function put(uid, p, finish, pose, ...films) {
    const { r, d } = p.kind === 'cowbell' ? { r: .07, d: 0 } : sizeOf(p), g = new T.Group(), body = new T.Group();
    const it = { uid, p, pose, r, d, g, body, stand: null };
    jobs.push(() => body.add(model(p.id, finish, ...films))); g.add(body);
    if (!isDrum(p) && p.kind !== 'cowbell') g.add(topper(p.kind));
    it.solid = new T.Mesh(isDrum(p) ? new T.CylinderGeometry(r + .02, r + .02, d + .03, 24) : p.kind === 'cowbell' ? new T.BoxGeometry(.13, .09, .2) : new T.CylinderGeometry(r, r, .05, 32)); // 손가락이 닿는 넉넉한 모양
    it.solid.position.y = isDrum(p) ? -d / 2 : 0; it.solid.visible = false; it.solid.userData.it = it; g.add(it.solid);
    scene.add(g); items.push(it); seat(it);
  }
  function seat(it) {
    const { pose } = it;
    it.g.position.set(pose.x, pose.h, pose.z);
    it.g.rotation.set(0, 0, 0); it.g.rotateY(pose.face * DEG); it.g.rotateX(pose.lean * DEG);
    it.g.updateMatrixWorld(true); dirt.add(it);
  }
  function prop(it) {
    if (it.stand) { scene.remove(it.stand); it.stand.traverse(o => o.geometry?.dispose()); }
    it.stand = stand(it, items); scene.add(it.stand);
  }
  for (const pose of state.setup) { const g = S.gearOf(state, pose.uid); put(pose.uid, product(g.id), g.finish, pose, S.headOf(state, g), null, S.wornLook(state, g), S.headOf(state, g, 'bottom'), S.wornLook(state, g, 'bottom')); }
  items.forEach(prop); dirt.clear();

  // ── 시점 ──
  const cam = { az: 0, el: 36, dist: 3, t: V(0, .6, -.3) };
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
    return { az, el, dist: dist * 1.05, t };
  }
  function glide(to) {
    if (calm()) { Object.assign(cam, to); fly = null; return; }
    const from = { az: ((cam.az % 360) + 360) % 360, el: cam.el, dist: cam.dist, t: cam.t.clone() };
    to.az = ((to.az % 360) + 360) % 360; if (to.az - from.az > 180) from.az += 360; else if (to.az - from.az < -180) from.az -= 360;
    fly = { from, to, at: performance.now(), ms: 620 };
  }
  function aim() { const a = cam.az * DEG, e = cam.el * DEG; camera.position.set(cam.t.x + sin(a) * cos(e) * cam.dist, cam.t.y + sin(e) * cam.dist, cam.t.z + cos(a) * cos(e) * cam.dist); camera.lookAt(cam.t); }
  const keep = () => { kept = { ...cam, t: cam.t.clone() }; };
  let fly = null;
  function view(name) {
    glide(fit(...ANGLES[name]));
    kept = { fit: name };
    draw();
  }

  // ── 그리기: 바뀐 때만 ──
  let asked = false, size = '', ready = false;
  function draw() { if (ready && !asked) { asked = true; requestAnimationFrame(frame); } }
  function frame(now) {
    asked = false;
    if (active !== api || !box.isConnected) return;
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w || !hh) return;
    if (size !== `${w}x${hh}`) {
      size = `${w}x${hh}`; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix();
      Object.assign(cam, kept.fit ? fit(...ANGLES[kept.fit]) : { ...kept, t: kept.t.clone() });
    }
    let more = false;
    if (fly) { const t = min(1, (now - fly.at) / fly.ms), q = 1 - (1 - t) ** 3, { from, to } = fly; cam.az = from.az + (to.az - from.az) * q; cam.el = from.el + (to.el - from.el) * q; cam.dist = from.dist + (to.dist - from.dist) * q; cam.t.lerpVectors(from.t, to.t, q); if (t < 1) more = true; else fly = null; }
    if (dirt.size) { for (const it of dirt) prop(it); dirt.clear(); gl.shadowMap.needsUpdate = true; }
    aim(); gl.render(scene, camera);
    if (more) draw();
  }

  // ── 손가락 ──
  const ray = new T.Raycaster(), fingers = new Map();
  const cast = e => { const b = box.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); const x = ray.intersectObjects(items.map(it => it.solid), false)[0]; return x && { it: x.object.userData.it, point: x.point }; };
  let drag = null, chosen = null, pinch = 0;
  const select = uid => { chosen = items.find(it => it.uid === uid) ?? null; mark(); draw(); };
  function mark() { ring.visible = Boolean(chosen); if (!chosen) return; const { r, g } = chosen; ring.scale.setScalar(r + .022); ring.position.copy(g.position); ring.quaternion.copy(g.quaternion); ring.rotateX(PI / 2); }
  box.addEventListener('pointerdown', e => {
    if (e.button) return;
    box.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { if (drag?.it) { onmove?.(drag.it.pose, true); } const [a, b] = [...fingers.values()]; pinch = hypot(a.x - b.x, a.y - b.y); drag = null; return; }
    const x = cast(e);
    if (x) { const plane = new T.Plane(V(0, 1, 0), -x.point.y); drag = { it: x.it, plane, dx: x.it.pose.x - x.point.x, dz: x.it.pose.z - x.point.z, x: e.clientX, y: e.clientY, on: false }; if (chosen !== x.it) { select(x.it.uid); onselect?.(x.it.uid); } }
    else drag = { orbit: true, x: e.clientX, y: e.clientY, on: false };
  });
  box.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const last = fingers.get(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && pinch) { const [a, b] = [...fingers.values()], d = hypot(a.x - b.x, a.y - b.y); fly = null; cam.dist = min(6, max(.7, cam.dist * pinch / max(20, d))); pinch = d; keep(); return draw(); }
    if (!drag) return;
    if (!drag.on && hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    drag.on = true;
    if (drag.orbit) { fly = null; cam.az -= (e.clientX - last.x) * .45; cam.el = min(89, max(3, cam.el + (e.clientY - last.y) * .35)); keep(); return draw(); }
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
    if (drag?.it && drag.on) { items.forEach(it => dirt.add(it)); onmove?.(drag.it.pose, true); draw(); }
    else if (drag?.orbit && !drag.on && chosen) { select(null); onselect?.(null); }
    drag = null;
  };
  box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift);
  box.addEventListener('wheel', e => { e.preventDefault(); fly = null; cam.dist = min(6, max(.7, cam.dist * (1 + e.deltaY * .001))); keep(); draw(); }, { passive: false });

  box.append(gl.domElement);
  active?.free?.();
  const api = {
    /** 이 무대만 쓰던 도형을 비운다. 악기 모형은 다음에도 쓴다. */
    free() { const kept = new Set(items.map(it => it.body)), walk = o => { if (kept.has(o)) return; o.geometry?.dispose(); o.children.forEach(walk); }; walk(scene); key.dispose(); },
    stage: box, draw, view, select, paint() { if (ready) gl.render(scene, camera); },
    /** 높이나 기울기를 바꾼 뒤 */
    refresh(uid) { const it = items.find(x => x.uid === uid); if (!it) return; seat(it); mark(); draw(); },
    settle() { items.forEach(it => dirt.add(it)); draw(); },
  };
  active = api;
  prepare(jobs, scene, camera, () => active === api, () => { ready = true; gl.shadowMap.needsUpdate = true; draw(); });
  new ResizeObserver((_, me) => { if (active !== api) return me.disconnect(); draw(); }).observe(box);
  return api;
}

/** 악보의 악기 이름으로 지금 무대의 소리를 찾는다. 없거나 찢어졌으면 녹음 그대로. */
export function soundOf(state, part) {
  const kind = part === 'pedal' ? 'hihat' : Object.keys(PART_OF).find(k => PART_OF[k] === part), pose = S.kindOnStage(state, kind).find(x => !S.isBroken(state, S.gearOf(state, x.uid)));
  return pose && S.toneAt(state, pose.uid);
}

/** 상품 사진을 찍은 자리: [옆으로, 위로]도. art/gear.py의 VIEW와 같다 */
const PHOTO = { snare: [-24, 26], tom: [-24, 24], floor: [-24, 18], kick: [32, 9], head: [0, 58], cowbell: [24, 34], stick: [0, 50] };
/** 상품 하나를 돌려 본다. onready는 처음 그릴 준비가 되었을 때.
    화면 속의 그림에서는 옆으로만 돌고 세로로 미는 것은 화면의 몫이다. 가득 펼치면(full) 어느 쪽으로든 돌고, 두 손가락으로 당겨 본다. */
export function productStage(p, { finish = null, head = null, reso = null, size = null, wear = 0, onready } = {}) {
  const box = h('div', { class: 'gl still turn', role: 'img', 'aria-label': `${p.brand} ${p.name}` });
  if (!renderer()) return null;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .05, 20), key = new T.DirectionalLight(0xfff2e2, 1.1), pivot = new T.Group();
  key.position.set(-1, 2, 1.4); scene.add(key, pivot); scene.environmentIntensity = .72; // 흰 바탕에서 나무와 금속이 바래 보이지 않게
  let ready = false, az = p.kind === 'stick' ? 32 : -24, el = p.kind === 'head' ? 58 : p.kind === 'stick' ? 40 : isDrum(p) ? 26 : 34, R = 1, asked = false, beater = null;
  function show(o) {
    pivot.clear();
    const m = model(p.id, o.finish, o.head, o.size, o.wear, o.reso), { r, d } = p.kind === 'head' ? { r: o.size * .0127, d: 0 } : p.kind === 'cowbell' ? { r: inches(p) * .018, d: 0 } : p.kind === 'stick' ? { r: .205, d: 0 } : sizeOf(p);
    if (p.kind === 'kick') { m.rotation.set(90 * DEG, PI, 0, 'YXZ'); m.position.z = -d / 2; } else m.position.y = d / 2; // 베이스 드럼은 이름이 있는 앞면이 앞
    R = hypot(r, d / 2) * 1.08; pivot.add(m); draw();
    if (p.kind === 'kick' && ready && beater !== (o.head?.id ?? null)) swing(o.head ? 156 : -24); // 고른 상피는 뒤에 있다
    beater = o.head?.id ?? null;
  }
  function draw() { if (ready && !asked) { asked = true; requestAnimationFrame(frame); } }
  function frame() {
    asked = false;
    if (active !== api || !box.isConnected) return;
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w) return;
    gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix();
    camera.zoom = zoom; camera.setViewOffset(w, hh, -px, -py, w, hh);
    const dist = R / sin(13 * DEG) / min(1, camera.aspect), a = az * DEG, e = el * DEG;
    camera.position.set(sin(a) * cos(e) * dist, sin(e) * dist, cos(a) * cos(e) * dist); camera.lookAt(0, 0, 0); gl.render(scene, camera);
  }
  /** 가까이 찍은 사진. at은 가운데 볼 곳(m), zoom은 화면에 담을 크기(1이면 전체) */
  function shoot(canvas, { az: a, el: e, at = [0, 0, 0], zoom = 1 }) {
    camera.zoom = 1; camera.clearViewOffset(); gl.setPixelRatio(1); gl.setSize(canvas.width, canvas.height, false); camera.aspect = canvas.width / canvas.height; camera.updateProjectionMatrix();
    const t = V(...at), dist = R * zoom / sin(13 * DEG) / min(1, camera.aspect);
    camera.position.set(sin(a * DEG) * cos(e * DEG), sin(e * DEG), cos(a * DEG) * cos(e * DEG)).multiplyScalar(dist).add(t); camera.lookAt(t); gl.render(scene, camera);
    const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(gl.domElement, 0, 0);
  }
  /** 옆으로 돌아 그쪽을 보여 준다 */
  function swing(to) {
    const from = az, t0 = performance.now(), step = now => { if (fingers.size || full || active !== api) return; const t = min(1, max(0, now - t0) / 800); az = from + (to - from) * t * t * (3 - 2 * t); draw(); if (t < 1) requestAnimationFrame(step); };
    if (calm()) { az = to; draw(); } else requestAnimationFrame(step);
  }
  /** 상품 사진과 같은 자리에서 시작해, 돌려서 볼 수 있다는 것을 한 번 돌아 보여 준다. 손을 대면 바로 멈춘다. */
  function twirl() {
    if (calm()) return;
    const to = [az, el], from = PHOTO[p.kind] ?? [0, 60], t0 = performance.now(), step = now => {
      if (fingers.size || full || active !== api) return;
      const t = min(1, max(0, now - t0 - 160) / 1700), q = t * t * (3 - 2 * t); az = from[0] + (to[0] - from[0]) * q - 42 * sin(PI * t) ** 2; el = from[1] + (to[1] - from[1]) * q; draw();
      if (t < 1) requestAnimationFrame(step);
    };
    [az, el] = from; requestAnimationFrame(step);
  }
  const fingers = new Map(), home = { az, el }; let full = false, zoom = 1, px = 0, py = 0, from = null, spin = [0, 0, 0], quick = 0; // px, py: 당겨 본 자리(가운데에서 떨어진 만큼)
  const turn = (x, y) => { az -= x * .6 / zoom; if (full) el = min(88, max(-40, el + y * .4 / zoom)); draw(); };
  /** (x, y)에 있던 것이 (tox, toy)에 오도록 k배로 당긴다 */
  function pinch(k, x, y, tox = x, toy = y) {
    const to = min(3, max(1, zoom * k)), hold = min(box.clientWidth, box.clientHeight) * (to - 1) / 2, keep = v => min(hold, max(-hold, v));
    px = keep(tox - (x - px) * to / zoom); py = keep(toy - (y - py) * to / zoom); zoom = to; draw();
  }
  const middle = () => { const [a, b = a] = [...fingers.values()], r = box.getBoundingClientRect(); return [(a.x + b.x) / 2 - r.left - r.width / 2, (a.y + b.y) / 2 - r.top - r.height / 2, hypot(a.x - b.x, a.y - b.y)]; };
  /** 손을 떼면 돌던 힘만큼 더 돌다가 멎는다 */
  function coast() {
    const run = quick = performance.now(); let was = run;
    if (!calm()) requestAnimationFrame(function step(now) { if (quick !== run || active !== api || hypot(spin[0], spin[1]) < .02) return; const dt = min(40, max(1, now - was)); was = now; turn(spin[0] * dt, spin[1] * dt); for (const i of [0, 1]) spin[i] *= .994 ** dt; requestAnimationFrame(step); });
  }
  box.addEventListener('pointerdown', e => { quick = 0; spin = [0, 0, 0]; if (!fingers.size) from = { x: e.clientX, y: e.clientY, on: full, moved: false }; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (full) box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => {
    const at = fingers.get(e.pointerId), x = e.clientX, y = e.clientY;
    if (!at) return;
    if (hypot(x - from.x, y - from.y) > 7) from.moved = true;
    if (!from.on) { if (abs(x - from.x) < 7 || abs(y - from.y) > abs(x - from.x)) return; from.on = true; at.x = x; box.setPointerCapture(e.pointerId); }
    const was = fingers.size > 1 && middle(), dx = x - at.x, dy = y - at.y; at.x = x; at.y = y;
    if (was) { if (full) { const now = middle(); pinch(now[2] / max(1, was[2]), was[0], was[1], now[0], now[1]); } return; }
    turn(dx, dy); const dt = max(4, e.timeStamp - spin[2]); spin = [dx / dt * .5 + spin[0] * .5, dy / dt * .5 + spin[1] * .5, e.timeStamp];
  });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, e => { if (!fingers.delete(e.pointerId) || fingers.size) return; if (t === 'pointerup' && from.on && e.timeStamp - spin[2] < 60) coast(); });
  box.addEventListener('wheel', e => { if (!full) return; e.preventDefault(); const r = box.getBoundingClientRect(); pinch(1.0016 ** -e.deltaY, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); }, { passive: false });
  box.addEventListener('keydown', e => { const by = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key], k = { '+': 1.25, '=': 1.25, '-': .8 }[e.key]; if (!full || !(by || k)) return; e.preventDefault(); if (by) turn(...by); else pinch(k, 0, 0); });
  box.append(gl.domElement); new ResizeObserver(draw).observe(box);
  active?.free?.();
  const api = { el: box, show, draw, twirl, shoot(...shots) { if (!ready || active !== api) return; for (const [canvas, view] of shots) shoot(canvas, view); frame(); }, paint() { if (ready) gl.render(scene, camera); },
    /** 움직이지 않고 눌렀는가 */ get tapped() { return !from?.moved; }, copy() { gl.render(scene, camera); return copy(gl.domElement); },
    full(on) { full = on; if (on) box.tabIndex = 0; else box.removeAttribute('tabindex'); quick = 0; fingers.clear(); if (!on) { zoom = 1; px = py = 0; ({ az, el } = home); } draw(); } };
  active = api; gl.domElement.style.opacity = 0;
  requestAnimationFrame(() => setTimeout(() => prepare([() => light(scene, 'shop'), () => show({ finish, head, reso, size, wear })], scene, camera, () => active === api, () => { ready = true; draw(); onready?.(api); }))); // 화면이 먼저 뜨고 나서 만든다
  return api;
}
