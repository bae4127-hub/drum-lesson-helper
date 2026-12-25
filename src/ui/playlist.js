// 재생목록, 무대 모드, 컬러 모드
import { h, icon, toast, sheet, field, stepper, toggle, ask } from './dom.js';
import { lcd } from './lcd.js';
import * as S from '../store.js';
import { clock } from '../time.js';

const sign = song => `${song.rhythm.beats}/${song.rhythm.den}`;
const switches = (app, redraw) => {
  const btn = (key, on, off) => h('button', { class: 'chip', 'aria-pressed': String(app.state.stage[key]), onclick: () => { app.state.stage[key] = !app.state.stage[key]; app.save(); redraw(); } }, app.state.stage[key] ? on : off);
  return h('div', { class: 'row' }, btn('auto', '자동 넘김 켬', '자동 넘김 끔'), btn('now', '바로 바꾸기', '마디 끝에 바꾸기'));
};

export function listPage(app) {
  const { state, practice } = app;
  const screen = lcd(app), list = h('ol', { class: 'songs' }), modes = h('div');
  const go = h('button', { class: 'btn go', onclick: () => practice.toggle() });
  const tick = () => { if (go.dataset.on === String(practice.running)) return; go.dataset.on = String(practice.running); go.replaceChildren(icon(practice.running ? 'stop' : 'play', 26), practice.running ? '멈추기' : '시작'); if (!practice.running) screen.stop(); };
  function draw() {
    const songs = S.songsOf(state);
    screen.draw(); tick();
    modes.replaceChildren(switches(app, draw));
    list.replaceChildren(...songs.map((p, i) => h('li', { class: p.id === practice.songId ? 'song-row on' : 'song-row' },
      h('button', { class: 'item', onclick: () => { practice.pickSong(p); draw(); } },
        h('b', { class: 'num' }, p.rhythm.bpm), h('span', { class: 'what' }, h('b', {}, p.name), h('small', {}, `${sign(p)} · ${p.bars}마디`))),
      h('button', { class: 'iconbtn', 'aria-label': `${p.name} 고치기`, onclick: () => songSheet(app, p, draw, i, songs.length) }, icon('edit', 20)))));
    if (!songs.length) list.replaceChildren(h('li', { class: 'empty' }, '아직 곡이 없어. 메트로놈을 맞춘 다음 여기서 저장해 봐.'));
  }
  const name = h('input', { placeholder: '예: 셔플 연습', maxlength: 30, 'aria-label': '리듬 이름' });
  const pick = h('select', { 'aria-label': '재생목록', onchange: e => { if (e.target.value === '+') return newList(app); state.listId = e.target.value; app.save(); app.render(); } },
    state.lists.map(l => h('option', { value: l.id }, l.name)), h('option', { value: '+' }, '+ 새 목록 만들기'));
  pick.value = state.listId;
  draw();
  app.live = { tick, redraw: draw, bpm: screen.drawBpm, beat: screen.beat };
  return { screen: screen.el, rest: [
    h('div', { class: 'row' }, pick, h('button', { class: 'btn', style: { flex: '0 0 auto' }, onclick: () => listSheet(app) }, '목록 고치기')),
    h('form', { class: 'row', onsubmit: e => {
      e.preventDefault();
      if (!name.value.trim()) return toast('이름을 적어 줘.');
      practice.songId = S.addSong(state, name.value).id;
      name.value = ''; app.save(); draw();
    } }, name, h('button', { class: 'btn', style: { flex: '0 0 auto' } }, '지금 설정 저장')),
    list, modes, h('div', { class: 'row' }, go, h('button', { class: 'btn', style: { flex: '0 0 auto', 'min-height': '62px' }, onclick: () => stageView(app) }, icon('stage', 20), '무대 모드'))] };
}

function newList(app) {
  const name = h('input', { maxlength: 20, placeholder: '예: 연주회', 'aria-label': '목록 이름' });
  sheet('새 목록', close => h('form', { onsubmit: e => {
    e.preventDefault();
    if (!name.value.trim()) return toast('이름을 적어 줘.');
    const l = { id: S.newId(), name: name.value.trim() };
    app.state.lists.push(l); app.state.listId = l.id; app.save(); close();
  } }, field('목록 이름', name), h('button', { class: 'btn primary' }, '만들기')), { onclose: app.render });
}

