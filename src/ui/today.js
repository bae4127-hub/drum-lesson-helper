import { h, icon, toast, sheet, field, stepper, choices, ask } from './dom.js';
import { installCard } from './install.js';
import { taskForm } from './lessons.js';
import * as S from '../store.js';
import { matchItem } from '../course.js';
import { dayKey, addDays, daysUntil, weekday, WEEKDAYS } from '../time.js';

const BASICS = [
  { itemId: 'r1', title: '싱글 스트로크 롤', how: '오른손 왼손을 번갈아 한 번씩. 소리 크기와 스틱 높이를 똑같이.' },
  { itemId: 'r6', title: '더블 스트로크 롤', how: '오른손 두 번, 왼손 두 번. 두 번째 소리가 작아지지 않게.' },
  { itemId: 'r16', title: '싱글 패러디들', how: '오왼오오 왼오왼왼. 첫 음에만 악센트.' },
].map(b => ({ ...b, startBpm: 60, goalBpm: 80 }));

export function render(app) {
  const { state } = app;
  const today = dayKey();
  const tasks = S.todayTasks(state, today);
  const minutes = Math.floor(S.daySeconds(state, today) / 60);
  const days = S.streak(state, today);
  const { lessonDay, goalMinutes, name } = state.settings;
  const left = lessonDay === null ? null : daysUntil(lessonDay, today);

  return h('div', { class: 'page' },
    h('div', { class: 'hero' }, h('header', { class: 'top' },
      h('div', {},
        h('h1', {}, left === null ? '오늘 연습' : left === 0 ? '오늘은 레슨 날' : `레슨까지 ${left}일`),
        h('p', { class: 'sub' }, `${name ? `${name}, ` : ''}${minutes ? `오늘 ${minutes}분 연습했어` : '오늘은 아직 시작 전이야'}${days > 1 ? ` · ${days}일째 이어서` : ''}`)),
      h('button', { class: 'iconbtn', 'aria-label': '설정', onclick: () => settings(app) }, icon('gear'))),
    week(state, today, goalMinutes)),
    installCard(app),
    tasks.length
      ? h('ol', { class: 'cards', 'data-part': 'tasks' }, tasks.map(t => card(app, t, today)))
      : h('section', { class: 'empty', 'data-part': 'tasks' },
          h('p', {}, state.tasks.length ? '할 일을 모두 통과했어. 다음 레슨을 넣거나 하나 더 추가해 봐.' : '레슨 녹취록을 넣으면 여기에 오늘 할 일이 생겨.'),
          h('button', { class: 'btn primary', onclick: () => app.go('lessons', { name: 'add' }) }, '레슨 넣기'),
          !state.tasks.length && h('button', { class: 'btn', onclick: () => {
            state.tasks.push(...BASICS.map(b => S.makeTask(b)));
            app.save(); app.render();
          } }, '드럼 기본기 3개로 시작')),
    h('div', { class: 'row wrap', 'data-part': 'actions' },
      state.sessions.length > 0 && h('button', { class: 'btn quiet', onclick: () => app.sendReport() }, '부모님께 보내기'),
      h('button', { class: 'btn quiet', onclick: () => taskForm(app, null) }, icon('plus', 18), '할 일 추가'),
      tasks.length > 0 && h('button', { class: 'btn quiet', onclick: () => printNotes(tasks) }, '포스트잇 인쇄')));
}

function week(state, today, goal) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const mins = days.map(d => Math.floor(S.daySeconds(state, d) / 60));
  const top = Math.max(goal, ...mins);
  return h('section', { class: mins.some(Boolean) ? 'week' : 'week none', 'data-part': 'week', 'aria-label': `최근 7일 연습. 하루 목표 ${goal}분` },
    days.map((d, i) => h('div', { class: d === today ? 'day now' : 'day' },
      h('b', {}, mins[i] || ''),
      h('i', { class: mins[i] >= goal ? 'bar full' : 'bar', style: { '--v': mins[i] / top } }),
      h('span', {}, WEEKDAYS[weekday(d)]))));
}

