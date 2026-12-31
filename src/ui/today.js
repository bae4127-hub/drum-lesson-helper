// 오늘: 지금까지의 연습 시간과 직접 적은 할 일. 무엇을 먼저 할지는 앱이 고르지 않는다.
import { h, icon, toast, sheet, field, ask, line, writeLine, figure, calm, noIme } from './dom.js';
import { installLine } from './install.js';
import * as S from '../store.js';
import { matchItem, findItem } from '../course.js';
import { themeOf } from '../themes.js';
import { themesPage } from './themes.js';
import { settleSheet } from './diary.js';
import { weekChart, logPage, dayPage, historyPage, recordDays, goalFrom, holdStep, HOLD_MS } from './log.js';
import { clampBpm } from '../sequencer.js';
import { dayKey, addDays, daysUntil, spell, fullDate, WEEKDAYS } from '../time.js';

let opened = null; // 펼쳐 둔 할 일

export function render(app) {
  const page = app.page?.name, today = dayKey();
  if (page === 'themes') return themesPage(app);
  if (page === 'log') return logPage(app, today);
  if (page === 'day') return dayPage(app, app.page.day);
  if (page === 'history') return historyPage(app);
  const { state } = app, tasks = S.openTasks(state, today);
  const wait = S.pendingSeconds(state), { seconds } = S.totals(state, today), now = S.daySeconds(state, today);
  const parcels = S.arrivedOrders(state).length, recorded = recordDays(state).length > 0;
  const add = title => { state.tasks.push(S.makeTask({ title })); app.save(); app.render(); document.querySelector('.write input')?.focus(); };
  const time = (cls, label, sec) => h('p', { class: cls }, h('span', { class: 'label' }, label), h('span', { class: 'figure' }, figure(sec ? spell(sec) : '0분')));
  return h('div', { class: 'page today' },
    h('div', { class: 'hero' },
      h('header', { class: 'top' }, h('h1', { class: 'date' }, fullDate(today)),
        h('button', { class: 'iconbtn', 'aria-label': '설정', onclick: () => settings(app) }, icon('gear', 22))),
      recorded && [
        h('div', { class: 'today-times' }, time('today-all', '전체 시간', seconds), time('today-now', '오늘 한 시간', now)),
        weekChart(app, today, () => goalSheet(app))]),
    recorded && h('button', { type: 'button', class: 'btn today-open', onclick: () => app.go('today', { name: 'log' }) }, '오늘의 연습'),
    h('div', { class: 'lines' }, // 비면 숨는다
      parcels > 0 && line('택배 도착', `${parcels}개`, () => app.go('omuel', { name: 'courier' })), installLine(app)),
    h('section', { class: 'tasks' },
      !tasks.length && h('h2', { class: 'ask' }, '오늘 연습할 것'),
      h('ul', { class: 'lines' }, tasks.map(t => row(app, t, today))),
      writeLine('추가', add, { label: '연습할 것 추가' })),
    h('div', { class: 'lines' }, wait >= 1 && !app.practice.running && line('정산 전 연습', spell(wait, true), () => settleSheet(app)), lessonLine(app, today)),
    S.trialOn(state) && h('button', { type: 'button', class: 'today-trial', onclick: () => trialSheet(app) }, '임시를 해제할까요?'));
}

/** 적어 둔 레슨 노트가 없는 지난 레슨이 있으면 바로 적는 화면으로, 아니면 노트 목록으로 간다. */
function lessonLine(app, today) {
  const { lessons, noteDraft, settings: { lessonDay } } = app.state;
  if (noteDraft) return line('작성 중인 레슨 노트', '', () => app.go('lessons', { name: 'new' }));
  const left = lessonDay === null ? null : daysUntil(lessonDay, today), last = left === null ? null : addDays(today, left === 0 ? 0 : left - 7);
  const due = last && !lessons.some(l => l.date >= last);
  return line(due ? '레슨 노트 작성' : '레슨 노트', left === null ? '' : left ? `레슨까지 ${left}일` : '오늘 레슨', () => app.go('lessons', due ? { name: 'new' } : null));
}

