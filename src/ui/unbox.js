// 언박싱: 테이프를 뜯고, 날개를 열고, 완충제를 꺼내고, 브랜드의 상자를 다시 열어 비닐을 벗긴다.
// 어떻게 하는지는 화면에 적지 않는다. 물건이 스스로 말하게 한다: 들린 테이프 끝, 뜬 날개, 반달 모양 손잡이.
import { h, icon, calm } from './dom.js';
import { renderer, takeOver, holds, light } from './stage.js';
import { T, model } from '../models.js';
import { packsOf, sheet, kraft, parcel, waybillInk, tapeInk, bagInk, cardInk } from '../packs.js';
import { product, isDrum, shopPhoto } from '../gear.js';
import * as S from '../store.js';
import { waybill } from '../shop.js';
import { foley } from '../foley.js';

const { PI, sin, cos, min, max, abs, hypot, sqrt } = Math, DEG = PI / 180, V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = t => t * t * (3 - 2 * t), away = t => 1 - (1 - t) ** 3;
const hash = (x, y, s = 1) => { const v = sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const soft = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j); return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b; };

/**
 * 탁자 위의 장면. items는 아직 꺼내지 않은 것, cut은 택배 상자를 이미 연 적이 있는지.
 * on: { cut(), out(item), all(), shown(item | null) } 
 */
