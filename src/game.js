// 악기점, 드럼 비트, 앨범의 규칙
export const PARTS = [
  { id: 'snare', name: '스네어', price: 100, desc: '모든 비트의 중심' },
  { id: 'kick', name: '베이스 드럼', price: 200, desc: '발로 치는 묵직한 소리' },
  { id: 'hihat', name: '하이햇', price: 250, desc: '여기까지 모으면 비트를 만들 수 있어' },
  { id: 'cowbell', name: '카우벨', price: 150, desc: '딱 한 번만 쳐도 신난다' },
  { id: 'crash', name: '크래시 심벌', price: 300, desc: '시작과 끝을 터뜨리는 소리' },
  { id: 'tom1', name: '스몰 톰', price: 300, desc: '필인의 첫 음' },
  { id: 'tom2', name: '플로어 톰', price: 350, desc: '필인의 마지막 음' },
  { id: 'ride', name: '라이드 심벌', price: 400, desc: '재즈와 후렴에 어울리는 소리' },
];

export const SKINS = [
  { id: 'march', name: '마칭 블루', price: 0, color: '#2338c8' },
  { id: 'maple', name: '메이플', price: 150, color: '#a85a1c' },
  { id: 'oyster', name: '블루 오이스터', price: 200, color: '#2f8196' },
  { id: 'ruby', name: '루비 스파클', price: 300, color: '#b3262e' },
  { id: 'gold', name: '골드 스파클', price: 600, color: '#d3a021' },
];

export const BEAT_NEEDS = ['snare', 'kick', 'hihat'];
export const canMakeBeats = owned => BEAT_NEEDS.every(id => owned.includes(id));

export const ALBUM_MIN_BEATS = 3;
export const ALBUMS_ON_SALE = 3;
export const COPY_PRICE = 2;
/** 연습 10분마다 앨범 한 종류당 한 장씩 팔린다. 하루 40분까지. */
export const MINUTES_PER_COPY = 10;

export const STAGES = [
  { at: 0, name: '방구석 드러머' },
  { at: 10, name: '동네 합주실' },
  { at: 50, name: '학교 축제' },
  { at: 150, name: '라이브 클럽' },
  { at: 400, name: '콘서트홀' },
  { at: 1000, name: '스타디움' },
];

export function stageOf(copies) {
  const i = STAGES.findLastIndex(s => copies >= s.at);
  return { ...STAGES[i], next: STAGES[i + 1] ?? null };
}

export const emptyBeat = () => ({ id: null, name: '', bpm: 90, steps: {} });
