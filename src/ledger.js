// 통장 읽기: 무엇에 오간 돈인지, 달마다 얼마인지, 하루에 얼마를 벌었는지. 돈을 바꾸는 일은 store.js만 한다.
import { dayKey, addDays, weekday } from './time.js';
import { payFor } from './game.js';

const KIND = [['work', /^(settle|practice):/], ['task', /^(pass|confirm|item):/], ['gift', /^(box|goal):/], ['buy', /^order:/], ['back', /^refund:/], ['theme', /^theme:/], ['shed', /^shed:/], ['firm', /^firm:/]];
const FROM = { work: '연습', shed: '철물점', back: '주문 취소', buy: '악기점' };
/** 기록 하나를 이름과 곁말로 나눈다: '악기점: Ludwig …' → Ludwig …, 악기점 / '연습 1시간 2분' → 연습, 1시간 2분 */
export function readEntry(e) {
  const kind = KIND.find(([, re]) => re.test(e.id))?.[0] ?? 'etc', note = e.note || (e.amount < 0 ? '출금' : '입금');
  const [, head, rest] = note.match(/^([^:]+): (.+)$/) ?? note.match(/^(연습) (\d.*)$/) ?? [null, FROM[kind] ?? '', note];
  const own = kind === 'work' && head === '연습'; // 새 정산은 '연습', 전의 기록은 연습한 것의 이름이 앞에 온다
  return { kind, title: own ? '연습' : rest, sub: own ? rest : head === '연습 일당' ? '연습' : head, order: ['buy', 'back'].includes(kind) ? e.id.slice(e.id.indexOf(':') + 1) : null };
}

/** 기록이 있는 달. 새 달부터. 이번 달은 비어 있어도 있다 */
export const monthsOf = (state, today = dayKey()) => [...new Set([today.slice(0, 7), ...state.ledger.map(e => dayKey(e.at ?? 0).slice(0, 7))])].sort().reverse();
/** 한 달의 기록: 날마다 묶고, 줄마다 그때의 잔액을 단다. way는 'in'이나 'out' */
export function monthOf(state, month, way = null) {
  const days = new Map(); let left = 0, came = 0, went = 0;
  const all = state.ledger.map((e, i) => ({ e, i })).sort((a, b) => (a.e.at ?? 0) - (b.e.at ?? 0) || a.i - b.i);
  for (const { e } of all) {
    left += e.amount; const day = dayKey(e.at ?? 0);
    if (day.slice(0, 7) !== month) continue;
    if (e.amount < 0) went -= e.amount; else came += e.amount;
    if (way && (way === 'in') !== (e.amount >= 0)) continue;
    days.set(day, [{ ...e, left, ...readEntry(e) }, ...(days.get(day) ?? [])]);
  }
  return { came, went, days: [...days].reverse() };
}

export const mondayFor = day => addDays(day, -((weekday(day) + 6) % 7));
/** 월요일부터 이레 동안 번 돈: 받은 것(돌려받은 돈은 빼고)과, 연습했지만 아직 정산하지 않은 것 */
export function weekOf(state, monday, extra = 0, today = dayKey()) {
  const got = new Map(), wait = new Map(), add = (map, day, n) => map.set(day, (map.get(day) ?? 0) + n);
  for (const e of state.ledger) if (e.amount > 0 && !e.id.startsWith('refund:')) add(got, dayKey(e.at ?? 0), e.amount);
  for (const r of state.pending) add(wait, dayKey(r.startedAt), r.seconds);
  if (extra) add(wait, today, extra);
  const days = Array.from({ length: 7 }, (_, i) => { const day = addDays(monday, i); return { day, got: got.get(day) ?? 0, wait: payFor(wait.get(day) ?? 0) }; });
  return { days, got: days.reduce((n, d) => n + d.got, 0), wait: days.reduce((n, d) => n + d.wait, 0) };
}
/** 처음 돈을 번 주. 그보다 앞으로는 넘기지 않는다 */
export const firstWeek = (state, today = dayKey()) => mondayFor(state.ledger.reduce((d, e) => { const day = dayKey(e.at ?? 0); return day < d ? day : d; }, today));
/** 이만큼 버는 데 드는 연습 시간(초) */
export const secondsFor = (amount, hourly) => Math.ceil(Math.max(0, amount) / hourly * 3600);
