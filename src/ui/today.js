// 오늘: 지금까지의 연습 시간과 직접 적은 할 일. 무엇을 먼저 할지는 앱이 고르지 않는다.
import { h, icon, toast, sheet, field, choices, ask, line, writeLine, figure } from './dom.js';
import { installLine } from './install.js';
import { parcelLines } from './shop.js';
import * as S from '../store.js';
import { matchItem, findItem } from '../course.js';
import { themeOf } from '../themes.js';
import { themesPage } from './themes.js';
import { diaryPage, settleSheet } from './diary.js';
import { clampBpm } from '../sequencer.js';
import { dayKey, addDays, daysUntil, weekday, spell, fullDate, WEEKDAYS } from '../time.js';

let opened = null; // 펼쳐 둔 할 일

export function render(app) {
  if (app.page?.name === 'themes') return themesPage(app);
  if (app.page?.name === 'diary') return diaryPage(app);
  const { state } = app, today = dayKey(), tasks = S.openTasks(state, today);
  const wait = S.pendingSeconds(state), { seconds, avg } = S.totals(state, today), now = S.daySeconds(state, today);
  const add = title => { state.tasks.push(S.makeTask({ title })); app.save(); app.render(); document.querySelector('.write input')?.focus(); };
  return h('div', { class: 'page today' },
    h('div', { class: 'hero' },
      h('header', { class: 'top' }, h('h1', { class: 'date' }, fullDate(today)),
        h('button', { class: 'iconbtn', 'aria-label': '설정', onclick: () => settings(app) }, icon('gear', 22))),
      seconds > 0 && [
        h('p', { class: 'figure huge', 'aria-label': `지금까지 ${spell(seconds)}` }, figure(spell(seconds))),
        h('p', { class: 'sub' }, `하루 평균 ${spell(avg)} · 오늘 ${now ? spell(now) : '0분'}`),
        week(state, today)]),
    parcelLines(app), installLine(app),
    h('section', { class: 'tasks' },
      !tasks.length && h('h2', { class: 'ask' }, '오늘 뭘 연습할 거야?'),
      h('ul', { class: 'lines' }, tasks.map(t => row(app, t, today))),
      writeLine('적기', add, { label: '연습할 것 적기' })),
    h('div', { class: 'lines' }, wait >= 1 && !app.practice.running && line('아직 정산하지 않은 연습', spell(wait), () => settleSheet(app)), lessonLine(app, today),
      state.diary.length > 0 && line('연습 일지', `${state.diary.length}`, () => app.go('today', { name: 'diary' }))));
}

function week(state, today) {
  const goal = state.settings.goalMinutes, days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const mins = days.map(d => Math.floor(S.daySeconds(state, d) / 60)), top = Math.max(goal, ...mins);
  return h('div', { class: 'week', role: 'img', 'aria-label': `최근 7일: ${days.map((d, i) => `${WEEKDAYS[weekday(d)]} ${mins[i]}분`).join(', ')}` },
    days.map((d, i) => h('div', { class: d === today ? 'day now' : 'day' },
      h('i', { class: mins[i] >= goal ? 'bar full' : 'bar', style: { '--v': mins[i] / top } }), h('span', {}, WEEKDAYS[weekday(d)]))));
}

/** 레슨 날이 지났는데 적은 것이 없으면 바로 적는 화면으로, 아니면 노트 목록으로 간다. */
function lessonLine(app, today) {
  const { lessons, noteDraft, settings: { lessonDay } } = app.state;
  if (noteDraft) return line('쓰던 레슨 노트', '', () => app.go('lessons', { name: 'new' }));
  const left = lessonDay === null ? null : daysUntil(lessonDay, today), last = left === null ? null : addDays(today, left === 0 ? 0 : left - 7);
  const due = last && !lessons.some(l => l.date >= last);
  return line(due ? '레슨 적기' : '레슨 노트', left === null ? '' : left ? `레슨까지 ${left}일` : '오늘 레슨', () => app.go('lessons', due ? { name: 'new' } : null));
}

