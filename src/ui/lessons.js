// 레슨 노트: 빈 종이에 직접 쓴다. 앱은 묻기만 하고, 적은 것을 간직하고, 걸린 시간을 센다.
import { h, icon, toast, sheet, ask, line, writeLine, head } from './dom.js';
import { describe, taskForm } from './today.js';
import * as S from '../store.js';
import { putAudio, deleteAudio } from '../persist.js';
import { parseTranscript } from '../transcript.js';
import { won } from '../game.js';
import { dayKey, shortDate, clock, spell } from '../time.js';

export function render(app) {
  const page = app.page, lesson = page?.name === 'lesson' && app.state.lessons.find(l => l.id === page.id);
  return page?.name === 'new' ? writePage(app) : page?.name === 'done' ? donePage(app) : lesson ? lessonPage(app, lesson) : listPage(app);
}

const firstLine = l => (l.note ?? '').trim().split('\n')[0] || (l.transcript ? '녹취록' : '');

function listPage(app) {
  const { lessons, tasks, noteDraft } = app.state, done = tasks.filter(t => t.status !== 'todo').length;
  return h('div', { class: 'page' }, head(app, '레슨 노트'),
    h('div', { class: 'lines' },
      line(noteDraft ? '이어 쓰기' : '새로 쓰기', '', () => app.go('lessons', { name: 'new' }), { cls: 'strong' }),
      [...lessons].sort((a, b) => (a.date < b.date ? 1 : -1)).map(l => line([h('small', {}, shortDate(l.date)), h('span', { class: 'said' }, firstLine(l))], '', () => app.go('lessons', { name: 'lesson', id: l.id }), { cls: 'two' }))),
    done > 0 && h('div', { class: 'lines' }, line('끝낸 일', `${done}개`, () => app.go('lessons', { name: 'done' }))));
}

// ── 쓰기: 한 번에 한 가지만 묻는다 ────────────────────
function writePage(app) {
  const { state } = app, draft = state.noteDraft ??= { date: dayKey(), step: 1, note: '', todos: [] };
  const keep = () => { draft.at = Date.now(); app.save(); };
  app.leave = () => { if (!draft.note.trim() && !draft.todos.length && state.noteDraft === draft) { state.noteDraft = null; app.save(); } };
  const to = step => { draft.step = step; keep(); app.render(); scrollTo(0, 0); };
  if (draft.step === 1) {
    const next = h('button', { class: 'btn primary', hidden: !draft.note.trim(), onclick: () => to(2) }, '다음');
    const text = h('textarea', { class: 'paper-text', 'aria-label': '레슨에서 배운 것', value: draft.note, oninput: e => { draft.note = e.target.value; next.hidden = !draft.note.trim(); grow(e.target); keep(); } });
    grow(text);
    return h('div', { class: 'page note-page' }, head(app, '',
      h('input', { type: 'date', class: 'when', 'aria-label': '레슨 날짜', value: draft.date, max: dayKey(), onchange: e => { if (e.target.value) { draft.date = e.target.value; keep(); } } })),
      h('h2', { class: 'ask' }, '뭘 배웠어?'), text, next);
  }
  const left = state.tasks.filter(t => t.status === 'todo');
  return h('div', { class: 'page note-page' },
    h('header', { class: 'hero top' }, h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => to(1) }, icon('back')), h('h1', {}, shortDate(draft.date))),
    h('h2', { class: 'ask' }, '그래서 뭘 할 거야?'),
    h('div', {},
      h('ul', { class: 'lines' }, draft.todos.map((title, i) => h('li', { class: 'line' }, h('span', { class: 'what' }, title),
        h('button', { class: 'iconbtn', 'aria-label': `${title} 빼기`, onclick: () => { draft.todos.splice(i, 1); keep(); app.render(); } }, icon('close', 18))))),
      writeLine('적기', title => { draft.todos.push(title); keep(); app.render(); document.querySelector('.write input')?.focus(); }, { label: '할 것 적기' })),
    left.length > 0 && h('section', {}, h('h3', {}, '아직 안 끝낸 것'), h('ul', { class: 'lines' }, left.map(t => h('li', { class: 'line' }, h('span', { class: 'what' }, t.title), h('span', { class: 'value' }, spell(S.taskSeconds(state, t.id))))))),
    h('button', { class: 'btn primary', onclick: () => {
      const typed = document.querySelector('.write input')?.value.trim(); // 적다가 바로 저장을 눌러도 잃지 않는다
      const lesson = { id: S.newId(), date: draft.date, note: draft.note.trim(), transcript: '', audio: null };
      state.lessons.push(lesson);
      for (const title of [...draft.todos, typed].filter(Boolean)) state.tasks.push(S.makeTask({ title }, lesson.id));
      state.noteDraft = null;
      app.save();
      app.go('today');
    } }, '저장'));
}
const grow = el => requestAnimationFrame(() => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; });

