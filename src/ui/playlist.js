// 재생목록, 무대 화면, 색으로 보기
import { h, icon, toast, sheet, field, stepper, toggle, ask, line, writeLine } from './dom.js';
import { lcd } from './lcd.js';
import * as S from '../store.js';
import { clock } from '../time.js';

const sign = song => `${song.rhythm.beats}/${song.rhythm.den}`;
const switches = (app, redraw) => {
  const flip = key => on => { app.state.stage[key] = on; app.save(); redraw(); };
  return [toggle('곡 자동으로 넘기기', app.state.stage.auto, flip('auto')), toggle('마디 끝을 기다리지 않고 바꾸기', app.state.stage.now, flip('now'))];
};

export function listPage(app) {
  const { state, practice } = app;
  const screen = lcd(app), list = h('ol', { class: 'lines songs' });
  const go = h('button', { class: 'btn go', onclick: () => practice.toggle() });
  const tick = () => { if (go.dataset.on === String(practice.running)) return; go.dataset.on = String(practice.running); go.replaceChildren(icon(practice.running ? 'stop' : 'play', 26), practice.running ? '멈추기' : '시작'); if (!practice.running) screen.stop(); };
  function draw() {
    const songs = S.songsOf(state);
    screen.draw(); tick();
    go.hidden = !songs.length;
    list.replaceChildren(...songs.map((p, i) => h('li', { class: p.id === practice.songId ? 'song on' : 'song' },
      h('button', { class: 'line', 'aria-pressed': String(p.id === practice.songId), onclick: () => { practice.pickSong(p); draw(); } },
        h('b', { class: 'figure' }, p.rhythm.bpm), h('span', { class: 'what' }, p.name), h('span', { class: 'value' }, `${sign(p)} · ${p.bars}마디`)),
      h('button', { class: 'iconbtn', 'aria-label': `${p.name} 고치기`, onclick: () => songSheet(app, p, draw, i, songs.length) }, icon('more', 20)))));
  }
  const add = writeLine('지금 리듬을 이름 붙여 저장', name => { practice.songId = S.addSong(state, name).id; app.save(); draw(); }, { maxlength: 30, label: '리듬 이름' });
  draw();
  app.live = { tick, redraw: draw, bpm: screen.drawBpm, beat: screen.beat };
  return { tools: h('button', { class: 'iconbtn', 'aria-label': '목록 바꾸기', onclick: () => listSheet(app) }, icon('more')), screen: screen.el,
    rest: [h('div', {}, state.lists.length > 1 && h('h3', {}, state.lists.find(l => l.id === state.listId).name), list, add), go] };
}

function newList(app) {
  const name = h('input', { maxlength: 20, 'aria-label': '목록 이름' });
  sheet('새 목록', close => h('form', { onsubmit: e => {
    e.preventDefault();
    if (!name.value.trim()) return;
    const l = { id: S.newId(), name: name.value.trim() };
    app.state.lists.push(l); app.state.listId = l.id; app.save(); close();
  } }, field('이름', name), h('button', { class: 'btn primary' }, '만들기')), { onclose: app.render });
}

function listSheet(app) {
  const { state } = app, l = state.lists.find(x => x.id === state.listId);
  sheet('재생목록', close => [
    h('div', { class: 'lines' }, state.lists.map(x => line(x.name, x === l ? '지금' : '', () => { state.listId = x.id; app.save(); close(); })), line('새 목록', '', () => { close(); newList(app); })),
    field('이름', h('input', { value: l.name, maxlength: 20, oninput: e => { l.name = e.target.value.trim() || l.name; app.save(); } })),
    h('div', {}, switches(app, () => {})),
    state.lists.length > 1 && h('button', { class: 'btn quiet danger', onclick: () => ask('목록을 지울까?', `"${l.name}"과 그 안의 곡 ${S.songsOf(state).length}개가 지워져.`, '지우기', () => { S.removeList(state, l.id); app.save(); close(); }) }, '이 목록 지우기')], { onclose: app.render });
}

