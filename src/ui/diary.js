// 정산과 연습 일지: 타이머에 쌓인 연습을 기록과 돈으로 옮기고, 그때 쓴 글을 보관한다.
import { h, sheet, field, ask, head, figure, toast } from './dom.js';
import { findItem } from '../course.js';
import { won } from '../game.js';
import { shortDate, spell } from '../time.js';
import * as S from '../store.js';

/** 쓰는 만큼 길어지는 칸 셋. 비워 두어도 된다. */
function writing(from, onchange) {
  const words = Object.fromEntries(S.WORDS.map(([k]) => [k, from?.[k] ?? '']));
  const grow = el => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
  const rows = S.WORDS.map(([k, name]) => field(name, h('textarea', { rows: 1, maxlength: 4000, value: words[k], oninput: e => { words[k] = e.target.value; grow(e.target); onchange?.(words); } })));
  const el = h('div', { class: 'words' }, rows);
  requestAnimationFrame(() => el.querySelectorAll('textarea').forEach(grow));
  return { el, words };
}
const nameOf = (state, r) => (r.itemId === 'sight' ? '악보 읽기' : (findItem(r.itemId) ?? S.findScore(state, r.itemId))?.name) ?? state.tasks.find(t => t.id === r.taskId)?.title ?? '자유 연습';

/** 타이머 옆의 초기화. 글을 쓰고 나서 정산한다. 그냥 닫으면 시간도 쓰던 글도 그대로 남는다. */
export function settleSheet(app) {
  const { state } = app, sum = S.pendingSeconds(state);
  if (sum < 1) return;
  const parts = new Map();
  for (const r of state.pending) { const name = nameOf(state, r); parts.set(name, (parts.get(name) ?? 0) + r.seconds); }
  let done = null, timer = 0;
  sheet('정산', close => {
    const { el, words } = writing(state.draft, w => { state.draft = { ...w }; clearTimeout(timer); timer = setTimeout(app.save, 600); });
    return [
      h('p', { class: 'figure huge' }, figure(spell(sum))),
      parts.size > 1 && h('dl', { class: 'facts' }, [...parts].map(([name, sec]) => h('div', {}, h('dt', {}, name), h('dd', {}, spell(sec))))),
      el,
      h('button', { class: 'btn primary', onclick: () => { done = S.settle(state, words); close(); } }, '정산하기')];
  }, { onclose: () => {
    clearTimeout(timer);
    app.save();
    app.render();
    if (done) sheet('정산', () => [
      h('p', { class: 'figure huge' }, figure(`+${won(done.wage + done.surprise)}`)),
      done.surprise > 0 && h('dl', { class: 'facts' }, h('div', {}, h('dt', {}, `연습 ${spell(done.seconds)}`), h('dd', {}, won(done.wage))), h('div', {}, h('dt', {}, '깜짝 상자'), h('dd', {}, won(done.surprise))))]);
  } });
}

/** 정산할 때 쓴 글을 날짜와 함께 모아 둔 곳 */
export function diaryPage(app) {
  const { diary } = app.state;
  return h('div', { class: 'page diary' }, head(app, '연습 일지'),
    diary.length ? [...diary].reverse().map(x => h('button', { class: 'entry', onclick: () => edit(app, x) },
      h('span', { class: 'when' }, shortDate(x.day), h('small', {}, spell(x.seconds))),
      S.WORDS.filter(([k]) => x[k]).map(([k, name]) => h('span', { class: 'part' }, h('small', {}, name), h('span', { class: 'said' }, x[k])))))
      : h('p', { class: 'ask' }, '정산할 때 쓴 글이 여기에 모여.'));
}
function edit(app, x) {
  sheet(shortDate(x.day), close => {
    const { el, words } = writing(x);
    return [el,
      h('button', { class: 'btn primary', onclick: () => { for (const k of Object.keys(words)) x[k] = words[k].trim(); close(); } }, '저장'),
      h('button', { class: 'btn quiet danger', onclick: () => ask('이 글을 지울까?', '연습 기록과 돈은 그대로야.', '지우기', () => {
        const i = app.state.diary.indexOf(x); S.dropDiary(app.state, x.id); close();
        toast('글을 지웠어.', { label: '되돌리기', run: () => { app.state.diary.splice(i, 0, x); app.save(); app.render(); } });
      }) }, '지우기')];
  }, { onclose: () => { app.save(); app.render(); } });
}
