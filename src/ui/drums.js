// 내 드럼: 보관함에서 악기를 꺼내 치고, 헤드를 갈아 끼우고, 무대에 놓는다.
import { h, icon, toast, sheet, ask, line, head } from './dom.js';
import { drumStage, VIEWS } from './stage.js';
import { roomStage } from './room.js';
import { SHOP } from './shop.js';
import { bankPage } from './bank.js';
import { unlock, stroke, sing } from '../audio.js';
import { voiceOf } from '../play/made.js';
import { product, KINDS, PART_OF, HIGH, isDrum, onFloor, kindName, inches, headFits, shopPhoto, specOf } from '../gear.js';
import { strokeAt, canStrike, blend } from '../room.js';
import * as S from '../store.js';
import { sizeOf } from '../models.js';
import { dayKey, shortDate, spell } from '../time.js';

const PAGES = { setup: setupPage, gear: gearPage, bank: bankPage, ...SHOP };
export const render = app => (PAGES[app.page?.name] ?? home)(app);
const go = (app, name, more) => app.go('drums', { name, ...more });

/** 화면에서 친 악기의 소리 */
const mute = () => toast('소리를 켜지 못했어. 인터넷을 확인하고 다시 눌러 줘.');
export const hit = (state, uid, part, art = 'tap') => product(S.gearOf(state, uid).id).made ? play(state, uid, { force: 1, part }) : unlock().then(() => stroke({ part, art, force: 1, tone: S.toneAt(state, uid) })).catch(mute);
/** 손에 든 악기를 친 자리의 소리. 울림을 잡는 함수를 약속으로 돌려준다. own이면 헤드가 아니라 테의 소리라서 헤드의 음색을 섞지 않는다. */
const play = (state, uid, { tone, own, far, ...s }) => product(S.gearOf(state, uid).id).made ? unlock().then(() => sing(voiceOf(product(S.gearOf(state, uid).id), far ?? .5, s.part === 'snare'), s.force ?? 1)).catch(mute) : unlock().then(() => stroke({ ...s, tone: own ? tone : blend(S.toneAt(state, uid), tone) })).catch(mute);
export const facts = rows => h('dl', { class: 'facts' }, rows.filter(x => x?.[1]).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

const order = g => KINDS.findIndex(k => k.id === product(g.id).kind);
const sorted = state => state.gear.filter(g => product(g.id)).sort((a, b) => order(a) - order(b));
const thumb = g => h('img', { src: shopPhoto(product(g.id), g.finish), alt: '', class: 'shot', loading: 'lazy', onerror: e => { e.target.style.visibility = 'hidden'; } });
const label = g => { const p = product(g.id); return [h('small', {}, p.brand), h('span', {}, `${p.name}${g.size ? ` ${g.size}″` : ''}`)]; };

// ── 보관함과 손에 든 악기: 한 화면 안에서 이어진다 ───
let room = null, spotAt = null; // spotAt: 마지막으로 서 있던 가구
const SAVE_MS = 1500;

function home(app, uid = null) {
  if (room && room.app === app && room.state === app.state && room.el.isConnected && !room.el.classList.contains('leaving')) { room.show(uid); return room.el; }
  const { state } = app, tools = h('nav', { class: 'room-tools', 'aria-label': '내 드럼 메뉴' }), back = h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back')), title = h('h1');
  const trial = h('div', { class: 'room-trial' }), plate = h('button', { class: 'room-plate', 'aria-haspopup': 'dialog' }), foot = h('div', { class: 'room-foot' }), none = h('div', { class: 'room-none' }, h('p', { class: 'ask' }, '어떤 악기부터 모을 거야?'), h('button', { class: 'btn', onclick: () => go(app, 'shop') }, '악기점 가기'));
  let timer = 0;
  const flush = () => { if (timer) { clearTimeout(timer); timer = 0; app.save(); } };
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; app.save(); }, SAVE_MS); };
  const strike = (id, s) => {
    const g = S.gearOf(state, id), sound = play(state, id, s); // 소리가 먼저
    if (isDrum(product(g.id))) { S.countHits(state, id); later(); }
    return sound;
  };
  const stage = roomStage(state, { start: uid ? { uid } : spotAt, onpick: id => go(app, 'gear', { id }), onwalk: b => { spotAt = { type: b.type, n: b.n }; }, onstrike: strike, onfail: () => { view.replaceChildren(plain(app, now)); el.classList.add('flat'); } });
  const view = h('div', { class: 'stagebox room-view' }), el = h('div', { class: 'page room' }, h('header', { class: 'hero top' }, back, title, tools), view, trial);
  let now = null;
  if (stage) view.append(stage.el, stage.names, none, h('div', { class: 'room-held' }, foot, plate)); else el.classList.add('flat');

  /** 하이햇의 발: 눌러 두면 그동안만 열린다 */
  function feet(g) {
    const kind = product(g.id).kind; foot.replaceChildren(); if (kind !== 'hihat') return;
    const keys = [['닫힘', 0], ['반쯤', .5], ['열림', 1]].map(([name, gap]) => {
      let down = 0; const b = h('button', { 'aria-pressed': String(!gap), 'data-instant': true }, name), set = v => { stage.pedal(v); keys.forEach(k => k.setAttribute('aria-pressed', String(k.gap === v))); };
      b.gap = gap; b.set = set;
      b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); down = e.timeStamp; b.setPointerCapture(e.pointerId); set(gap); });
      b.addEventListener('pointerup', e => { if (gap && down && e.timeStamp - down > 350) set(0); down = 0; });
      b.addEventListener('click', e => { if (!e.detail) set(gap); }); // 자판과 화면 읽기
      return b;
    });
    foot.append(...keys);
  }
  function show(id) {
    const g = id && S.gearOf(state, id), was = now; now = g ? id : null;
    el.classList.toggle('holding', Boolean(g)); back.hidden = !g; tools.hidden = Boolean(g); title.textContent = g ? kindName(product(g.id).kind) : '내 드럼';
    const samples = S.sampleCount(state), coming = S.openOrders(state).length;
    tools.replaceChildren(...[state.gear.some(x => onFloor(product(x.id))) && h('button', { onclick: () => go(app, 'setup') }, '세팅'),
      h('button', { onclick: () => go(app, 'shop') }, '악기점', coming > 0 && h('i', { class: 'dot', 'aria-label': `배송 중 ${coming}개` }, String(coming))), h('button', { onclick: () => go(app, 'bank') }, '통장')].filter(Boolean));
    trial.replaceChildren(); trial.hidden = !samples || Boolean(g);
    if (!trial.hidden) trial.append(h('span', {}, `예시 악기 ${samples}개`), h('button', { class: 'btn quiet', onclick: () => { S.endTrial(state); app.save(); app.render(); } }, '임시 해제'));
    none.hidden = state.gear.length > 0;
    app.leave = flush;
    if (g) { const p = product(g.id); plate.onclick = () => about(app, g); plate.replaceChildren(h('small', {}, g.demo ? `${p.brand} · 예시` : p.brand), h('b', {}, p.name), h('span', {}, g.size ? `${g.size}″` : p.size ?? ''), icon('up', 20)); if (was !== id) feet(g); }
    if (!stage) return view.replaceChildren(plain(app, now));
    stage.sync();
    if (g) stage.hold(id, !was && !room.shown || Boolean(was && was !== id)); else if (was) stage.release();
    room.shown = true;
  }
  room = { app, state, el, show, stage };
  show(uid);
  return el;
}