// ── 노트 하나 ─────────────────────────────────────────
function lessonPage(app, lesson) {
  const { state } = app, mine = state.tasks.filter(t => t.lessonId === lesson.id), lines = parseTranscript(lesson.transcript ?? '');
  const text = h('textarea', { class: 'paper-text', 'aria-label': '레슨에서 배운 것', placeholder: '뭘 배웠어?', value: lesson.note ?? '', oninput: e => { lesson.note = e.target.value; grow(e.target); app.save(); } });
  grow(text);
  const record = h('input', { type: 'file', accept: 'audio/*,.m4a,.mp3,.wav', class: 'hidden', onchange: async e => {
    const file = e.target.files[0];
    if (!file) return;
    try { await putAudio(lesson.id, file); } catch { return toast('저장 공간이 부족해서 녹음을 넣지 못했어.'); }
    lesson.audio = { name: file.name, type: file.type };
    navigator.storage?.persist?.();
    app.save(); app.render();
  } });
  return h('div', { class: 'page note-page' },
    head(app, shortDate(lesson.date), h('button', { class: 'iconbtn', 'aria-label': '더 보기', onclick: () => more(app, lesson) }, icon('more'))),
    text,
    mine.length > 0 && h('ul', { class: 'lines' }, mine.map(t => taskLine(app, t))),
    h('div', { class: 'lines' }, lesson.audio ? line('녹음 듣기', '', () => app.playLesson(lesson.id, 0))
      : h('label', { class: 'line' }, h('span', { class: 'what' }, '녹음 넣기'), icon('next', 18), record)),
    lesson.unclear?.length > 0 && h('section', {}, h('h3', {}, '물어볼 것'), h('ul', { class: 'lines' }, lesson.unclear.map(u => h('li', { class: 'line' }, u)))),
    lines.length > 0 && h('details', {}, h('summary', {}, '녹취록'),
      h('ul', { class: 'script' }, lines.map(l => h('li', {},
        l.atSec !== null && (lesson.audio
          ? h('button', { 'aria-label': `${clock(l.atSec)}부터 듣기`, onclick: () => app.playLesson(lesson.id, l.atSec) }, clock(l.atSec))
          : h('time', {}, clock(l.atSec))),
        h('span', {}, l.speaker && h('b', {}, `${l.speaker} `), l.text))))));
}
const more = (app, lesson) => sheet(shortDate(lesson.date), close => h('div', { class: 'lines' },
  line('레슨 지우기', '', () => ask('이 레슨을 지울까?', '글, 녹음, 이 레슨에서 적은 할 일이 지워져. 연습 시간과 번 돈은 남아.', '지우기', () => {
    S.removeLesson(app.state, lesson.id);
    if (lesson.audio) deleteAudio(lesson.id).catch(() => toast('녹음 파일을 지우지 못했어.'));
    close(); app.save(); app.back();
  }), { cls: 'danger' })));

const taskLine = (app, t) => h('li', {}, h('button', { class: 'line', onclick: () => taskSheet(app, t) },
  h('span', { class: 'what' }, t.title), h('span', { class: 'value' }, spell(S.taskSeconds(app.state, t.id))), t.status !== 'todo' && icon('check', 18)));

function taskSheet(app, t) {
  if (t.status === 'todo') return taskForm(app, t);
  const spec = describe(t);
  sheet(t.title, close => [
    h('p', { class: 'sub' }, [`${spell(S.taskSeconds(app.state, t.id))} 연습`, t.passedDay && `${shortDate(t.passedDay)}에 끝냄`].filter(Boolean).join(' · ')),
    spec && h('p', { class: 'sub' }, spec), t.how && h('p', { class: 'said' }, t.how),
    t.status === 'passed' && h('button', { class: 'btn', onclick: () => {
      const pay = S.confirmTask(app.state, t.id);
      close(); app.save(); app.render(); toast(`선생님 확인. +${won(pay)}`);
    } }, '선생님이 확인했어')]);
}

function donePage(app) {
  const list = app.state.tasks.filter(t => t.status !== 'todo').sort((a, b) => ((a.passedDay ?? '') < (b.passedDay ?? '') ? 1 : -1));
  return h('div', { class: 'page' }, head(app, '끝낸 일'), h('ul', { class: 'lines' }, list.map(t => taskLine(app, t))));
}
