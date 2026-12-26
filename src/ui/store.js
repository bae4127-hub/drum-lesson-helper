// 철물점: 놀이방의 도구와 재료를 산다. 그림은 작업장에 걸리는 바로 그 모형을 작게 찍은 것이다.
import { h, head, icon, sheet, toast, stepper } from './dom.js';
import { renderer, takeOver, holds, light } from './stage.js';
import { T } from '../models.js';
import { tool, bar, roll, blank, hoopHead, Skin } from '../play/looks.js';
import { log } from '../play/wood.js';
import { TOOLS, GOODS, KINDS, isTool } from '../play/goods.js';
import { won } from '../game.js';
import * as S from '../store.js';

// ── 그림 ──────────────────────────────────────────────
const shots = new Map(), SIZE = 256;
let studio = null;
function shape(g) {
  if (isTool(g)) { const m = tool(g.id), o = new T.Group(); o.add(m); m.rotation.z = -.62; if (['hammer', 'saw'].includes(g.kind) || g.id === 'plane') m.rotation.set(-PI / 2 + .25, 0, -.8, 'YXZ'); return o; }
  if (g.kind === 'metal') { const o = new T.Group(), n = g.size.coin ? 3 : 2; for (let i = 0; i < n; i++) { const b = bar(g.mix, g.size); b.position.set((i - (n - 1) / 2) * g.size[0] * 1.06, 0, i * .006); b.rotation.y = .5; o.add(b); } return o; }
  if (g.kind === 'disc') { const m = blank(g.mix, g.r, g.h); m.rotation.set(1.05, 0, -.2); const o = new T.Group(); o.add(m); return o; }
  if (g.kind === 'wood') { const m = roll(g.wood, 0); m.rotation.z = .25; const o = new T.Group(); o.add(m); return o; }
  if (g.kind === 'log') { const w = log(g.wood), o = new T.Group(); w.sand(0, 0, 1, .5, 'O', true); const s = new Skin(w); s.sync(); o.add(s.mesh); return o; }
  const m = hoopHead(.172), o = new T.Group(); m.rotation.x = .25; o.add(m); return o;
}
const { PI } = Math;
function shoot(g) {
  const gl = renderer(); if (!gl) return null; if (shots.has(g.id)) return shots.get(g.id);
  if (!studio) { const scene = new T.Scene(), camera = new T.PerspectiveCamera(22, 1, .01, 10), lamp = new T.DirectionalLight(0xfff2e0, 1.5); light(scene, 'shop'); scene.environmentIntensity = .46; lamp.position.set(-.6, 1.4, 1); scene.add(lamp); studio = { scene, camera }; }
  const { scene, camera } = studio, o = shape(g); scene.add(o); o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() / 2;
  camera.position.copy(c).add(new T.Vector3(.35, .55, 1).normalize().multiplyScalar(r / Math.sin(11 * PI / 180) * .92)); camera.lookAt(c); camera.updateMatrixWorld();
  gl.setPixelRatio(1); gl.setSize(SIZE, SIZE, false); gl.render(scene, camera); const out = document.createElement('canvas'); out.width = out.height = SIZE; out.getContext('2d').drawImage(gl.domElement, 0, 0);
  scene.remove(o); o.traverse(q => q.geometry?.dispose()); shots.set(g.id, out); return out;
}
/** 자리만 먼저 만들고, 보이는 것부터 나누어 찍는다 */
function picture(g, cls = 'store-pic') { const c = h('canvas', { class: cls, width: SIZE, height: SIZE, 'aria-hidden': 'true' }); c.draw = () => { const s = shoot(g); if (s) c.getContext('2d').drawImage(s, 0, 0); }; if (shots.has(g.id)) c.draw(); else c.wait = true; return c; }