export function table(box, { label, items, all, cut = false, on }) {
  const gl = renderer(), scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .05, 20), world = new T.Group(), ray = new T.Raycaster(), fx = foley(); if (!gl) return null;
  const DARK = 0x1c1a18; scene.background = new T.Color(DARK); scene.add(world); light(scene, 'shop'); scene.environmentIntensity = .62;
  const lamp = new T.DirectionalLight(0xfff0dc, 2.1); lamp.position.set(-.9, 1.9, 1.05); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); Object.assign(lamp.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .2, far: 5 }); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .004; lamp.shadow.radius = 5; scene.add(lamp);

  // ── 재질과 조각 ─────────────────────────────────────
  const mats = new Map(), std = (color, roughness = .9, more) => new T.MeshStandardMaterial({ color, roughness, metalness: 0, ...more });
  const once = (k, f) => { if (!mats.has(k)) mats.set(k, f()); return mats.get(k); };
  const image = (w, d, draw, most) => { const t = new T.CanvasTexture(sheet(w * 1000, d * 1000, draw, most)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const face = (w, d, draw, more) => { const m = std(0xffffff, .82, { map: image(w, d, draw), ...more }); mats.set(m, m); return m; };
  const mesh = (geo, m, cast = true) => { const o = new T.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; return o; };
  /** 비치는 것의 반짝임. 투명한 만큼 빛까지 옅어지지 않게, 비친 빛만 따로 더한다 */
  const shine = (o, power = 1.6) => { const m = new T.MeshPhysicalMaterial({ color: 0, roughness: .13, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, envMap: scene.environment, envMapIntensity: power * .62 }), q = new T.Mesh(o.geometry, m); mats.set(m, m); q.frustumCulled = false; q.renderOrder = o.renderOrder + 1; q.userData.gloss = true; o.add(q); return m; };
  /** 널빤지. 겉과 속의 그림이 다르다. 여섯 면의 차례는 +x −x +y −y +z −z */
  const slab = (w, tall, d, ms) => mesh(new T.BoxGeometry(w, tall, d), ms);
  { const c = sheet(1000, 1000, (g, w) => { g.fillStyle = '#77716a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 30000; i++) { g.fillStyle = hash(i, 1) > .5 ? 'rgb(255 250 240 / .035)' : 'rgb(20 16 12 / .045)'; g.fillRect(hash(i, 2) * w, hash(i, 3) * w, .9, .9); } const r = g.createRadialGradient(w / 2, w / 2, w * .13, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgb(28 26 24 / 0)'); r.addColorStop(.62, 'rgb(28 26 24 / .72)'); r.addColorStop(1, '#1c1a18'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = std(0xffffff, .95, { map: t }); mats.set(m, m); const top = mesh(new T.CircleGeometry(2.3, 48), m, false); top.rotation.x = -PI / 2; world.add(top); }

  // ── 시간 ────────────────────────────────────────────
  const tweens = new Set(), springs = new Set(), boxes = new Set(); let asked = false, before = 0, gone = false;
  const run = (ms, f, by = ease) => new Promise(ok => { tweens.add({ t: 0, ms: calm() ? min(ms, 60) : ms, f, by, ok }); draw(); });
  const wait = ms => run(ms, () => {});
  const glide = (o, to, ms, { lift = 0, by } = {}) => { const p = o.position.clone(), q = V(...to), y = o.rotation.y; return run(ms, t => { o.position.lerpVectors(p, q, t); o.position.y += sin(t * PI) * lift; o.rotation.y = y * (1 - t); }, by); };
  const eye = { az: -.32, el: .62, at: V(0, .2, 0), r: .5 }; let dim = null;
  const look = (at, r, { az = eye.az, el = eye.el, ms = 900 } = {}) => { const p = eye.at.clone(), q = V(...at), a = { ...eye }; return run(ms, t => { eye.at.lerpVectors(p, q, t); eye.r = a.r + (r - a.r) * t; eye.az = a.az + (az - a.az) * t; eye.el = a.el + (el - a.el) * t; }); };

  // ── 손가락 ──────────────────────────────────────────
  let parts = [], held = null, orbit = null, tap = null;
  const point = e => { const r = box.getBoundingClientRect(); return new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  const plane = new T.Plane();
  /** 화면을 마주 본 세로 면 위에서 손가락이 있는 곳 */
  const upright = p => { plane.setFromNormalAndCoplanarPoint(V(sin(eye.az), 0, cos(eye.az)), p); return q => { ray.setFromCamera(q, camera); return ray.ray.intersectPlane(plane, V(0, 0, 0)); }; };
  const flat = y => q => { const f = new T.Plane(V(0, 1, 0), -y); ray.setFromCamera(q, camera); return ray.ray.intersectPlane(f, V(0, 0, 0)); };
  function find(q) { ray.setFromCamera(q, camera); for (const hit of ray.intersectObjects(world.children, true)) { let o = hit.object; while (o && !(o.userData.part && parts.includes(o.userData.part) && (o.userData.part.ready?.() ?? true))) o = o.parent; return o ? { part: o.userData.part, hit } : null; } return null; }
  /** 테이프처럼 가는 것도 손끝에 잡히게, 빗나갔으면 둘레를 더 살핀다 */
  const near = q => { let f = find(q); for (let i = 0; !f && i < 16; i++) { const a = i * PI / 4, d = i < 8 ? 12 : 22; f = find(new T.Vector2(q.x + cos(a) * d * 2 / box.clientWidth, q.y + sin(a) * d * 2 / box.clientHeight)); } return f; };
  const part = (o, p) => { o.userData.part = p; parts.push(p); return p; }, drop = p => { parts = parts.filter(x => x !== p); };
  const say = () => box.setAttribute('aria-label', now());
  let now = () => label.name;

  box.addEventListener('pointerdown', e => { if (held || orbit || e.button) return; e.preventDefault(); fx.wake(); const q = point(e), f = near(q); box.setPointerCapture(e.pointerId); tap = { x: e.clientX, y: e.clientY, t: e.timeStamp, f }; if (f?.part.grab) { held = f.part; held.grab(f.hit.point.clone(), q, f.hit); } else orbit = [e.clientX, e.clientY]; draw(); });
  box.addEventListener('pointermove', e => { if (tap && hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) tap.moved = true; if (held) held.move(point(e)); else if (orbit) { eye.az -= (e.clientX - orbit[0]) * .006; eye.el = clamp(eye.el + (e.clientY - orbit[1]) * .005, .34, 1.45); orbit = [e.clientX, e.clientY]; } else return; draw(); });
  const up = e => { const p = held, still = tap && !tap.moved && e.type === 'pointerup'; held = orbit = null; if (still && tap.f?.part.tap) { p?.drop?.(true); tap.f.part.tap(tap.f.hit); } else p?.drop?.(false); tap = null; draw(); };
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, up);
  /** 자판과 화면 읽기: 지금 만질 수 있는 것 하나를 끝까지 해 준다 */
  const step = () => { fx.wake(); if (nextUp && !tweens.size) { nextUp(); draw(); return; } const p = parts.findLast(x => x.auto && !x.isOpen?.() && (x.ready?.() ?? true)); if (p && !tweens.size) p.auto(); draw(); };

  // ── 테이프 ──────────────────────────────────────────
  /** path(s): 끝에서 s만큼 간 자리와 겉을 향한 방향. 떼어 낸 만큼은 늘어나지 않는 띠가 되어 손가락에 매달린다. */
  function tapeOn(parent, { path, long, wide, axis, ink, onoff }) {
    const N = 72, geo = new T.PlaneGeometry(1, 1, N, 1), pos = geo.attributes.position, map = image(long, wide, ink, 900); map.wrapS = T.RepeatWrapping;
    const m = new T.MeshPhysicalMaterial({ map, transparent: true, roughness: .38, metalness: 0, side: T.DoubleSide, depthWrite: false, envMap: scene.environment, envMapIntensity: .3, specularIntensity: .5 }); mats.set(m, m); const o = mesh(geo, m, false); o.frustumCulled = false; o.renderOrder = 3; shine(o, .07); parent.add(o);
    let s = min(.022, long * .12), end = null, back = false; // s: 떨어진 길이, end: 들린 끝, back: 반대쪽에서 뜯는 중
    const at = q => path(back ? long - q : q), rest = () => { const p = at(s), q = at(max(0, s - .004)), away = p.p.clone().sub(q.p).normalize(); return p.p.clone().addScaledVector(p.n, s * .62).addScaledVector(away, -s * .55 + min(s, .25) * .5); };
    end = rest();
    function shape() {
      const p = at(s), d = end.clone().sub(p.p), sag = min(.1, sqrt(max(0, s * s - d.lengthSq())) * .55), mid = p.p.clone().addScaledVector(d, .42).addScaledVector(p.n, sag), w = axis.clone().multiplyScalar(wide / 2);
      for (let i = 0; i <= N; i++) { const l = i / N * long; let c; if (l >= s) { const q = at(l); c = q.p.clone().addScaledVector(q.n, .0009); } else { const t = 1 - l / s; c = p.p.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(end, t * t); }
        for (const [k, sign] of [[i, 1], [i + N + 1, -1]]) pos.setXYZ(k, c.x + w.x * sign, c.y + w.y * sign, c.z + w.z * sign); }
      pos.needsUpdate = true; geo.computeVertexNormals();
    }
    shape();
    let cast = null, off = null, free = s; // free: 손가락과 떨어지는 줄 사이의 길이. 길게 늘어진 뒤에도 가까이 고쳐 잡은 셈으로 쳐서 한 손으로 끝까지 뜯긴다
    const pull = to => { const b = s; while (s < long && at(s).p.distanceTo(to) > free) { s = min(long, s + .0025); free += .0007; } end = to; if (s > b) fx.rip(clamp((s - b) * 26, .25, 1)); shape(); if (s >= long * .96) finish(); };
    const tail = V(0, 0, 0);
    const p = part(o, {
      grab(at_, q) { cast = upright(at_); const a = path(0).p, b = path(long).p, l = parent.worldToLocal(at_.clone()); const near = l.distanceTo(b) < l.distanceTo(a); if (s < .03 && near !== back) { back = near; end = rest(); shape(); } off = end.clone().sub(l).clampLength(0, .05); free = min(s, max(.02, l.distanceTo(at(s).p))); },
      move(q) { const w = cast(q); if (!w) return; const l = parent.worldToLocal(w); off.multiplyScalar(.86); pull(l.add(off)); },
      drop() { if (done) return; const a = end.clone(), b = rest(); run(260, t => { end = a.clone().lerp(b, t); shape(); }); },
      auto() { const a = end.clone(), b = at(long).p.clone().add(V(0, .22, .1)); free = s; run(1100, t => { if (!done) pull(a.clone().lerp(b, t)); }).then(() => !done && finish()); },
    });
    let done = false;
    function finish() { if (done) return; done = true; drop(p); held = held === p ? null : held; fx.snap(); const v = V(end.x > 0 ? .5 : -.5, .7, .5), g = o.position.clone(); run(900, t => { const k = t * .9; o.position.set(g.x + v.x * k, g.y + v.y * k - 2.2 * k * k, g.z + v.z * k); o.rotation.z = -v.x * k * 2; m.opacity = 1 - max(0, t - .55) / .45; }, t => t).then(() => parent.remove(o)); onoff(); }
    return p;
  }

  // ── 상자의 날개 ─────────────────────────────────────
  /** pivot은 접히는 줄, turn(θ)는 연 만큼 돌린다. θ는 0이 닫힘, 90이 세움, 180이 바깥으로 눕힘 */
  function flapOn(pivot, { turn, reach, out = 205, idle = 9, ready, onopen, onmove }) {
    const f = { th: 0, v: 0, to: 0, open: false }; let p0 = null, last = 0;
    const set = th => { f.th = th; turn(th * DEG); onmove?.(th); }, screen = th => { const old = f.th; turn(th * DEG); pivot.updateMatrixWorld(true); const v = pivot.localToWorld(p0.clone()).project(camera); turn(old * DEG); return v; };
    springs.add(f); f.step = dt => { if (held === p) return false; const a = (f.to - f.th) * 95 - f.v * 11; f.v += a * dt; let n = f.th + f.v * dt; if (n < 0) { n = 0; f.v *= -.2; } if (abs(f.v) < .6 && abs(f.to - n) < .15) { if (f.th !== f.to) set(f.to); f.v = 0; return false; } set(n); return true; };
    f.loose = () => { f.to = idle; draw(); };
    const go = open => { f.to = open ? out : idle; if (open && !f.open) { f.open = true; fx.flop(); onopen?.(); } if (!open) f.open = false; draw(); };
    const p = part(pivot, { ready, grab(at) { p0 = pivot.worldToLocal(at.clone()); last = f.th; f.v = 0; }, move(q) { let best = f.th, d = 9; for (let th = max(0, f.th - 40); th <= min(out, f.th + 40); th += 2) { const v = screen(th), k = hypot((v.x - q.x) * camera.aspect, v.y - q.y); if (k < d) { d = k; best = th; } } if (abs(best - last) > 2) { fx.card(clamp(abs(best - last) / 16, .15, .8)); last = best; } set(f.th + (best - f.th) * .6); draw(); }, drop(still) { if (!still) go(f.th > 42); }, tap() { go(!f.open); }, auto: () => go(true) });
    f.part = p; p.isOpen = () => f.open; return f;
  }

  // ── 완충제 ──────────────────────────────────────────
  function crumple(r, tone, seed) {
    const g = new T.SphereGeometry(r, 26, 18), pos = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const n = v.clone().normalize(), a = soft(n.x * 3.1 + 9, n.y * 3.1 + n.z * 2.3 + 9, seed), b = abs(soft(n.x * 7 + 20, n.y * 7 - n.z * 5 + 20, seed + 3) - .5) * 2, c = abs(soft(n.z * 13 + 40, n.x * 13 + n.y * 9 + 40, seed + 5) - .5) * 2; v.multiplyScalar(.72 + a * .34 - b * .16 + c * .09); pos.setXYZ(i, v.x * 1.25, v.y * .74, v.z); }
    g.computeVertexNormals(); return mesh(g, once(`crumple:${tone}`, () => std(tone, .93, { flatShading: true })));
  }
  function pillow(w, d) { // 공기 주머니: 가장자리는 눌려 붙어 있고 가운데가 부풀었다
    const g = new T.Group(), n = 26, m = once('air', () => new T.MeshPhysicalMaterial({ color: 0xe9f1f8, transparent: true, opacity: .2, roughness: .07, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.7 }));
    for (const s of [1, -1]) { const q = new T.PlaneGeometry(w, d, n, n), pos = q.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), u = abs(x) / w * 2, v = abs(y) / d * 2, k = sqrt(max(0, (1 - (u / .92) ** 4) * (1 - (v / .92) ** 4))) || 0, crease = u > .6 || v > .6 ? soft(x * 90, y * 90, 4) * .0035 * k : 0; pos.setXYZ(i, x * (1 - .06 * k), s * (k * min(w, d) * .24 - crease + .0004), y * (1 - .06 * k)); } q.computeVertexNormals(); const o = mesh(q, m, s > 0); o.renderOrder = 2; shine(o, 1.5); g.add(o); }
    return g;
  }
  const foamPad = (w, t, d) => mesh(new T.RoundedBoxGeometry(w, t, d, 2, min(t * .4, .006)), once('foam', () => std(0xdcdbd6, .98)));

  /** 상자 안에서 꺼내는 것: 위로 들어 올리면 나오고, 덜 들면 제자리로 떨어진다 */
  function liftable(o, { rim, out, ready, noise = 'paper', pass, auto = true, onpress }) {
    let cast = null, from = null, start = null, home = o.position.clone(), last = null;
    const top = () => o.position.y - home.y, clear = max(.04, rim - home.y);
    const p = part(o, { ready,
      grab(at) { cast = upright(at); from = at; start = o.position.clone(); last = start.clone(); fx[noise]?.(.35); },
      move(q) { const w = cast(q); if (!w) return; const d = w.sub(from), y = max(home.y, start.y + d.y), free = clamp((y - home.y) / clear); o.position.set(home.x + (start.x - home.x + d.x) * free, y, home.z + (start.z - home.z + d.z) * free + free * .04); const v = o.position.distanceTo(last); if (v > .004) { fx[noise]?.(clamp(v * 12, .1, .7)); last.copy(o.position); } },
      drop(still) { if (still) { if (!onpress) back(); return; } if (top() > clear * .62) leave(); else back(); },
      tap() { if (onpress) { back(); onpress(); } }, auto: auto && (() => { run(500, t => { o.position.y = home.y + clear * 1.15 * t; }).then(leave); fx[noise]?.(.5); }) });
    const back = () => { const a = o.position.clone(); run(240, t => o.position.lerpVectors(a, home, t), t => t * t).then(() => fx.thud(.18)); }, leave = () => { drop(p); if (held === p) held = null; out(o); };
    return p;
  }
  /** 꺼낸 완충제는 탁자 옆으로 떨어졌다가 사라진다 */
  function toss(o, side) { world.attach(o); const p = o.position.clone(), v = V(side * (.55 + hash(p.x, p.z) * .3), .35, .35), spin = (hash(p.z, p.x) - .5) * 5; const y0 = p.y; run(1000, t => { const k = t; o.position.set(p.x + v.x * k, max(.05, y0 + v.y * k - 1.6 * k * k), p.z + v.z * k); o.rotation.z = spin * k * .4; o.rotation.x += .02; const s = 1 - max(0, t - .72) / .28; o.scale.setScalar(max(.001, s)); }, t => t).then(() => { o.removeFromParent(); }); }

  // ── 골판지 상자 ─────────────────────────────────────
  /** goods: 아래에서 위로 쌓인 것들 { g, h, out() }. 테이프 → 날개 넷 → 완충제 → 내용물 */
  function carton({ w, d, h: H, skin, tape, fill, goods, sticker, opened = false, onopen, seed = 1 }) {
    const g = new T.Group(), t = .0045, inner = once(`in:${skin.inner}`, () => std(0xffffff, .92, { map: image(.3, .3, skin.inner, 512) })), cut_ = once('cut', () => std(0xb0885a, 1)), wall = (a, b, draw) => face(a, b, draw);
    const F = wall(w, H, skin.front), S1 = wall(d, H, skin.side), plain = wall(w, d / 2, skin.plain), front = skin.flap ? wall(w, d / 2, skin.flap) : plain;
    const add = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
    add(slab(w, H, t, [cut_, cut_, cut_, cut_, F, inner]), 0, H / 2, d / 2 - t / 2); add(slab(w, H, t, [cut_, cut_, cut_, cut_, inner, F]), 0, H / 2, -d / 2 + t / 2); add(slab(t, H, d - t * 2, [S1, inner, cut_, cut_, cut_, cut_]), w / 2 - t / 2, H / 2, 0); add(slab(t, H, d - t * 2, [inner, S1, cut_, cut_, cut_, cut_]), -w / 2 + t / 2, H / 2, 0); add(slab(w, t, d, [cut_, cut_, inner, plain, cut_, cut_]), 0, t / 2, 0);
    const c = { g, w, d, H, flaps: [], goods, step: 0 }, half = d / 2 - .001, isOut = () => c.flaps.length === 4 && c.flaps.every(f => f.open);
    const flap = (x, y, z, W, D, mx, mz, turn, ms, need) => { const pv = new T.Group(); pv.position.set(x, y, z); const o = slab(W, t * .8, D, ms); o.position.set(mx, 0, mz); pv.add(o); g.add(pv); const f = flapOn(pv, { turn: th => turn(pv, th), ready: need, onopen: () => { if (isOut() && !c.done) { c.done = true; onopen?.(); } } }); c.flaps.push(f); return pv; };
    const sealed = () => c.sealed, wide = () => !sealed() && c.flaps[0].th > 62 && c.flaps[1].th > 62;
    const P = [cut_, cut_, front, inner, cut_, cut_], Q = [cut_, cut_, plain, inner, cut_, cut_], y1 = H + t * 1.3, y0 = H + t * .4;
    const pf = flap(0, y1, d / 2, w, half, 0, -half / 2, (o, a) => { o.rotation.x = a; }, P, () => !sealed()), pb = flap(0, y1, -d / 2, w, half, 0, half / 2, (o, a) => { o.rotation.x = -a; }, Q, () => !sealed());
    const side = min(w / 2 - .004, d / 2); flap(-w / 2, y0, 0, side, d - .006, side / 2, 0, (o, a) => { o.rotation.z = a; }, Q, wide); flap(w / 2, y0, 0, side, d - .006, -side / 2, 0, (o, a) => { o.rotation.z = -a; }, Q, wide);
    if (sticker) { const k = min(1, half / .13), sw = .152 * k, sd = .102 * k, st = mesh(new T.PlaneGeometry(sw, sd), face(sw / k, sd / k, sticker, { roughness: .5 }), false); st.rotation.x = -PI / 2; st.rotation.z = .03; st.position.set(w / 2 - sw / 2 - .035, t * .42, -half / 2 - .004); pf.add(st); }
    // 안에 든 것
    let y = t; for (const x of goods) { x.g.position.set(0, y, 0); g.add(x.g); x.y = y; y += x.h; } let full = y; c.mess = [];
    c.peep = () => { const open = c.done || c.flaps.some(f => f.th > 12); for (const x of goods) if (!x.gone && !x.hid) x.g.visible = open; for (const m of c.mess) if (m.live) m.o.visible = open; }; boxes.add(c);
    const room = H - full, onTop = () => goods.filter(x => !x.gone).at(-1), clearTop = () => isOut();
    const mess = (o, x, yy, z, noise, onpress) => { o.position.set(x, yy, z); g.add(o); const m = { o, live: true }; c.mess.push(m); liftable(o, { rim: H, noise, onpress, ready: clearTop, out: q => { m.live = false; toss(q, x < 0 ? -1 : 1); } }); };
    if (!opened) {
      const n = w > .3 ? 5 : 3, spot = i => [(hash(i, seed) - .5) * w * .56, (hash(i, seed + 2) - .5) * d * .56];
      if (fill === 'foam') { mess(foamPad(w * .92, min(.026, room * .7), d * .92), 0, H - max(.018, room * .45), 0, 'foam'); }
      else for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + seed, x = i === n - 1 ? 0 : cos(a) * w * .25, z = i === n - 1 ? 0 : sin(a) * d * .25, air = fill === 'air' && i % 5 !== 1; const o = air ? pillow(min(.19, w * .46), min(.13, d * .38)) : crumple(min(.085, w * .2, room * .6), 0xb58a5a, i + seed); o.rotation.y = (hash(i, seed) - .5) * 2.4; const yy = H - max(.03, room * .5) + (i === n - 1 ? .012 : 0); mess(o, x, yy, z, air ? 'plastic' : 'paper', air ? () => { fx.puff(); const s = o.scale; run(420, k => { const q = 1 - sin(k * PI) * .42; s.set(1 + (1 - q) * .22, q, 1 + (1 - q) * .22); }); } : undefined); }
    }
    for (const x of goods) x.part = liftable(x.g, { rim: H, noise: x.noise ?? 'card', ready: () => clearTop() && !(c === big && live) && onTop() === x && c.mess.every(m => !m.live), out: () => { x.gone = true; x.out(x); } });
    if (opened) { c.done = true; c.flaps.forEach((f, i) => { f.open = true; f.to = i < 2 ? 205 : 200; f.th = f.to - 1; }); }
    else { c.sealed = true; const down = min(.062, H * .4), long = w + down * 2, yT = y1 + t * .5, path = s => (s < down ? { p: V(-w / 2 - .0006, yT - down + s, 0), n: V(-1, 0, 0) } : s > long - down ? { p: V(w / 2 + .0006, yT - (s - long + down), 0), n: V(1, 0, 0) } : { p: V(-w / 2 + s - down, yT, 0), n: V(0, 1, 0) });
      tapeOn(g, { path, long, wide: min(.05, d * .16), axis: V(0, 0, 1), ink: tape, onoff: () => { c.sealed = false; c.flaps[0].loose(); setTimeout(() => { c.flaps[1].loose(); }, 90); c.flaps[2].to = c.flaps[3].to = 3; } }); }
    return c;
  }

  // ── 물건과 비닐 ─────────────────────────────────────
  function thing(item) {
    const p = product(item.id), g = new T.Group(), m = model(p.id, item.finish, product(item.head), item.size), body = new T.Group(); m.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } }); body.add(m); g.add(body);
    let b = new T.Box3().setFromObject(m), s = b.getSize(V(0, 0, 0)); if (p.kind === 'stick' && s.x > s.z) { m.rotation.y = PI / 2; b = new T.Box3().setFromObject(m); s = b.getSize(V(0, 0, 0)); } const c = b.getCenter(V(0, 0, 0)); m.position.sub(V(c.x, b.min.y, c.z)); g.userData.pass = false;
    return { item, p, g, body, w: s.x, h: s.y, d: s.z, r: hypot(s.x, s.z) / 2 / (p.kind === 'stick' ? 1 : 1.414) };
  }
  /** 비닐. 잡은 자리부터 늘어지며 따라오다가, 어느 만큼 당기면 벗겨진다. */
  function bagOn(t, brand, onoff) {
    const drum = isDrum(t.p) || t.p.kind === 'cowbell', R = t.r, n = 44, size = drum ? (R + t.h) * 2.15 : R * 2.22, geo = new T.PlaneGeometry(size, size, n, n), pos = geo.attributes.position, base = new Float32Array(pos.count * 3), seed = hash(R, t.h) * 9;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = -pos.getY(i), q = drum ? max(abs(x), abs(z)) * .55 + hypot(x, z) * .45 : hypot(x, z), a = Math.atan2(z, x), w = (soft(x * 38 + 50, z * 38 + 50, seed) - .5) * .011 + abs(soft(x * 80 + 90, z * 21 + 90, seed + 2) - .5) * .007; let X = x, Y, Z = z;
      if (drum) { const lip = R + .008; if (q <= lip) Y = t.h + .005 + w * .5; else { const over = q - lip, k = (lip + abs(w) * 1.4 + max(0, over - t.h) * .7) / hypot(x, z) * (hypot(x, z) / q > .94 ? 1 : 1); X = x * k * (hypot(x, z) / hypot(x, z)); Z = z * k; const r2 = hypot(X, Z), ring = lip + abs(sin(a * 13 + seed)) * .004 + max(0, over - t.h) * .7; X *= ring / r2; Z *= ring / r2; Y = max(.001, t.h + .004 - over) + abs(w) * .3; } }
      else { const k = clamp(q / R); Y = q < R ? .004 + (t.h - .002) * (1 - k ** 1.25) + .0035 + max(0, w) * .7 : max(.0012, .004 - (q - R) * .1) + max(0, w) * .8; }
      base.set([X, Y, Z], i * 3); pos.setXYZ(i, X, Y, Z); }
    geo.computeVertexNormals(); const map = image(size, size, bagInk(brand), 900), m = new T.MeshPhysicalMaterial({ map, transparent: true, roughness: drum ? .24 : .1, side: T.DoubleSide, depthWrite: false, envMap: scene.environment, envMapIntensity: drum ? .3 : .62 }); mats.set(m, m); const o = mesh(geo, m, false); o.renderOrder = 4; o.frustumCulled = false; const glint = drum ? .24 : 1.35, gl_ = shine(o, glint); t.g.add(o); t.bag = o;
    let cast, from, hold, d = V(0, 0, 0), off = false, last = 0;
    const bend = () => { const reach = size * .55; for (let i = 0; i < pos.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], q = hypot(x - hold.x, y - hold.y, z - hold.z) / reach, k = Math.exp(-q * q * 2.6 / (1 + d.length() * 5)); pos.setXYZ(i, x + d.x * k, max(.001, y + d.y * k), z + d.z * k); } pos.needsUpdate = true; geo.computeVertexNormals(); };
    const leave = v => { if (off) return; off = true; drop(p); if (held === p) held = null; fx.plastic(.8); const a = o.position.clone(); run(720, k => { o.position.set(a.x + v.x * k * .8, a.y + (v.y + .25) * k, a.z + v.z * k * .5); m.opacity = 1 - k; gl_.envMapIntensity = glint * .62 * (1 - k); }, away).then(() => o.removeFromParent()); onoff(); };
    const p = part(o, { grab(at) { cast = upright(at); from = at; hold = o.worldToLocal(at.clone()); }, move(q) { const w = cast(q); if (!w) return; d = w.sub(from); if (d.y < -.02) d.y = -.02; bend(); const l = d.length(); if (abs(l - last) > .006) { fx.plastic(clamp(abs(l - last) * 22, .15, .8)); last = l; } if (l > max(.13, R * .85)) leave(d.clone().normalize().multiplyScalar(.5)); }, drop() { if (off) return; const a = d.clone(); run(320, k => { d = a.clone().multiplyScalar(1 - k); bend(); }); }, auto() { hold = V(0, t.h, 0); const to = V(.05, max(.13, R * .85), .03); run(600, k => { if (off) return; d = to.clone().multiplyScalar(k); bend(); }).then(() => leave(V(.1, .5, 0))); } });
  }

  // ── 브랜드의 상자 ───────────────────────────────────
  /** 납작한 상자: 앞의 작은 날개를 내리고 안의 것을 끌어낸다 */
  function slip(k) {
    const { w, d, h: H, skin } = k, g = new T.Group(), t = .0016, body = new T.Group(), side = face(d, H, skin.side), edge = face(w, H, skin.edge), top = face(w, d, skin.top), dull = once(`dull:${skin.color}`, () => std(skin.color, .8)), pale = once('pale', () => std(0xcfcac0, .95)); g.add(body);
    const add = (o, x, y, z) => { o.position.set(x, y, z); body.add(o); }; add(slab(w, t, d, [dull, dull, top, pale, dull, dull]), 0, H - t / 2, 0); add(slab(w, t, d, [dull, dull, pale, dull, dull, dull]), 0, t / 2, 0); add(slab(t, H - t * 2, d, [side, pale, dull, dull, dull, dull]), w / 2 - t / 2, H / 2, 0); add(slab(t, H - t * 2, d, [pale, side, dull, dull, dull, dull]), -w / 2 + t / 2, H / 2, 0); add(slab(w, H, t, [dull, dull, dull, dull, pale, edge]), 0, H / 2, -d / 2 + t / 2);
    const x = thing(k.items[0]); x.g.position.set(0, t + .001, 0); g.add(x.g);
    const pv = new T.Group(); pv.position.set(0, t, d / 2); const lid = slab(w - t * 2, H - t * 2, t, [dull, dull, dull, dull, edge, pale]); lid.position.y = H / 2 - t; const tongue = slab(w - .012, t, .018, dull); tongue.position.set(0, H - t * 3, -.009); const notch = mesh(new T.CircleGeometry(min(.012, H * .42), 20, PI, PI), pale, false); notch.position.set(0, H - t * 2.2, t * .6); const grip = mesh(new T.BoxGeometry(w, .05, .03), once('ghost', () => new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), false); grip.position.set(0, .018, .012); pv.add(lid, tongue, notch, grip); body.add(pv);
    return { ...k, g, h: H, begin() {
      const f = flapOn(pv, { turn: a => { pv.rotation.x = a; }, out: 92, idle: 8, onopen: () => { drop(f.part); slide(); } }); f.loose(); now = () => label.box(k.brand); say();
      function slide() { let from, start, last = 0; const need = d * .62, by = flat(H / 2), ghost = mesh(new T.BoxGeometry(w * .96, H * 1.6, d), mats.get('ghost'), false); ghost.position.set(0, H / 2, .06); g.add(ghost); run(420, q => { x.g.position.z = .034 * q; }, away); // 끝이 조금 미끄러져 나와 보인다
        const p = part(ghost, { grab(at) { from = by_(at); start = x.g.position.z; }, move(q) { const s = by(q); if (!s) return; const z = clamp(start + g.worldToLocal(s).z - from, 0, d * 1.02); if (abs(z - last) > .003) { fx.card(clamp(abs(z - last) * 16, .1, .6)); last = z; } x.g.position.z = z; ghost.position.z = z; }, drop() { if (x.g.position.z > need) out(); }, auto() { const a = x.g.position.z; fx.card(.5); run(800, q => { x.g.position.z = a + (d - a) * q; }).then(out); } });
        const by_ = at => { const s = by(new T.Vector3().copy(at).project(camera)); return g.worldToLocal(s ?? at).z; };
        const out = () => { drop(p); if (held === p) held = null; ghost.removeFromParent(); world.attach(x.g); fx.thud(.2); glide(body, [body.position.x, body.position.y, body.position.z - 1.1], 900).then(() => body.removeFromParent()); show(x, () => true); }; }
    } };
  }
  /** 심벌 상자: 앞의 봉인을 뜯고 뚜껑을 젖히면 흰 폼 시트, 그 밑에 비닐에 싸인 심벌 */
  function lidBox(k) {
    const { w, d, h: H, skin } = k, g = new T.Group(), t = .003, side = face(d, H, skin.side), edge = face(w, H, skin.edge), top = face(w, d, skin.top), dull = once(`dull:${skin.color}`, () => std(skin.color, .7)), inn = once('lid-in', () => std(0xffffff, .92, { map: image(.4, .4, skin.inner, 512) }));
    const add = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; }; add(slab(w, t, d, [dull, dull, inn, dull, dull, dull]), 0, t / 2, 0); add(slab(t, H - t, d, [side, inn, dull, dull, dull, dull]), w / 2 - t / 2, H / 2, 0); add(slab(t, H - t, d, [inn, side, dull, dull, dull, dull]), -w / 2 + t / 2, H / 2, 0); add(slab(w - t * 2, H - t, t, [dull, dull, dull, dull, edge, inn]), 0, H / 2, d / 2 - t / 2); add(slab(w - t * 2, H - t, t, [dull, dull, dull, dull, inn, edge]), 0, H / 2, -d / 2 + t / 2);
    const pv = new T.Group(); pv.position.set(0, H, -d / 2); g.add(pv); add(slab(w, t, d + .004, [dull, dull, top, inn, dull, dull]), 0, t / 2, d / 2, pv); add(slab(w - .012, .03, t, [dull, dull, dull, dull, dull, inn]), 0, -.014, d - .005, pv);
    const pack = foamPad(w * .95, .004, d * .95); add(pack, 0, t + .003, 0); const list = k.items.map(thing); let y = t + .007; const gone = new Set(k.out ?? []);
    list.reverse().forEach(x => { x.g.position.set(0, y, 0); g.add(x.g); y += .011; }); list.reverse(); // 큰 것이 아래
    const sheet_ = foamPad(w * .94, .004, d * .94); add(sheet_, 0, min(H - .005, y - .011 + list[0].h + .013), 0); const blank = once('card', () => std(0xeceae4, .7)), card = mesh(new T.BoxGeometry(.13, .0012, .18), [blank, blank, face(.13, .18, cardInk(k.brand)), blank, blank, blank], false); card.position.set(w * .13, .004, d * .08); card.rotation.y = .3; sheet_.add(card);
    boxes.add({ peep() { const open = !f.flap || f.flap.th > 7; for (const x of list) if (x.g.parent === g) x.g.visible = open && !sealed; sheet_.visible = open && !sealed; } });
    let sealed = true; const f = {}; k.left = list.length;
    const ready = () => f.flap?.open;
    return { ...k, g, h: H, get left() { return k.left; }, begin() {
      now = () => label.box(k.brand); say(); const long = .1, path = s => (s < .045 ? { p: V(0, H + t + .0004, d / 2 + .004 - .045 + s), n: V(0, 1, 0) } : { p: V(0, H + t - (s - .045), d / 2 + .0046), n: V(0, 0, 1) });
      f.flap = flapOn(pv, { turn: a => { pv.rotation.x = -a; }, out: 118, idle: 5, ready: () => !sealed, onopen: () => { drop(f.flap.part); look([0, H, 0], w * .78, { el: 1.02, az: -.12 }); } });
      let clear = false; const rise = x => ({ rim: H + .05, noise: 'plastic', ready: () => ready() && clear && list.find(q => !q.gone) === x, out: () => { x.gone = true; k.left--; world.attach(x.g); step2(x); } });
      list.forEach(x => { bagOn(x, k.brand, () => {}); tuck(x, k); drop(x.bag.userData.part); x.bagPart = x.bag.userData.part; delete x.bag.userData.part; liftable(x.g, rise(x)); });
      liftable(sheet_, { rim: H + .04, noise: 'foam', ready, out: o => { clear = true; toss(o, 1); } });
      tapeOn(g, { path, long, wide: .045, axis: V(1, 0, 0), ink: tapeInk(''), onoff: () => { sealed = false; f.flap.loose(); } });
      function step2(x) { const last = !k.left; glide(g, last ? [0, 0, -1.5] : [0, 0, -(w + .34)], 900).then(() => { if (last) g.removeFromParent(); }); unwrap(x, () => { if (last) return true; glide(g, [0, 0, 0], 900); look([0, H, 0], w * .78, { el: 1.02, az: -.12 }); now = () => label.box(k.brand); say(); return false; }); }
    } };
  }
  /** 상자 안의 비닐은 벽에 눌려 있다 */
  function tuck(x, k) { const g = x.bag.geometry; g.computeBoundingBox(); const s = min(1, (min(k.w, k.d) - .012) / 2 / g.boundingBox.max.x); x.bag.scale.set(s, 1, s); }
  /** 북 상자: 갈색 상자를 한 번 더 뜯는다 */
  function drumBox(k) {
    const x = thing(k.items[0]), foot = foamPad(k.w * .9, .02, k.d * .9), low = new T.Group(); low.add(foot); foot.position.y = .01; x.g.position.y = .02; low.add(x.g); bagOn(x, null, () => {}); tuck(x, k); drop(x.bag.userData.part); x.bagPart = x.bag.userData.part; delete x.bag.userData.part;
    const c = carton({ w: k.w, d: k.d, h: k.h, skin: k.skin, tape: tapeInk(''), fill: k.fill, seed: 4, onopen: () => look([0, k.h * .8, 0], k.w * .86, { el: .98, az: -.16 }), goods: [{ g: low, h: x.h + .02, noise: 'plastic', out: () => { world.attach(x.g); low.removeFromParent(); glide(c.g, [0, 0, -1.6], 900).then(() => c.g.removeFromParent()); unwrap(x, () => true); } }] });
    const mine = parts.filter(p => !quiet.has(p)); for (const p of mine) { quiet.add(p); } parts = parts.filter(p => !mine.includes(p)); // 꺼내기 전에는 만질 수 없다
    return { ...k, g: c.g, h: k.h + .008, begin() { parts.push(...mine); now = () => label.box(k.brand); say(); } };
  }
  const quiet = new Set();

  // ── 차례 ────────────────────────────────────────────
  const shown = []; let nextUp = null;
  const spot = x => (x.p.kind === 'stick' ? .26 : max(x.r * 1.18, x.h * .9, .11));
  /** 비닐에 싸인 채 탁자에 놓인다 */
  function unwrap(x, after) { const slim = x.bag.scale.x; run(500, q => { const s = slim + (1 - slim) * q; x.bag.scale.set(s, 1, s); }); glide(x.g, [0, .002, 0], 760, { lift: .06 }).then(() => fx.thud(.25)); look([0, x.h * .45, 0], spot(x), { el: .66, az: -.3 }); parts.push(x.bagPart); x.bag.userData.part = x.bagPart; now = () => label.bag; say(); watch.set(x.bagPart, () => show(x, after)); }
  const watch = new Map();
  /** 드디어 보인다 */
  function show(x, after) {
    now = () => `${x.p.brand} ${x.p.name}`; say(); glide(x.g, [0, .002, 0], 800); look([0, x.h * .45, 0], spot(x), { el: x.p.kind === 'head' ? .95 : isDrum(x.p) ? .42 : .74, az: -.36, ms: 1200 }); const from = scene.environmentIntensity; run(1100, k => { scene.environmentIntensity = from + (.86 - from) * k; });
    const p = part(x.g, { tap() { on.hit(x.item); const y = x.body.position.y; run(260, k => { x.body.rotation.x = sin(k * PI * 3) * (1 - k) * (isDrum(x.p) ? .004 : .03); x.body.position.y = y; }); } }); shown.push(x); on.out(x.item);
    nextUp = () => { nextUp = null; drop(p); on.shown(null); const dim_ = scene.environmentIntensity; run(500, k => { scene.environmentIntensity = dim_ + (.62 - dim_) * k; }); const n = shown.length, side = n % 2 ? 1 : -1; const done = after(); if (left.length || !done) { glide(x.g, [side * 1.5, .002, -.5], 800).then(() => { x.g.visible = false; }); if (done) nextPack(); } else finale(); };
    run(900, () => {}).then(() => on.shown(x.item, !left.length && k_last()));
  }
  const k_last = () => live && live.left ? false : true;
  let live = null, big = null;
  // 택배 상자 하나에 모두 담는다. 작은 것이 위에 온다
  const packs = packsOf(items), pad = .045, W = max(.24, ...packs.map(p => p.w)) + pad, D = max(.2, ...packs.map(p => p.d)) + pad, tall = max(...packs.map(p => p.h), min(.85, packs.reduce((n, p) => n + p.h + .002, 0))), H = tall + .1, left = [];
  const built = packs.map(p => ({ slip, lid: lidBox, carton: drumBox })[p.type](p));
  let sum = 0; const inside = []; for (const b of built) { if (inside.length && sum + b.h > tall + .01) { b.g.visible = false; b.wait = true; } else sum += b.h; inside.unshift(b); } // 다 들어가지 않으면 큰 것은 밑에 가려 두었다가 자리가 나면 보인다
  left.push(...built);
  big = carton({ w: W, d: D, h: H, skin: { ...parcel, flap: null }, tape: tapeInk('오무엘'), fill: 'air', opened: cut, seed: 2, sticker: (g, w, h2) => waybillInk(g, w, h2, label.bill), goods: inside.map(b => ({ g: b.g, get hid() { return b.wait; }, h: b.g.visible ? b.h + .002 : 0, out: () => take(b) })), onopen: () => { on.cut(); peek(); } }); world.add(big.g);
  const peek = () => look([0, H * .82, 0], max(W, D) * .86, { el: 1.02, az: -.14 });
  function take(b) { left.splice(left.indexOf(b), 1); live = b; world.attach(b.g); b.g.rotation.set(0, 0, 0); glide(b.g, [0, 0, 0], 950, { lift: .1 }).then(() => { fx.thud(.4); b.begin(); }); glide(big.g, [0, 0, -(D + 1.1)], 950); look([0, b.h * .5, 0], max(b.w, b.d, b.h) * .78, { el: .72, az: -.3 }); const next = inside.filter(x => left.includes(x)).at(-1); if (next) { next.wait = false; next.g.visible = true; } }
  function nextPack() { live = null; glide(big.g, [0, 0, 0], 900); peek(); now = () => label.open; say(); }
  /** 다 꺼낸 것을 한자리에 모아 놓는다 */
  function finale() {
    big.g.visible = false; const have = all.map(i => shown.find(x => x.item.at === i.at) ?? thing(i)).sort((a, b) => b.h - a.h || b.r - a.r); now = () => label.done; say(); if (have.length === 1) { on.all(); return; }
    let x = 0, z = 0, row = 0, wide = 0; const n = have.length > 4 ? 3 : 2, at = []; for (let i = 0; i < have.length; i += n) { const line = have.slice(i, i + n), sumW = line.reduce((s, q) => s + q.r * 2 + .04, 0), deep = max(...line.map(q => q.r)); if (i) z += deep; let px = -sumW / 2; for (const q of line) { at.push([q, px + q.r + .02, z]); px += q.r * 2 + .04; } z += deep + .04; wide = max(wide, sumW); }
    const mid = (z - .04) / 2 - have[0].r / 2; at.forEach(([q, px, pz], i) => { q.g.visible = true; world.add(q.g); if (q.bag) q.bag.removeFromParent(); q.g.rotation.set(0, 0, 0); q.g.position.set(px * 1.4, .4 + i * .05, pz - mid - .7); setTimeout(() => glide(q.g, [px, .002, pz - mid], 900).then(() => fx.thud(.25)), 120 * i); part(q.g, { tap() { on.hit(q.item); } }); });
    look([0, .05, 0], max(wide, z) * .56, { el: .74, az: -.22, ms: 1300 }).then(on.all);
  }

  // 비닐이 벗겨지면 다음으로
  function heed() { for (const [p, f] of watch) if (!parts.includes(p)) { watch.delete(p); f(); } }

  // ── 그리기 ──────────────────────────────────────────
  function draw() { if (!asked && !gone && holds(api)) { asked = true; requestAnimationFrame(frame); } }
  function place() {
    const w = box.clientWidth, hh = box.clientHeight; camera.aspect = w / hh; camera.updateProjectionMatrix(); const dist = eye.r / sin(15 * DEG) / min(1, camera.aspect * 1.04); camera.position.set(sin(eye.az) * cos(eye.el), sin(eye.el), cos(eye.az) * cos(eye.el)).multiplyScalar(dist).add(eye.at); camera.lookAt(eye.at); camera.updateMatrixWorld(true); lamp.target.position.copy(eye.at).setY(0); lamp.target.updateMatrixWorld();
  }
  function frame(t) {
    asked = false; if (gone || !holds(api) || !box.isConnected || !box.clientWidth) return; const dt = min(.033, (t - before) / 1000 || .016); before = t; let busy = Boolean(held || orbit);
    for (const w of [...tweens]) { w.t = min(1, w.t + dt * 1000 / w.ms); w.f(w.by(w.t)); if (w.t >= 1) { tweens.delete(w); w.ok(); } busy = true; }
    for (let i = 0; i < 2; i++) for (const s of springs) if (s.step(dt / 2)) busy = true;
    for (const c of boxes) c.peep(); heed(); place(); gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(box.clientWidth, box.clientHeight, false); gl.shadowMap.needsUpdate = true; gl.render(scene, camera); if (busy || tweens.size) draw();
  }
  const api = { draw, step, next: () => { nextUp?.(); draw(); }, paint() { if (box.clientWidth) { place(); gl.shadowMap.needsUpdate = true; gl.render(scene, camera); } }, free() { gone = true; fx.stop(); world.traverse(o => { if (o.isMesh && mats.has(o.material)) o.geometry.dispose(); }); for (const m of mats.values()) { m.map?.dispose(); m.dispose?.(); } }, get state() { return { parts: parts.length, busy: tweens.size, eye, now: now(), big, live, camera, world, parts_: parts }; } };
  takeOver(api); box.append(gl.domElement); gl.domElement.style.opacity = 0; now = () => (cut ? label.open : label.name); say();
  eye.at.set(0, H * .46, 0); eye.r = hypot(max(W, D) * .7, H * .6); if (cut) { eye.at.set(0, H * .82, 0); eye.r = max(W, D) * .86; eye.el = 1.02; eye.az = -.14; }
  place(); gl.compileAsync(scene, camera).catch(() => {}).then(() => { if (holds(api)) { gl.domElement.style.opacity = 1; draw(); } });
  new ResizeObserver((_, me) => { if (gone) me.disconnect(); else draw(); }).observe(box);
  return api;
}

