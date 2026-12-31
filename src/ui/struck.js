// 메트로놈이 박마다 치는 내 악기. 친 만큼 움찔하고 곧 제자리로 돌아온다. 움직이는 동안에만 그린다.
import { h, calm } from './dom.js';
import { renderer, takeOver, holds, light } from './stage.js';
import { T, Kit, model, mat, sizeOf } from '../models.js';
import { product, isDrum, shopPhoto } from '../gear.js';
import * as S from '../store.js';

const DEG = Math.PI / 180, FOV = 24, { sin, cos, tan, max, min, abs, exp, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const FORCE = [0, .3, .6, 1], LAST = 420; // LAST: 한 번 친 움직임이 다 잦아드는 때(ms)
const shapeOf = (state, g) => [g.id, g.finish, S.headOf(state, g)?.id, S.wornLook(state, g)].join('|');
const known = new Set(); // 한 번 만든 악기는 바로 나온다

let blob = null;
function shade() { // 북 아래의 옅은 그림자
  if (blob) return blob;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 34, 64, 64, 64);
  r.addColorStop(0, 'rgb(0 0 0 / .42)'); r.addColorStop(.6, 'rgb(0 0 0 / .16)'); r.addColorStop(1, 'rgb(0 0 0 / 0)');
  x.fillStyle = r; x.fillRect(0, 0, 128, 128);
  return (blob = new T.CanvasTexture(c));
}