// ── 화면 ──────────────────────────────────────────────
const TABS = [['tool', '도구', TOOLS], ['metal', '쇠', GOODS.filter(g => ['metal', 'disc'].includes(g.kind))], ['wood', '나무', GOODS.filter(g => ['wood', 'log', 'head'].includes(g.kind))]];
const GROUP = { metal: '녹이는 쇠', disc: '원판', wood: '무늬목', log: '통나무', head: '헤드' };
export function storePage(app) {
  const { state } = app, tab = app.page.tab ?? 'tool', list = TABS.find(t => t[0] === tab)[2];
  const have = g => (isTool(g) ? !state.shed.trial && S.hasTool(state, g.id) : !state.shed.trial && S.stockOf(state, g.id) > 0);
  const note = g => (isTool(g) ? (have(g) ? '있어' : won(g.price)) : g.price ? won(g.price) : '기본');
  const row = g => h('li', {}, h('button', { class: 'line store-row', onclick: () => open(app, g) }, picture(g), h('span', { class: 'what' }, g.name, !isTool(g) && have(g) && h('small', {}, `${S.stockOf(state, g.id)}개 남음`)), h('span', { class: 'value' }, g.price || !state.shed.trial ? note(g) : '기본')));
  const kinds = [...new Set(list.map(g => g.kind))];
  const el = h('div', { class: 'page store' }, head(app, '철물점'),
    h('p', { class: 'store-money' }, won(S.balance(state))),
    state.shed.trial && h('div', { class: 'trial' }, h('span', {}, '지금은 모두 쓸 수 있어'), h('button', { class: 'btn quiet', onclick: () => release(app) }, '임시 해제')),
    h('nav', { class: 'shop-tabs', 'aria-label': '종류' }, TABS.map(([id, name]) => h('button', { 'aria-current': id === tab ? 'true' : null, onclick: () => app.go('play', { name: 'store', tab: id }) }, name))),
    kinds.map(k => h('section', {}, h('h2', { class: 'store-kind' }, KINDS[k] ?? GROUP[k]), h('ul', { class: 'lines' }, list.filter(g => g.kind === k).map(row)))));
  const api = { draw() {}, free() {} }; takeOver(api);
  const see = new IntersectionObserver(all => { for (const e of all) if (e.isIntersecting && e.target.wait) { e.target.wait = false; see.unobserve(e.target); queue.push(e.target); } work(); }, { rootMargin: '300px' }), queue = []; let busy = false;
  const work = () => { if (busy) return; busy = true; const next = () => { const c = queue.shift(); if (!c || !holds(api)) { busy = false; return; } if (c.isConnected) c.draw(); setTimeout(next); }; setTimeout(next); };
  for (const c of el.querySelectorAll('canvas')) if (c.wait) see.observe(c);
  // 철물점도 놀이방 안이다: 고르는 동안 작업대가 비워지지 않는다
  const beat = setInterval(() => { if (!el.isConnected) return clearInterval(beat); if (!document.hidden) { S.stampBench(state); app.save(); } }, 60000);
  app.leave = () => S.stampBench(state); app.resume = () => { S.enterBench(state); app.save(); }; return el;
}

function release(app) {
  sheet('임시 해제', close => [h('p', {}, '기본 도구와 허름한 재료만 남아. 산 것과 작업대에 놓인 것은 그대로야.'), h('button', { class: 'btn primary', onclick: () => { S.endShedTrial(app.state); app.save(); close(); app.render(); } }, '해제하기')]);
}

function open(app, g) {
  const { state } = app, owned = isTool(g) && !g.price || state.shed.tools.includes(g.id), many = !isTool(g) && g.price > 0; let n = 1;
  sheet(g.name, close => {
    const pic = picture(g, 'store-big'), cost = h('p', { class: 'figure store-cost' }), buy = h('button', { class: 'btn primary', onclick: () => {
      if (!S.buyGoods(state, g.id, n)) return; app.save(); close(); app.render(); toast(many ? `${g.name} ${n}개를 샀어.` : `${g.name}, 이제 네 거야.`);
    } }, '사기');
    const count = () => { const sum = g.price * n, short = sum - S.balance(state); cost.textContent = won(sum); buy.disabled = short > 0; buy.textContent = short > 0 ? `${won(short)} 모자라` : '사기'; }; count(); if (pic.wait) pic.draw();
    return [pic, h('p', {}, g.say), many && stepper('개수', 1, { min: 1, max: 20, unit: '개', onchange: v => { n = v; count(); } }),
      owned ? h('p', { class: 'sub' }, g.price ? '가지고 있어.' : '처음부터 있는 도구야.') : g.price ? [cost, buy] : h('p', { class: 'sub' }, '초기화할 때마다 조금씩 다시 채워져.')];
  });
}
