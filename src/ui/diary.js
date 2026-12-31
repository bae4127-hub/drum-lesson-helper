// 정산: 타이머에 쌓인 연습을 기록과 돈으로 옮기고, 그때 쓴 글을 고친다.
import { h, sheet, field, figure, toast } from './dom.js';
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
export const nameOf = (state, r) => (r.itemId === 'sight' ? '악보 읽기' : (findItem(r.itemId) ?? S.findScore(state, r.itemId))?.name) ?? state.tasks.find(t => t.id === r.taskId)?.title ?? '자유 연습';

/** 타이머 옆의 초기화. 글을 쓰고 나서 정산한다. 그냥 닫으면 시간도 쓰던 글도 그대로 남는다. */
export function settleSheet(app) {
  const { state } = app, sum = S.pendingSeconds(state);
  if (sum < 1) return;
  const bars = S.pendingBars(state);
  const parts = new Map();
  for (const r of state.pending) { const name = nameOf(state, r); parts.set(name, (parts.get(name) ?? 0) + r.seconds); }
  let done = null, timer = 0;
  sheet('연습 정산', close => {
    const { el, words } = writing(state.draft, w => { state.draft = { ...w }; clearTimeout(timer); timer = setTimeout(app.save, 600); });
    return [
      h('p', { class: 'settle-sum' }, h('span', { class: 'figure' }, figure(spell(sum, true))), bars > 0 && h('span', { class: 'sub' }, `${bars}마디`)),
      parts.size > 1 && h('dl', { class: 'facts' }, [...parts].map(([name, sec]) => h('div', {}, h('dt', {}, name), h('dd', {}, spell(sec, true))))),
      el,
      h('button', { class: 'btn primary', onclick: () => { done = S.settle(state, words); close(); } }, '정산하기')];
  }, { onclose: () => {
    clearTimeout(timer);
    app.save();
    app.render();
    if (done) sheet('정산 완료', () => [
      h('p', { class: 'figure huge' }, figure(`+${won(done.wage + done.surprise)}`)),
      h('p', { class: 'sub' }, [spell(done.seconds, true), done.bars > 0 && `${done.bars}마디`].filter(Boolean).join(' · ')),
      done.surprise > 0 && h('dl', { class: 'facts' }, h('div', {}, h('dt', {}, '연습'), h('dd', {}, won(done.wage))), h('div', {}, h('dt', {}, '깜짝 상자'), h('dd', {}, won(done.surprise))))]);
  } });
}

/** 정산할 때 쓴 글 고치기 */
export function editNote(app, x) {
  sheet(shortDate(x.day), close => {
    const { el, words } = writing(x);
    return [el,
      h('button', { class: 'btn primary', onclick: () => { for (const k of Object.keys(words)) x[k] = words[k].trim(); close(); } }, '저장'),
      h('button', { class: 'btn quiet danger', onclick: () => {
        const at = app.state.diary.indexOf(x); S.dropDiary(app.state, x.id); close();
        toast('삭제 완료', { label: '되돌리기', run: () => { app.state.diary.splice(at, 0, x); app.save(); app.render(); } });
      } }, '삭제')];
  }, { onclose: () => { app.save(); app.render(); } });
}