/** 3D를 그릴 수 없는 기기: 그림이 있는 목록 */
function plain(app, uid) {
  const { state } = app, g = uid && S.gearOf(state, uid);
  if (g) { const p = product(g.id), pic = h('img', { src: shopPhoto(p, g.finish), alt: '' }), tap = () => { play(state, g.uid, strokeAt(p.kind, 0)); if (isDrum(p)) { S.countHits(state, g.uid); app.save(); } };
    return h('div', { class: 'plain' }, canStrike(p.kind) ? h('button', { class: 'display', 'aria-label': `${p.name} 치기`, onclick: tap }, pic) : h('div', { class: 'display' }, pic), h('h2', {}, `${p.brand} ${p.name}`), detail(app, g)); }
  if (!state.gear.length) return h('div', { class: 'plain stack' }, h('p', { class: 'ask' }, '어떤 악기부터 모을 거야?'), h('button', { class: 'btn primary', onclick: () => go(app, 'shop') }, '악기점 가기'));
  return h('ul', { class: 'lines plain' }, sorted(state).map(x => h('li', {}, line(label(x), x.demo ? '예시' : '', () => go(app, 'gear', { id: x.uid }), { lead: thumb(x), cls: 'gearline' }))));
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
    const off = sorted(state).filter(g => onFloor(product(g.id)) && !S.poseOf(state, g.uid));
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
function gearPage(app) { return home(app, S.gearOf(app.state, app.page.id) ? app.page.id : null); }
const about = (app, g) => { const p = product(g.id); sheet(p.name, close => detail(app, g, close)); };

/** 한 걸음 안쪽: 헤드, 무대, 받은 날과 규격 */
function detail(app, g, close = () => {}) {
  const { state } = app, p = product(g.id), isHead = p.kind === 'head', on = S.poseOf(state, g.uid), drum = isHead && S.drumWith(state, g.uid);
  const since = g.at ? state.sessions.reduce((n, s) => (s.startedAt >= g.at ? n + s.seconds : n), 0) : 0;
  const swap = () => sheet('헤드', shut => {
    const mine = state.gear.filter(x => product(x.id)?.kind === 'head' && headFits(x, g)), pick = uid => { S.fitHead(state, g.uid, uid); app.save(); shut(); close(); app.render(); hit(state, g.uid, PART_OF[p.kind]); };
    const row = (uid, name, value, img) => h('button', { class: 'line gearline', 'aria-pressed': String((g.head ?? null) === uid), onclick: () => pick(uid) }, img, h('span', { class: 'what' }, name), value && h('span', { class: 'value' }, value), (g.head ?? null) === uid && icon('check', 20));
    return [h('div', { class: 'lines' }, row(null, '기본 헤드', '', null), mine.map(x => { const at = S.drumWith(state, x.uid); return row(x.uid, label(x), at && at !== g ? `${product(at.id).name}에 있음` : '', thumb(x)); })),
      h('button', { class: 'btn quiet', onclick: () => { shut(); close(); go(app, 'goods', { id: 'head' }); } }, `${inches(p)}″ 헤드 보러 가기`)];
  });
  const fit = () => sheet('끼울 북', shut => {
    const drums = state.gear.filter(x => product(x.id) && isDrum(product(x.id)) && headFits(g, x));
    if (!drums.length) return h('p', {}, `${g.size}″ 북이 아직 없어.`);
    return h('div', { class: 'lines' }, drums.map(x => h('button', { class: 'line gearline', onclick: () => {
      const off = x === drum; S.fitHead(state, x.uid, off ? null : g.uid); app.save(); shut(); close();
      if (off) app.render(); else go(app, 'gear', { id: x.uid }); // 끼웠으면 그 북을 바로 보여 준다
    } }, thumb(x), h('span', { class: 'what' }, label(x)), x === drum && h('span', { class: 'value' }, '빼기'))));
  });
  return [h('div', { class: 'lines' },
    isDrum(p) && !p.made && line('헤드', S.headOf(state, g)?.name ?? '기본 헤드', swap),
    isHead && line('끼운 북', drum ? product(drum.id).name : '없음', fit),
    onFloor(p) && line(on ? '무대에서 빼기' : '무대에 놓기', '', () => { if (on) S.takeOff(state, g.uid); else { S.putOn(state, g.uid); chosen = g.uid; } app.save(); close(); if (on) { app.render(); toast('무대에서 뺐어.'); } else go(app, 'setup'); })),
  facts([['받은 날', g.at && shortDate(dayKey(g.at))], ['받은 뒤로 연습', since >= 60 && spell(since)], ...specOf(p, g)])];
}
