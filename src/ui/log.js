// 연습 기록: 요일 막대, 그날의 연습, 지금까지의 모든 날. 앞쪽의 함수들은 화면 없이 셈만 한다.
import { h, icon, head, figure, calm } from './dom.js';
import { nameOf, editNote } from './diary.js';
import { addDays, daysBetween, weekday, spell, fullDate, WEEKDAYS } from '../time.js';
import * as S from '../store.js';

/** 일요일부터 토요일까지. off는 이번 주가 0, 지난주가 -1 */
export const weekDays = (today, off = 0) => Array.from({ length: 7 }, (_, i) => addDays(today, i - weekday(today) + 7 * off));
/** 첫 기록이 있는 주까지만 넘어간다 */
export const oldestWeek = (first, today) => Math.min(0, Math.round((1 - daysBetween(weekDays(first)[0], weekDays(today)[0])) / 7));
/** 그 주의 하루 평균. 첫 기록 전과 아직 오지 않은 날은 세지 않고, 쉰 날은 센다. */
export function weekAverage(seconds, days, first, today) {
  const counted = days.filter(d => d >= first && d <= today);
  return counted.length ? counted.reduce((n, d) => n + (seconds.get(d) ?? 0), 0) / counted.length : 0;
}
/** 직접 적은 시간과 분을 1분~GOAL_MAX분으로. 둘 다 비었으면 null */
export function goalFrom(hours, minutes) {
  const num = v => Number(String(v).replace(/\D/g, ''));
  if (!/\d/.test(`${hours}${minutes}`)) return null;
  return Math.min(S.GOAL_MAX, Math.max(1, num(hours) * 60 + num(minutes)));
}
/** 누르고 있으면 4초에 차고, 손을 떼면 0.6초에 빠진다 */
export const HOLD_MS = 4000;
export const holdStep = (p, ms, down) => Math.min(1, Math.max(0, p + (down ? ms / HOLD_MS : -ms / 600)));