function card(app, t, today) {
  const done = S.taskSeconds(app.state, t.id, today);
  const passed = t.status !== 'todo';
  const known = t.itemId ?? matchItem(t.title); // 이름을 아는 연습이면 악보를 이어 준다
  const audible = t.lessonId && t.atSec !== null && app.state.lessons.find(l => l.id === t.lessonId)?.audio;
  return h('li', { class: passed ? 'card passed' : 'card' },
    h('div', { class: 'card-head' },
      h('h2', {}, t.title),
      h('span', { class: 'time' }, passed ? '통과' : `${Math.floor(done / 60)}/${S.TASK_SECONDS / 60}분`)),
    h('progress', { max: S.TASK_SECONDS, value: Math.min(done, S.TASK_SECONDS), 'aria-label': '오늘 이 연습을 한 시간' }),
    describe(t),
    t.how && h('p', {}, t.how),
    !passed && h('p', { class: 'rule' }, `통과 기준: ${t.passRule}`),
    h('div', { class: 'row' },
      !t.itemId && known && h('button', { class: 'btn', onclick: () => app.go('learn', { name: 'item', id: known, taskId: t.id }) }, '악보 보기'),
      audible && h('button', { class: 'btn', onclick: () => app.playLesson(t.lessonId, t.atSec) }, icon('play', 18), '선생님 말씀'),
      !passed && h('button', { class: 'btn primary', onclick: () => app.practice.startTask(t.id) }, t.itemId ? '악보 열기' : '연습 시작')));
}

export function describe(t) {
  const bpm = t.startBpm && t.goalBpm ? `${t.startBpm} → ${t.goalBpm} BPM` : t.startBpm ? `${t.startBpm} BPM부터` : t.goalBpm ? `${t.goalBpm} BPM까지` : null;
  const parts = [t.measures && `${t.measures}마디`, bpm, t.curBpm && t.curBpm !== t.startBpm && `지난번 ${t.curBpm}`].filter(Boolean);
  return parts.length ? h('p', { class: 'spec' }, parts.join(' · ')) : null;
}

function printNotes(tasks) {
  document.getElementById('notes')?.remove();
  document.body.append(h('div', { id: 'notes' }, tasks.map(t =>
    h('section', {}, h('h2', {}, t.title), describe(t), t.how && h('p', {}, t.how), h('p', {}, `□ ${t.passRule}`)))));
  window.print();
}

function settings(app) {
  const { state } = app;
  const set = state.settings;
  sheet('설정', close => [
    field('이름', h('input', { value: set.name, maxlength: 20, oninput: e => { set.name = e.target.value.trim(); app.save(); } })),
    h('div', { class: 'field' }, h('span', {}, '레슨 요일'),
      choices('레슨 요일', WEEKDAYS.map((name, id) => ({ id, name })), set.lessonDay, id => { set.lessonDay = id; app.save(); })),
    stepper('하루 목표', set.goalMinutes, { min: 5, max: 180, step: 5, unit: '분', onchange: v => { set.goalMinutes = v; app.save(); } }),
    h('p', { class: 'hint' }, '자료는 이 기기에만 저장돼. 폰을 바꾸거나 앱을 지우기 전에 백업해 줘. 녹음 파일은 백업에 들어가지 않아.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => backup(state) }, '백업 저장'),
      h('label', { class: 'btn' }, '백업 불러오기',
        h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', onchange: async e => {
          const file = e.target.files[0];
          e.target.value = '';
          if (!file) return;
          let next = null;
          try { next = S.restore(JSON.parse(await file.text())); } catch { /* 아래에서 안내 */ }
          if (!next) return toast('레슨도우미 백업 파일이 아니야.');
          ask('백업으로 바꿀까?', `지금 있는 기록이 백업 내용으로 바뀌어. 백업에는 연습 ${next.sessions.length}번, 할 일 ${next.tasks.length}개가 있어.`, '바꾸기', () => { app.replaceState(next); close(); });
        } }))),
    h('button', { class: 'btn primary', onclick: () => close() }, '닫기'),
  ], { onclose: app.render });
}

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
