import { h, icon, toast, sheet, field, ask } from './dom.js';
import { describe } from './today.js';
import { isAndroid } from './install.js';
import * as S from '../store.js';
import { putAudio, deleteAudio } from '../persist.js';
import { decodeText, parseTranscript, findCandidates, claudePrompt, parseClaudeAnswer } from '../transcript.js';
import { clampBpm } from '../sequencer.js';
import { dayKey, shortDate, clock } from '../time.js';

const STATUS = { todo: '연습 중', passed: '통과', confirmed: '선생님 확인' };

export function render(app) {
  const page = app.page;
  if (page?.name === 'add') return addPage(app);
  if (page?.name === 'review') return reviewPage(app, page.draft);
  const lesson = page?.name === 'lesson' && app.state.lessons.find(l => l.id === page.id);
  return lesson ? lessonPage(app, lesson) : listPage(app);
}

const back = (app, title, to) => h('header', { class: 'top hero' },
  h('button', { class: 'iconbtn', 'aria-label': '뒤로', onclick: () => app.go('lessons', to) }, icon('back')), h('h1', {}, title));

function listPage(app) {
  const { lessons, tasks } = app.state;
  const own = tasks.filter(t => !t.lessonId);
  return h('div', { class: 'page' },
    h('header', { class: 'top hero' }, h('h1', {}, '레슨')),
    h('button', { class: 'btn primary', 'data-part': 'add', onclick: () => app.go('lessons', { name: 'add' }) }, icon('plus', 18), '레슨 넣기'),
    h('div', { 'data-part': 'list' }, !lessons.length && h('p', { class: 'empty' }, '아직 넣은 레슨이 없어.'),
    h('ul', { class: 'list' }, [...lessons].sort((a, b) => (a.date < b.date ? 1 : -1)).map(l => {
      const mine = tasks.filter(t => t.lessonId === l.id);
      const done = mine.filter(t => t.status !== 'todo').length;
      return h('li', {}, h('button', { class: 'item', onclick: () => app.go('lessons', { name: 'lesson', id: l.id }) },
        h('b', {}, shortDate(l.date)), h('span', {}, `할 일 ${mine.length}개 중 ${done}개 통과`)));
    }))),
    own.length > 0 && h('section', { 'data-part': 'own' }, h('h2', {}, '직접 추가한 할 일'), h('ul', { class: 'cards' }, own.map(t => taskRow(app, t)))));
}

function addPage(app) {
  const date = h('input', { type: 'date', value: dayKey(), max: dayKey(), required: true });
  const audio = h('input', { type: 'file', accept: 'audio/*,.m4a,.mp3,.wav' });
  const text = h('textarea', { rows: 9, placeholder: '00:00:05 화자1\n패러디들은 60부터 천천히 해 보고…' });
  const file = h('input', { type: 'file', accept: '.txt,text/plain', class: 'hidden', onchange: async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    text.value = decodeText(await f.arrayBuffer());
    toast('녹취록을 불러왔어.');
  } });
  return h('div', { class: 'page' },
    back(app, '레슨 넣기'),
    h('form', { onsubmit: e => {
      e.preventDefault();
      const transcript = text.value.trim();
      const items = findCandidates(parseTranscript(transcript)).map(i => ({ ...i, keep: true }));
      app.go('lessons', { name: 'review', draft: { date: date.value, audio: audio.files[0] ?? null, transcript, items, unclear: [] } });
    } },
      field('레슨 날짜', date),
      field('녹음 파일 (없어도 돼)', audio, isAndroid ? '음성 녹음 앱으로 녹음한 파일을 골라 줘.' : '음성 메모에서 공유 → 파일에 저장을 누른 다음 골라 줘.'),
      field('녹취록', text, '시각이 함께 적힌 글이면 선생님이 말한 부분을 바로 들을 수 있어.'),
      h('label', { class: 'btn' }, '녹취록 파일(txt) 고르기', file),
      h('button', { class: 'btn primary' }, '할 일 찾기')));
}