// ── 임시 해제 ─────────────────────────────────────────
/** 4초 동안 누르고 있어야 풀린다. 채워지던 빛은 손을 떼면 빠진다. */
function trialSheet(app) {
  let p = 0, down = false, frame = 0, last = 0;
  const fill = h('i', { 'aria-hidden': 'true' }), text = h('span', {}, '해제하기');
  sheet('임시 해제', close => {
    const paint = () => {
      fill.style.transform = `scaleX(${calm() ? 0 : p})`;
      text.textContent = calm() && down ? String(Math.ceil((1 - p) * HOLD_MS / 1000)) : '해제하기';
    };
    const tick = t => {
      p = holdStep(p, Math.min(100, Math.max(0, t - last)), down);
      last = t;
      paint();
      if (p >= 1) {
        frame = 0;
        S.endAllTrials(app.state);
        app.save(); close(); app.render();
        return toast('임시 해제 완료');
      }
      frame = down || p > 0 ? requestAnimationFrame(tick) : 0;
    };
    const hold = on => {
      if (on === down) return;
      down = on;
      paint();
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const key = e => e.key === ' ' || e.key === 'Enter';
    const button = h('button', { type: 'button', class: 'today-hold', 'data-instant': true,
      onpointerdown: e => { if (e.button) return; button.setPointerCapture(e.pointerId); hold(true); },
      onpointermove: e => { const r = button.getBoundingClientRect(); if (down && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top - 24 || e.clientY > r.bottom + 24)) hold(false); },
      onpointerup: () => hold(false), onpointercancel: () => hold(false), onlostpointercapture: () => hold(false), onblur: () => hold(false),
      onkeydown: e => { if (!key(e)) return; e.preventDefault(); if (!e.repeat) hold(true); },
      onkeyup: e => { if (key(e)) { e.preventDefault(); hold(false); } },
      oncontextmenu: e => e.preventDefault(),
    }, fill, text);
    return [h('p', { class: 'sub' }, '삭제: 빌린 악기·택배·놀이방 도구 / 유지: 산 것과 연습 기록'), button];
  }, { onclose: () => cancelAnimationFrame(frame) });
}

// ── 할 일 하나 ────────────────────────────────────────
export const describe = t => [t.measures && `${t.measures}마디`,
  t.startBpm && t.goalBpm ? `${t.startBpm} → ${t.goalBpm} BPM` : t.startBpm ? `시작 ${t.startBpm} BPM` : t.goalBpm ? `목표 ${t.goalBpm} BPM` : null,
  t.curBpm && t.curBpm !== t.startBpm && `최근 ${t.curBpm}`].filter(Boolean).join(' · ');

function row(app, t, today) {
  const { state } = app, done = t.status !== 'todo', open = opened === t.id && !done, sec = S.taskSeconds(state, t.id, today);
  const score = t.itemId ?? matchItem(t.title), spec = describe(t); // 이름을 아는 연습이면 악보를 이어 준다
  const audible = t.lessonId && t.atSec !== null && state.lessons.find(l => l.id === t.lessonId)?.audio;
  return h('li', { class: done ? 'done' : open ? 'open' : '' },
    h('button', { class: 'line', 'aria-expanded': done ? null : String(open), disabled: done, onclick: () => { opened = open ? null : t.id; app.render(); } },
      h('span', { class: 'what' }, t.title), done ? icon('check', 20) : sec >= 60 && h('span', { class: 'value' }, spell(sec))),
    open && h('div', { class: 'inner' },
      spec && h('p', { class: 'sub' }, spec), t.how && h('p', { class: 'said' }, t.how), t.passRule && h('p', { class: 'said' }, t.passRule),
      h('button', { class: 'btn primary', onclick: () => app.practice.startTask(t.id) }, t.itemId ? '악보 열기' : '시작'),
      h('div', { class: 'links' },
        !t.itemId && score && h('button', { onclick: () => app.go('learn', { name: 'item', id: score, taskId: t.id }) }, '악보'),
        audible && h('button', { onclick: () => app.playLesson(t.lessonId, t.atSec) }, '녹음'),
        h('button', { onclick: () => app.pass(t.id) }, '완료'),
        h('button', { onclick: () => taskForm(app, t) }, '수정'))));
}

/** 할 일을 자세히 적거나 고친다. */
export function taskForm(app, t) {
  const bpm = (label, v) => h('input', { type: 'number', inputmode: 'numeric', min: 20, max: 300, value: v ?? '', 'aria-label': label });
  const f = {
    title: h('input', { value: t.title, required: true, maxlength: 60 }), how: h('textarea', { rows: 2, value: t.how, maxlength: 200 }),
    measures: h('input', { value: t.measures ?? '', maxlength: 20 }), startBpm: bpm('시작 빠르기', t.startBpm), goalBpm: bpm('목표 빠르기', t.goalBpm),
    passRule: h('input', { value: t.passRule ?? '', maxlength: 80 }),
  };
  const num = el => (el.value ? clampBpm(Number(el.value)) : null);
  sheet('할 일', close => h('form', { onsubmit: e => {
    e.preventDefault();
    const title = f.title.value.trim(), startBpm = num(f.startBpm);
    if (!title) return;
    if (startBpm !== t.startBpm) t.curBpm = null;
    Object.assign(t, { title, how: f.how.value.trim(), measures: f.measures.value.trim() || null, startBpm, goalBpm: num(f.goalBpm), passRule: f.passRule.value.trim() });
    close(); app.save(); app.render();
  } },
    field('연습', f.title), field('방법', f.how), field('마디', f.measures),
    h('div', { class: 'field' }, h('span', {}, 'BPM'), h('div', { class: 'row' }, f.startBpm, h('i', { class: 'arrow' }, '→'), f.goalBpm)),
    field('완료 기준', f.passRule),
    h('button', { class: 'btn primary' }, '저장'),
    h('button', { type: 'button', class: 'btn quiet danger', onclick: () => {
      const at = app.state.tasks.indexOf(t);
      app.state.tasks.splice(at, 1);
      close(); app.save(); app.render();
      toast('삭제 완료', { label: '되돌리기', run: () => { app.state.tasks.splice(at, 0, t); app.save(); app.render(); } });
    } }, '삭제')));
}

