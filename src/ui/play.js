// 놀이방: 쇠를 녹이고 나무를 깎는 작업장. 물리는 play/works.js에 있고, 여기는 화면과 손가락과 소리를 잇는다.
import { h, icon, sheet, toast, choices, calm } from './dom.js';
import { renderer, takeOver, holds } from './stage.js';
import { surroundings } from './room.js';
import { works, STATIONS } from '../play/works.js';
import { plate, drum, knock, loop } from '../play/voice.js';
import { unlock, sing, drone, context } from '../audio.js';
import { alloyText } from '../play/made.js';
import { goodsOf, isTool } from '../play/goods.js';
import { storePage } from './store.js';
import * as S from '../store.js';

// ── 물음표를 눌렀을 때만 보이는 사실 ──────────────────
const FACT = {
  fire: ['심벌에 쓰는 청동은 구리 80, 주석 20쯤이야. 구리 막대 하나에 주석 막대 하나를 넣으면 그만큼 돼.', '주석이 많은 청동은 그대로 식으면 잘 깨져. 그래서 달궈서 눌러 펴기를 여러 번 되풀이해.'],
  metal: ['공장에서는 부어 만든 덩어리를 달구고 롤러에 넣기를 되풀이해 넓혀. 한 방향으로만 밀면 길쭉해져.', '다 편 판은 아주 뜨거울 때 물에 담가 식혀. 그러면 망치질을 견딜 만큼 질겨져.', '홈은 돌아가는 판에 날을 대고 깎아 낸 자국이야. 얇아질수록 소리가 낮아져.'],
  wood: ['북통은 얇은 나무판을 여러 겹 붙여 만들어. DW는 0.8mm쯤 되는 판을 결이 가로와 세로로 번갈아 가게 8겹 붙인 통도 만들어.', '헤드가 닿는 끝은 비스듬히 깎아. 45도로 많이 깎고, 안쪽을 30도로 깎고 바깥을 둥글린 통도 있어.'],
  torch: ['한 자리만 달구면 그 자리만 물러져. 붉은빛은 500도를 넘으면 보이기 시작해.'], hammer: ['누르고 있을수록 높이 들려. 망치 자리만 얇아지고 밀려난 쇠는 둘레로 가.'], punch: ['종은 달군 쇠를 틀로 눌러 만들어. 식은 채로 누르면 금이 가기 쉬워.'], bit: ['돌림판을 돌리고 날을 대면 둥근 홈이 파여. 깎는 만큼 가벼워지고 낮은 소리가 나.'],
  router: ['북통 끝에 대면 45도로 깎여. 돌림판에 올리면 둘레가 고르게 깎여.'], glue: ['다음 겹이 붙으려면 바깥이 골고루 젖어 있어야 해.'], key: ['나사 가까이 대고 오른쪽으로 끌면 조여지고 왼쪽으로 끌면 풀려. 여덟 개가 고를수록 음이 하나로 들려.'], gouge: ['결을 따라 밀면 매끈하고, 거스르면 뜯겨.'], drill: ['북통에는 공기가 드나드는 작은 구멍이 하나 있어.'], acid: ['녹이 앉은 심벌은 높은 소리가 조금 죽어.'], sand: ['고운 겉은 여러 번 문질러야 나와.'], lacquer: ['칠하고 문지르기를 되풀이하면 거울처럼 돼.'],
};

