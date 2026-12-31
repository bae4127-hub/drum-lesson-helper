// 메트로놈이 박마다 치는 악기. 센 박일수록 깊이 눌렸다가 튀어 오르고 빛이 번진다. 움직이는 동안에만 그린다.
import { h, calm } from './dom.js';
import { renderer, takeOver, holds, light } from './stage.js';
import { T, Kit, model, foresee, mat, sizeOf } from '../models.js';
import { product, isDrum, shopPhoto } from '../gear.js';
import * as S from '../store.js';

const DEG = Math.PI / 180, FOV = 24, { sin, cos, tan, atan2, max, min, abs, exp, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const FORCE = [0, .24, .5, 1], LAST = 520; // LAST: 한 번 친 움직임이 다 잦아드는 때(ms)
const whoIs = (state, g) => [g.uid, g.id, g.finish, S.headOf(state, g)?.id, S.headOf(state, g, 'bottom')?.id].join('|'), shapeOf = (state, g) => [whoIs(state, g), S.wornLook(state, g), S.wornLook(state, g, 'bottom')].join('|');
const pause = ms => new Promise(ok => setTimeout(ok, ms));
const known = new Set(); // 한 번 만든 악기는 바로 나온다

const spots = {};
/** 가운데에서 번지는 둥근 그림. stops는 [자리, 진하기] */
function spot(name, color, inner, stops) {
  if (spots[name]) return spots[name];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, inner, 64, 64, 64);
  for (const [at, a] of stops) r.addColorStop(at, `rgb(${color} / ${a})`);
  x.fillStyle = r; x.fillRect(0, 0, 128, 128);
  return (spots[name] = new T.CanvasTexture(c));
}
const shade = () => spot('shade', '0 0 0', 34, [[0, .42], [.6, .16], [1, 0]]); // 북 아래의 옅은 그림자
const wave = () => spot('wave', '255 255 255', 0, [[0, 0], [.6, .05], [.86, .55], [.94, 1], [1, 0]]); // 헤드에 번지는 고리