function songSheet(app, p, redraw, i, n) {
  sheet(p.name, close => [
    field('이름', h('input', { value: p.name, maxlength: 30, oninput: e => { p.name = e.target.value.trim() || p.name; app.save(); } })),
    stepper('자동으로 넘어갈 때까지', p.bars, { min: 1, max: 200, unit: '마디', onchange: v => { p.bars = v; app.save(); } }),
    h('div', { class: 'row' },
      h('button', { class: 'btn', disabled: i === 0, onclick: () => { S.moveSong(app.state, p.id, -1); app.save(); close(); } }, '위로'),
      h('button', { class: 'btn', disabled: i === n - 1, onclick: () => { S.moveSong(app.state, p.id, 1); app.save(); close(); } }, '아래로')),
    h('button', { class: 'btn', onclick: () => { p.rhythm = structuredClone(app.state.rhythm); app.save(); toast('지금 리듬으로 바꿨어.'); } }, '지금 리듬으로 바꾸기'),
    h('button', { class: 'btn quiet danger', 'aria-label': `${p.name} 지우기`, onclick: () => { app.state.presets = app.state.presets.filter(x => x !== p); app.save(); close(); } }, '지우기')], { onclose: redraw });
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
  const go = h('button', { class: 'btn go', onclick: () => (app.practice.running ? app.practice.stop() : app.practice.start()) });
  return { go, draw() { const on = app.practice.running; if (go.dataset.on === String(on)) return false; go.dataset.on = String(on); go.replaceChildren(icon(on ? 'stop' : 'play', 28), on ? '멈추기' : '시작'); return true; } };
};

export function stageView(app) {
  const { state, practice } = app, screen = lcd(app, { edit: false }), tiles = h('div', { class: 'tiles' }), play = playButton(app);
  const time = h('b', { class: 'elapsed' });
  const draw = () => {
    const songs = S.songsOf(state);
    screen.draw();
    tiles.replaceChildren(...songs.map((p, i) => h('button', { 'aria-pressed': String(p.id === practice.songId), onclick: () => { practice.pickSong(p); draw(); } },
      h('small', {}, `${i + 1}.`), h('small', {}, sign(p)), h('b', {}, p.rhythm.bpm), h('span', {}, `${p.bars}마디`), h('strong', {}, p.name))));
    if (!songs.length) tiles.replaceChildren(h('p', { class: 'empty' }, '재생목록이 비었어.'));
  };
  const tick = () => { time.textContent = clock(practice.total); if (play.draw() && !practice.running) screen.stop(); };
  full(app, 'stage-mode', '무대 화면', [h('div', { class: 'stage-top' }, h('p', { class: 'name' }, state.lists.find(l => l.id === state.listId).name), screen.el), tiles, h('div', { class: 'stage-foot row' }, time, play.go)], { redraw: () => { draw(); tick(); }, tick, beat: screen.beat });
}

/** 멀리서도 보이게 박을 화면 가득 색으로 보여 준다. */
export function colorView(app) {
  const cols = h('div', { class: 'cols' }), play = playButton(app), bpm = h('b', { class: 'elapsed' });
  const draw = () => { bpm.textContent = `${app.state.rhythm.bpm} BPM`; cols.replaceChildren(...app.state.rhythm.accents.map(lv => h('i', { 'data-level': lv }))); };
  full(app, 'color-mode', '색으로 보기', [cols, h('div', { class: 'stage-foot row' }, bpm, play.go)], { redraw: () => { draw(); play.draw(); }, tick: play.draw, beat(ev) {
    if (ev.sub || ev.poly !== undefined) return;
    [...cols.children].forEach((c, i) => { c.classList.toggle('on', i === ev.beat); c.classList.toggle('mute', ev.silent); });
  } });
}