function reviewPage(app, draft) {
  const list = h('ul', { class: 'cards' });
  const draw = () => list.replaceChildren(...draft.items.map(it => h('li', { class: it.keep ? 'card' : 'card off' },
    it.needsCheck && h('p', { class: 'warn' }, '녹취록에서 이 말을 찾지 못했어. 맞는지 확인해 줘.'),
    h('input', { class: 'title-input', value: it.title, 'aria-label': '할 일 제목', maxlength: 60, oninput: e => { it.title = e.target.value; } }),
    describe(it), it.how && h('p', {}, it.how),
    it.quote && h('blockquote', {}, it.atSec !== null && h('time', {}, clock(it.atSec)), it.quote),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => taskForm(app, it, patch => { Object.assign(it, patch); draw(); }) }, '고치기'),
      h('button', { class: 'btn', 'aria-pressed': String(!it.keep), onclick: () => { it.keep = !it.keep; draw(); } }, it.keep ? '빼기' : '다시 넣기')))));
  draw();
  const unclear = h('div');
  const drawUnclear = () => unclear.replaceChildren(draft.unclear.length
    ? h('section', { class: 'note' }, h('h2', {}, '다음 레슨에 물어볼 것'), h('ul', {}, draft.unclear.map(u => h('li', {}, u)))) : '');
  drawUnclear();

  return h('div', { class: 'page' },
    back(app, '할 일 확인'),
    h('p', {}, draft.items.length
      ? '레슨을 떠올리면서 맞는 것만 남겨 줘. 시키는 말처럼 들린 문장을 고른 거라 틀릴 수 있어.'
      : '시키는 말 같은 문장을 찾지 못했어. Claude로 정리하거나 직접 추가해 줘.'),
    draft.transcript && h('button', { class: 'btn', onclick: () => claudeSheet(draft, () => { draw(); drawUnclear(); }) }, 'Claude로 더 정확하게 정리'),
    list, unclear,
    h('button', { class: 'btn quiet', onclick: () => taskForm(app, null, item => { draft.items.push({ ...item, keep: true }); draw(); }) }, icon('plus', 18), '할 일 추가'),
    h('button', { class: 'btn primary', onclick: async e => {
      e.currentTarget.disabled = true;
      const lesson = { id: S.newId(), date: draft.date, transcript: draft.transcript, unclear: draft.unclear, audio: null };
      if (draft.audio) {
        try { await putAudio(lesson.id, draft.audio); lesson.audio = { name: draft.audio.name, type: draft.audio.type }; navigator.storage?.persist?.(); }
        catch { toast('녹음 파일은 저장하지 못했어. 공간이 부족할 수 있어. 할 일은 저장했어.'); }
      }
      app.state.lessons.push(lesson);
      for (const { keep, needsCheck, ...item } of draft.items) if (keep && item.title.trim()) app.state.tasks.push(S.makeTask({ ...item, title: item.title.trim() }, lesson.id));
      app.save();
      app.go('today');
    } }, '이대로 시작'));
}

function claudeSheet(draft, done) {
  const prompt = h('textarea', { rows: 4, readonly: true, value: claudePrompt(draft.transcript), 'aria-label': '복사할 내용' });
  const answer = h('textarea', { rows: 6, placeholder: '{"items": …}' });
  sheet('Claude로 정리', close => [
    h('ol', { class: 'steps' },
      h('li', {}, '아래 내용을 복사해서 Claude 앱에 붙여 넣어. 이름이나 사적인 이야기는 먼저 지워 줘.', prompt,
        h('button', { class: 'btn', onclick: async () => {
          prompt.select();
          try { await navigator.clipboard.writeText(prompt.value); } catch { document.execCommand('copy'); }
          toast('복사했어.');
        } }, '복사')),
      h('li', {}, 'Claude의 답을 전부 복사해서 여기에 붙여 넣어.', answer)),
    h('button', { class: 'btn primary', onclick: () => {
      try {
        const { items, unclear } = parseClaudeAnswer(answer.value, draft.transcript);
        draft.items = items.map(i => ({ ...i, keep: true }));
        draft.unclear = unclear;
        close(); done();
        toast(`할 일 ${items.length}개를 가져왔어.`);
      } catch (err) { toast(err.message); }
    } }, '가져오기'),
  ]);
}

