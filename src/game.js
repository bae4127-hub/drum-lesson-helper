// 돈의 규칙

/** 오무엘의 시급. 연습한 시간만큼 그대로 준다. */
export const HOURLY = 63700;
export const PASS_PAY = 30000;
export const CONFIRM_PAY = 100000;
/** 점수를 쓰던 때의 1점. 연습 1분이 1점이었고 지금 연습 1분이 약 2,750원이다. */
export const WON_PER_POINT = 2750;

export const won = n => `${n.toLocaleString('ko-KR')}원`;
/** 이만큼 연습한 값. 10원 아래는 버린다. */
export const payFor = seconds => Math.floor(HOURLY * seconds / 3600 / 10) * 10;

/** 큰 돈부터 채운 지폐와 동전의 수 */
export function notesOf(amount) {
  const out = {};
  for (const v of [50000, 10000, 5000, 1000, 500, 100, 50, 10]) { out[v] = Math.floor(Math.max(0, amount) / v); amount -= out[v] * v; }
  return out;
}

/** 앱 색. 전에 드럼 색으로 산 것은 그대로 쓸 수 있다. */
export const SKINS = [{ id: 'march', name: '파랑' }, { id: 'maple', name: '메이플' }, { id: 'oyster', name: '오이스터' }, { id: 'ruby', name: '루비' }, { id: 'gold', name: '골드' }];
