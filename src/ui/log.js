// 연습 기록: 요일 막대, 그날의 연습, 지금까지의 모든 날. 앞쪽의 함수들은 화면 없이 셈만 한다.
import { h, s, icon, head, figure, calm } from './dom.js';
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
// 고른 날은 이 화면에서 보는 동안과 그날의 기록에 다녀올 때만 남는다. 날이 바뀌거나, 앱을 나갔다 오거나, 다른 화면에서 들어오면 다시 오늘이다
const view = { off: 0, pick: null, day: null };
globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') view.day = null; });
const amount = (sec, bars) => [sec ? spell(sec) : '기록 없음', bars > 0 && `${bars}마디`].filter(Boolean).join(' · ');
const range = days => {
  const [a, b] = [days[0], days[6]].map(d => d.split('-').map(Number));
  return `${a[1]}월 ${a[2]}일 – ${a[1] === b[1] ? '' : `${b[1]}월 `}${b[2]}일`;
};

/** 선 옆 이름표의 가운데 높이(아래에서부터 px). 이름표는 { y: 선의 높이, h: 이름표의 높이 }. 두 선이 가까우면 위아래로 비켜 서고, 0과 top 밖으로는 나가지 않는다 */
export function tagSpots(goal, avg, top) {
  const inside = (y, h) => Math.min(top - h / 2, Math.max(h / 2, y));
  if (!avg) return [inside(goal.y, goal.h)];
  const over = goal.y >= avg.y, [low, high] = over ? [avg, goal] : [goal, avg], need = (low.h + high.h) / 2 + 2;
  let a = inside(low.y, low.h), b = inside(high.y, high.h);
  if (b - a < need) {
    const mid = (a + b) / 2;
    a = Math.max(low.h / 2, Math.min(mid - need / 2, top - high.h / 2 - need));
    b = a + need;
  }
  return over ? [b, a] : [a, b];
}