/** 화면. 할 수 있는 일을 글로 적지 않고, 다 꺼낸 물건의 이름만 보인다. */
export function unboxPage(app, order, hear) {
  const { state } = app, all = order.items.map((i, at) => ({ ...i, at })).filter(i => product(i.id)), items = all.filter(i => !order.out?.includes(i.at));
  const box = h('div', { class: 'gl unbox-gl', 'data-instant': true, role: 'img' }), plate = h('div', { class: 'unbox-plate', 'aria-live': 'polite', hidden: true }), el = h('div', { class: 'page unbox' }, box, h('button', { class: 'iconbtn unbox-back', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back')), plate);
  let got = null, stage = null;
  const finish = () => { got ??= S.openParcel(state, order.id); app.save(); }, leave = () => { finish(); if (got?.length === 1) app.go('drums', { name: 'gear', id: got[0].uid }); else app.go('drums'); };
  const show = (kids, live = true) => { plate.hidden = false; plate.replaceChildren(...kids); if (live && !calm()) plate.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' }); };
  const home = () => h('button', { class: 'btn', onclick: leave }, '내 드럼에서 보기');
  const skip = h('button', { class: 'unbox-step', onclick: () => stage.step() }, '다음'); el.append(skip); // 자판과 화면 읽기로 여는 사람을 위한 단추. 초점이 왔을 때만 보인다
  if (!items.length) { finish(); setTimeout(() => app.go('omuel', { name: 'order', id: order.id })); return el; }
  setTimeout(() => {
    if (!el.isConnected) return;
    try { stage = table(box, { items, all, cut: Boolean(order.cut),
      label: { name: '테이프가 붙은 택배 상자', open: '열린 택배 상자', bag: '비닐에 싸인 악기', done: '꺼낸 악기들', box: brand => `${brand} 상자`, bill: { number: waybill(order), name: `${(state.settings.name || '내').slice(0, 8)} 연습실`, request: order.request ?? '' } },
      on: { hit: i => hear(product(i.id), i.head), cut() { order.cut = true; app.save(); }, out(i) { (order.out ??= []).push(i.at); if (all.every(x => order.out.includes(x.at))) finish(); app.save(); },
        shown(i, last) { if (!i) { plate.hidden = true; return; } const p = product(i.id); show([h('p', {}, h('small', {}, p.brand), h('b', {}, p.name), h('span', {}, i.size ? `${i.size}″` : p.size ?? '')), last && all.length === 1 ? home() : h('button', { class: 'iconbtn', 'aria-label': '다음', onclick: () => stage.next() }, icon('next', 26))]); },
        all() { finish(); show([home()]); } } }); } catch (e) { console.error(e); } // 그리지 못해도 물건은 받는다
    if (!stage) { finish(); box.replaceWith(h('div', { class: 'unbox-flat' }, all.map(i => h('img', { src: shopPhoto(product(i.id), i.finish), alt: product(i.id).name })))); show([home()]); }
  }, 30);
  return el;
}
