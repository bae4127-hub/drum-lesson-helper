// 내 드럼: 소장한 악기를 무대에 놓고, 치고, 옮기고, 헤드를 갈아 끼운다.
import { h, icon, toast, sheet, ask, line, head } from './dom.js';
import { drumStage, productStage, VIEWS } from './stage.js';
import { shopPage, goodsPage, itemPage, cartPage, ordersPage, orderPage } from './shop.js';
import { bankPage } from './bank.js';
import { unlock, stroke } from '../audio.js';
import { product, KINDS, PART_OF, HIGH, isDrum, kindName, inches, headFits, shopPhoto, specOf } from '../gear.js';
import * as S from '../store.js';
import { sizeOf } from '../models.js';
import { dayKey, shortDate, spell } from '../time.js';

const PAGES = { setup: setupPage, gear: gearPage, bank: bankPage, shop: shopPage, goods: goodsPage, item: itemPage, cart: cartPage, orders: ordersPage, order: orderPage };
export const render = app => (PAGES[app.page?.name] ?? home)(app);
const go = (app, name, more) => app.go('drums', { name, ...more });

/** 화면에서 친 악기의 소리 */
export const hit = (state, uid, part, art = 'tap') => unlock().then(() => stroke({ part, art, force: 1, tone: S.toneAt(state, uid) })).catch(() => toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.'));
export const facts = rows => h('dl', { class: 'facts' }, rows.filter(x => x?.[1]).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

const order = g => KINDS.findIndex(k => k.id === product(g.id).kind);
const sorted = state => [...state.gear].sort((a, b) => order(a) - order(b));
const thumb = g => h('img', { src: shopPhoto(product(g.id), g.finish), alt: '', class: 'shot', loading: 'lazy' });
const label = g => { const p = product(g.id); return [h('small', {}, p.brand), h('span', {}, `${p.name}${g.size ? ` ${g.size}″` : ''}`)]; };

// ── 첫 화면 ───────────────────────────────────────────
function home(app) {
  const { state } = app, gear = sorted(state), samples = S.sampleCount(state), coming = S.openOrders(state).length;
  const { stage } = drumStage(state, { onhit: (uid, part, art) => hit(state, uid, part, art) });
  return h('div', { class: 'page drums' },
    h('header', { class: 'hero top' }, h('h1', {}, '내 드럼')),
    h('div', { class: 'stagebox' }, stage),
    h('nav', { class: 'strip', 'aria-label': '내 드럼 메뉴' },
      gear.some(g => product(g.id).kind !== 'head') && h('button', { onclick: () => go(app, 'setup') }, '세팅'),
      h('button', { onclick: () => go(app, 'shop') }, '악기점', coming > 0 && h('i', { class: 'dot', 'aria-label': `배송 중 ${coming}개` }, String(coming))),
      h('button', { onclick: () => go(app, 'bank') }, '통장')),
    samples > 0 && h('div', { class: 'trial' }, h('span', {}, `예시 악기 ${samples}개`), h('button', { class: 'btn quiet', onclick: () => { S.endTrial(state); app.save(); app.render(); } }, '임시 해제')),
    gear.length ? h('ul', { class: 'lines' }, gear.map(g => h('li', {}, line(label(g), g.demo ? '예시' : '', () => go(app, 'gear', { id: g.uid }), { lead: thumb(g), cls: 'gearline' }))))
      : h('section', { class: 'stack' }, h('h2', { class: 'ask' }, '어떤 악기부터 모을 거야?'), h('button', { class: 'btn primary', onclick: () => go(app, 'shop') }, '악기점 가기')));
}

// ── 세팅 ──────────────────────────────────────────────
/** 바닥에 닿지 않는 가장 낮은 높이 */
const lowest = (p, lean) => { const { r, d } = p.kind === 'cowbell' ? { r: .05, d: .05 } : sizeOf(p), a = lean * Math.PI / 180; return Math.ceil((r * Math.abs(Math.sin(a)) + d * Math.max(0, Math.cos(a)) + .02) * 100) / 100; };
let chosen = null;

function setupPage(app) {
  const { state } = app, panel = h('div', { class: 'panel' });
  if (!S.poseOf(state, chosen)) chosen = null;
  const stage = drumStage(state, { edit: true, label: '세팅하는 무대',
    onhit: null, onselect: uid => { chosen = uid; draw(); if (uid) hit(state, uid, PART_OF[product(S.gearOf(state, uid).id).kind]); }, onmove: (_, done) => { if (done) app.save(); } });
  const slider = (name, value, min, max, unit, set) => {
    const out = h('output', {}, `${value}${unit}`);
    return h('label', { class: 'slide' }, h('span', {}, name), h('input', { type: 'range', min, max, value, oninput: e => { out.textContent = `${e.target.value}${unit}`; set(Number(e.target.value)); stage.refresh(chosen); }, onchange: () => { stage.settle(); app.save(); } }), out);
  };
  function draw() {
    const pose = chosen && S.poseOf(state, chosen);
    if (pose) {
      const g = S.gearOf(state, chosen), p = product(g.id), low = () => lowest(p, pose.lean);
      const tall = h('div', { class: 'slides' }), height = () => tall.replaceChildren(slider('높이', Math.round(pose.h * 100), Math.round(low() * 100), HIGH * 100, 'cm', v => { pose.h = v / 100; }));
      height();
      return panel.replaceChildren(
        h('div', { class: 'picked' }, h('b', {}, p.name), h('button', { class: 'btn quiet', onclick: () => { S.takeOff(state, g.uid); chosen = null; app.save(); app.render(); } }, '무대에서 빼기')),
        tall, slider('기울기', Math.round(pose.lean), -90, 90, '°', v => { pose.lean = v; if (pose.h < low()) pose.h = low(); height(); }),
        slider('방향', Math.round(((pose.face + 540) % 360) - 180), -180, 180, '°', v => { pose.face = v; }));
    }
    const off = sorted(state).filter(g => product(g.id).kind !== 'head' && !S.poseOf(state, g.uid));
    panel.replaceChildren(h('p', { class: 'sub' }, state.setup.length ? '악기를 끌면 옮겨지고, 빈 곳을 끌면 둘러볼 수 있어.' : '무대가 비었어.'),
      off.length ? h('ul', { class: 'lines' }, off.map(g => h('li', {}, h('button', { class: 'line gearline', onclick: () => { S.putOn(state, g.uid); chosen = g.uid; app.save(); app.render(); } }, thumb(g), h('span', { class: 'what' }, label(g)), h('span', { class: 'value' }, '놓기'))))) : '');
  }
  if (chosen) stage.select(chosen);
  draw();
  const more = () => sheet('세팅', close => h('div', { class: 'lines' }, line('처음 자리로', '', () => ask('처음 자리로 돌릴까?', '옮겨 둔 자리와 높이, 기울기가 모두 처음으로 돌아가.', '돌리기', () => { S.resetSetup(state); close(); app.save(); app.render(); }))));
  return h('div', { class: 'page setup' }, head(app, '세팅', h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: more }, icon('more'))),
    h('div', { class: 'stagebox' }, stage.stage, h('div', { class: 'views', role: 'group', 'aria-label': '보는 곳' }, VIEWS.map(v => h('button', { onclick: () => stage.view(v.id) }, v.name)))),
    panel);
}

