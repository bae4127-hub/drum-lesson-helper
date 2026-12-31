// 하루의 기준은 기기 시간의 자정이다.
const pad = n => String(n).padStart(2, '0');

export function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12).getTime());
}

/** a부터 b까지의 날 수. 같은 날이면 1. */
export const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000) + 1;

export const weekday = key => new Date(`${key}T12:00:00`).getDay();
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function shortDate(key) {
  const [, m, d] = key.split('-').map(Number);
  return `${m}월 ${d}일 (${WEEKDAYS[weekday(key)]})`;
}

/** 다음 레슨까지 남은 날. 오늘이 레슨 날이면 0. */
export const daysUntil = (target, today) => (target - weekday(today) + 7) % 7;

export function clock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60);
  return hh ? `${hh}:${pad(mm)}:${pad(s % 60)}` : `${mm}:${pad(s % 60)}`;
}

/** 길이를 말로: 45분, 2시간 38분. 1분이 안 되면 초로. exact면 언제나 초까지: 1시간 3분 12초 */
export function spell(sec, exact = false) {
  const all = Math.floor(sec), m = Math.floor(all / 60), hh = Math.floor(m / 60), ss = all % 60;
  if (!m) return `${all}초`;
  return [hh && `${hh}시간`, m % 60 && `${m % 60}분`, exact && ss && `${ss}초`].filter(Boolean).join(' ');
}

export function fullDate(key) {
  const [, m, d] = key.split('-').map(Number);
  return `${m}월 ${d}일 ${WEEKDAYS[weekday(key)]}요일`;
}
