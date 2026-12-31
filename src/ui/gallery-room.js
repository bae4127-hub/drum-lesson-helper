// 전시장: 카펫 위의 악기를 손으로 돌리고 기울이고 옮긴다. 조명은 조명을 만져서 켜고 끈다. 규칙은 ../gallery.js, 빛은 gallery-light.js.
import { h, calm } from './dom.js';
import { renderer, takeOver, holds } from './stage.js';
import { hall, GLOBE, DOME, PICTURE } from './gallery-light.js';
import { T, Kit, model, foresee } from '../models.js';
import { product, isDrum } from '../gear.js';
import { isCymbal } from '../room.js';
import { LAMPS, RUG, bodyOf, rise, near, seat, shown, leanTo, round360 } from '../gallery.js';
import { foley } from '../foley.js';
import * as S from '../store.js';

const { PI, sin, cos, tan, min, max, abs, hypot, exp, round } = Math, DEG = PI / 180, FOV = 30, HALF = tan(FOV * DEG / 2), HOLD = 280;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const JOINT = { hihat: .062, cowbell: .055, stick: 0 }; // 받침의 관절에서 악기까지

/** onlamp(id, 켜짐), onfocus(uid | null), onkeep(items) 자리나 각도가 바뀜, onstash(uid) 보관함 위에 놓음, onover(악기가 보관함 위에 있나), onfail(), onlost() 그래픽이 끊겼다 돌아옴 */
export function galleryStage(state, { onlamp, onfocus, onkeep, onstash, onover, onfail, onlost, overTray }) {
  const gl = renderer(); if (!gl) return null;
  const pads = h('div', { class: 'gallery-pads' }), box = h('div', { class: 'gl gallery-gl' }, pads), scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .08, 30), light = hall(gl), noise = foley();
  const first = shown(state), lamps = { ...first.lamps }, items = new Map(); // uid → 전시한 것
  let ready = false, asked = false, before = 0, resting = true, size = '', wide = 390, tall = 500, aspect = .8, dirty = true, rough = false, skip = false, focus = null, moving = null, working = false;
  const eye = { az: 0, el: 12, far: 7, x: 0, y: 1.1, z: 0 }, want = { az: 0, el: null, zoom: 1 };
  scene.add(light.root); scene.onAfterRender = light.sent;

  // ── 받침: 기둥과 발은 한꺼번에 그리고, 악기를 안는 틀은 크기에 맞춰 만든다 ──
  const { std, mine } = light, iron = std(.085, .074, .064, 1, .36), brass = std(.78, .56, .28, 1, .26), felt = std(.03, .029, .028, 0, .95), MANY = 48;
  const foot = mine(new T.LatheGeometry([[.00001, .0125], [.017, .0125], [.112, .0095], [.121, .008], [.125, .0045], [.125, 0]].reverse().map(([a, b]) => new T.Vector2(a, b)), 56)), post = mine(new T.CylinderGeometry(1, 1, 1, 18)), blob = mine(new T.PlaneGeometry(2, 2));
  const soft = mine(new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: T.DoubleSide, vertexShader: 'varying vec3 u; void main() { u = vec3(position.xy, instanceColor.x); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position.x, 0., position.y, 1.); }', fragmentShader: 'varying vec3 u; void main() { float r = 1. - min(1., length(u.xy)); gl_FragColor = vec4(0., 0., 0., u.z * r * r * (3. - 2. * r)); }' }));
  const inst = (g, m, n, order = 0) => { const x = mine(new T.InstancedMesh(g, m, n)); x.count = 0; x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x; };
  const feet = inst(foot, light.wear(iron), MANY), posts = inst(post, light.wear(iron), MANY), blobs = inst(blob, soft, MANY * 2, 1), M = new T.Matrix4(), Q = new T.Quaternion(), ZERO = new T.Quaternion(), dim = new T.Color(); blobs.setColorAt(0, dim);
  /** 북과 헤드는 지구본처럼 반원 틀이 양옆을 잡고, 심벌은 관절 위에, 베이스 드럼은 낮은 받침에 앉는다. 돌려주는 stem은 기둥 끝에서 회전축까지 */
  function stand(it) {
    const k = new Kit(), t = new Kit(), { body: b, box: q } = it; let stem = 0;
    if (b.kind === 'kick') { const r = b.r + .005; for (const s of [-1, 1]) { const z = s * b.d * .27, g = new T.TorusGeometry(r, .0075, 10, 40, 84 * DEG); g.rotateZ((-90 - 42) * DEG); g.translate(0, 0, z); k.add(g, iron); for (const e of [-1, 1]) { const a = 40 * DEG, x = e * sin(a) * r, y = -cos(a) * r; k.tube([x, y, z], [e * (sin(a) * r + .035), -b.r - .052 + .006, z], .007, iron); k.tube([e * (sin(a) * r + .035), -b.r - .052 + .010, z], [e * (sin(a) * r + .035), -b.r - .052, z], .017, iron, .019, 24); k.ball([x, y, z], .0095, iron); k.box([e * sin(26 * DEG) * (r - .004), -cos(26 * DEG) * (r - .004), z], [.05, .012, .030], felt, .004); } } for (const e of [-1, 1]) { const x = e * (sin(40 * DEG) * r + .035); k.tube([x, -b.r - .034, -b.d * .27], [x, -b.r - .034, b.d * .27], .006, iron); } }
    else if (isDrum({ kind: b.kind }) || b.kind === 'head') {
      const R = b.kind === 'head' ? b.r + .024 : hypot(b.r + .016, b.d / 2 + .016) + .008, g = new T.TorusGeometry(R, .0056, 10, 72, PI); g.rotateZ(PI); k.add(g, iron); stem = R; k.tube([0, -R - .010, 0], [0, -R + .012, 0], .0125, brass, .0115, 24);
      for (const e of [-1, 1]) { k.ball([e * R, 0, 0], .0066, iron); k.tube([e * (R - .006), 0, 0], [e * (R + .016), 0, 0], .0095, brass, .0085, 22); t.tube([e * (b.r + (b.kind === 'head' ? .006 : .001)), 0, 0], [e * R, 0, 0], .0042, iron); if (b.kind !== 'head') t.tube([e * (b.r - .001), 0, 0], [e * (b.r + .0045), 0, 0], .012, iron, .0105, 22); }
    } else if (b.kind === 'stick') { t.tube([-.095, 0, 0], [.095, 0, 0], .0048, iron); for (const e of [-1, 1]) { t.tube([e * .095, 0, -.024], [e * .095, 0, .024], .0045, iron); for (const s of [-1, 1]) t.tube([e * .095, 0, s * .024], [e * .095, .020, s * .024], .0045, iron, .0035); t.box([e * .095, .004, 0], [.012, .004, .040], felt, .001); } k.tube([0, -.016, 0], [0, .004, 0], .0085, brass, .0085, 22); }
    else { const top = q.max.y, low = b.kind === 'hihat' ? q.min.y + .004 : q.max.y - .004; // q에는 관절에서 떨어진 높이가 이미 들어 있다
      k.ball([0, 0, 0], .0135, brass); k.tube([0, -.030, 0], [0, 0, 0], .0095, iron, .0085, 20);
      if (b.kind === 'cowbell') { t.tube([0, 0, 0], [0, q.min.y + .012, 0], .0055, iron); t.tube([0, q.min.y - .008, 0], [0, q.min.y + .004, 0], .0105, brass, .0105, 22); }
      else { t.tube([0, 0, 0], [0, top + .030, 0], .0042, iron); t.tube([0, low - .016, 0], [0, low - .003, 0], .0165, felt, .0165, 26); t.tube([0, low - .019, 0], [0, low - .016, 0], .0125, iron, .0125, 22); t.tube([0, top + .001, 0], [0, top + .010, 0], .0150, felt, .0150, 26); t.tube([0, top + .010, 0], [0, top + .021, 0], .0070, brass, .0060, 20); t.box([0, top + .017, 0], [.030, .009, .0035], brass, .0015); } }
    const own = []; for (const [kit, to] of [[k, it.spin], [t, it.lean]]) { const g = light.dress(kit.build()); g.traverse(o => { if (o.isMesh) own.push(o.geometry); }); to.add(g); }
    it.stem = stem; it.parts = own;
  }

  // ── 악기 하나 ──
  function build(it) {
    const g = S.gearOf(state, it.uid), p = product(g.id), [head, reso] = ['top', 'bottom'].map(s => S.headOf(state, g, s)), [wear, low] = ['top', 'bottom'].map(s => S.wornLook(state, g, s)), look = [g.id, g.finish, head?.id, g.size, wear, reso?.id, low].join('|');
    if (it.look === look) return; it.parts?.forEach(x => x.dispose()); it.look = look; it.g ??= new T.Group(); it.g.clear(); it.spin = new T.Group(); it.lean = new T.Group(); it.g.add(it.spin); it.spin.add(it.lean);
    const m = model(g.id, g.finish, head, g.size, wear, reso, low); it.box = new T.Box3().setFromObject(m); it.res = new Set(); m.traverse(o => { if (o.isMesh) { it.res.add(o.geometry); for (const k of ['map', 'normalMap', 'bumpMap', 'alphaMap']) if (o.material[k]) it.res.add(o.material[k]); for (const { value } of Object.values(o.material.userData.values ?? {})) if (value?.isTexture) it.res.add(value); } }); light.dress(m);
    const { kind, d } = it.body, hold = new T.Group(); hold.add(m); it.lean.add(hold); if (kind === 'kick') { m.position.y = d / 2; hold.rotation.set(PI / 2, 0, 0); hold.rotation.order = 'YXZ'; hold.rotation.y = PI; } else m.position.y = isDrum(p) ? d / 2 : kind === 'head' ? .006 : kind === 'stick' ? .012 - it.box.min.y : JOINT[kind] ?? .045;
    m.updateMatrix(); hold.updateMatrix(); it.box.applyMatrix4(m.matrix).applyMatrix4(hold.matrix); stand(it); it.g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); pose(it); // 악기 속은 움직이지 않는다
  }
  /** 자리와 각도대로 세운다. lift: 옮기는 동안 살짝 떠 있는 높이 */
  function pose(it) { const y = rise(it.body, it.z) + it.up; it.y = y; it.g.position.set(it.x, y, it.z); it.spin.rotation.y = it.turn * DEG; it.lean.rotation.x = it.tilt * DEG; for (const o of [it.g, it.spin, it.lean]) o.updateMatrix(); dirty = true; }
  const live = () => [...items.values()].filter(it => it.set);
  /** 기둥, 발, 바닥에 고인 어둠, 그림자 */
  function ground() {
    const list = live(); let n = 0, m = 0; const cast = [];
    for (const it of list) {
      const { body: b, x, z, up } = it, kick = b.kind === 'kick', top = it.y - it.stem - (b.kind === 'stick' ? .012 : .006), base = RUG.h + up, s = it.grow;
      if (!kick) { feet.setMatrixAt(n, M.compose(V(x, base, z), ZERO, V(s, 1, s))); posts.setMatrixAt(n++, M.compose(V(x, (base + top) / 2, z), ZERO, V(.0068, top - base, .0068))); cast.push({ m: M.clone() }, { m: new T.Matrix4().compose(V(x, base + .005, z), ZERO, V(.123, .010, .123)) }); }
      const blot = (r, k) => { blobs.setMatrixAt(m, M.compose(V(x, RUG.h + .0012, z), ZERO, V(r, 1, r))); blobs.setColorAt(m++, dim.setRGB(max(0, k), 0, 0)); };
      if (kick) blot(b.r * 1.5, .62 * s); else { blot(.19, .42 * s * clamp(1 - up * 8)); blot(b.reach * 1.35, .30 * s * clamp(1.25 - (it.y - b.reach) * 1.6)); }
      it.g.updateMatrixWorld(true); const own = it.lean.matrixWorld, put = (dish, pos, q, sc) => cast.push({ dish, m: new T.Matrix4().compose(pos, q, sc).premultiply(own) }), lie = Q.setFromAxisAngle(V(1), PI / 2).clone();
      if (isDrum({ kind: b.kind })) { const q = kick ? lie : ZERO, c = e => (kick ? V(0, 0, e) : V(0, e, 0)); put(0, V(), q, V(b.r - .004, b.d - .012, b.r - .004)); for (const e of [-1, 1]) put(0, c(e * (b.d / 2 - .002)), q, V(b.r + .011, .026, b.r + .011)); }
      else if (b.kind === 'head') put(0, V(), ZERO, V(b.r, .006, b.r)); else if (b.kind === 'stick') for (const e of [-1, 1]) put(0, V(0, .02, e * .011), Q.setFromAxisAngle(V(0, 0, 1), PI / 2).clone(), V(.007, .40, .007));
      else if (b.kind === 'cowbell') put(0, it.box.getCenter(V()), lie, V(.030, .15, .036)); else { const j = JOINT[b.kind] ?? .045; put(1, V(0, j, 0), ZERO, V(b.r, b.r, b.r)); if (b.kind === 'hihat') put(1, V(0, j - .012, 0), Q.setFromAxisAngle(V(1), PI).clone(), V(b.r, b.r, b.r)); }
    }
    for (const [x, c] of [[feet, n], [posts, n], [blobs, m]]) { x.count = c; x.instanceMatrix.needsUpdate = true; } if (blobs.instanceColor) blobs.instanceColor.needsUpdate = true;
    dirty = rough && (skip = !skip); if (!dirty) light.shadows(cast, rough); // 움직이는 동안 그림자는 두 장에 한 번
  }

  // ── 짓기: 방이 먼저 보이고, 악기는 하나씩 들어선다 ──
  function add(rec) { const it = { up: 0, grow: 1, vt: 0, ...rec }; items.set(it.uid, it); it.pad = h('button', { class: 'gallery-pad', 'aria-label': nameOf(it.uid), onclick: e => { if (e.detail === 0 || e.timeStamp - tapped > 500) look(focus === it ? null : it.uid); }, onkeydown: e => keys(it, e) }); it.pad.it = it; pads.append(it.pad); return it; }
  const nameOf = uid => { const g = S.gearOf(state, uid), p = product(g.id); return [p.brand, p.name, g.size ? `${g.size}″` : p.size].filter(Boolean).join(' '); };
  const pause = () => new Promise(ok => setTimeout(ok, 0));
  async function start() {
    try {
      const t0 = performance.now(); await light.load(lamps, scene, camera); if (!holds(api)) return; fit(); aim(true);
      const pre = gl.compileAsync(scene, camera).catch(() => {}); while (performance.now() - t0 < 450 && next()) { await one(next()); if (!holds(api)) return; } await pre; if (!holds(api)) return;
      ready = true; dirty = true; frame(performance.now()); box.classList.add('on'); gl.domElement.style.opacity = 1; performance.mark('gallery'); work();
    } catch (e) { if (holds(api) && !ready) onfail?.(e); }
  }
  const next = () => [...items.values()].find(it => !it.set);
  /** 악기 하나: 모형, 그림 한 장씩, 셰이더, 세우기를 나눠서 한다. */
  async function one(it) {
    const g = S.gearOf(state, it.uid); await foresee(g.id, S.headOf(state, g), S.wornLook(state, g), g.size); if (!holds(api) || !items.has(it.uid)) return;
    build(it); await pause(); for (const x of it.res) if (x.isTexture) { gl.initTexture(x); await pause(); if (!holds(api)) return; }
    await gl.compileAsync(it.g, camera, scene).catch(() => {}); if (!holds(api) || !items.has(it.uid)) return; it.set = true; if (ready && !calm()) { it.grow = 0; } scene.add(it.g); pose(it); draw();
  }
  async function work() { if (working) return; working = true; try { while (ready && holds(api) && next()) await one(next()); } finally { working = false; } if (holds(api) && ready && !light.rested) { light.rested = true; setTimeout(() => holds(api) && light.rest(), 400); } }

  // ── 보는 자리 ──
  /** 카펫과 조명 셋이 다 드는 거리. 악기를 고르면 그 앞으로 다가간다. */
  function stance() {
    if (focus) { const b = focus.body, r = b.reach; return { el: 9, far: (r * 1.24 / (HALF * min(aspect, 1.05)) + r * .6) / want.zoom, x: focus.x, y: focus.y + (JOINT[b.kind] ?? 0), z: focus.z }; }
    const el = aspect < 1.2 ? 14 : 8; return { el, far: max(1.30 / (HALF * aspect) + .85 * cos(el * DEG), (aspect < 1.2 ? 1.36 : 1.48) / HALF), x: 0, y: aspect < 1.2 ? 1.08 : 1.05, z: 0 };
  }
  function aim(now, dt = 1) {
    const s = stance(), k = now || calm() ? 1 : 1 - exp(-dt * 5.2), to = { ...s, az: want.az, el: want.el ?? s.el }; let more = false;
    for (const q of Object.keys(to)) { const d = to[q] - eye[q]; if (abs(d) > .0006) { eye[q] += d * (q === 'az' || q === 'el' ? (now || calm() ? 1 : 1 - exp(-dt * 16)) : k); more = true; } else eye[q] = to[q]; }
    const a = eye.az * DEG, e = eye.el * DEG; camera.position.set(clamp(eye.x + sin(a) * cos(e) * eye.far, -3.9, 3.9), max(.12, eye.y + sin(e) * eye.far), eye.z + cos(a) * cos(e) * eye.far); camera.lookAt(eye.x, eye.y, eye.z); camera.updateMatrixWorld(true); return more;
  }
  function fit() { const w = box.clientWidth, t = box.clientHeight; if (!w || !t) return false; const now = `${w}x${t}x${devicePixelRatio}`; if (size !== now) { size = now; wide = w; tall = t; aspect = w / t; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, t, false); camera.aspect = aspect; camera.updateProjectionMatrix(); aim(true); } return true; }

  // ── 그리기: 바뀐 때만 ──
  function draw() { if (ready && !asked && holds(api)) { asked = true; requestAnimationFrame(frame); } }
  function frame(now) { asked = false; if (!holds(api) || !box.isConnected || !fit()) return; const dt = resting ? .016 : clamp((now - before) / 1000, .001, .05); before = now; const more = step(dt); resting = !more; paint(); if (more) draw(); }
  function step(dt) {
    let more = false; const k = v => (calm() ? 1 : 1 - exp(-dt * v)); if (light.step(dt, calm())) more = true; let turning = false;
    for (const it of items.values()) {
      if (!it.set) continue; let change = false;
      if (it.grow < 1) { it.grow = min(1, it.grow + dt / .32); it.up = (1 - it.grow) ** 2 * .10; change = true; }
      if (it.vt) { it.turn = round360(it.turn + it.vt * dt); it.vt *= exp(-dt * 5); if (abs(it.vt) < 4) { it.vt = 0; keepAll(); } change = true; }
      if (moving?.it === it) { const { to } = moving, up = moving.on ? .035 : 0; if (abs(to.x - it.x) + abs(to.z - it.z) + abs(up - it.up) > .0004) { it.x = mix(it.x, to.x, k(20)); it.z = mix(it.z, to.z, k(20)); it.up = mix(it.up, up, k(16)); change = true; } }
      else if (it.up > 0 && it.grow >= 1) { it.up = it.up < .0006 ? 0 : it.up * (1 - k(18)); change = true; if (!it.up) noise.felt(.26); }
      if (change) { pose(it); turning = more = true; }
    }
    if (turning) rough = true; else if (rough && !hand) { rough = false; dirty = true; }
    if (aim(false, dt)) more = true; return more;
  }
  function paint() {
    if (dirty) ground(); gl.render(scene, camera); api.info = { calls: gl.info.render.calls, triangles: gl.info.render.triangles }; place();
  }

  // ── 누를 수 있는 자리 ──
  const dot = V(), flat = (x, y, z) => { dot.set(x, y, z).project(camera); return [(dot.x + 1) / 2 * wide, (1 - dot.y) / 2 * tall, dot.z]; };
  const SPOTS = { arc: [DOME.x, DOME.y + .07, DOME.z + .03, .19], globe: [GLOBE.x, GLOBE.y, GLOBE.z, GLOBE.r], picture: [PICTURE.x, PICTURE.y, PICTURE.z, .37, .05] };
  const knobs = LAMPS.map((l, i) => { const el = h('button', { class: 'gallery-pad', 'aria-label': l.name, 'aria-pressed': String(lamps[l.id]), 'data-instant': true, onclick: e => { if (e.detail === 0 || e.timeStamp - tapped > 500) toggle(l.id); } }); el.lamp = l.id; pads.append(el); return { ...l, i, el }; });
  function cling(el, x, y, rx, ry, over = '') { const w = max(44, rx * 2), t = max(44, ry * 2); el.at = { x, y, w, t }; const css = `width:${w.toFixed(0)}px;height:${t.toFixed(0)}px;transform:translate(${(x - w / 2).toFixed(1)}px,${(y - t / 2).toFixed(1)}px)${over}`; if (el.css !== css) el.style.cssText = el.css = css; }
  const scaleAt = (x, y, z) => tall / 2 / (HALF * max(.1, dot.set(x, y, z).applyMatrix4(camera.matrixWorldInverse).z * -1));
  function place() {
    for (const k of knobs) { const [x, y, z, r, ry = r] = SPOTS[k.id], s = scaleAt(x, y, z), [u, v] = flat(x, y, z); cling(k.el, u, v, r * s, ry * s); }
    for (const it of items.values()) { if (!it.set) continue; const c = it.box.getCenter(V()).applyMatrix4(it.lean.matrixWorld), s = scaleAt(c.x, c.y, c.z), [u, v] = flat(c.x, c.y, c.z), r = it.box.getSize(V()).length() * .36 * s; cling(it.pad, u, v, r, r, `;z-index:${round(200 + (it.z + 1) * 50)}`); }
  }
  const ray = new T.Raycaster(), pt = new T.Vector2(), I = new T.Matrix4(), local = ray.ray.clone(), spot = V();
  const cast = (x, y) => { ray.setFromCamera(pt.set(x / wide * 2 - 1, 1 - y / tall * 2), camera); return ray.ray; };
  /** 손가락 밑에 있는 것: 실제 모양에 맞는 것 가운데 가장 가까운 것, 없으면 손가락 너비 안의 것 */
  function under(x, y) {
    const r = cast(x, y); let best = null; for (const it of live()) { local.copy(r).applyMatrix4(I.copy(it.lean.matrixWorld).invert()); if (local.intersectBox(it.box, spot)) { const p = spot.clone().applyMatrix4(it.lean.matrixWorld), d = p.distanceTo(r.origin); if (!best || d < best.d) best = { it, d, p }; } }
    for (const it of live()) { const b = flat(it.x, RUG.h, it.z), s = scaleAt(it.x, RUG.h, it.z), q = hypot((x - b[0]) / max(24, .14 * s), (y - b[1]) / max(20, .07 * s)); if (q < 1 && !best) best = { it, d: 0, p: V(it.x, RUG.h, it.z), foot: true }; }
    if (best) return best; for (const k of knobs) { const a = k.el.at; if (a && abs(x - a.x) < a.w / 2 && abs(y - a.y) < a.t / 2) return { lamp: k.id }; }
    let close = null; for (const it of live()) { const a = it.pad.at, d = a ? hypot(x - a.x, y - a.y) : 99; if (d < 24 && (!close || d < close.d)) close = { it, d, p: V(it.x, it.y, it.z) }; } return close;
  }

  // ── 켜고 끄기, 다가서기 ──
  function toggle(id) { const on = lamps[id] = !lamps[id], i = LAMPS.findIndex(l => l.id === id); noise.wake(); noise.latch(.30); knobs[i].el.setAttribute('aria-pressed', String(on)); light.turn(i, on).then(() => { dirty = true; draw(); }); draw(); onlamp?.(id, on); }
  function look(uid) { const it = uid ? items.get(uid) : null; if ((it ?? null) === focus) return; focus = it ?? null; want.zoom = 1; want.el = null; if (!focus) want.az = 0; box.classList.toggle('near', Boolean(focus)); for (const q of items.values()) q.pad.setAttribute('aria-pressed', String(q === focus)); draw(); onfocus?.(focus?.uid ?? null); }
  const tidy = v => round(v * 1000) / 1000, records = () => [...items.values()].map(({ uid, x, z, turn, tilt }) => ({ uid, x: tidy(x), z: tidy(z), turn: tidy(turn), tilt: tidy(tilt) })), keepAll = () => onkeep?.(records());
  const others = it => [...items.values()].filter(o => o !== it && !o.leaving).map(o => (o === moving?.it ? { ...o, ...moving.to } : o));
  function keys(it, e) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return onstash?.(it.uid); } if (e.key === 'Escape' && focus) return look(null); if (!d) return; e.preventDefault();
    if (e.shiftKey) { const at = near(it.body, it.x + d[0] * .05, it.z + d[1] * .05, others(it)); if (at) Object.assign(it, at); } else { it.turn = round360(it.turn + d[0] * 6); it.tilt = leanTo(it.body, it.tilt + d[1] * 4); } pose(it); rough = false; draw(); keepAll();
  }

  // ── 손가락 ──
  const fingers = new Map(); let hand = null, tapped = -1e9, pinch = null; // hand: { it, mode: 'turn' | 'look', … } 지금 손이 하는 일
  const spotOf = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /** 손가락이 닿은 높이의 판 위에서 움직인다. 잡은 데가 손가락 밑에 그대로 있다. */
  const slide = (x, y, h_) => { const r = cast(x, y); if (r.direction.y > -.03) return null; const t = (h_ - r.origin.y) / r.direction.y; return t > 0 && t < 14 ? { x: r.origin.x + r.direction.x * t, z: r.origin.z + r.direction.z * t } : null; };
  function lift(it, id, x, y, p) { const h_ = min(p?.y ?? it.y, camera.position.y - .15), g = slide(x, y, h_) ?? { x: it.x, z: it.z }; moving = { it, id, on: true, h: h_, dx: it.x - g.x, dz: it.z - g.z, to: { x: it.x, z: it.z } }; it.vt = 0; hand = { it, mode: 'move', id }; noise.felt(.16); if (focus) look(null); draw(); }
  function carry(x, y, e) { const m = moving, g = slide(x, y, m.h), over = Boolean(overTray?.(e)); if (over !== m.over) { m.over = over; onover?.(over); } if (over || !g) return; const at = near(m.it.body, g.x + m.dx, g.z + m.dz, others(m.it)); if (at) m.to = at; draw(); }
  box.addEventListener('pointerdown', e => {
    if (e.button || !ready) return; noise.wake(); const [x, y] = spotOf(e); fingers.set(e.pointerId, { x, y }); if (moving) return;
    if (fingers.size > 1) { clearTimeout(hand?.wait); if (hand?.mode === 'turn') keepAll(); hand = null; if (focus && fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { far: hypot(a.x - b.x, a.y - b.y), zoom: want.zoom }; } return; }
    const hit = under(x, y), it = hit?.it ?? null; hand = { id: e.pointerId, hit, it: it ?? (hit?.lamp ? null : focus), x0: x, y0: y, x, y, t: e.timeStamp, mode: null, vt: 0 }; for (const q of items.values()) q.vt = 0;
    if (it) hand.wait = setTimeout(() => { if (hand?.id === e.pointerId && !hand.mode) { box.setPointerCapture(e.pointerId); lift(it, e.pointerId, x, y, hit.p); } }, HOLD);
  });
  box.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return; const [x, y] = spotOf(e); f.x = x; f.y = y;
    if (moving) { if (moving.id === e.pointerId) carry(x, y, e); return; }
    if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; want.zoom = clamp(pinch.zoom * hypot(a.x - b.x, a.y - b.y) / max(20, pinch.far), .7, 2.4); return draw(); }
    if (!hand || hand.id !== e.pointerId) return; const dx = x - hand.x, dy = y - hand.y, ms = max(4, e.timeStamp - hand.t);
    if (!hand.mode) { if (hypot(x - hand.x0, y - hand.y0) < 6) return; clearTimeout(hand.wait); box.setPointerCapture(e.pointerId); if (hand.hit?.foot && hand.it) return lift(hand.it, e.pointerId, hand.x0, hand.y0, hand.hit.p); hand.mode = hand.it ? 'turn' : 'look'; }
    hand.x = x; hand.y = y; hand.t = e.timeStamp;
    if (hand.mode === 'turn') { const { it } = hand; it.turn = round360(it.turn + dx * .62); if (it.body.hi > it.body.lo) it.tilt = leanTo(it.body, it.tilt + dy * .42); hand.vt = mix(hand.vt, dx * 620 / ms, .4); rough = true; pose(it); }
    else { want.az = clamp(want.az - dx * .16, -26, 26); want.el = clamp((want.el ?? stance().el) + dy * .10, 5, 30); }
    draw();
  });
  const leave = e => {
    if (!fingers.delete(e.pointerId)) return; if (fingers.size < 2) pinch = null;
    if (moving?.id === e.pointerId) { const m = moving, over = m.over && e.type === 'pointerup'; moving = null; hand = null; if (m.over) onover?.(false); if (over) onstash?.(m.it.uid); else { Object.assign(m.it, m.to); pose(m.it); keepAll(); } return draw(); }
    if (!hand || hand.id !== e.pointerId) return; clearTimeout(hand.wait); const q = hand; hand = null;
    if (q.mode === 'turn') { if (!calm() && e.timeStamp - q.t < 60 && abs(q.vt) > 60) q.it.vt = clamp(q.vt, -900, 900) * .8; else keepAll(); return draw(); }
    if (q.mode || e.type !== 'pointerup') return draw(); tapped = e.timeStamp; if (q.hit?.lamp) return toggle(q.hit.lamp); look(q.hit?.it && q.hit.it !== focus ? q.hit.it.uid : null);
  };
  box.addEventListener('pointerup', leave); box.addEventListener('pointercancel', leave);
  box.addEventListener('scroll', () => { box.scrollLeft = box.scrollTop = 0; });
  box.addEventListener('wheel', e => { e.preventDefault(); if (focus) want.zoom = clamp(want.zoom * (1 - e.deltaY * .0012), .7, 2.4); else want.az = clamp(want.az + (e.deltaX || e.deltaY) * .04, -26, 26); draw(); }, { passive: false });

  let broken = false; const lost = () => { broken = true; if (holds(api)) onlost?.(); }; gl.domElement.addEventListener('webglcontextrestored', lost); // 구운 그림들도 함께 사라져서 방을 새로 짓는다
  const api = {
    el: box, info: null, draw, look, toggle, get focus() { return focus?.uid ?? null; }, records, nameOf,
    paint() { if (ready && fit()) paint(); },
    /** 빈자리에 세운다. 설 데가 없으면 false */
    bring(uid) { const body = bodyOf(S.gearOf(state, uid)), at = seat(body, others(null)); if (!at) return false; add({ uid, body, ...at, turn: round360(body.turn), tilt: body.tilt }); keepAll(); work(); draw(); return true; },
    /** 손가락에 들려 나온다. x, y는 화면의 자리 */
    carry(uid, e) {
      const body = bodyOf(S.gearOf(state, uid)), [x, y] = spotOf(e), g = slide(x, y, .5) ?? { x: 0, z: .3 }, at = near(body, g.x, g.z, others(null)); if (!at) return false;
      const it = add({ uid, body, ...at, turn: round360(body.turn), tilt: body.tilt, grow: 1, up: .035 }); moving = { it, id: e.pointerId, on: true, h: rise(body, at.z), dx: 0, dz: 0, to: at }; hand = { it, mode: 'move', id: e.pointerId }; fingers.set(e.pointerId, { x, y }); box.setPointerCapture(e.pointerId); work(); draw(); return true;
    },
    remove(uid) { const it = items.get(uid); if (!it) return; if (focus === it) look(null); items.delete(uid); it.pad.remove(); it.g?.removeFromParent(); it.parts?.forEach(x => x.dispose()); const used = new Set([...items.values()].flatMap(o => [...o.res ?? []])); it.res?.forEach(x => used.has(x) || x.dispose()); noise.felt(.22); dirty = true; rough = false; keepAll(); draw(); },
    sync() { box.querySelectorAll('canvas').forEach(c => { if (c !== gl.domElement) c.remove(); }); box.prepend(gl.domElement); size = ''; for (const it of items.values()) if (!S.gearOf(state, it.uid)) api.remove(it.uid); else if (it.set) build(it); draw(); },
    free() { gl.domElement.removeEventListener('webglcontextrestored', lost); noise.stop(); clearTimeout(hand?.wait); if (!broken) for (const it of items.values()) { it.parts?.forEach(x => x.dispose()); it.res?.forEach(x => x.dispose()); } light.free(broken); items.clear(); },
  };
  first.items.forEach(add); takeOver(api); gl.domElement.style.opacity = 0; box.prepend(gl.domElement);
  new ResizeObserver((_, me) => { if (!holds(api)) return me.disconnect(); draw(); }).observe(box); start();
  return api;
}
