// 돈의 규칙

/** 최저임금(시간당). 해마다 8월에 다음 해 금액이 정해지면 한 줄 더한다. 없는 해는 가장 가까운 앞 해를 쓴다. */
const WAGES = { 2026: 10320, 2027: 10700 };
export const WORK_HOURS = 8;
/** 드럼 연습 30분을 하루치 일로 친다. 40분까지는 같은 셈으로 더 벌 수 있다. */
export const WORK_MINUTES = 30;
export const PAID_MINUTES = 40;
export const PASS_PAY = 30000;
export const CONFIRM_PAY = 100000;
/** 점수를 쓰던 때의 1점. 연습 1분이 1점이었고 지금 연습 1분이 약 2,750원이다. */
export const WON_PER_POINT = 2750;

export const won = n => `${n.toLocaleString('ko-KR')}원`;
export function hourlyWage(day) {
  const year = Number(day.slice(0, 4)), years = Object.keys(WAGES).map(Number);
  return WAGES[years.findLast(y => y <= year) ?? years[0]];
}
export const dayWage = day => hourlyWage(day) * WORK_HOURS;
/** 그날 모두 합쳐 이만큼 연습했을 때의 일당. 10원 아래는 버린다. */
export const payFor = (day, seconds) =>
  Math.floor(dayWage(day) * Math.min(seconds, PAID_MINUTES * 60) / (WORK_MINUTES * 60) / 10) * 10;

/** 큰 돈부터 채운 지폐와 동전의 수 */
export function notesOf(amount) {
  const out = {};
  for (const v of [50000, 10000, 5000, 1000, 500, 100, 50, 10]) { out[v] = Math.floor(Math.max(0, amount) / v); amount -= out[v] * v; }
  return out;
}

/** 앱 색. 전에 드럼 색으로 산 것은 그대로 쓸 수 있다. */
export const SKINS = [{ id: 'march', name: '파랑' }, { id: 'maple', name: '메이플' }, { id: 'oyster', name: '오이스터' }, { id: 'ruby', name: '루비' }, { id: 'gold', name: '골드' }];