// ── 소리 ──────────────────────────────────────────────
function speaker() {
  let worker = null, n = 0; const wait = new Map(), voices = new WeakMap(), knocks = new Map(), drones = new Map();
  try { worker = new Worker(new URL('../play/voice-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { wait.get(data.id)?.(data.out); wait.delete(data.id); }; worker.onerror = () => { worker = null; }; } catch { /* 뒤에서 돌리지 못하면 짧은 소리로 한다 */ }
  const zones = t => (t.plate ? [['bell', .16], ['bow', .55], ['edge', .95]] : t.wall.heads.some(Boolean) ? [0, 1].filter(i => t.wall.heads[i]).flatMap(i => [[`mid${i}`, { where: 'head', at: .12, top: i }], [`side${i}`, { where: 'head', at: .66, top: i }]]).concat([['shell', { where: 'rim', top: t.wall.heads[1] ? 1 : 0 }]]) : [['shell', { where: 'shell' }]]);
  const zoneOf = (t, o) => (t.plate ? (o.at < .3 ? 'bell' : o.at < .78 ? 'bow' : 'edge') : o.where === 'head' ? `${o.at < .4 ? 'mid' : 'side'}${o.top}` : 'shell');
  const stamp = t => (t.plate ?? t.wall).ver, quick = (t, zone) => { const s = (t.plate ?? t.wall).shape(); if (!s) return null; const z = zones(t).find(q => q[0] === zone)?.[1]; return t.plate ? plate(s, z, { quick: true, seconds: .9 }) : drum(s, { ...z, seconds: .7 }); };
  function prepare(t) { const s = (t.plate ?? t.wall).shape(); if (!s || !worker) return; const v = { ver: stamp(t), out: voices.get(t)?.out ?? {}, full: {} }; voices.set(t, v); for (const [name, z] of zones(t)) { const id = ++n; wait.set(id, out => { if (voices.get(t) === v) v.full[name] = out; }); worker.postMessage({ id, kind: t.plate ? 'plate' : 'drum', shape: s, at: t.plate ? z : undefined, options: t.plate ? {} : z }); } }
  const live = new Map(); const run = f => (context()?.state === 'running' ? f() : void unlock().then(f).catch(() => {}));
  return {
    prepare, strike(t, o = {}) { run(() => { const zone = zoneOf(t, o); let v = voices.get(t); if (!v) voices.set(t, v = { ver: -1, out: {}, full: {} }); let data = v.full[zone]; if (!data) { if (v.at !== stamp(t)) { v.out = {}; v.at = stamp(t); } data = v.out[zone] ??= quick(t, zone); } if (!data) return; const old = live.get(t) ?? []; while (old.length > 3) old.shift()(); old.push(sing(data, clamp(o.gain ?? 1) ** 1.2 * .95, { bright: o.force < .6 ? (o.force - .6) * 14 : 0 })); live.set(t, old); }); },
    hush(t) { live.get(t)?.forEach(f => f()); live.delete(t); }, knock(kind, size, gain) { run(() => { const key = `${kind}${Math.round(size * 40)}`; let k = knocks.get(key); if (!k) knocks.set(key, k = knock(kind, size)); sing(k, Math.min(1, gain) * .8, { rate: .96 + Math.random() * .08 }); }); },
    loop(kind, level, hold) { if (context()?.state !== 'running') return; let d = drones.get(kind); if (!d) drones.set(kind, d = drone(loop(kind))); d(level, hold); }, stop() { worker?.terminate(); drones.forEach(d => d(null)); live.forEach(l => l.forEach(f => f())); },
  };
}
const clamp = v => Math.min(1, Math.max(0, v));

export function render(app) {
  if (app.page?.name === 'store') return storePage(app);
  const { state } = app, gl = renderer(), title = h('header', { class: 'hero top' }, h('h1', {}, '놀이방'), gl && h('div', { class: 'play-tools' }, h('button', { class: 'iconbtn', 'aria-label': '철물점', onclick: () => app.go('play', { name: 'store' }) }, icon('cart', 23)), h('button', { class: 'iconbtn', 'aria-label': '실제로는 어떻게 만드는지', onclick: () => facts() }, icon('ask'))));
  if (!gl) return h('div', { class: 'page' }, title, h('p', { class: 'ask' }, '이 기기에서는 3D를 그릴 수 없어서 놀이방을 열지 못해.'));
  const box = h('div', { class: 'gl play-gl', 'data-instant': true, role: 'application', 'aria-label': '작업장. 물건을 끌어 옮기고, 벽의 도구를 눌러 쥔다' }), names = h('div', { class: 'play-names' }), hand = h('div', { class: 'play-hand' }), pour = h('button', { class: 'play-pour', hidden: true, onclick: () => { unlock().catch(() => {}); w.tip(); draw(); } }), el = h('div', { class: 'page room play' }, title, h('div', { class: 'stagebox play-view' }, box, names, hand, pour));
  const sound = speaker(); let w = null, asked = false, before = 0, slow = 0, ratio = Math.min(devicePixelRatio, 2), saveTimer = 0;

  const api = { draw, paint() { if (w && box.clientWidth) w.paint(box.clientWidth, box.clientHeight, ratio); }, free() { sound.stop(); clearInterval(saveTimer); w?.free(); } };
  function draw() { if (!asked && holds(api)) { asked = true; requestAnimationFrame(frame); } }
  function frame(now) {
    asked = false; if (!w || !holds(api) || !box.isConnected || !box.clientWidth) return; const gone = (now - before) / 1000, dt = Math.min(.034, gone > .3 ? .016 : gone || .016); before = now;
    // 느린 기기에서는 먼저 화면의 촘촘함을 낮춘다
    if (gone < .3) { slow += ((gone > .026 ? 1 : 0) - slow) * .04; if (slow > .7 && ratio > 1) { ratio = Math.max(1, ratio - .25); slow = 0; } }
    const on = w.step(dt); w.paint(box.clientWidth, box.clientHeight, ratio); mark(); if (on) draw();
  }
  const keep = () => { S.stampBench(state); if (w?.dirty) { w.letGo(); state.play = w.save(); w.clean(); } app.save(); };
  const shop = { left: id => S.stockOf(state, id), use: id => S.moveStock(state, id, -1), back: id => S.moveStock(state, id, 1), has: id => S.hasTool(state, id), picked: kind => state.shed.pick[kind], pick(kind, id) { state.shed.pick[kind] = id; app.save(); } };
  function mark() { const now = Math.abs(w.view.to - STATIONS[0].x) < .5 ? w.pour : null; if (pour.dataset.now !== String(now)) { pour.dataset.now = String(now); pour.hidden = !now; pour.textContent = now === 'on' ? '그만' : '붓기'; } for (const [i, b] of [...names.children].entries()) { const x = STATIONS[i].x, near = Math.abs(w.view.to - x) < .5; if (near) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); } }
  names.append(...STATIONS.map(s => h('button', { onclick: () => { w?.station(s.x); draw(); } }, s.name)));
  /** 손에 무엇이 있느냐에 따라 아래쪽이 바뀐다 */
  function drawHand() {
    const t = w.held, tool = w.handle; el.classList.toggle('busy-hand', Boolean(t || tool)); hand.replaceChildren(); if (t) {
      const strip = h('div', { class: 'play-turn', role: 'slider', 'aria-label': t.kind === 'pot' ? '기울이기' : '돌리기', 'aria-valuenow': 0, 'data-instant': true }, icon(t.kind === 'pot' ? 'tilt' : 'turn', 26)); let p = null; strip.addEventListener('pointerdown', e => { e.preventDefault(); p = [e.clientX, e.clientY]; strip.setPointerCapture(e.pointerId); }); strip.addEventListener('pointermove', e => { if (!p) return; w.turn(e.clientX - p[0], e.clientY - p[1]); p = [e.clientX, e.clientY]; draw(); }); const end = () => { p = null; w.settle(); draw(); }; strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end); hand.append(strip);
      const g = w.fresh(t) && goodsOf(t.from), left = g && shop.left(g.id); if (g) strip.prepend(h('span', {}, g.name, Number.isFinite(left) && h('small', {}, `${left}개 남음`)));
    } else if (tool) hand.append(...(tool.many > 1 ? [h('button', { class: 'play-swap', 'aria-label': '앞의 것', onclick: () => { w.swap(-1); draw(); } }, icon('back', 20)), h('span', { 'aria-live': 'polite' }, tool.name), h('button', { class: 'play-swap', 'aria-label': '다음 것', onclick: () => { w.swap(1); draw(); } }, icon('next', 20))] : [h('span', {}, tool.name)]), h('button', { onclick: () => { w.stow(); draw(); } }, '내려놓기'));
  }
  const at = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', e => { if (e.button || !w) return; e.preventDefault(); unlock().catch(() => {}); try { box.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ } w.down(e.pointerId, ...at(e)); draw(); });
  box.addEventListener('pointermove', e => { if (w && e.buttons) { w.move(e.pointerId, ...at(e)); draw(); } });
  const lift = e => { if (!w) return; w.up(e.pointerId); draw(); }; box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift);
  box.addEventListener('wheel', e => { e.preventDefault(); w.view.zoom = Math.min(4, Math.max(.8, w.view.zoom * (1 - e.deltaY * .001))); draw(); }, { passive: false });

  const ready = t => (t.plate && !t.plate.liquid && t.size > .07 && (t.plate.hot ?? 0) < 90) || (t.wall?.r && t.wall.heads.some(Boolean));
  function facts() {
    const now = STATIONS.reduce((a, s) => (Math.abs(s.x - w.view.to) < Math.abs(a.x - w.view.to) ? s : a)), tool = w.hand, list = w.things.filter(ready), hot = w.things.filter(t => t.plate && !t.plate.liquid && t.size > .07 && !ready(t));
    sheet(tool ? w.handle.name : now.name, close => [h('div', { class: 'play-facts' }, (FACT[tool] ?? FACT[now.id]).map(t => h('p', {}, t))),
      list.length + hot.length > 0 && h('div', { class: 'lines' }, hot.map(t => h('div', { class: 'line' }, h('span', { class: 'what' }, `심벌 ${Math.round(t.size * 2 / .0254)}″`), h('span', { class: 'value' }, '아직 뜨거워'))), list.map(t => h('button', { class: 'line', onclick: () => { close(); takeHome(t); } }, h('span', { class: 'what' }, `${t.plate ? '심벌' : '북'} ${Math.round(t.size * 2 / .0254)}″`), h('span', { class: 'value' }, '보관함에 넣기'), icon('next', 18)))),
      h('p', { class: 'sub' }, `놀이방에서 나가고 ${S.BENCH_MINUTES}분이 지나면 작업대가 비워져.`), h('button', { class: 'btn', onclick: () => { close(); tidy(); } }, '초기화하기')]);
  }
  function takeHome(t) {
    const inch = Math.round(t.size * 2 / .0254), kinds = t.plate ? [{ id: 'splash', name: '스플래시' }, { id: 'crash', name: '크래시' }, { id: 'ride', name: '라이드' }] : [{ id: 'snare', name: '스네어' }, { id: 'tom', name: '탐' }, { id: 'floor', name: '플로어탐' }]; let kind = t.plate ? (inch < 13 ? 'splash' : inch > 19 ? 'ride' : 'crash') : inch < 13 ? 'tom' : 'snare';
    sheet('보관함에 넣기', close => [choices('종류', kinds, kind, id => { kind = id; }), h('button', { class: 'btn primary', onclick: () => {
      w.letGo(); const data = t.plate ? t.plate.save() : t.wall.save(), g = S.keepMade(state, { kind, type: t.plate ? 'plate' : 'wall', inch, depth: t.wall ? t.wall.depth : 0, note: t.plate ? alloyText(t.plate) : '', data }); const i = w.things.indexOf(t); if (i >= 0) w.discard(t); state.play = w.save(); app.save(); close(); draw(); toast('보관함에 넣었어.', { label: '보기', run: () => app.go('drums', { name: 'gear', id: g.uid }) });
    } }, '넣기')]);
  }
  function tidy() { w.letGo(); state.play = w.save(); const old = S.clearBench(state); restart(); app.save(); toast('처음으로 돌려놨어.', { label: '되돌리기', run: () => { if (!holds(api)) return; S.restoreBench(state, old); app.save(); restart(); } }); }
  function restart() { w.free(); open(); draw(); }
  function open() { w = works({ gl, env: surroundings(gl), saved: state.play, sound, shop, onchange: () => drawHand() }); drawHand(); }

  S.enterBench(state); app.save(); takeOver(api); gl.domElement.style.opacity = 0; box.prepend(gl.domElement);
  new ResizeObserver((_, me) => { if (!holds(api)) return me.disconnect(); draw(); }).observe(box);
  setTimeout(() => { if (!holds(api)) return; open(); before = performance.now(); w.step(.016); gl.compileAsync(w.scene, w.camera).catch(() => {}).then(() => { if (!holds(api)) return; gl.domElement.style.transition = calm() ? 'none' : 'opacity .45s'; gl.domElement.style.opacity = 1; performance.mark('play'); draw(); }); }, 30);
  saveTimer = setInterval(() => { if (document.hidden) return; S.stampBench(state); if (w?.dirty && !w.held && !w.hand && !w.busy && w.pour !== 'on') { const s = w.things.some(t => t.plate?.liquid || (t.plate?.hot ?? 0) > 200); if (!s) keep(); } }, 20000);
  app.leave = () => { if (w) keep(); else S.stampBench(state); }; app.resume = () => { if (S.enterBench(state)) { if (w) restart(); } app.save(); }; return el;
}