// ── 설정 ──────────────────────────────────────────────
/** 하루 목표를 시간과 분으로 바로 적는다. 적는 동안은 칸을 고쳐 쓰지 않는다. */
function goalRow(app) {
  const set = app.state.settings;
  const box = label => h('input', { type: 'text', inputmode: 'numeric', maxlength: 3, autocomplete: 'off', enterkeyhint: 'done', 'aria-label': `하루 목표 ${label}`,
    onfocus: e => e.target.select(), onkeydown: e => { noIme(e); if (e.key === 'Enter' && !e.defaultPrevented) e.target.blur(); }, oninput: () => read(), onchange: () => show() });
  const hours = box('시간'), minutes = box('분');
  const show = () => { hours.value = Math.floor(set.goalMinutes / 60); minutes.value = set.goalMinutes % 60; };
  const read = () => { const v = goalFrom(hours.value, minutes.value); if (v !== null) { set.goalMinutes = v; app.save(); } };
  show();
  return h('div', { class: 'line today-goal' }, h('span', { class: 'what' }, '하루 목표'), hours, h('span', {}, '시간'), minutes, h('span', {}, '분'));
}
const goalSheet = app => sheet('목표', () => h('div', { class: 'lines' }, goalRow(app)), { onclose: app.render });

function settings(app) {
  const { state } = app, set = state.settings;
  const change = (key, v) => { set[key] = v; app.save(); };
  const pick = (label, items, value, run) => { const el = h('select', { 'aria-label': label, onchange: e => run(e.target.value) }, items.map(([v, name]) => h('option', { value: v }, name))); el.value = String(value); return h('label', { class: 'line' }, h('span', { class: 'what' }, label), el); };
  sheet('설정', close => h('div', { class: 'lines' },
    h('label', { class: 'line' }, h('span', { class: 'what' }, '이름'), h('input', { value: set.name, maxlength: 20, oninput: e => change('name', e.target.value.trim()) })),
    pick('레슨 요일', [['', '없음'], ...WEEKDAYS.map((name, id) => [id, `${name}요일`])], set.lessonDay ?? '', v => change('lessonDay', v === '' ? null : Number(v))),
    goalRow(app),
    line('테마', themeOf(state.theme).name, () => { close(); app.go('today', { name: 'themes' }); }),
    state.sessions.length > 0 && line('연습 기록 복사', '', () => copyRecord(state)),
    line('백업 저장', '', () => backup(state)),
    h('label', { class: 'line' }, h('span', { class: 'what' }, '백업 불러오기'), icon('next', 18), h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', onchange: async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let next = null;
      try { next = S.restore(JSON.parse(await file.text())); } catch { /* 아래에서 안내 */ }
      if (!next) return toast('레슨도우미 백업 파일 아님');
      close();
      ask('백업으로 교체', `현재 기록 삭제 · 백업: 연습 ${next.sessions.length}번, 할 일 ${next.tasks.length}개`, '교체', () => app.replaceState(next));
    } })),
    h('p', { class: 'sub' }, '기록 저장 위치: 이 기기 · 녹음은 백업 제외')), { onclose: app.render });
}

/** 노트나 다른 AI에 붙여 넣을 수 있게 연습 기록만 글로 옮긴다. 레슨 노트와 통장은 넣지 않는다. */
async function copyRecord(state) {
  try { await navigator.clipboard.writeText(recordText(state)); toast(`연습 ${state.sessions.length}번 복사 완료`); }
  catch { toast('복사 실패'); }
}
export const recordText = state => [...state.sessions].sort((a, b) => a.startedAt - b.startedAt).map(s => {
  const name = (findItem(s.itemId) ?? S.findScore(state, s.itemId))?.name ?? state.tasks.find(t => t.id === s.taskId)?.title ?? '자유 연습';
  return [s.day, name, spell(s.seconds), s.startBpm === s.endBpm ? `${s.endBpm} BPM` : `${s.startBpm} → ${s.endBpm} BPM`].join(' | ');
}).join('\n');

async function backup(state) {
  const file = new File([JSON.stringify(state)], `레슨도우미-백업-${dayKey()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
