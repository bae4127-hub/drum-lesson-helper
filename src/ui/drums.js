// 내 드럼: 방의 가구에서 악기를 꺼내 치고, 헤드를 갈아 끼우고, 무대에 놓고, 안 쓰는 것은 보관함에 넣는다.
import { h, icon, toast, sheet, line, head } from './dom.js';
import { drumStage, VIEWS } from './stage.js';
import { roomStage } from './room.js';
import { unlock, stroke, sing } from '../audio.js';
import { voiceOf } from '../play/made.js';
import { product, KINDS, PART_OF, HIGH, isDrum, onFloor, kindName, inches, headFits, shopPhoto, specOf } from '../gear.js';
import { strokeAt, canStrike, blend } from '../room.js';
import * as S from '../store.js';
import { sizeOf } from '../models.js';
import { dayKey, shortDate, spell } from '../time.js';

const PAGES = { setup: setupPage, gear: gearPage };
export const render = app => (PAGES[app.page?.name] ?? home)(app);
const go = (app, name, more) => app.go('drums', { name, ...more });

/** 화면에서 친 악기의 소리 */
const mute = () => toast('소리 불러오기 실패. 인터넷 연결 확인 필요');
export const hit = (state, uid, part, art = 'tap') => product(S.gearOf(state, uid).id).made ? play(state, uid, { force: 1, part }) : unlock().then(() => stroke({ part, art, force: 1, tone: S.toneAt(state, uid) })).catch(mute);
/** 손에 든 악기를 친 자리의 소리. 울림을 잡는 함수를 약속으로 돌려준다. own이면 헤드가 아니라 테의 소리라서 헤드의 음색을 섞지 않는다. */
const play = (state, uid, { tone, own, far, ...s }) => product(S.gearOf(state, uid).id).made ? unlock().then(() => sing(voiceOf(product(S.gearOf(state, uid).id), far ?? .5, s.part === 'snare'), s.force ?? 1)).catch(mute) : unlock().then(() => stroke({ ...s, tone: own ? tone : blend(S.toneAt(state, uid), tone) })).catch(mute);
export const facts = rows => h('dl', { class: 'facts' }, rows.filter(x => x?.[1]).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

const order = g => KINDS.findIndex(k => k.id === product(g.id).kind);
/** 방에 있는 것. 보관함에 넣은 것은 빠진다. */
const sorted = state => state.gear.filter(g => product(g.id) && !g.stored).sort((a, b) => order(a) - order(b));
const thumb = g => h('img', { src: shopPhoto(product(g.id), g.finish), alt: '', class: 'shot', loading: 'lazy', onerror: e => { e.target.style.visibility = 'hidden'; } });
const label = g => { const p = product(g.id); return [h('small', {}, p.brand), h('span', {}, `${p.name}${g.size ? ` ${g.size}″` : ''}`)]; };
/** 옆으로 넘겨 보는 그림 한 줄. 그림을 누르면 바로 된다. */
const tile = (pic, name, run, props = {}) => h('button', { class: 'gear-tile', onclick: run, ...props }, pic, h('span', {}, name));

// ── 방과 손에 든 악기: 한 화면 안에서 이어진다 ───
let room = null, spotAt = null; // spotAt: 마지막으로 서 있던 가구
const SAVE_MS = 1500;

function home(app, uid = null) {
  if (room && room.app === app && room.state === app.state && room.el.isConnected && !room.el.classList.contains('leaving')) { room.show(uid); return room.el; }
  const { state } = app, tools = h('nav', { class: 'room-tools', 'aria-label': '내 드럼 메뉴' }), back = h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.back() }, icon('back')), title = h('h1');
  const plate = h('button', { class: 'room-plate', 'aria-haspopup': 'dialog' }), foot = h('div', { class: 'room-foot' }), none = h('div', { class: 'room-none' }, h('p', { class: 'ask' }), h('button', { class: 'btn', onclick: () => app.go('omuel', { name: 'shop' }) }, '악기점 가기'));
  const tray = h('div', { class: 'room-tray', role: 'group', 'aria-label': '보관함' });
  let timer = 0, editing = false;
  const flush = () => { if (timer) { clearTimeout(timer); timer = 0; app.save(); } };
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; app.save(); }, SAVE_MS); };
  const strike = (id, s) => {
    const g = S.gearOf(state, id), sound = play(state, id, s); // 소리가 먼저
    if (isDrum(product(g.id))) { S.countHits(state, id); later(); }
    return sound;
  };
  const stage = roomStage(state, { start: uid ? { uid } : spotAt, onpick: id => go(app, 'gear', { id }), onwalk: b => { spotAt = { type: b.type, n: b.n }; }, onstrike: strike, onstash: stash, onrack: racks => { state.racks = racks; app.save(); }, onfail: () => { view.replaceChildren(plain(app, now)); el.classList.add('flat'); } });
  const view = h('div', { class: 'stagebox room-view' }), el = h('div', { class: 'page room' }, h('header', { class: 'hero top' }, back, title, tools), view);
  let now = null;
  /** 편집: 악기를 누르면 보관함에 들어가고, 아래에 늘어선 것을 누르면 방으로 돌아온다. */
  function stash(id) { const pose = S.poseOf(state, id); S.putAway(state, id); app.save(); stage?.stash(id); toast('보관함으로 이동', { label: '되돌리기', run: () => { unstash(id); if (pose && !S.poseOf(state, id)) { state.setup.push(pose); app.save(); } } }); bar(); }
  function unstash(id) { if (!S.gearOf(state, id)?.stored) return; S.putAway(state, id, false); app.save(); if (stage) stage.unstash(id); bar(); }
  function edit(on) { editing = on; el.classList.toggle('editing', on); bar(); stage?.edit(on, () => (tray.offsetWidth < view.offsetWidth ? { r: tray.offsetWidth, b: 0 } : { r: 0, b: tray.offsetHeight })); }
  function bar() {
    const kept = state.gear.filter(g => g.stored && product(g.id)), seen = kept.length < state.gear.length;
    tools.replaceChildren(...(editing ? [h('button', { class: 'done', onclick: () => edit(false) }, '완료')] : [state.gear.length > 0 && h('button', { onclick: () => edit(true) }, '편집'), state.gear.some(x => onFloor(product(x.id)) && !x.stored) && h('button', { onclick: () => go(app, 'setup') }, '세팅')]).filter(Boolean));
    if (!now) title.textContent = editing ? '편집' : '내 드럼';
    tray.hidden = !stage; tray.inert = !editing; const x = tray.scrollLeft; tray.replaceChildren(h('small', {}, '보관함'), kept.length ? '' : h('span', { class: 'empty' }, '비어 있음'), ...kept.reverse().map(g => tile(thumb(g), product(g.id).name, () => unstash(g.uid), { 'aria-label': `${product(g.id).brand} ${product(g.id).name} 꺼내기` }))); tray.scrollLeft = x;
    none.hidden = seen; none.firstChild.textContent = state.gear.length ? '모두 보관함에 있음' : '소장 악기 없음'; none.lastChild.hidden = state.gear.length > 0;
    if (!stage) view.replaceChildren(plain(app, now, editing && { stash, unstash }));
  }
  if (stage) tools.before(stage.names), view.append(stage.el, none, h('div', { class: 'room-held' }, foot, plate)); view.append(tray); if (!stage) el.classList.add('flat');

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
    if (g && editing) edit(false);
    el.classList.toggle('holding', Boolean(g)); back.hidden = !g; tools.hidden = Boolean(g); if (g) title.textContent = kindName(product(g.id).kind); bar();
    app.leave = flush;
    if (g) { const p = product(g.id); plate.onclick = () => about(app, g); plate.replaceChildren(h('small', {}, g.demo ? `${p.brand} · 예시` : p.brand), h('b', {}, p.name), h('span', {}, g.size ? `${g.size}″` : p.size ?? ''), icon('up', 20)); if (was !== id) feet(g); }
    if (!stage) return;
    stage.sync();
    if (g) stage.hold(id, !was && !room.shown || Boolean(was && was !== id)); else if (was) stage.release();
    room.shown = true;
  }
  room = { app, state, el, show, stage };
  show(uid);
  return el;
}