function listSheet(app) {
  const { state } = app, l = state.lists.find(x => x.id === state.listId);
  sheet('목록 고치기', close => [
    field('이름', h('input', { value: l.name, maxlength: 20, oninput: e => { l.name = e.target.value.trim() || l.name; app.save(); } })),
    state.lists.length > 1 && h('button', { class: 'btn danger', onclick: () => ask('목록을 지울까?', `"${l.name}"과 그 안의 곡 ${S.songsOf(state).length}개가 지워져.`, '지우기', () => { S.removeList(state, l.id); app.save(); close(); }) }, '이 목록 지우기'),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기')], { onclose: app.render });
}

function songSheet(app, p, redraw, i, n) {
  sheet(p.name, close => [
    field('이름', h('input', { value: p.name, maxlength: 30, oninput: e => { p.name = e.target.value.trim() || p.name; app.save(); } })),
    stepper('자동으로 넘어갈 때까지', p.bars, { min: 1, max: 200, unit: '마디', onchange: v => { p.bars = v; app.save(); } }),
    h('div', { class: 'row' },
      h('button', { class: 'btn', disabled: i === 0, onclick: () => { S.moveSong(app.state, p.id, -1); app.save(); close(); } }, '위로'),
      h('button', { class: 'btn', disabled: i === n - 1, onclick: () => { S.moveSong(app.state, p.id, 1); app.save(); close(); } }, '아래로')),
    h('button', { class: 'btn', onclick: () => { p.rhythm = structuredClone(app.state.rhythm); app.save(); toast('지금 메트로놈 설정으로 바꿨어.'); } }, '지금 메트로놈 설정으로 바꾸기'),
    h('button', { class: 'btn danger', 'aria-label': `${p.name} 지우기`, onclick: () => { app.state.presets = app.state.presets.filter(x => x !== p); app.save(); close(); } }, '지우기'),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기')], { onclose: redraw });
}

/** 화면 전체를 덮는 보기. 가로로 돌려도 된다. */
function full(app, cls, title, build, live) {
  const box = h('dialog', { class: `stage-view ${cls}`, 'aria-label': title });
  const done = () => { if (!box.isConnected) return; app.overlay = null; const f = document.getElementById('flash'), t = document.getElementById('toast'); for (const el of [f, t]) if (box.contains(el)) document.body.append(el); box.remove(); app.render(); };
  const close = () => { box.close(); done(); };
  box.append(h('button', { class: 'iconbtn close', 'aria-label': '닫기', onclick: close }, icon('close')), ...[build].flat());
  box.addEventListener('close', done);
  document.body.append(box);
  box.showModal();
  app.overlay = live;
  live.redraw?.(); live.tick?.();
}
const playButton = app => {
  const go = h('button', { class: 'btn go', onclick: () => (app.practice.running ? app.practice.stop({ quiet: true }) : app.practice.start()) });
  return { go, draw() { const on = app.practice.running; if (go.dataset.on === String(on)) return false; go.dataset.on = String(on); go.replaceChildren(icon(on ? 'stop' : 'play', 28), on ? '멈추기' : '시작'); return true; } };
};

export function stageView(app) {
  const { state, practice } = app, screen = lcd(app, { edit: false }), tiles = h('div', { class: 'tiles' }), modes = h('div'), play = playButton(app);
  const time = h('b', { class: 'elapsed' });
  const draw = () => {
    const songs = S.songsOf(state);
    screen.draw();
    modes.replaceChildren(switches(app, draw));
    tiles.replaceChildren(...songs.map((p, i) => h('button', { 'aria-pressed': String(p.id === practice.songId), onclick: () => { practice.pickSong(p); draw(); } },
      h('small', {}, `${i + 1}.`), h('small', {}, sign(p)), h('b', {}, p.rhythm.bpm), h('span', {}, `${p.bars}마디`), h('strong', {}, p.name))));
    if (!songs.length) tiles.replaceChildren(h('p', { class: 'empty' }, '재생목록에 곡을 저장하면 여기에서 한 번에 고를 수 있어.'));
  };
  const tick = () => { time.textContent = clock(practice.elapsed); if (play.draw() && !practice.running) screen.stop(); };
  full(app, 'stage-mode', '무대 모드', [h('div', { class: 'stage-top' }, h('p', { class: 'name' }, `무대 모드 · ${state.lists.find(l => l.id === state.listId).name}`), screen.el), tiles, h('div', { class: 'stage-foot' }, modes, h('div', { class: 'row' }, time, play.go))], { redraw: () => { draw(); tick(); }, tick, beat: screen.beat });
}

/** 멀리서도 보이게 박을 화면 가득 색으로 보여 준다. */
export function colorView(app) {
  const cols = h('div', { class: 'cols' }), play = playButton(app), bpm = h('b', { class: 'elapsed' });
  const draw = () => { bpm.textContent = `${app.state.rhythm.bpm} BPM`; cols.replaceChildren(...app.state.rhythm.accents.map(lv => h('i', { 'data-level': lv }))); };
  full(app, 'color-mode', '컬러 모드', [cols, h('div', { class: 'stage-foot row' }, bpm, play.go)], { redraw: () => { draw(); play.draw(); }, tick: play.draw, beat(ev) {
    if (ev.sub || ev.poly !== undefined) return;
    [...cols.children].forEach((c, i) => { c.classList.toggle('on', i === ev.beat); c.classList.toggle('mute', ev.silent); });
  } });
}