// ── 소장품 하나 ───────────────────────────────────────
function gearPage(app) {
  const { state } = app, g = S.gearOf(state, app.page.id);
  if (!g) return home(app);
  const p = product(g.id), isHead = p.kind === 'head', on = S.poseOf(state, g.uid), drum = isHead && S.drumWith(state, g.uid);
  const view = productStage(p, { finish: g.finish, head: S.headOf(state, g), size: g.size });
  const since = g.at ? state.sessions.reduce((n, s) => (s.startedAt >= g.at ? n + s.seconds : n), 0) : 0;
  const swap = () => sheet('헤드', close => {
    const mine = state.gear.filter(x => product(x.id).kind === 'head' && headFits(x, g)), pick = uid => { S.fitHead(state, g.uid, uid); app.save(); close(); app.render(); hit(state, g.uid, PART_OF[p.kind]); };
    const row = (uid, name, value, img) => h('button', { class: 'line gearline', 'aria-pressed': String((g.head ?? null) === uid), onclick: () => pick(uid) }, img, h('span', { class: 'what' }, name), value && h('span', { class: 'value' }, value), (g.head ?? null) === uid && icon('check', 20));
    return [h('div', { class: 'lines' }, row(null, '기본 헤드', '', null), mine.map(x => { const at = S.drumWith(state, x.uid); return row(x.uid, label(x), at && at !== g ? `${product(at.id).name}에 있음` : '', thumb(x)); })),
      h('button', { class: 'btn quiet', onclick: () => { close(); go(app, 'goods', { id: 'head' }); } }, `${inches(p)}″ 헤드 보러 가기`)];
  });
  const fit = () => sheet('끼울 북', close => {
    const drums = state.gear.filter(x => isDrum(product(x.id)) && headFits(g, x));
    if (!drums.length) return h('p', {}, `${g.size}″ 북이 아직 없어.`);
    return h('div', { class: 'lines' }, drums.map(x => h('button', { class: 'line gearline', onclick: () => { S.fitHead(state, x.uid, x === drum ? null : g.uid); app.save(); close(); app.render(); } }, thumb(x), h('span', { class: 'what' }, label(x)), x === drum && h('span', { class: 'value' }, '빼기'))));
  });
  return h('div', { class: 'page' }, head(app, kindName(p.kind)),
    h('div', { class: 'display' }, view?.el ?? h('img', { src: shopPhoto(p, g.finish), alt: '' })),
    h('div', { class: 'product' }, h('small', {}, g.demo ? `${p.brand} · 예시` : p.brand), h('h2', {}, p.name)),
    h('div', { class: 'lines' },
      isDrum(p) && line('헤드', S.headOf(state, g)?.name ?? '기본 헤드', swap),
      isHead && line('끼운 북', drum ? product(drum.id).name : '없음', fit),
      !isHead && h('button', { class: 'line', onclick: () => hit(state, g.uid, PART_OF[p.kind]) }, h('span', { class: 'what' }, '소리 듣기'), icon('play', 18)),
      !isHead && line(on ? '무대에서 빼기' : '무대에 놓기', '', () => { if (on) S.takeOff(state, g.uid); else { S.putOn(state, g.uid); chosen = g.uid; } app.save(); if (on) app.render(); else go(app, 'setup'); })),
    facts([['받은 날', g.at && shortDate(dayKey(g.at))], ['받은 뒤로 연습', since >= 60 && spell(since)], ...specOf(p, g)]));
}