/** onbusy(초): 악기를 만드느라 화면이 잠깐 멈추기 전에 부른다. */
export function struckStage({ onbusy } = {}) {
  const box = h('div', { class: 'metro-struck' }), gl = renderer();
  let shown = '';
  if (!gl) { // 3D가 안 되는 기기에서는 그림이 움찔한다
    const img = h('img', { alt: '' }); box.append(img);
    return { el: box, revive() {}, show(state, g) { img.src = shopPhoto(product(g.id), g.finish); },
      hit: level => { if (!calm()) img.animate([{ transform: `translateY(${FORCE[level] * 9}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); } };
  }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .05, 20), key = new T.DirectionalLight(0xfff2e2, 1.1);
  key.position.set(-1, 2, 1.4); scene.add(key);
  let still = null, swing = null, glow = null, points = [], drum = false, view = [0, 0]; // still은 받침, swing은 움직이는 악기
  let ready = false, asked = false, size = '', force = 0, side = 1, at = -1e4;

  function build(state, g) {
    const p = product(g.id), m = model(p.id, g.finish, S.headOf(state, g), null, S.wornLook(state, g));
    if (still) { scene.remove(still, swing); still.traverse(o => o.geometry?.dispose()); glow?.geometry.dispose(); }
    still = new T.Group(); swing = new T.Group(); glow = null; drum = isDrum(p);
    if (drum) {
      const { r, d } = sizeOf(p), low = new T.Mesh(new T.CircleGeometry(r * 1.24, 40), new T.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false }));
      low.rotation.x = -PI / 2; low.position.y = -d - .016; still.add(low);
      glow = new T.Mesh(new T.CircleGeometry(r * .965, 64), new T.MeshBasicMaterial({ color: getComputedStyle(box).getPropertyValue('--beat').trim() || '#ffe0b0', transparent: true, opacity: 0, depthWrite: false }));
      glow.rotation.x = -PI / 2; glow.position.y = .006; swing.add(m, glow);
      points = [.02, -d - .03].flatMap(y => Array.from({ length: 16 }, (_, i) => V(cos(i * PI / 8) * (r + .016), y, sin(i * PI / 8) * (r + .016))));
      view = [-24, 33];
    } else { // 카우벨은 뒤쪽의 나사로 봉에 매달려 있다
      const b = new T.Box3().setFromObject(m), { min: a, max: z } = b, hold = V(0, a.y + .008, a.z * .72), k = new Kit();
      k.tube([0, hold.y - .004, hold.z], [0, hold.y - .5, hold.z], .0048, mat('dark')); k.tube([0, hold.y - .016, hold.z], [0, hold.y + .002, hold.z], .009, mat('dark'));
      still.add(k.build()); swing.position.copy(hold); m.position.sub(hold); swing.add(m);
      points = [a.x, z.x].flatMap(x => [a.y - .012, z.y].flatMap(y => [a.z, z.z].map(q => V(x, y, q)))); view = [-42, 28];
    }
    scene.add(still, swing); size = ''; at = -1e4;
  }
  /** 악기가 꽉 차게 들어오는 거리 */
  function fit() {
    const [az, el] = view.map(v => v * DEG), w = V(sin(az) * cos(el), sin(el), cos(az) * cos(el)), u = V(cos(az), 0, -sin(az)), up = w.clone().cross(u);
    const lo = [9, 9], hi = [-9, -9];
    for (const q of points) [q.dot(u), q.dot(up)].forEach((v, i) => { lo[i] = min(lo[i], v); hi[i] = max(hi[i], v); });
    const t = u.clone().multiplyScalar((lo[0] + hi[0]) / 2).addScaledVector(up, (lo[1] + hi[1]) / 2), ty = tan(FOV * DEG / 2), tx = ty * camera.aspect;
    const far = points.reduce((n, q) => { const s = q.clone().sub(t); return max(n, s.dot(w) + abs(s.dot(u)) / tx, s.dot(w) + abs(s.dot(up)) / ty); }, .1) * 1.07;
    camera.position.copy(t).addScaledVector(w, far); camera.lookAt(t);
  }
  function paint(now = performance.now()) {
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w || !hh) return false;
    if (size !== `${w}x${hh}`) { size = `${w}x${hh}`; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); fit(); }
    // 친 순간 가장 멀리 가 있고, 거기서부터 흔들리며 돌아온다
    const t = (now - at) / 1000, on = t * 1000 < LAST, f = on ? force : 0, sway = calm() ? 0 : f * exp(-t * (drum ? 19 : 13)) * cos(t * (drum ? 46 : 40));
    if (drum) { swing.position.y = -.007 * sway; swing.rotation.set(.016 * sway, 0, 0); glow.material.opacity = .58 * f * exp(-t * 11); }
    else swing.rotation.set(.105 * sway, 0, .02 * sway * side);
    scene.environmentIntensity = .72 + .3 * f * exp(-t * 12);
    gl.render(scene, camera);
    return on;
  }
  function frame(now) { asked = false; if (ready && holds(api) && box.isConnected && paint(now)) draw(); }
  function draw() { if (ready && !asked) { asked = true; requestAnimationFrame(frame); } }

  const api = {
    el: box, draw, get held() { return holds(api); }, paint() { if (ready) paint(); },
    free() { ready = false; still?.traverse(o => o.geometry?.dispose()); glow?.geometry.dispose(); key.dispose(); },
    /** 화면을 다시 그릴 때 사진으로 바뀐 판을 되돌려 놓는다. */
    revive() { box.querySelectorAll('canvas').forEach(c => { if (c !== gl.domElement) c.remove(); }); box.append(gl.domElement); size = ''; draw(); },
    async show(state, g) {
      const want = shapeOf(state, g);
      if (shown === want) return;
      shown = want; ready = false; gl.domElement.style.opacity = 0; box.dataset.kind = product(g.id).kind;
      await new Promise(ok => setTimeout(ok, known.size ? 0 : 30)); // 화면부터 보여 준다
      if (shown !== want || !holds(api)) return;
      if (!known.has(want)) onbusy?.(known.size ? .6 : 1);
      light(scene, 'shop'); build(state, g);
      await gl.compileAsync(scene, camera).catch(() => {});
      if (shown !== want || !holds(api)) return;
      known.add(want); ready = true; paint(); gl.domElement.style.opacity = 1;
    },
    /** 치는 순간의 그림을 바로 그린다. */
    hit(level) { if (!ready || !level || !holds(api)) return; force = FORCE[level]; side = -side; at = performance.now(); paint(at); draw(); },
  };
  takeOver(api); box.append(gl.domElement); gl.domElement.style.opacity = 0;
  new ResizeObserver((_, me) => { if (!holds(api)) return me.disconnect(); draw(); }).observe(box);
  return api;
}
