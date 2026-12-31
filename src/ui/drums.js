// 내 드럼: 방의 가구에서 악기를 꺼내 치고, 헤드를 갈아 끼우고, 무대에 놓고, 안 쓰는 것은 보관함에 넣는다.
import { h, icon, toast, sheet, line, head, calm } from './dom.js';
import { drumStage, VIEWS } from './stage.js';
import { roomStage } from './room.js';
import { unlock, stroke, sing } from '../audio.js';
import { voiceOf } from '../play/made.js';
import { giveOut } from '../clicks.js';
import { product, KINDS, PART_OF, HIGH, SIDES, isDrum, hasBottom, onFloor, kindName, inches, headFits, shopPhoto, specOf, plyOf } from '../gear.js';
import { strokeAt, canStrike, blend } from '../room.js';
import * as S from '../store.js';
import { sizeOf, stock } from '../models.js';
import { SHAPES } from '../shapes.js';
import { headSkin } from '../prints.js';
import { wornFilm } from '../wear.js';
import { won } from '../game.js';
import { dayKey, shortDate, spell } from '../time.js';
import { render as galleryPage } from './gallery.js';

const PAGES = { setup: setupPage, gear: gearPage, gallery: galleryPage };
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
  let timer = 0, editing = false; const past = []; // past 편집하는 동안 한 일. 나중 것부터 되돌린다
  const flush = () => { if (timer) { clearTimeout(timer); timer = 0; app.save(); } };
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; app.save(); }, SAVE_MS); };
  const strike = (id, s) => {
    const sound = play(state, id, s); // 소리가 먼저
    if (S.countHits(state, id)) sound.then(stop => { if (stop) giveOut(state, id, stop); stage?.sync(); });
    if (S.wears(state, id)) later();
    return sound;
  };
  const stage = roomStage(state, { start: uid ? { uid } : spotAt, onpick: id => go(app, 'gear', { id }), onwalk: b => { spotAt = { type: b.type, n: b.n }; }, onstrike: strike, onstash: stash, onrack: move, ondoor: later, onfail: () => { view.replaceChildren(plain(app, now)); el.classList.add('flat'); } });
  const view = h('div', { class: 'stagebox room-view' }), el = h('div', { class: 'page room' }, h('header', { class: 'hero top' }, back, title, tools), view);
  let now = null;
  /** 편집: 악기를 누르면 보관함에 들어가고, 아래에 늘어선 것을 누르면 방으로 돌아온다. */
  function stash(id) { const pose = S.poseOf(state, id); hide(id); past.push(() => { if (!unstash(id)) return false; if (pose && !S.poseOf(state, id)) { state.setup.push(pose); app.save(); } return true; }); bar(); }
  function hide(id) { S.putAway(state, id); app.save(); stage?.stash(id); }
  function unstash(id) { if (!S.gearOf(state, id)?.stored) return false; S.putAway(state, id, false); app.save(); stage?.unstash(id); bar(); return true; }
  const fetch_ = id => { unstash(id); past.push(() => { const g = S.gearOf(state, id); if (g && !g.stored) hide(id); return Boolean(g); }); bar(); };
  /** 악기를 옮겨 놓았다. 편집 밖에서는 알림에서 되돌린다. */
  function move(racks, id) { const old = state.racks, undo = () => { state.racks = old; app.save(); stage.sync(); stage.find(id); return true; }; state.racks = racks; app.save(); if (editing) { past.push(undo); bar(); } else toast('자리 이동', { label: '되돌리기', run: undo }); }
  function undo() { while (past.length && !past.pop()()); bar(); }
  function edit(on) { editing = on; past.length = 0; el.classList.toggle('editing', on); bar(); stage?.edit(on, () => (tray.offsetWidth < view.offsetWidth ? { r: tray.offsetWidth, b: 0 } : { r: 0, b: tray.offsetHeight })); }
  function bar() {
    const kept = state.gear.filter(g => g.stored && product(g.id)), seen = kept.length < state.gear.length;
    tools.replaceChildren(...(editing ? [past.length > 0 && h('button', { 'aria-label': '되돌리기', onclick: undo }, icon('undo', 22)), h('button', { class: 'done', onclick: () => edit(false) }, '완료')] : [state.gear.length > 0 && h('button', { onclick: () => edit(true) }, '편집'), state.gear.some(x => onFloor(product(x.id)) && !x.stored) && h('button', { onclick: () => go(app, 'setup') }, '세팅'),
      h('button', { onclick: () => go(app, 'gallery') }, '전시장')]).filter(Boolean));
    if (!now) title.textContent = editing ? '편집' : '내 드럼';
    tray.hidden = !stage; tray.inert = !editing; const x = tray.scrollLeft; tray.replaceChildren(h('small', {}, '보관함'), kept.length ? '' : h('span', { class: 'empty' }, '비어 있음'), ...kept.reverse().map(g => tile(thumb(g), product(g.id).name, () => fetch_(g.uid), { 'aria-label': `${product(g.id).brand} ${product(g.id).name} 꺼내기` }))); tray.scrollLeft = x;
    none.hidden = seen; none.firstChild.textContent = state.gear.length ? '모두 보관함에 있음' : '소장 악기 없음'; none.lastChild.hidden = state.gear.length > 0;
    if (!stage) view.replaceChildren(plain(app, now, editing && { stash, unstash: fetch_ }));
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
    if (g) { const p = product(g.id); plate.onclick = () => about(app, g); plate.replaceChildren(h('small', {}, p.brand), h('b', {}, p.name), h('span', {}, g.size ? `${g.size}″` : p.size ?? ''), icon('up', 20)); if (was !== id) feet(g); }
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
  if (g) { const p = product(g.id), pic = h('img', { src: shopPhoto(p, g.finish), alt: '' }), tap = () => { const sound = play(state, g.uid, strokeAt(p.kind, 0)); if (S.countHits(state, g.uid)) sound.then(stop => stop && giveOut(state, g.uid, stop)); if (S.wears(state, g.uid)) app.save(); };
    return h('div', { class: 'plain' }, canStrike(p.kind) ? h('button', { class: 'display', 'aria-label': `${p.name} 치기`, onclick: tap }, pic) : h('div', { class: 'display' }, pic), h('h2', {}, `${p.brand} ${p.name}`), detail(app, g)); }
  if (!state.gear.length) return h('div', { class: 'plain stack' }, h('p', { class: 'ask' }, '소장 악기 없음'), h('button', { class: 'btn primary', onclick: () => app.go('omuel', { name: 'shop' }) }, '악기점 가기'));
  const row = (x, value, run) => h('li', {}, line(label(x), value, () => run(x.uid), { lead: thumb(x), cls: 'gearline' })), seen = sorted(state);
  if (!seen.length && !edit) return h('p', { class: 'plain ask' }, '모두 보관함에 있음');
  return h('ul', { class: 'lines plain' }, seen.map(x => (edit ? row(x, '넣기', edit.stash) : row(x, '', id => go(app, 'gear', { id })))), edit && state.gear.filter(x => x.stored && product(x.id)).map(x => row(x, '꺼내기', edit.unstash)));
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

/** 끼울 헤드, 또는 끼울 북 한 줄. 누르면 바로 끼워진다. */
const strip = (title, tiles) => h('section', { class: 'gear-strip', 'aria-label': title }, h('h3', {}, title), h('div', {}, tiles));
/** 북의 상피와 하피. 두 자리가 나란히 있고, 고른 자리에 끼울 것이 바로 밑에 늘어선다. 끼우면 그 소리가 나고 창은 그대로라 이어서 견줄 수 있다. */
function films(app, g, close, onfit) {
  const { state } = app, p = product(g.id), two = hasBottom(p), on = s => g[S.SLOT[s]] ?? null, marks = {}, row = h('div'), size = `${inches(p)}″`;
  let side = 'top';
  const fade = el => { if (!calm()) el.animate([{ opacity: 0 }, { opacity: 1 }], 240); };
  const where = x => { const d = S.drumWith(state, x.uid); return !d || on(side) === x.uid ? '' : d === g ? SIDES.find(([s]) => s !== side)[1] : product(d.id).name; }; // 이 헤드가 지금 끼워진 곳
  /** 위에서 내려다본 헤드. 친 자국까지 그대로 보여서 얼마나 닳았는지는 따로 적지 않는다. */
  const skin = (uid, s, size) => { const x = product(S.gearOf(state, uid)?.id), spec = x ? { ...SHAPES[x.id], ply: plyOf(x) } : stock(p.kind, s), { r } = sizeOf(p), c = headSkin(spec, x?.brand, marks[uid ?? s] ??= wornFilm(spec, r, S.wornLook(state, { ...g, [S.SLOT[s]]: uid }, s), 256), { r: r * 1000, size }); c.className = 'heads-skin'; return c; };
  const put = uid => { S.fitHead(state, g.uid, uid, side); hit(state, g.uid, PART_OF[p.kind]); app.save(); draw(); onfit?.(); requestAnimationFrame(() => room?.stage?.sync()); }; // 소리가 먼저. 3D를 다시 만드는 일은 그다음
  const choice = x => { const at = h('small'), b = tile(skin(x?.uid ?? null, side, 168), x ? product(x.id).name : '기본', () => put(x?.uid ?? null)); b.append(at); return Object.assign(b, { draw() { b.setAttribute('aria-pressed', String(on(side) === (x?.uid ?? null))); at.textContent = x ? where(x) : ''; } }); };
  const places = two ? SIDES.map(([s, name]) => Object.assign(h('button', { onclick: () => { if (side === s) return; side = s; lay(); } }), { draw() {
    const uid = on(s), x = S.gearOf(state, uid), first = !this.firstChild; this.setAttribute('aria-pressed', String(side === s));
    if (this.on === uid) return;
    this.on = uid; this.replaceChildren(skin(uid, s, 336), h('small', {}, name), h('b', {}, x ? product(x.id).name : '기본')); if (!first) fade(this);
  } })) : [];
  const draw = () => { for (const b of [...places, ...row.children]) b.draw?.(); };
  function lay() {
    const mine = state.gear.filter(x => product(x.id)?.kind === 'head' && (!x.stored || x.uid === on(side)) && headFits(x, g, side)), name = two ? SIDES.find(([s]) => s === side)[1] : '헤드';
    row.replaceChildren(choice(null), ...mine.map(choice), tile(icon('plus', 22), `${size} ${name}`, () => { close(); app.go('omuel', { name: 'goods', id: 'head', only: { size: [size], ...(two && { side: [side === 'top' ? name : `${p.kind === 'snare' ? '스네어' : '톰'} ${name}`] }) } }); }, { 'aria-label': `악기점의 ${size} ${name}` }));
    draw(); fade(row); requestAnimationFrame(() => { const b = row.querySelector('[aria-pressed=true]'); row.scrollLeft = b.offsetLeft - row.firstChild.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; });
  }
  lay();
  return h('section', { class: 'heads', 'aria-label': '헤드' }, two ? h('div', { class: 'heads-places', role: 'group', 'aria-label': '자리' }, places) : h('h3', {}, '헤드'), h('div', { class: 'gear-strip' }, row));
}

/** 강화 한 줄. 누르면 바로 되고, 이미 했거나 찢어지고 깨졌으면 줄이 없다. 돈이 모자라면 모자라는 만큼이 적힌다. */
function firm(app, g) {
  const { state } = app, p = product(g.id), name = p.kind === 'cowbell' ? '카우벨 강화' : hasBottom(p) ? '상피 강화' : '헤드 강화', cost = h('span', { class: 'value' });
  const done = () => { app.save(); el.draw(); }, run = () => { const uid = S.strengthen(state, g.uid); if (!uid) return; done(); toast(`${name} 완료`, { label: '되돌리기', run: () => { if (S.undoStrengthen(state, uid)) done(); } }); };
  const el = h('button', { type: 'button', class: 'line', onclick: run }, h('span', { class: 'what' }, name), cost);
  el.draw = () => { const price = S.firmPrice(state, g.uid), short = price - S.balance(state); el.hidden = !price; el.disabled = short > 0; cost.textContent = short > 0 ? `${won(short)} 부족` : won(price); };
  el.draw(); return el;
}

/** 한 걸음 안쪽: 헤드, 무대, 받은 날과 규격 */
function detail(app, g, close = () => {}) {
  const { state } = app, p = product(g.id), on = S.poseOf(state, g.uid), hard = p.kind !== 'head' && S.wears(state, g.uid) && firm(app, g);
  const since = g.at ? state.sessions.reduce((n, s) => (s.startedAt >= g.at ? n + s.seconds : n), 0) : 0;
  /** 헤드를 끼울 북. 끼웠으면 그 북을 바로 보여 준다. */
  const drums = ([side, name]) => { const fits = state.gear.filter(x => product(x.id) && !x.stored && headFits(g, x, side)), drum = S.drumWith(state, g.uid, side);
    return fits.length > 0 && strip(p.side === 'both' ? `${name}로 끼울 북` : '끼울 북', fits.map(x => tile(thumb(x), product(x.id).name, () => { const off = x === drum; S.fitHead(state, x.uid, off ? null : g.uid, side); app.save(); close(); if (off) return app.render(); go(app, 'gear', { id: x.uid }); hit(state, x.uid, PART_OF[product(x.id).kind]); }, { 'aria-pressed': String(x === drum) }))); };
  return [isDrum(p) && !p.made && films(app, g, close, hard.draw), p.kind === 'head' && SIDES.map(drums), onFloor(p) && h('div', { class: 'lines' }, hard,
    line(on ? '무대에서 빼기' : '무대에 놓기', '', () => { if (on) S.takeOff(state, g.uid); else { S.putOn(state, g.uid); chosen = g.uid; } app.save(); close(); if (on) { app.render(); toast('무대에서 내림'); } else go(app, 'setup'); })),
  facts([['받은 날', g.at && shortDate(dayKey(g.at))], ['받은 뒤로 연습', since >= 60 && spell(since)], ...specOf(p, g)])];
}