/** onbusy(초): 악기를 만드느라 화면이 잠깐 멈추기 전에 부른다. */
export function struckStage({ onbusy } = {}) {
  const img = h('img', { alt: '' }), box = h('div', { class: 'metro-struck', 'data-flat': '' }, img), gl = renderer();
  /** 3D를 만드는 동안이거나 3D가 안 될 때는 상품 사진을 친다. */
  const flat = on => box.toggleAttribute('data-flat', on), photo = g => { const p = product(g.id); box.dataset.kind = p.kind; img.hidden = Boolean(p.made || g.plain); if (!img.hidden) img.src = shopPhoto(p, g.finish); };
  const nudge = force => { if (!calm()) img.animate([{ transform: `translateY(${force * 14}px)` }, { transform: `translateY(${force * -4}px)`, offset: .45 }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); };
  if (!gl) return { el: box, revive() {}, brace() {}, show: (state, g) => photo(g), hit: level => nudge(FORCE[level]) };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .05, 20), key = new T.DirectionalLight(0xfff2e2, 1.1);
  key.position.set(-1, 2, 1.4); scene.add(key);
  let still = null, swing = null, worn = false, glow = null, ring = null, points = [], drum = false, view = [0, 0]; // still은 받침, swing은 움직이는 악기
  let shown = '', who = '', ready = false, asked = false, size = '', force = 0, side = 1, at = -1e4;

  const shine = (geo, map) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: getComputedStyle(box).getPropertyValue('--beat').trim() || '#ffe0b0', ...(map && { map }), transparent: true, opacity: 0, depthWrite: false })); swing.add(m); return m; };
  const shape = (state, g) => model(g.id, g.finish, S.headOf(state, g), null, S.wornLook(state, g), S.headOf(state, g, 'bottom'), S.wornLook(state, g, 'bottom')), foretell = (state, g, wear = S.wornLook(state, g)) => foresee(g.id, S.headOf(state, g), wear);
  function build(state, g, m = shape(state, g)) {
    const p = product(g.id);
    worn = S.wornLook(state, g) > 0; if (still) { scene.remove(still, swing); clear(); }
    m.traverse(o => { if (o.material?.map && o.material.transparent && p.kind === 'cowbell') o.visible = !g.plain; }); // 준비된 카우벨에는 상표가 없다
    still = new T.Group(); swing = new T.Group(); glow = ring = null; drum = isDrum(p); swing.add(m);
    if (drum) {
      const { r, d } = sizeOf(p), low = new T.Mesh(new T.CircleGeometry(r * 1.24, 40), new T.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false }));
      low.rotation.x = -PI / 2; low.position.y = -d - .016; still.add(low);
      glow = shine(new T.CircleGeometry(r * .965, 64)); ring = shine(new T.CircleGeometry(r * .965, 64), wave());
      glow.position.y = .006; ring.position.y = .007; for (const x of [glow, ring]) x.rotation.x = -PI / 2;
      points = [.02, -d - .03].flatMap(y => Array.from({ length: 16 }, (_, i) => V(cos(i * PI / 8) * (r + .016), y, sin(i * PI / 8) * (r + .016))));
      view = [-24, 33];
    } else { // 카우벨은 뒤쪽의 나사로 봉에 매달려 있다
      const b = new T.Box3().setFromObject(m), { min: a, max: z } = b, hold = V(0, a.y + .008, a.z * .72), k = new Kit();
      k.tube([0, hold.y - .004, hold.z], [0, hold.y - .5, hold.z], .0048, mat('dark')); k.tube([0, hold.y - .016, hold.z], [0, hold.y + .002, hold.z], .009, mat('dark'));
      still.add(k.build()); swing.position.copy(hold); m.position.sub(hold);
      glow = shine(new T.TubeGeometry(new T.CatmullRomCurve3(lip(m, z.z), true), 96, .0011, 6, true)); glow.position.copy(m.position);
      points = [a.x, z.x].flatMap(x => [a.y - .012, z.y].flatMap(y => [a.z, z.z].map(q => V(x, y, q)))); view = [-42, 28];
    }
    scene.add(still, swing); size = '';
  }
  /** 카우벨 입의 테두리. 치면 여기가 빛난다. */
  function lip(m, front) {
    const all = []; m.traverse(o => { const p = o.geometry?.attributes.position; for (let i = 0; i < (p?.count ?? 0); i++) if (p.getZ(i) > front - .0016) all.push(V(p.getX(i), p.getY(i), front)); });
    const mid = all.reduce((s, v) => s.add(v), V(0, 0, 0)).multiplyScalar(1 / all.length), out = [];
    for (const v of all) { const i = Math.floor((atan2(v.y - mid.y, v.x - mid.x) / PI + 1) * 20) % 40; if (!out[i] || v.distanceTo(mid) > out[i].distanceTo(mid)) out[i] = v; }
    return out.filter(Boolean);
  }
  function clear() { still?.traverse(o => o.geometry?.dispose()); for (const x of [glow, ring]) x?.geometry.dispose(); }
  /** 악기가 꽉 차게 들어오는 거리 */
  function fit() {
    const [az, el] = view.map(v => v * DEG), w = V(sin(az) * cos(el), sin(el), cos(az) * cos(el)), u = V(cos(az), 0, -sin(az)), up = w.clone().cross(u);
    const lo = [9, 9], hi = [-9, -9];
    for (const q of points) [q.dot(u), q.dot(up)].forEach((v, i) => { lo[i] = min(lo[i], v); hi[i] = max(hi[i], v); });
    const t = u.clone().multiplyScalar((lo[0] + hi[0]) / 2).addScaledVector(up, (lo[1] + hi[1]) / 2), ty = tan(FOV * DEG / 2), tx = ty * camera.aspect;
    const far = points.reduce((n, q) => { const s = q.clone().sub(t); return max(n, s.dot(w) + abs(s.dot(u)) / tx, s.dot(w) + abs(s.dot(up)) / ty); }, .1) * 1.09;
    camera.position.copy(t).addScaledVector(w, far); camera.lookAt(t);
  }
  function put(now) {
    const w = box.clientWidth, hh = box.clientHeight, gone = gl.getContext().isContextLost(); // 아이폰은 화면을 잠그거나 기억이 모자라면 3D를 거둬 간다
    flat(gone);
    if (!w || !hh || gone) return false;
    if (size !== `${w}x${hh}`) { size = `${w}x${hh}`; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); fit(); }
    // 친 순간 가장 깊이 눌려 있고, 거기서 튀어 올랐다가 제자리로 온다
    const t = (now - at) / 1000, on = t * 1000 < LAST, f = on ? force : 0, sway = calm() ? 0 : f * exp(-t * 13) * cos(t * 36);
    if (drum) {
      swing.position.y = -.019 * sway; swing.rotation.set(.045 * sway, 0, .012 * sway * side);
      const far = calm() ? 1 : 1 - exp(-t * 15); ring.scale.setScalar(.3 + .7 * far); ring.material.opacity = f * f * exp(-t * 7);
      glow.material.opacity = .72 * f * exp(-t * 10);
    } else { swing.rotation.set(.15 * sway, 0, .03 * sway * side); glow.material.opacity = min(1, 1.5 * f * exp(-t * 7)); }
    scene.environmentIntensity = .72 + .4 * f * exp(-t * 12);
    gl.render(scene, camera);
    return on;
  }
  function paint(now = performance.now()) { try { return put(now); } catch (err) { console.error(err); ready = false; shown = ''; flat(true); return false; } } // 다음에 다시 만들어 본다
  function frame(now) { asked = false; if (ready && holds(api) && box.isConnected && paint(now)) draw(); }
  function draw() { if (ready && !asked) { asked = true; requestAnimationFrame(frame); } }

  const api = {
    el: box, draw, get held() { return holds(api); }, paint() { if (ready) paint(); },
    free() { ready = false; clear(); key.dispose(); },
    /** 화면을 다시 그릴 때 사진으로 바뀐 판을 되돌려 놓는다. */
    revive() { box.querySelectorAll('canvas').forEach(c => { if (c !== gl.domElement) c.remove(); }); box.append(gl.domElement); size = ''; draw(); },
    async show(state, g) {
      const want = shapeOf(state, g), mine = () => shown === want && holds(api);
      if (shown === want) return;
      if (ready && who === whoIs(state, g)) { // 같은 악기가 조금 더 닳았을 뿐이다. 보던 것을 그대로 두고 바꿔 놓는다
        const fresh = !worn; shown = want; await foretell(state, g); if (!mine() || !ready) return;
        onbusy?.(2); await pause(0); // 처음 닳은 겉면은 셰이더가 새것이라, 다 준비된 다음에 바꿔 놓는다
        if (mine() && ready) try { const m = shape(state, g); if (fresh) await gl.compileAsync(m, camera, scene); if (!mine()) return; build(state, g, m); draw(); } catch (err) { console.error(err); shown = ''; }
        return;
      }
      who = whoIs(state, g); shown = want; ready = false; at = -1e4; photo(g); flat(true);
      try { // 한꺼번에 하면 화면도 소리도 끊긴다. 나눠서 하고, 그때마다 울릴 소리부터 예약해 둔다
        for (const step of [() => light(scene, 'shop'), () => foretell(state, g), () => build(state, g), () => gl.compileAsync(scene, camera), () => { ready = true; paint(); }]) {
          await pause(known.has(want) ? 0 : 30);
          if (!mine()) return;
          if (!known.has(want)) onbusy?.(2);
          await step();
        }
        if (mine()) { known.add(want); draw(); }
      } catch (err) { console.error(err); if (shown === want) shown = ''; }
    },
    /** 곧 찢어지거나 깨질 악기의 끝난 모습을 화면 뒤에서 미리 셈해 둔다. 그 박에 화면이 멈추지 않는다 */
    brace(state, g) { const end = S.nearEnd(state, g); if (end) foretell(state, g, end); },
    /** 치는 순간의 그림을 바로 그린다. late(초): 그 박이 울리고 지난 시간 */
    hit(level, late = 0) {
      if (!level || !holds(api)) return;
      force = FORCE[level]; side = -side; at = performance.now() - late * 1000;
      if (ready) { paint(); draw(); } if (box.hasAttribute('data-flat')) nudge(force);
    },
  };
  takeOver(api); box.append(gl.domElement);
  new ResizeObserver((_, me) => { if (!holds(api)) return me.disconnect(); draw(); }).observe(box);
  return api;
}