// ── 할 일 하나 ────────────────────────────────────────
export const describe = t => [t.measures && `${t.measures}마디`,
  t.startBpm && t.goalBpm ? `${t.startBpm} → ${t.goalBpm} BPM` : t.startBpm ? `${t.startBpm} BPM부터` : t.goalBpm ? `${t.goalBpm} BPM까지` : null,
  t.curBpm && t.curBpm !== t.startBpm && `지난번 ${t.curBpm}`].filter(Boolean).join(' · ');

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
        h('button', { onclick: () => app.pass(t.id) }, '끝냈어'),
        h('button', { onclick: () => taskForm(app, t) }, '고치기'))));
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
    field('무엇을', f.title), field('어떻게', f.how), field('마디', f.measures),
    h('div', { class: 'field' }, h('span', {}, 'BPM'), h('div', { class: 'row' }, f.startBpm, h('i', { class: 'arrow' }, '→'), f.goalBpm)),
    field('언제 끝난 걸로 할지', f.passRule),
    h('button', { class: 'btn primary' }, '저장'),
    h('button', { type: 'button', class: 'btn quiet danger', onclick: () => ask('할 일을 지울까?', `"${t.title}"`, '지우기', () => {
      app.state.tasks = app.state.tasks.filter(x => x !== t);
      close(); app.save(); app.render();
    }) }, '지우기')));
}

// ── 설정 ──────────────────────────────────────────────
function printNotes(tasks) {
  document.getElementById('notes')?.remove();
  document.body.append(h('div', { id: 'notes' }, tasks.map(t =>
    h('section', {}, h('h2', {}, t.title), h('p', { class: 'spec' }, describe(t)), t.how && h('p', {}, t.how), t.passRule && h('p', {}, `□ ${t.passRule}`)))));
  window.print();
}

function settings(app) {
  const { state } = app, set = state.settings, todo = state.tasks.filter(t => t.status === 'todo');
  const change = (key, v) => { set[key] = v; app.save(); };
  const pick = (label, items, value, run) => { const el = h('select', { 'aria-label': label, onchange: e => run(e.target.value) }, items.map(([v, name]) => h('option', { value: v }, name))); el.value = String(value); return h('label', { class: 'line' }, h('span', { class: 'what' }, label), el); };
  sheet('설정', close => h('div', { class: 'lines' },
    h('label', { class: 'line' }, h('span', { class: 'what' }, '이름'), h('input', { value: set.name, maxlength: 20, oninput: e => change('name', e.target.value.trim()) })),
    pick('레슨 요일', [['', '없음'], ...WEEKDAYS.map((name, id) => [id, `${name}요일`])], set.lessonDay ?? '', v => change('lessonDay', v === '' ? null : Number(v))),
    pick('하루 목표', [...new Set([5, 10, 15, 20, 30, 40, 50, 60, 90, 120, set.goalMinutes])].sort((a, b) => a - b).map(n => [n, `${n}분`]), set.goalMinutes, v => change('goalMinutes', Number(v))),
    line('테마', themeOf(state.theme).name, () => { close(); app.go('today', { name: 'themes' }); }),
    todo.length > 0 && line('할 일 인쇄', '', () => printNotes(todo)),
    state.sessions.length > 0 && line('연습 기록 복사', '', () => copyRecord(state)),
    line('백업 저장', '', () => backup(state)),
    h('label', { class: 'line' }, h('span', { class: 'what' }, '백업 불러오기'), icon('next', 18), h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', onchange: async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let next = null;
      try { next = S.restore(JSON.parse(await file.text())); } catch { /* 아래에서 안내 */ }
      if (!next) return toast('레슨도우미 백업 파일이 아니야.');
      ask('백업으로 바꿀까?', `지금 기록이 연습 ${next.sessions.length}번, 할 일 ${next.tasks.length}개가 든 백업으로 바뀌어.`, '바꾸기', () => { app.replaceState(next); close(); });
    } })),
    h('p', { class: 'sub' }, '기록은 이 기기에만 있어. 녹음은 백업에 들어가지 않아.')), { onclose: app.render });
}

/** 노트나 다른 AI에 붙여 넣을 수 있게 연습 기록만 글로 옮긴다. 레슨 노트와 통장은 넣지 않는다. */
async function copyRecord(state) {
  try { await navigator.clipboard.writeText(recordText(state)); toast(`연습 ${state.sessions.length}번을 복사했어.`); }
  catch { toast('복사하지 못했어.'); }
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