/** 연습했거나 글을 남긴 날. 새 날부터: [{ day, seconds, bars }] */
export function recordDays(state) {
  const out = new Map(S.practiceDays(state).map(d => [d.day, d]));
  for (const x of state.diary) if (!out.has(x.day)) out.set(x.day, { day: x.day, seconds: 0, bars: 0 });
  return [...out.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}
/** [['2026-12', [날…]], …] */
export function byMonth(days) {
  const out = new Map();
  for (const d of days) { const key = d.day.slice(0, 7); if (!out.has(key)) out.set(key, []); out.get(key).push(d); }
  return [...out];
}

// ── 요일 막대 ─────────────────────────────────────────
const view = { off: 0, pick: null }; // 그날 화면에 다녀와도 보던 주와 고른 날이 남는다
const amount = (sec, bars) => [sec ? spell(sec) : '기록 없음', bars > 0 && `${bars}마디`].filter(Boolean).join(' · ');
const range = days => {
  const [a, b] = [days[0], days[6]].map(d => d.split('-').map(Number));
  return `${a[1]}월 ${a[2]}일 – ${a[1] === b[1] ? '' : `${b[1]}월 `}${b[2]}일`;
};

/** 막대를 누르면 그 자리에서 골라지고, 고른 날을 한 번 더 누르면 그날의 기록이 열린다. 화면을 다시 그리지 않는다. */
export function weekChart(app, today, onGoal) {
  const goal = app.state.settings.goalMinutes * 60;
  const list = recordDays(app.state), all = new Map(list.map(d => [d.day, d])), seconds = new Map(list.map(d => [d.day, d.seconds]));
  const first = list.at(-1)?.day ?? today, oldest = oldestWeek(first, today);
  let days, swiped = false, from = null;
  view.off = Math.max(oldest, view.off);

  const open = d => app.go('today', d === today ? { name: 'log' } : { name: 'day', day: d });
  const tap = d => {
    if (view.pick === d && all.has(d)) return open(d);
    view.pick = d;
    draw();
  };
  const move = step => {
    const next = Math.min(0, Math.max(oldest, view.off + step));
    if (next === view.off) return;
    view.off = next;
    view.pick = null;
    draw();
    if (!calm()) plot.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  };

  const arrow = (step, name, label) => h('button', { type: 'button', class: 'iconbtn', 'aria-label': label, onclick: () => move(step) }, icon(name, 20));
  const prev = arrow(-1, 'back', '이전 주'), next = arrow(1, 'next', '다음 주');
  const when = h('small', {}), value = h('b', {}), go = icon('next', 16);
  const shown = h('button', { type: 'button', class: 'wk-shown', 'aria-live': 'polite', onclick: () => view.pick && all.has(view.pick) && open(view.pick) }, when, h('span', {}, value, go));
  const cols = WEEKDAYS.map((name, i) => h('button', { type: 'button', class: 'wk-day', onclick: () => tap(days[i]) }, h('i', {}), h('span', {}, name)));
  const goalLine = h('i', { class: 'wk-line goal', 'aria-hidden': 'true' }), avgLine = h('i', { class: 'wk-line avg', 'aria-hidden': 'true' });
  const avgKey = h('span', { class: 'wk-key avg' });
  const plot = h('div', { class: 'wk-plot', role: 'group', 'aria-label': '요일별 연습 시간' }, goalLine, avgLine, cols);

  function draw() {
    days = weekDays(today, view.off);
    const avg = weekAverage(seconds, days, first, today), top = Math.max(goal, ...days.map(d => seconds.get(d) ?? 0)) * 1.12; // 가장 높은 선도 윗줄에 붙지 않게
    if (!days.includes(view.pick)) view.pick = null;
    cols.forEach((col, i) => {
      const d = days[i], sec = seconds.get(d) ?? 0, later = d > today;
      col.disabled = later;
      col.setAttribute('aria-pressed', String(d === view.pick));
      col.setAttribute('aria-label', [fullDate(d), !later && amount(sec, all.get(d)?.bars), sec >= goal && '목표 달성'].filter(Boolean).join(', '));
      col.classList.toggle('today', d === today);
      col.classList.toggle('full', sec >= goal);
      col.classList.toggle('none', !sec);
      col.style.setProperty('--v', sec / top);
    });
    plot.classList.toggle('picked', view.pick !== null);
    goalLine.style.setProperty('--v', goal / top);
    avgLine.style.setProperty('--v', avg / top);
    avgLine.hidden = avgKey.hidden = !avg;
    avgKey.textContent = `평균 ${spell(avg)}`;
    const d = view.pick, sum = days.reduce((n, x) => n + (seconds.get(x) ?? 0), 0), bars = days.reduce((n, x) => n + (all.get(x)?.bars ?? 0), 0);
    when.textContent = d ? fullDate(d) : view.off === 0 ? '이번 주' : view.off === -1 ? '지난주' : range(days);
    value.textContent = d ? amount(seconds.get(d), all.get(d)?.bars) : amount(sum, bars);
    go.style.visibility = d && all.has(d) ? '' : 'hidden';
    prev.style.visibility = view.off > oldest ? '' : 'hidden';
    next.style.visibility = view.off < 0 ? '' : 'hidden';
  }
  draw();

  const chart = h('div', { class: 'wk',
    onpointerdown: e => { swiped = false; from = [e.clientX, e.clientY]; },
    onpointerup: e => {
      if (!from) return;
      const dx = e.clientX - from[0], dy = e.clientY - from[1];
      from = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      swiped = true;
      move(dx > 0 ? -1 : 1);
    },
    onpointercancel: () => { from = null; } },
    h('div', { class: 'wk-head' }, prev, shown, next),
    plot,
    h('div', { class: 'wk-keys' }, h('button', { type: 'button', class: 'wk-key goal', 'aria-label': `하루 목표 ${spell(goal)} 바꾸기`, onclick: onGoal }, `목표 ${spell(goal)}`), avgKey));
  // 밀어서 주를 넘긴 손끝이 막대를 누른 것으로 세지 않게
  chart.addEventListener('click', e => { if (swiped) { swiped = false; e.stopPropagation(); } }, true);
  return chart;
}

// ── 그날의 연습 ───────────────────────────────────────
const bpm = r => (r.endBpm ? (r.startBpm && r.startBpm !== r.endBpm ? `${r.startBpm} → ${r.endBpm} BPM` : `${r.endBpm} BPM`) : null);

function dayBody(app, day) {
  const { state } = app, runs = S.dayLog(state, day), notes = state.diary.filter(x => x.day === day);
  if (!runs.length && !notes.length) return h('p', { class: 'ask' }, '기록 없음');
  const bars = runs.reduce((n, r) => n + r.bars, 0);
  return [
    runs.length > 0 && h('section', {},
      h('p', { class: 'log-sum' }, h('span', { class: 'figure' }, figure(spell(S.daySeconds(state, day), true))), bars > 0 && h('span', { class: 'sub' }, `${bars}마디`)),
      h('ul', { class: 'lines' }, runs.map(r => h('li', { class: 'log-run' },
        h('span', { class: 'what' }, nameOf(state, r)), h('span', { class: 'time' }, spell(r.seconds, true)),
        h('small', {}, [r.bars > 0 && `${r.bars}마디`, bpm(r), r.open && '정산 전'].filter(Boolean).join(' · ')))))),
    notes.length > 0 && h('section', { class: 'log-notes' }, notes.map(x => h('button', { type: 'button', class: 'log-note', onclick: () => editNote(app, x) },
      S.WORDS.filter(([k]) => x[k]).map(([k, name]) => h('span', {}, h('small', {}, name), h('span', { class: 'said' }, x[k]))))))];
}

export const logPage = (app, today) => h('div', { class: 'page today-log' }, head(app, '오늘의 연습'), dayBody(app, today),
  recordDays(app.state).length > 0 && h('button', { type: 'button', class: 'btn', onclick: () => app.go('today', { name: 'history' }) }, '전체 연습기록 보기'));

export const dayPage = (app, day) => h('div', { class: 'page today-log' }, head(app, fullDate(day)), dayBody(app, day));

const STEP = 60;
let shownDays = STEP; // 뒤로 돌아와도 펼친 만큼 남는다

export function historyPage(app) {
  const days = recordDays(app.state), box = h('div', { class: 'log-months' });
  const more = h('button', { type: 'button', class: 'btn', onclick: () => { shownDays += STEP; draw(); } }, '더 보기');
  // 날 화면은 이 목록보다 한 단계 안쪽이다(deep)
  const row = d => h('li', {}, h('button', { type: 'button', class: 'line', onclick: () => app.go('today', { name: 'day', day: d.day, deep: 4 }) },
    h('span', { class: 'what' }, `${Number(d.day.slice(8))}일 ${WEEKDAYS[weekday(d.day)]}요일`),
    h('span', { class: 'value' }, d.seconds ? spell(d.seconds) : ''), icon('next', 18)));
  function draw() {
    box.replaceChildren(...byMonth(days.slice(0, shownDays)).map(([month, list]) =>
      h('section', {}, h('h3', {}, `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`), h('ul', { class: 'lines' }, list.map(row)))));
    more.hidden = shownDays >= days.length;
  }
  draw();
  return h('div', { class: 'page today-log' }, head(app, '연습 기록'), days.length ? [box, more] : h('p', { class: 'ask' }, '기록 없음'));
}