function lessonPage(app, lesson) {
  const mine = app.state.tasks.filter(t => t.lessonId === lesson.id);
  const lines = parseTranscript(lesson.transcript);
  return h('div', { class: 'page' },
    back(app, shortDate(lesson.date)),
    lesson.audio && h('button', { class: 'btn', onclick: () => app.playLesson(lesson.id, 0) }, icon('play', 18), '녹음 처음부터 듣기'),
    mine.some(t => t.status === 'passed') && h('p', { class: 'note' }, '레슨에서 선생님께 보여 드리고 좋다고 하시면 "선생님 확인"을 눌러 줘. 50점이야.'),
    h('ul', { class: 'cards' }, mine.map(t => taskRow(app, t))),
    lesson.unclear?.length > 0 && h('section', { class: 'note' }, h('h2', {}, '선생님께 물어볼 것'), h('ul', {}, lesson.unclear.map(u => h('li', {}, u)))),
    lines.length > 0 && h('details', {}, h('summary', {}, '녹취록 보기'),
      h('ul', { class: 'script' }, lines.map(l => h('li', {},
        l.atSec !== null && (lesson.audio
          ? h('button', { 'aria-label': `${clock(l.atSec)}부터 듣기`, onclick: () => app.playLesson(lesson.id, l.atSec) }, clock(l.atSec))
          : h('time', {}, clock(l.atSec))),
        h('span', {}, l.speaker && h('b', {}, `${l.speaker} `), l.text))))),
    h('button', { class: 'btn quiet danger', onclick: () => ask('이 레슨을 지울까?', '녹음, 녹취록, 이 레슨의 할 일이 함께 지워져. 받은 점수와 연습 기록은 남아.', '지우기', () => {
      S.removeLesson(app.state, lesson.id);
      if (lesson.audio) deleteAudio(lesson.id).catch(() => toast('녹음 파일을 지우지 못했어.'));
      app.save(); app.go('lessons');
    }) }, '레슨 지우기'));
}

function taskRow(app, t) {
  const total = Math.floor(S.taskSeconds(app.state, t.id) / 60);
  return h('li', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, t.title), h('span', { class: `badge ${t.status}` }, STATUS[t.status])),
    describe(t), t.how && h('p', {}, t.how),
    h('p', { class: 'hint' }, `지금까지 ${total}분 연습`),
    h('div', { class: 'row wrap' },
      t.status === 'todo' && h('button', { class: 'btn primary', onclick: () => app.pass(t.id) }, '통과'),
      t.status === 'passed' && h('button', { class: 'btn primary', onclick: () => {
        const p = S.confirmTask(app.state, t.id);
        app.save(); app.render(); toast(`선생님 확인! +${p}점`);
      } }, '선생님 확인'),
      h('button', { class: 'btn', onclick: () => taskForm(app, t) }, '고치기')));
}

/** 할 일을 새로 쓰거나 고친다. onsave가 없으면 바로 저장한다. */
export function taskForm(app, task, onsave) {
  const t = task ?? {};
  const bpm = (label, v) => h('input', { type: 'number', inputmode: 'numeric', min: 20, max: 300, value: v ?? '', 'aria-label': label });
  const f = {
    title: h('input', { value: t.title ?? '', required: true, maxlength: 60 }),
    how: h('textarea', { rows: 2, value: t.how ?? '', maxlength: 200 }),
    measures: h('input', { value: t.measures ?? '', placeholder: '9~12', maxlength: 20 }),
    startBpm: bpm('시작 빠르기', t.startBpm), goalBpm: bpm('목표 빠르기', t.goalBpm),
    passRule: h('input', { value: t.passRule ?? S.DEFAULT_PASS_RULE, maxlength: 80 }),
  };
  const num = el => (el.value ? clampBpm(Number(el.value)) : null);
  sheet(task ? '할 일 고치기' : '할 일 추가', close => h('form', { onsubmit: e => {
    e.preventDefault();
    const patch = {
      title: f.title.value.trim(), how: f.how.value.trim(), measures: f.measures.value.trim() || null,
      startBpm: num(f.startBpm), goalBpm: num(f.goalBpm), passRule: f.passRule.value.trim() || S.DEFAULT_PASS_RULE,
    };
    if (!patch.title) return;
    close();
    if (onsave) return onsave(task ? patch : { quote: null, atSec: null, ...patch });
    if (task) Object.assign(task, patch, patch.startBpm !== task.startBpm && { curBpm: null });
    else app.state.tasks.push(S.makeTask(patch));
    app.save(); app.render();
  } },
    field('무엇을', f.title), field('어떻게', f.how), field('마디', f.measures),
    h('div', { class: 'field' }, h('span', {}, '빠르기 (BPM)'), h('div', { class: 'row' }, f.startBpm, '→', f.goalBpm)),
    field('통과 기준', f.passRule),
    h('div', { class: 'row' },
      task?.id && h('button', { type: 'button', class: 'btn danger', onclick: () => {
        app.state.tasks = app.state.tasks.filter(x => x !== task);
        close(); app.save(); app.render();
      } }, '지우기'),
      h('button', { class: 'btn primary' }, '저장'))));
}