/** 막대를 누르면 그날이 골라지고, 고른 날을 한 번 더 누르면 그 주의 합계가 된다. 기록은 위의 글자를 눌러 연다. 화면을 다시 그리지 않는다. */
export function weekChart(app, today, onGoal) {
  const goal = app.state.settings.goalMinutes * 60;
  const list = recordDays(app.state), all = new Map(list.map(d => [d.day, d])), seconds = new Map(list.map(d => [d.day, d.seconds]));
  const first = list.at(-1)?.day ?? today, oldest = oldestWeek(first, today);
  let days, swiped = false, from = null;
  const shownNow = globalThis.document?.getElementById('view')?.firstElementChild; // 아직 바뀌기 전의 화면
  if (view.day !== today || !shownNow?.matches('.today, .today-log')) Object.assign(view, { off: 0, pick: today, day: today });
  view.off = Math.max(oldest, view.off);

  const open = d => app.go('today', d === today ? { name: 'log' } : { name: 'day', day: d });
  const tap = d => { view.pick = view.pick === d ? null : d; draw(); };
  const move = step => {
    const next = Math.min(0, Math.max(oldest, view.off + step));
    if (next === view.off) return;
    view.off = next;
    view.pick = next ? null : today;
    draw();
    if (!calm()) plot.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  };

  const arrow = (step, name, label) => h('button', { type: 'button', class: 'iconbtn', 'aria-label': label, onclick: () => move(step) }, icon(name, 20));
  const prev = arrow(-1, 'back', '이전 주'), next = arrow(1, 'next', '다음 주');
  const when = h('small', {}), value = h('b', {}), go = icon('next', 16);
  const shown = h('button', { type: 'button', class: 'wk-shown', 'aria-live': 'polite', onclick: () => view.pick && all.has(view.pick) && open(view.pick) }, when, h('span', {}, value, go));
  const cols = WEEKDAYS.map((name, i) => h('button', { type: 'button', class: 'wk-day', onclick: () => tap(days[i]) }, h('i', {}), h('span', {}, name)));
  const bars = h('div', { class: 'wk-cols' }, cols);
  const goalLine = h('i', { class: 'wk-line goal', 'aria-hidden': 'true' }), avgLine = h('i', { class: 'wk-line avg', 'aria-hidden': 'true' });
  // 선의 이름은 선의 왼쪽 끝에 붙는다. 목표는 누르면 바로 고친다
  const goalTag = h('button', { type: 'button', class: 'wk-tag goal', 'aria-label': `하루 목표 ${spell(goal)} 바꾸기`, onclick: onGoal }, h('span', {}, h('small', {}, '목표'), h('b', {}, spell(goal))));
  const avgValue = h('b', {}), avgTag = h('p', { class: 'wk-tag avg' }, h('span', {}, h('small', {}, '평균'), avgValue));
  const goalLead = s('path', { class: 'goal' }), avgLead = s('path', { class: 'avg' }), leads = s('svg', { class: 'wk-lead', 'aria-hidden': 'true' }, goalLead, avgLead);
  const plot = h('div', { class: 'wk-plot', role: 'group', 'aria-label': '요일별 연습 시간' }, goalLine, avgLine, leads, goalTag, avgTag, bars);
  let goalAt = 0, avgAt = 0; // 그림 높이에 대한 비율

  /** 이름표를 선 높이에 세운다. 높이를 재야 해서 화면에 놓인 뒤에 */
  function place() {
    const label = parseFloat(getComputedStyle(cols[0]).gridTemplateRows.split(' ')[1]), tall = bars.clientHeight - label; // 요일 글자 줄을 뺀 막대의 높이
    if (!(tall > 0)) return;
    const width = bars.offsetLeft, height = plot.clientHeight + 8; // 선 이름 칸의 너비와, 위로 8px 넉넉한 그림의 높이
    const make = (tag, at) => ({ y: at * tall, h: tag.firstChild.offsetHeight });
    const spots = tagSpots(make(goalTag, goalAt), avgTag.hidden ? null : make(avgTag, avgAt), tall + 8);
    [[goalTag, goalLead, goalAt], [avgTag, avgLead, avgAt]].forEach(([tag, lead, at], i) => {
      if (spots[i] === undefined) return lead.removeAttribute('d');
      tag.style.bottom = `${label + spots[i] - tag.offsetHeight / 2}px`;
      const y = v => height - label - v;
      lead.setAttribute('d', `M${width - 6} ${y(spots[i])}h2L${width} ${y(at * tall)}`);
    });
  }

  function draw() {
    days = weekDays(today, view.off);
    const avg = weekAverage(seconds, days, first, today), top = Math.max(goal, ...days.map(d => seconds.get(d) ?? 0)) * 1.12; // 가장 높은 선도 윗줄에 붙지 않게
    if (!days.includes(view.pick)) view.pick = null;
    cols.forEach((col, i) => {
      const d = days[i], sec = seconds.get(d) ?? 0, later = d > today, done = !later && S.reached(sec, goal);
      col.disabled = later;
      col.setAttribute('aria-pressed', String(d === view.pick));
      col.setAttribute('aria-label', [d === today && '오늘', fullDate(d), !later && amount(sec, all.get(d)?.bars), done && '목표 달성'].filter(Boolean).join(', '));
      col.classList.toggle('today', d === today);
      col.classList.toggle('full', done);
      col.classList.toggle('none', !sec);
      col.style.setProperty('--v', sec / top);
    });
    bars.classList.toggle('wk-dim', view.pick !== null);
    goalAt = goal / top; avgAt = avg / top;
    goalLine.style.setProperty('--v', goalAt);
    avgLine.style.setProperty('--v', avgAt);
    avgLine.hidden = avgTag.hidden = !avg;
    avgValue.textContent = spell(avg);
    const d = view.pick, sum = days.reduce((n, x) => n + (seconds.get(x) ?? 0), 0), count = days.reduce((n, x) => n + (all.get(x)?.bars ?? 0), 0);
    when.textContent = d ? (d === today ? '오늘' : fullDate(d)) : view.off === 0 ? '이번 주' : view.off === -1 ? '지난주' : range(days);
    value.textContent = d ? amount(seconds.get(d), all.get(d)?.bars) : amount(sum, count);
    go.style.visibility = d && all.has(d) ? '' : 'hidden';
    prev.style.visibility = view.off > oldest ? '' : 'hidden';
    next.style.visibility = view.off < 0 ? '' : 'hidden';
    place();
  }
  draw();
  if (globalThis.ResizeObserver) new ResizeObserver(place).observe(plot); // 처음 화면에 놓일 때와 돌렸을 때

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
    plot);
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