/** 3D를 그릴 수 없는 기기: 그림이 있는 목록. 편집할 때는 보관함에 있는 것도 아래에 이어진다. */
function plain(app, uid, edit = null) {
  const { state } = app, g = uid && S.gearOf(state, uid);
  if (g) { const p = product(g.id), pic = h('img', { src: shopPhoto(p, g.finish), alt: '' }), tap = () => { play(state, g.uid, strokeAt(p.kind, 0)); if (isDrum(p)) { S.countHits(state, g.uid); app.save(); } };
    return h('div', { class: 'plain' }, canStrike(p.kind) ? h('button', { class: 'display', 'aria-label': `${p.name} 치기`, onclick: tap }, pic) : h('div', { class: 'display' }, pic), h('h2', {}, `${p.brand} ${p.name}`), detail(app, g)); }
  if (!state.gear.length) return h('div', { class: 'plain stack' }, h('p', { class: 'ask' }, '소장 악기 없음'), h('button', { class: 'btn primary', onclick: () => app.go('omuel', { name: 'shop' }) }, '악기점 가기'));
  const row = (x, value, run) => h('li', {}, line(label(x), value, () => run(x.uid), { lead: thumb(x), cls: 'gearline' })), seen = sorted(state);
  if (!seen.length && !edit) return h('p', { class: 'plain ask' }, '모두 보관함에 있음');
  return h('ul', { class: 'lines plain' }, seen.map(x => (edit ? row(x, '넣기', edit.stash) : row(x, x.demo ? '예시' : '', id => go(app, 'gear', { id })))), edit && state.gear.filter(x => x.stored && product(x.id)).map(x => row(x, '꺼내기', edit.unstash)));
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
    panel.replaceChildren(state.setup.length ? '' : h('p', { class: 'sub' }, '빈 무대'),
      off.length ? h('ul', { class: 'lines' }, off.map(g => h('li', {}, h('button', { class: 'line gearline', onclick: () => { S.putOn(state, g.uid); chosen = g.uid; app.save(); app.render(); } }, thumb(g), h('span', { class: 'what' }, label(g)), h('span', { class: 'value' }, '놓기'))))) : '');
  }
  if (chosen) stage.select(chosen);
  draw();
  const reset = () => { const old = structuredClone(state.setup), put = () => { app.save(); app.render(); }; S.resetSetup(state); put(); toast('처음 자리로 정리', { label: '되돌리기', run: () => { state.setup = old; put(); } }); };
  return h('div', { class: 'page setup' }, head(app, '세팅', state.setup.length > 0 && h('button', { class: 'text-tool', onclick: reset }, '초기화')),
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
  const done = () => { app.save(); close(); app.render(); if (!isHead) hit(state, g.uid, PART_OF[p.kind]); };
  /** 끼울 헤드, 또는 끼울 북. 누르면 바로 끼워진다. */
  const strip = (title, tiles) => h('section', { class: 'gear-strip', 'aria-label': title }, h('h3', {}, title), h('div', {}, tiles));
  const heads = () => { const mine = state.gear.filter(x => product(x.id)?.kind === 'head' && (!x.stored || x.uid === g.head) && headFits(x, g)), pick = uid => { S.fitHead(state, g.uid, uid); done(); }, on = uid => ({ 'aria-pressed': String((g.head ?? null) === uid) });
    return strip('헤드', [tile(h('i'), '기본', () => pick(null), on(null)), mine.map(x => { const at = S.drumWith(state, x.uid); return tile(thumb(x), at && at !== g ? `${product(x.id).name} · ${product(at.id).name}` : product(x.id).name, () => pick(x.uid), on(x.uid)); }),
      tile(icon('plus', 22), `${inches(p)}″ 헤드`, () => { close(); app.go('omuel', { name: 'goods', id: 'head' }); }, { 'aria-label': `악기점의 ${inches(p)}″ 헤드` })]); };
  const drums = () => { const fits = state.gear.filter(x => product(x.id) && isDrum(product(x.id)) && !x.stored && headFits(g, x));
    return fits.length > 0 && strip('끼울 북', fits.map(x => tile(thumb(x), product(x.id).name, () => { const off = x === drum; S.fitHead(state, x.uid, off ? null : g.uid); if (off) return done(); app.save(); close(); go(app, 'gear', { id: x.uid }); hit(state, x.uid, PART_OF[product(x.id).kind]); }, { 'aria-pressed': String(x === drum) }))); }; // 끼웠으면 그 북을 바로 보여 준다
  return [isDrum(p) && !p.made && heads(), isHead && drums(), onFloor(p) && h('div', { class: 'lines' },
    line(on ? '무대에서 빼기' : '무대에 놓기', '', () => { if (on) S.takeOff(state, g.uid); else { S.putOn(state, g.uid); chosen = g.uid; } app.save(); close(); if (on) { app.render(); toast('무대에서 내림'); } else go(app, 'setup'); })),
  facts([['받은 날', g.at && shortDate(dayKey(g.at))], ['받은 뒤로 연습', since >= 60 && spell(since)], ...specOf(p, g)])];
}
