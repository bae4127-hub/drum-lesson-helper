// 드럼을 전문적으로 배우는 데 필요한 연습. 악보는 pattern.js의 표기법으로 적는다.
// 단계는 RSL(락스쿨) 드럼 급수의 시험 범위를 참고해 아홉으로 나눈 것이고, 공식 교재는 아니다.
// 루디먼트의 이름·손순서·악센트는 PAS(Percussive Arts Society)의 국제 루디먼트 40개와 맞췄다.
import { strokes, kit, Q } from './pattern.js';

export const STEPS = [
  { id: 1, name: '첫걸음', goal: '바른 자세로 잡고 싱글, 더블, 패러디들과 8비트를 친다.' },
  { id: 2, name: '비트와 필인', goal: '16분음으로 고르게 치고 비트 사이에 필인을 넣는다.' },
  { id: 3, name: '플램과 16비트', goal: '셋잇단과 플램을 배우고 16비트를 친다.' },
  { id: 4, name: '셔플과 드래그', goal: '셔플의 흔들림을 익히고 드래그를 넣는다.' },
  { id: 5, name: '펑크와 고스트 노트', goal: '큰 소리와 작은 소리를 나누고 손발을 섞는다.' },
  { id: 6, name: '스윙과 보사노바', goal: '재즈와 라틴의 기본 리듬, 5연타 롤을 친다.' },
  { id: 7, name: '하프타임 셔플', goal: '라타마큐와 긴 롤을 비트와 필인에 쓴다.' },
  { id: 8, name: '변박과 리니어', goal: '7/8박을 세고 한 번에 한 손발만 쓰는 펑크를 친다.' },
  { id: 9, name: '나만의 연주', goal: '루디먼트 40개를 모두 세트에 옮겨 자유곡을 만든다.' },
];

/** 목록의 묶음. 자주 쓸 중~고급을 앞에, 기본을 뒤에 둔다. */
export const GROUPS = {
  rudiment: [['hybrid', '하이브리드'], ['sticking', '손순서 응용'], ['flam', '플램'], ['drag', '드래그'], ['roll', '롤'], ['diddle', '패러디들']],
  groove: [['funk', '펑크 · R&B'], ['latin', '라틴 · 아프리카'], ['swing', '셔플 · 스윙'], ['dance', '드럼 앤 베이스 · 댄스'], ['linear', '리니어'], ['rock', '록'], ['odd', '변박'], ['basic', '기본']],
  fill: [['adv', '중급 · 고급'], ['basic', '기본']],
  coord: [['adv', '중급 · 고급'], ['basic', '기본']],
};
const VF = 'https://ae.vicfirth.com/education/hybrid-rudiments/';
const SRC = {
  vf: ['Vic Firth 하이브리드 루디먼트', VF], chaffee: ['개리 채피 리니어 패턴 (Cruise Ship Drummer)', 'https://cruiseshipdrummer.com/2024/08/12/chaffee-linear-patterns-first-exercises/'],
  clark: ['클라크 칼리지 라틴 드럼 세트 자료', 'https://www.clark.edu/about/arts-events/music/jazz_festival/documents/latinpercussionclinicfernandez2020.pdf'],
  berklee: ['버클리 Pulse: 뉴올리언스 리듬', 'https://pulse.berklee.edu/content/public/pub_unit_assets/lessons/lesson7_professor_longhair/Homage_To_Professor_Longhair.pdf'],
  dnb: ['Live Drum & Bass 맛보기 (Hudson)', 'https://hudsonmusic.com/wp-content/uploads/livedrumandbass-sample.pdf'],
  moz: ['모잠비크 벨 악보 (위키미디어)', 'https://upload.wikimedia.org/wikipedia/commons/a/a7/Mozambique_primary_bell_pattern.png'],
  linear: ['리니어 드러밍 (MusicRadar)', 'https://www.musicradar.com/how-to/next-level-grooves-part-3-linear-drumming'],
  baiao: ['바이앙 (Soundbrenner)', 'https://www.soundbrenner.com/blogs/articles/baiao'],
};

// [번호, 묶음, 단계, 이름, 영어 이름, 악보, 치는 법, { 박자표, 시작, 목표, RSL 시험 빠르기 }]
const RUDIMENTS = [
  [1, 'roll', 1, '싱글 스트로크 롤', 'Single Stroke Roll', '16 R L R L , R L R L , R L R L , R L R L', '오른손과 왼손을 번갈아 한 번씩. 두 손의 스틱 높이와 소리 크기를 똑같이.', { rsl: 'Debut', at: 70 }],
  [2, 'roll', 2, '싱글 스트로크 4', 'Single Stroke Four', '16t R L R 8 L , 16t R L R 8 L', '빠른 셋잇단 셋에 이어 한 번 더. 넷째 음에서 박에 편하게 내려앉아.'],
  [3, 'roll', 3, '싱글 스트로크 7', 'Single Stroke Seven', '16t R L R L R L , 4 R , 16t L R L R L R , 4 L', '여섯잇단 여섯 번에 이어 다음 박에 한 번. 마지막 음에 힘이 몰리지 않게.'],
  [4, 'roll', 5, '멀티플 바운스 롤', 'Multiple Bounce Roll', '2 zR zL', '한 번 칠 때마다 스틱이 여러 번 튀게 눌러 주고, 두 손을 이어 끊기지 않는 "촤아" 소리를 만들어.', { goal: 80 }],
  [5, 'roll', 4, '트리플 스트로크 롤', 'Triple Stroke Roll', '16t R R R L L L , R R R L L L', '한 손에 세 번씩. 셋째 소리가 작아지지 않게 손가락으로 마저 쳐 줘.', { goal: 70 }],
  [6, 'roll', 1, '더블 스트로크 롤', 'Double Stroke Open Roll', '16 R R L L , R R L L , R R L L , R R L L', '한 손에 두 번씩. 두 번째 소리가 첫 번째만큼 또렷해야 해.', { rsl: 'Debut', at: 70 }],
  [7, 'roll', 6, '5연타 롤', 'Five Stroke Roll', '8 ~R >R , ~L >L', '두 번씩 두 손(넷)에 악센트 하나. "다다다다 딱".', { start: 50, goal: 75, rsl: 'Grade 5', at: 75 }],
  [8, 'roll', 7, '6연타 롤', 'Six Stroke Roll', '16 >R 8 ~L 16 >L , 16 >R 8 ~L 16 >L', '악센트 하나, 두 번씩 넷, 악센트 하나. 필인에 가장 많이 쓰이는 롤이야.', { start: 50, goal: 75 }],
  [9, 'roll', 8, '7연타 롤', 'Seven Stroke Roll', '8. ~R 16 >L , 8. ~R 16 >L', '두 번씩 여섯에 악센트 하나. 마지막은 처음과 반대 손이야.', { start: 50, goal: 80, rsl: 'Grade 7', at: 85 }],
  [10, 'roll', 7, '9연타 롤', 'Nine Stroke Roll', '4 ~R >R ~L >L', '한 박을 두 번치기로 채우고 다음 박에 악센트.', { start: 50, goal: 80, rsl: 'Grade 6', at: 80 }],
  [11, 'roll', 8, '10연타 롤', 'Ten Stroke Roll', '4 ~R , 16 >R >L 8 - , 4 ~R , 16 >R >L 8 -', '9연타 롤 끝에 악센트가 하나 더 붙어.', { start: 50, goal: 75 }],
  [12, 'roll', 8, '11연타 롤', 'Eleven Stroke Roll', '4 ~R , 16 ~R >L 8 - , 4 ~R , 16 ~R >L 8 -', '두 번씩 열에 악센트 하나.', { start: 50, goal: 75 }],
  [13, 'roll', 8, '13연타 롤', 'Thirteen Stroke Roll', '4 ~R , 8 ~R >R , 4 ~L , 8 ~L >L', '한 박 반을 두 번치기로 채우고 악센트.', { start: 50, goal: 75 }],
  [14, 'roll', 9, '15연타 롤', 'Fifteen Stroke Roll', '4 ~R , 8. ~R 16 >L , 4 ~R , 8. ~R 16 >L', '두 번씩 열넷에 악센트 하나. 끝까지 고르게.', { start: 50, goal: 75 }],
  [15, 'roll', 9, '17연타 롤', 'Seventeen Stroke Roll', '2 ~R 4 >R - | 2 ~L 4 >L -', '두 박을 두 번치기로 채우고 셋째 박에 악센트.', { start: 50, goal: 80 }],
  [16, 'diddle', 1, '싱글 패러디들', 'Single Paradiddle', '16 >R L R R , >L R L L , >R L R R , >L R L L', '오왼오오 왼오왼왼. 첫 음에만 악센트를 주고 나머지는 낮게.', { rsl: 'Debut', at: 70 }],
  [17, 'diddle', 4, '더블 패러디들', 'Double Paradiddle', '16 >R L R L R R , >L R L R L L', '오왼오왼오오. 여섯 음이 한 묶음이라 3박자 느낌이 나.', { meter: '6/8', goal: 70 }],
  [18, 'diddle', 5, '트리플 패러디들', 'Triple Paradiddle', '16 >R L R L , R L R R , >L R L R , L R L L', '번갈아 여섯 번 친 다음 두 번치기.', { rsl: 'Grade 4', at: 75, goal: 75 }],
  [19, 'diddle', 7, '패러디들디들', 'Single Paradiddle-diddle', '16 >R L R R L L , >R L R R L L', '오왼 다음에 두 번씩 두 손. 늘 같은 손으로 시작하니까 왼손 시작도 따로 연습해.', { meter: '6/8', goal: 80, rsl: 'Grade 6', at: 80 }],
  [20, 'flam', 3, '플램', 'Flam', '4 lR rL lR rL', '작은 소리가 본소리 바로 앞에 붙어서 "프랍" 하고 들려야 해. 한 손은 낮게, 한 손은 높게 들고 같이 떨어뜨려.', { goal: 80 }],
  [21, 'flam', 6, '플램 악센트', 'Flam Accent', '8 >lR L R , >rL R L', '셋씩 묶고 첫 음마다 플램.', { meter: '6/8', rsl: 'Grade 5', at: 80, goal: 70 }],
  [22, 'flam', 5, '플램 탭', 'Flam Tap', '16 >lR R >rL L , >lR R >rL L', '두 번치기의 첫 음마다 플램. 둘째 음은 아주 작게.', { rsl: 'Grade 4', at: 75, goal: 75 }],
  [23, 'flam', 7, '플라마큐', 'Flamacue', '16 lR >L R L , 4 lR , 16 rL >R L R , 4 rL', '악센트가 플램이 아니라 둘째 음에 있어.', { goal: 75 }],
  [24, 'flam', 7, '플램 패러디들', 'Flam Paradiddle', '16 >lR L R R , >rL R L L , >lR L R R , >rL R L L', '패러디들의 첫 음을 플램으로.', { rsl: 'Grade 6', at: 80, goal: 80 }],
  [25, 'flam', 9, '싱글 플램드 밀', 'Single Flammed Mill', '16 >lR R L R , >rL L R L , >lR R L R , >rL L R L', '오오왼오 왼왼오왼. 두 번치기로 시작하는 패러디들에 플램을 얹은 거야.', { goal: 75 }],
  [26, 'flam', 9, '플램 패러디들디들', 'Flam Paradiddle-diddle', '16 >lR L R R L L , >rL R L L R R', '패러디들디들의 첫 음을 플램으로. 손이 저절로 바뀌어.', { meter: '6/8', goal: 65 }],
  [27, 'flam', 8, '파타플라플라', 'Pataflafla', '16 >lR L R >rL , >lR L R >rL', '첫 음과 끝 음이 플램이라 플램 둘이 잇달아 나와. 아주 천천히 시작해.', { start: 45, rsl: 'Grade 7', at: 80, goal: 75 }],
  [28, 'flam', 9, '스위스 아미 트리플렛', 'Swiss Army Triplet', '16t >lR R L , >lR R L , >lR R L , >lR R L', '셋잇단의 첫 음이 플램. 플램 악센트와 소리는 비슷한데 손순서가 달라.', { start: 50, rsl: 'Grade 8', at: 85, goal: 75 }],
  [29, 'flam', 9, '인버티드 플램 탭', 'Inverted Flam Tap', '16 >lR L >rL R , >lR L >rL R', '플램 탭을 뒤집은 순서. 작은 소리를 낸 손이 바로 이어서 쳐.', { goal: 70 }],
  [30, 'flam', 8, '플램 드래그', 'Flam Drag', '8 >lR 16 L L 8 R , 8 >rL 16 R R 8 L', '플램, 두 번치기, 한 번치기를 이어서.', { meter: '6/8', goal: 65 }],
  [31, 'drag', 4, '드래그', 'Drag (Ruff)', '4 llR rrL llR rrL', '작은 두 번이 본소리 앞에 붙어 "드르락". 두 번은 튀기듯 가볍게.', { goal: 80 }],
  [32, 'drag', 6, '싱글 드래그 탭', 'Single Drag Tap', '8 llR >L , rrL >R , llR >L , rrL >R', '드래그 다음 반대 손에 악센트.', { rsl: 'Grade 5', at: 80, goal: 80 }],
  [33, 'drag', 8, '더블 드래그 탭', 'Double Drag Tap', '8 llR llR >L , rrL rrL >R', '드래그 두 번에 악센트 한 번.', { meter: '6/8', goal: 65 }],
  [34, 'drag', 8, '레슨 25', 'Lesson 25', '16 llR L 8 >R , 16 llR L 8 >R', '옛 드럼 교본의 25번째 과라서 붙은 이름이야. 끝 음에 악센트.', { goal: 75 }],
  [35, 'drag', 9, '싱글 드래가디들', 'Single Dragadiddle', '16 >~R L R R , >~L R L L , >~R L R R , >~L R L L', '패러디들의 첫 음을 두 번 튀겨 쳐.', { start: 50, goal: 70 }],
  [36, 'drag', 9, '드래그 패러디들 1', 'Drag Paradiddle #1', '8 >R 16 llR L R R , 8 >L 16 rrL R L L', '악센트 하나, 그다음 드래그로 시작하는 패러디들.', { meter: '6/8', start: 45, goal: 60 }],
  [37, 'drag', 9, '드래그 패러디들 2', 'Drag Paradiddle #2', '8 >R llR , 16 llR L R R , 8 >L rrL , 16 rrL R L L', '악센트 뒤에 드래그가 두 번 나와.', { start: 45, goal: 65 }],
  [38, 'drag', 7, '싱글 라타마큐', 'Single Ratamacue', '16t llR L R 8 >L , 16t rrL R L 8 >R', '"라타마큐" 하고 말하면서 쳐 봐. 드래그가 붙은 셋잇단 뒤에 악센트.', { start: 50, rsl: 'Grade 6', at: 80, goal: 75 }],
  [39, 'drag', 8, '더블 라타마큐', 'Double Ratamacue', '8 llR 16t llR L R 8 >L , 8 rrL 16t rrL R L 8 >R', '드래그 하나가 앞에 더 붙은 라타마큐.', { meter: '6/8', start: 45, rsl: 'Grade 7', at: 80, goal: 60 }],
  [40, 'drag', 9, '트리플 라타마큐', 'Triple Ratamacue', '8 llR llR , 16t llR L R 8 >L , 8 rrL rrL , 16t rrL R L 8 >R', '드래그 둘 다음에 라타마큐. 박을 발로 밟으면서 쳐 봐.', { start: 50, rsl: 'Grade 8', at: 85, goal: 75 }],
];

// 하이브리드 루디먼트: 40개를 섞어 만든, 드럼 코어에서 쓰는 것. 악보는 Vic Firth에서 확인했다.
// [id, 이름, 영어 이름, 악보, 치는 법, { 박자표, 시작, 목표 }]
const HYBRIDS = [
  ['h-herta', '허타', 'Herta', '16 >R L 8 R L , 16 >R L 8 R L', '빠른 둘, 느린 둘. 첫 음을 톰으로 옮기면 바로 필인이 돼.', { meter: '6/8', start: 50, goal: 85 }],
  ['h-cheese', '치즈', 'Cheese', '8t >~lR L R , >~rL R L', '플램이 붙은 두 번치기. 두 번째 소리까지 또렷해야 해.', { meter: '2/4', start: 60, goal: 110 }],
  ['h-flamfive', '플램 파이브', 'Flam Five', '16 >lR L 8 R , 16 >rL R 8 L', '플램으로 시작하는 셋. 두 번째 음이 빨라지기 쉬워.', { meter: '2/4', start: 60, goal: 100 }],
  ['h-book', '북 리포트', 'Book Report', '16 >~R L lR ~R , >~L R rL ~L', '두 번치기, 플램, 두 번치기가 한 박 안에 다 있어.', { meter: '2/4', start: 45, goal: 80 }],
  ['h-invcheese', '인버티드 플램 치즈', 'Inverted Flam Cheese', '16 >~lR L >~rL R , >~lR L >~rL R', '치즈를 한 음 걸러 하나씩. 두 손이 바로바로 바뀌어.', { meter: '2/4', start: 45, goal: 75 }],
  ['h-patacheese', '치즈 파타플라플라', 'Cheese Patafla-fla', '16 >~lR L R >rL , >~lR L R >rL', '파타플라플라의 첫 플램이 치즈로 바뀌었어.', { meter: '2/4', start: 45, goal: 75 }],
  ['h-blue', '블루 치즈', 'Blue Cheese', '16 >R rL 8 L R , 16 >L lR 8 R L', '악센트 바로 뒤에 작은 플램이 붙어.', { meter: '6/8', start: 45, goal: 75 }],
  ['h-egg', '에그비터', 'Eggbeater', '16q >R R R L L , >R R R L L', '다섯잇단을 셋과 둘로. 세 번치기가 고르게 나야 해.', { meter: '2/4', start: 45, goal: 80 }],
  ['h-shirley', '셜리 머피', 'Shirley Murphy', '16t >R L L R R R , >L R R L L L', '여섯잇단에 하나, 둘, 셋을 차례로 담아.', { meter: '2/4', start: 45, goal: 80 }],
  ['h-flamdrag', '더블 플램 드래그', 'Double Flam Drag', '16q >lR ~L R ~L R , >rL ~R L ~R L', '다섯잇단 안에 두 번치기가 두 번.', { meter: '2/4', start: 40, goal: 65 }],
  ['h-chutra', '추트라 치즈', 'Chutra Cheese', '16q >lR ~L R ~rL R , >rL ~R L ~lR L', '더블 플램 드래그의 넷째 음에 플램이 하나 더.', { meter: '2/4', start: 40, goal: 60 }],
  ['h-onehand', '한 손 플램 드래그', 'One-handed Flam Drag', '8t >lR ~R L , >lR ~R L', '오른손이 세 번 이어 쳐. 왼손 시작도 따로 연습해.', { meter: '2/4', start: 50, goal: 85 }],
  ['h-grandma', '그랜마', 'Grandma', '16 >R L R R 8 L , 16 >R L R R 8 L', '패러디들에 한 음을 더해 6/8로 만든 거야.', { meter: '6/8', start: 45, goal: 80 }],
];
// 손순서 응용: 이미 아는 손순서의 시작점, 악센트, 묶음을 바꾼 것
const STICKINGS = [
  ['a-inv1', '패러디들 뒤집기 1', 'Paradiddle inversion RLLR', '16 >R L L R , >L R R L , >R L L R , >L R R L', '두 번치기가 가운데로 왔어. 하이햇과 스네어로 나누면 펑크가 돼.', { goal: 100 }],
  ['a-inv2', '패러디들 뒤집기 2', 'Paradiddle inversion RRLR', '16 >R R L R , >L L R L , >R R L R , >L L R L', '두 번치기가 맨 앞으로 왔어. 악센트 다음 음을 작게.', { goal: 100 }],
  ['a-664', '6 + 6 + 4', 'Paradiddle-diddle phrase', '16 >R L R R , L L >R L , R R L L , >R L R R | 16 >L R L L , R R >L R , L L R R , >L R L L', '패러디들디들 둘에 패러디들 하나. 악센트가 박에서 벗어났다가 돌아와.', { start: 60, goal: 95 }],
  ['a-332', '3 + 3 + 2 악센트', '3-3-2 accents', '16 >R L R >L , R L >R L , >R L R >L , R L >R L', '손은 싱글 그대로, 악센트만 셋 셋 둘로.', { start: 65, goal: 110 }],
  ['a-dbltrip', '셋잇단 더블', 'Doubles in triplets', '8t >R R L , >L R R , >L L R , >R L L', '두 번씩 치는데 셋으로 묶여. 악센트가 두 번치기의 가운데로 들어가.', { start: 80, goal: 130 }],
  ['a-six', '셋잇단 6연타 롤', 'Six-stroke in sextuplets', '16t >R L L R R >L , >R L L R R >L', '악센트 둘이 붙어서 나와. 톰과 심벌로 가장 많이 옮기는 손순서야.', { meter: '2/4', start: 50, goal: 90 }],
  ['a-quint', '다섯잇단 손순서', 'Quintuplet sticking RLRLL', '16q >R L R L L , >R L R L L', '한 박에 다섯. "하나 둘 셋 넷 다섯"을 소리 내면서.', { meter: '2/4', start: 45, goal: 80 }],
];

const HH = 'x.x.x.x.x.x.x.x.', BACK = '....x.......x...';
const GROOVES = [
  { id: 'beat4', group: 'basic', step: 1, name: '4비트', en: '4-beat', goal: 90, how: '하이햇은 네 번, 킥은 1·3박, 스네어는 2·4박. 모든 비트의 뼈대야.', bars: [{ h: 'x...x...x...x...', s: BACK, k: 'x.......x.......' }] },
  { id: 'beat8', group: 'basic', step: 1, name: '8비트', en: '8-beat rock', goal: 90, how: '하이햇을 여덟 번 고르게. 스네어와 겹치는 순간에 두 소리가 딱 붙게 쳐.', bars: [{ h: HH, s: BACK, k: 'x.......x.......' }] },
  { id: 'beat8b', group: 'basic', step: 2, name: '8비트 킥 변형', en: '8-beat, kick on 3-and', goal: 95, how: '킥이 3박과 3박 반에 두 번. 발목이 급해지지 않게.', bars: [{ h: HH, s: BACK, k: 'x.......x.x.....' }] },
  { id: 'beat8c', group: 'basic', step: 2, name: '8비트 당김음', en: 'Syncopated 8-beat', goal: 95, how: '킥이 2박 반에서 먼저 나와. 노래가 앞으로 밀리는 느낌이 나.', bars: [{ h: HH, s: BACK, k: 'x.....x.x.....x.' }] },
  { id: 'open8', group: 'basic', step: 3, name: '8비트 오픈 하이햇', en: 'Open hi-hat', goal: 95, how: '4박 반에서 왼발을 떼어 열고, 다음 1박에 밟아 닫아. 소리가 딱 끊겨야 해.', bars: [{ h: 'x.x.x.x.x.x.x.o.', s: BACK, k: 'x.......x.x.....' }] },
  { id: 'beat16', group: 'funk', step: 3, name: '16비트', en: '16th-note groove', goal: 80, how: '두 손을 번갈아 하이햇을 치다가 2·4박에는 오른손이 스네어로 내려와.', bars: [{ h: 'xxxx.xxxxxxx.xxx', s: BACK, k: 'x.......x.x.....', st: 'RLRLRLRLRLRLRLRL' }] },
  { id: 'ride8', group: 'basic', step: 3, name: '라이드 8비트', en: 'Ride groove', goal: 95, how: '후렴에서는 오른손을 라이드로 옮겨. 왼발은 2·4박에 하이햇을 밟아.', bars: [{ r: HH, s: BACK, k: 'x.......x.x.....', p: '....x.......x...' }] },
  { id: 'ballad6', group: 'odd', step: 3, name: '6/8 발라드', en: '6/8 ballad', meter: '6/8', slot: 8, goal: 60, how: '여섯을 둘로 나눠 크게 두 박으로 세어. 스네어는 넷째 음에.', bars: [{ h: 'xxxxxx', s: '...x..', k: 'x.....' }, { h: 'xxxxxx', s: '...x..', k: 'x...x.' }] },
  { id: 'shuffle', group: 'swing', step: 4, name: '셔플', en: 'Shuffle', slot: 't', goal: 110, how: '셋잇단에서 가운데를 빼고 "따~따 따~따". 똑바른 8분음이 되지 않게.', bars: [{ h: 'x.xx.xx.xx.x', s: '...x.....x..', k: 'x.....x.....' }] },
  { id: 'half8', group: 'basic', step: 4, name: '하프타임', en: 'Half-time', goal: 100, how: '스네어가 3박에 한 번만. 빠르기는 그대로인데 두 배 느리게 들려.', bars: [{ h: HH, s: '........x.......', k: 'x.....x.........' }] },
  { id: 'disco', group: 'dance', step: 4, name: '디스코', en: 'Disco', goal: 115, how: '킥은 매 박, 하이햇은 박과 박 사이마다 열어. 왼발이 바빠.', bars: [{ h: 'x.o.x.o.x.o.x.o.', s: BACK, k: 'x...x...x...x...' }] },
  { id: 'funk', group: 'funk', step: 5, name: '고스트 노트 펑크', en: 'Funk with ghost notes', goal: 85, how: '괄호 친 음은 스틱을 3cm만 들어서 들릴 듯 말 듯. 2·4박은 세게.', bars: [{ h: HH, s: '....X..g.g..X..g', k: 'x.x.......x.....' }] },
  { id: 'bell', group: 'rock', step: 5, name: '라이드 벨 8비트', en: 'Bell of the ride', goal: 95, how: '박에는 라이드 가운데 볼록한 벨을 스틱 어깨로, 사이에는 판을 스틱 끝으로.', bars: [{ r: 'b.x.b.x.b.x.b.x.', s: BACK, k: 'x.....x.x.......', p: '....x.......x...' }] },
  { id: 'train', group: 'rock', step: 5, name: '트레인 비트', en: 'Train beat', goal: 90, how: '스네어를 16분음으로 작게 굴리면서 박 사이마다 악센트. 기차가 달리는 소리야.', bars: [{ s: 'ggXgggXgggXgggXg', k: 'x...x...x...x...', st: 'RLRLRLRLRLRLRLRL' }] },
  { id: 'swing', group: 'swing', step: 6, name: '재즈 스윙', en: 'Swing', slot: 't', goal: 130, how: '라이드로 "딩 딩가딩 딩가". 왼발 하이햇을 2·4박에 밟는 게 가장 중요해.', bars: [{ r: 'x..x.xx..x.x', p: '...x.....x..' }] },
  { id: 'comp', group: 'swing', step: 6, name: '스윙 컴핑', en: 'Swing comping', slot: 't', goal: 115, how: '라이드와 왼발을 그대로 두고 왼손과 킥으로 말을 걸듯 끼어들어.', bars: [{ r: 'x..x.xx..x.x', s: '.....x......', p: '...x.....x..' }, { r: 'x..x.xx..x.x', s: '..x.........', k: '........x...', p: '...x.....x..' }] },
  { id: 'bossa', group: 'latin', step: 6, name: '보사노바', en: 'Bossa nova', goal: 120, how: '왼손은 스틱을 눕혀 테를 치는 크로스 스틱. 두 마디가 한 묶음이야. 킥은 부드럽게.', bars: [{ h: HH, s: 'c.....c.....c...', k: 'x.....x.x.....x.', p: '....x.......x...' }, { h: HH, s: '....c.....c.....', k: 'x.....x.x.....x.', p: '....x.......x...' }] },
  { id: 'reggae', group: 'latin', step: 6, name: '레게 원 드롭', en: 'Reggae one drop', goal: 80, how: '1박을 비우고 3박에 킥과 크로스 스틱을 함께 떨어뜨려.', bars: [{ h: HH, s: '........c.......', k: '........x.......' }] },
  { id: 'purdie', group: 'swing', step: 7, name: '하프타임 셔플', en: 'Half-time (Purdie) shuffle', slot: 't', goal: 90, how: '셋잇단 가운데마다 고스트 노트, 3박에 큰 스네어. 버나드 퍼디가 널리 알린 비트의 기본 모양이야.', bars: [{ h: 'x.xx.xx.xx.x', s: '.g..g.Xg..g.', k: 'x..........x' }] },
  { id: 'wash', group: 'rock', step: 7, name: '반 열린 하이햇 록', en: 'Half-open hi-hat rock', goal: 120, how: '왼발을 살짝만 떼어 두 심벌이 스치며 지글거리게.', bars: [{ h: 'w...w...w...w...', s: BACK, k: 'x.....x.x.x.....' }] },
  { id: 'samba', group: 'latin', step: 7, name: '삼바', en: 'Samba', goal: 100, how: '발이 "둥, 두둥, 두둥". 박 바로 앞 킥을 작게 해야 가벼워. 손은 라이드로 16분음을 섞어.', bars: [{ r: 'x.xxx.xxx.xxx.xx', k: 'x..xx..xx..xx..x', p: '..x...x...x...x.' }] },
  { id: 'five4', group: 'odd', step: 8, name: '5/4 록', en: '5/4 rock', meter: '5/4', goal: 100, how: '"하나 둘 셋 / 하나 둘"처럼 3과 2로 나눠 세면 쉬워.', bars: [{ h: 'x.x.x.x.x.x.x.x.x.x.', s: '....x.......x.......', k: 'x.......x.......x...' }] },
  { id: 'seven8', group: 'odd', step: 8, name: '7/8 록', en: '7/8 rock', meter: '7/8', goal: 100, how: '"둘 둘 셋"으로 세어. 마지막 셋에서 서두르지 않기.', bars: [{ h: 'x.x.x.x.x.x.x.', s: '....x.......x.', k: 'x.......x.....' }] },
  { id: 'linear', group: 'linear', step: 8, name: '리니어 펑크', en: 'Linear funk', goal: 80, how: '손발이 한 번도 겹치지 않아. 한 줄로 이어지는 이야기처럼 고르게.', bars: [{ h: '.xx..xx.x..x.x..', s: '....X..g.g..X..g', k: 'x..x......x...x.' }] },
];

// 중~고급 비트. src가 있으면 그 자료에서 확인한 모양이고, 없으면 그 장르의 짜임으로 만든 연습이다. 실제 곡을 옮긴 것은 없다.
const FOUR = 'x...x...x...x...', HATS = 'x...x...x...x...', FOOT = '....x.......x...', SHUF = 'x.xx.xx.xx.x';
/** 채피의 묶음을 하이햇(R), 스네어(L), 킥(B)으로 나눈다. 칸마다 하나만 난다. */
const lin = text => { const n = [...text.replaceAll(' ', '')], row = (c, x) => n.map(v => (v === c ? x : '.')).join(''); return { h: row('R', 'x'), s: row('L', 'g'), k: row('B', 'x'), st: n.join('').replaceAll('B', '.') }; };
const GROOVES2 = [
  // 펑크 · R&B
  { id: 'fk-syn', group: 'funk', name: '16분 당김음 펑크', goal: 90, how: '킥이 박 바로 앞과 뒤로 들어가. 하이햇은 흔들리지 않게.', bars: [{ h: HH, s: '....X..g.g..X..g', k: 'x..x..x...x..x..' }] },
  { id: 'fk-weave', group: 'funk', name: '사이사이 고스트', goal: 85, how: '하이햇 사이를 왼손이 모두 채워. 2·4박만 크게.', bars: [{ h: HH, s: '.g.gXg.g.g.gXg.g', k: 'x.....x.x.....x.' }] },
  { id: 'fk-late', group: 'funk', name: '밀린 백비트', goal: 88, how: '4박의 스네어가 반 박 늦게 나와. 하이햇이 박을 지켜 줘야 해.', bars: [{ h: HH, s: '....X..g.g....X.', k: 'x.x.......x.x...' }] },
  { id: 'fk-early', group: 'funk', name: '당겨진 백비트', goal: 88, how: '2박의 스네어가 16분음 하나 먼저 나와.', bars: [{ h: HH, s: '...X...g.g..X..g', k: 'x.....x...x.....' }] },
  { id: 'fk-inv', group: 'funk', name: '뒤집은 패러디들 펑크', goal: 90, how: 'RRLR LLRL을 하이햇과 스네어로 나눴어. 손순서가 비트를 만들어.', bars: [{ h: 'xx.x..x.xx.x..x.', s: '..g.Xg.g..g.Xg.g', k: 'x......x..x.....', st: 'RRLRLLRLRRLRLLRL' }] },
  { id: 'fk-half', group: 'funk', name: '하프타임 16비트', goal: 85, how: '큰 스네어는 3박에 한 번. 나머지는 고스트로 흘러가.', bars: [{ h: HH, s: '...g..g.X..g..g.', k: 'x.x....x..x..x..' }] },
  { id: 'fk-open', group: 'funk', name: '업비트 오픈 펑크', goal: 95, how: '2박과 4박 반에서 열고 바로 닫아. 열린 소리가 다음 음에 묻히지 않게.', bars: [{ h: 'x.x.x.o.x.x.x.o.', s: '....X....g..X...', k: 'x..x......x..x..' }] },
  { id: 'fk-swing', group: 'funk', name: '스윙 16비트', slot: 's', goal: 85, how: '16분음이 조금 흔들려. 8분음은 똑바로 두고 사이 음만 뒤로.', bars: [{ h: 'x..x..x..x..x..x..x..x..', s: '......X....g..g...X....g', k: 'x....x......x....x......' }] },
  { id: 'fk-two', group: 'funk', name: '두 마디 펑크', goal: 90, how: '첫 마디가 묻고 둘째 마디가 답해. 두 마디를 한 덩어리로 외워.', bars: [{ h: HH, s: '....X..g.g..X...', k: 'x.x.......x....x' }, { h: 'x.x.x.x.x.x.x.o.', s: '.g..X..g.g..X...', k: '..x...x...x..x..' }] },
  { id: 'fk-drag', group: 'funk', name: '굴리는 고스트 펑크', goal: 80, how: 'z는 스틱을 눌러 짧게 굴려. 백비트 앞을 부드럽게 이어 줘.', bars: [{ h: HH, s: '....X..z.g..X..z', k: 'x.x.......x.....' }] },
  // 라틴 · 아프리카
  { id: 'lt-songo', group: 'latin', name: '송고', slot: 8, goal: 180, how: '킥은 2박 반에만. 라이드는 크게 두 번, 스네어는 2박과 사이사이.', src: 'clark', bars: [{ r: 'b...b...', s: '..X..g.g', k: '...x....', p: '..x...x.' }, { r: 'b...b...', s: '.gX..g.g', k: '...x....', p: '..x...x.' }] },
  { id: 'lt-moz', group: 'latin', name: '모잠비크', slot: 8, goal: 190, how: '벨 두 마디를 먼저 손뼉으로 외워. 왼손은 2-3 룸바 클라베.', src: 'moz', bars: [{ r: 'b.b.b.bb', s: '..c.c...', k: '...x..x.' }, { r: '.bbbb.bb', s: 'c..c...c', k: '...x..x.' }] },
  { id: 'lt-cascara', group: 'latin', name: '카스카라', slot: 8, goal: 180, how: '원래는 팀발레스 옆면을 치는 리듬이야. 여기서는 하이햇으로. 톰은 4박에.', src: 'clark', bars: [{ h: 'x.x.xx.x', s: '..c.....', t: '......xx', k: '...x....', p: '..x...x.' }, { h: 'x.xx.x.x', s: '..c.....', f: '......xx', k: '...x....', p: '..x...x.' }] },
  { id: 'lt-chacha', group: 'latin', name: '차차차', slot: 8, goal: 120, how: '벨은 네 박을 고르게. 4박의 톰 둘이 "차차"야.', src: 'clark', bars: [{ r: 'b.b.b.b.', s: '..c.....', t: '......xx', k: '...x....', p: 'x.x.x.x.' }] },
  { id: 'lt-second', group: 'latin', name: '세컨드 라인', slot: 8, goal: 170, how: '뉴올리언스 행진에서 온 리듬. 악센트와 킥이 3-2 클라베로 같이 가.', src: 'berklee', bars: [{ s: 'XggXggXg', k: 'x..x..x.', st: 'RLRLRLRL' }, { s: 'ggXgXggg', k: '..x.x...', st: 'RLRLRLRL' }] },
  { id: 'lt-bembe', group: 'latin', name: '아프로쿠반 6/8', meter: '12/8', slot: 8, goal: 110, how: '벨 일곱 음이 두 마디를 이끌어. 왼발은 큰 박 넷.', src: 'clark', bars: [{ r: 'b.b.bb.b.b.b', s: '...c.....c..', k: 'x..........x', p: 'x..x..x..x..' }] },
  { id: 'lt-baiao', group: 'latin', name: '바이앙', meter: '2/4', goal: 105, how: '킥은 1박과 2박 바로 앞에, 크로스 스틱은 2박 반에. 하이햇은 트라이앵글처럼 여닫아.', src: 'baiao', bars: [{ h: 'x.o.x.o.', s: '......c.', k: 'x..x....' }] },
  { id: 'lt-samba', group: 'latin', name: '스네어 삼바', goal: 105, how: '발은 삼바 그대로. 스네어를 작게 굴리면서 악센트로 노래해.', bars: [{ s: 'XgXggXgXgXgXggXg', k: 'x..xx..xx..xx..x', p: '..x...x...x...x.', st: 'RL'.repeat(8) }] },
  { id: 'lt-afro', group: 'latin', name: '아프로비트', goal: 105, how: '스네어와 킥이 서로 빈 곳을 채우면서 끝없이 돌아. 힘을 빼.', bars: [{ h: 'x.x.x.x.x.x.x.o.', s: '..g.X..g..g.X..g', k: 'x....x..x....x..' }] },
  { id: 'lt-soca', group: 'latin', name: '소카', goal: 120, how: '킥은 매 박, 스네어는 셋 셋 둘.', bars: [{ h: '..x...x...x...x.', s: 'X..X..X.X..X..X.', k: FOUR }] },
  { id: 'lt-dembow', group: 'latin', name: '레게톤', goal: 95, how: '킥은 매 박. 스네어가 박 바로 앞과 반 박에 나와.', bars: [{ h: HH, s: '...X..X....X..X.', k: FOUR }] },
  { id: 'lt-step', group: 'latin', name: '레게 스테퍼스', goal: 80, how: '킥이 네 박을 걸어가고 크로스 스틱은 3박에만.', bars: [{ h: 'x.xxx.x.x.xxx.x.', s: '........c.......', k: FOUR }] },
  // 셔플 · 스윙
  { id: 'sw-double', group: 'swing', name: '더블 셔플', slot: 't', goal: 115, how: '두 손이 같은 셔플을 쳐. 왼손은 2·4박만 크게.', bars: [{ h: SHUF, s: 'g.gX.gg.gX.g', k: 'x..x..x..x..' }] },
  { id: 'sw-halfopen', group: 'swing', name: '하프타임 셔플 변형', slot: 't', goal: 90, how: '고스트는 셋잇단 가운데 그대로. 둘째 마디 끝에서 하이햇을 열어.', bars: [{ h: SHUF, s: '.g..g.Xg..g.', k: 'x....x.....x' }, { h: 'x.xx.xx.xx.o', s: '.g..g.Xg..g.', k: 'x....x..x...' }] },
  { id: 'sw-feather', group: 'swing', name: '깃털 킥 스윙', slot: 't', goal: 150, how: '킥은 네 박을 밟지만 들릴 듯 말 듯. 느껴지기만 하면 돼.', bars: [{ r: 'x..x.xx..x.x', k: 'g..g..g..g..', p: '...x.....x..' }] },
  { id: 'sw-trip', group: 'swing', name: '셋잇단 컴핑', slot: 't', goal: 125, how: '왼손과 킥이 셋잇단을 나눠 가져. 라이드는 듣는 사람이 모를 만큼 그대로.', bars: [{ r: 'x..x.xx..x.x', s: '.g...g.g...g', k: '..x.....x...', p: '...x.....x..' }, { r: 'x..x.xx..x.x', s: '.g..g.......', k: '..x..x......', p: '...x.....x..' }] },
  { id: 'sw-waltz', group: 'swing', name: '재즈 왈츠', meter: '3/4', slot: 't', goal: 145, how: '왼발은 2박. 세 박을 하나로 크게 느껴.', bars: [{ r: 'x..x.xx..', k: 'x........', p: '...x.....' }] },
  // 드럼 앤 베이스 · 댄스
  { id: 'db-two', group: 'dance', name: '드럼 앤 베이스 투 스텝', start: 110, goal: 170, how: '킥은 1박과 3박 반. 빨라질수록 어깨 힘을 빼.', src: 'dnb', bars: [{ h: HH, s: '....X.......X...', k: 'x.........x.....' }] },
  { id: 'db-ghost', group: 'dance', name: '드럼 앤 베이스 고스트', start: 100, goal: 165, how: '투 스텝에 고스트를 더해 16분음이 흐르게.', src: 'dnb', bars: [{ h: HH, s: '....X..g.g..X..g', k: 'x.........x.....' }] },
  { id: 'db-break', group: 'dance', name: '브레이크비트', start: 95, goal: 150, how: '둘째 마디에서 스네어가 뒤로 밀려. 밀린 다음 1박을 정확하게.', bars: [{ h: HH, s: '....X..g.g..X..g', k: 'x.x.......xx....' }, { h: HH, s: '....X..g.g....X.', k: 'x.x.......x.....' }] },
  { id: 'db-jungle', group: 'dance', name: '정글', start: 95, goal: 155, how: '스네어를 두 마디에 걸쳐 흩어 놨어. 하이햇 대신 라이드로.', bars: [{ r: HH, s: '....X..g.gX.X..g', k: 'x.x.......x...x.' }, { r: HH, s: '.gX....g.gX.X...', k: 'x...x.....x...x.' }] },
  { id: 'db-house', group: 'dance', name: '하우스', goal: 125, how: '킥은 매 박. 하이햇은 네 개 중 셋째에서 열어.', bars: [{ h: 'xxoxxxoxxxoxxxox', s: BACK, k: FOUR, st: 'RL'.repeat(8) }] },
  { id: 'db-trap', group: 'dance', name: '트랩', slot: 32, goal: 75, how: '스네어는 3박에 한 번. 하이햇이 32분음으로 잠깐 쏟아져.', bars: [{ h: 'x...x...x...x...x.x.xxxxx...x...', s: '................X...............', k: 'x.....x.......x.........x.......' }] },
  // 리니어
  { id: 'ln-a', group: 'linear', name: '리니어 펑크 2', goal: 85, how: '열여섯 칸을 하나씩 나눠 가졌어. 빈칸도 겹치는 칸도 없어.', src: 'linear', bars: [{ h: '.xx..x.x.x.x..x.', s: '....X.g.g...X..g', k: 'x..x......x..x..' }] },
  { id: 'ln-53', group: 'linear', name: '5 + 3', goal: 90, how: '오왼오왼발, 오왼발. 오른손은 하이햇, 왼손은 스네어.', src: 'chaffee', bars: [lin('RLRLB RLB RLRLB RLB')] },
  { id: 'ln-754', group: 'linear', name: '7 + 5 + 4', goal: 85, how: '일곱, 다섯, 넷. 묶음의 첫 음을 조금 크게 치면 길을 잃지 않아.', src: 'chaffee', bars: [lin('RLRLRLB RLRLB RLBB')] },
  { id: 'ln-3346', group: 'linear', name: '3 + 3 + 4 + 6', goal: 85, how: '킥이 하나, 하나, 둘, 둘.', src: 'chaffee', bars: [lin('RLB RLB RLBB RLRLBB')] },
  { id: 'ln-6', group: 'linear', name: '6 셋잇단', slot: 't', goal: 120, how: '오왼오왼발발을 셋잇단으로. 두 박에 한 번 돌아와.', src: 'chaffee', bars: [lin('RLRLBB RLRLBB')] },
  { id: 'ln-8', group: 'linear', name: '8분의 긴 묶음', goal: 90, how: '오왼오왼오왼발발. 손 여섯 다음 킥 둘.', src: 'chaffee', bars: [lin('RLRLRLBB RLRLRLBB')] },
  // 록
  { id: 'rk-16', group: 'rock', name: '한 손 16분 하이햇', goal: 85, how: '오른손 하나로 열여섯 번. 손목이 굳으면 바로 쉬어.', bars: [{ h: 'xxxxxxxxxxxxxxxx', s: BACK, k: 'x.....xxx.......' }] },
  { id: 'rk-tom', group: 'rock', name: '플로어 톰 비트', goal: 105, how: '하이햇 대신 플로어 톰. 킥과 톰이 뭉치지 않게 또렷하게.', bars: [{ f: HH, s: BACK, k: 'x.....x.x.......' }] },
  { id: 'rk-crash', group: 'rock', name: '크래시 록', goal: 120, how: '크래시를 옆면으로 밀듯이 네 박. 스네어가 심벌에 묻히지 않게.', bars: [{ c: HATS, s: BACK, k: 'x.x...x.x.x.....' }] },
  { id: 'rk-two', group: 'rock', name: '투 비트', goal: 120, how: '킥과 스네어가 반 박씩 번갈아. 펑크 록의 달리는 비트야.', bars: [{ h: HH, s: '..x...x...x...x.', k: FOUR }] },
  { id: 'rk-soul', group: 'rock', name: '네 박 스네어', goal: 130, how: '스네어가 네 박 모두. 소울과 록에서 노래를 앞으로 미는 비트야.', bars: [{ h: HH, s: HATS, k: 'x.....x.x.....x.' }] },
  { id: 'rk-push', group: 'rock', name: '당겨 치는 크래시', goal: 110, how: '둘째 마디 4박 반에서 크래시와 킥을 먼저 쳐. 다음 1박은 비워 두는 느낌으로.', bars: [{ h: HH, s: BACK, k: 'x.....x.x.x.....' }, { h: 'x.x.x.x.x.x.x...', s: BACK, c: '..............x.', k: 'x.....x.x.x...x.' }] },
  { id: 'rk-gallop', group: 'rock', name: '갤럽', goal: 115, how: '킥이 "둥 두둥 두둥". 발목으로 작게 튕겨.', bars: [{ r: HATS, s: BACK, k: 'x.xxx.xxx.xxx.xx' }] },
  { id: 'rk-double', group: 'rock', name: '더블 베이스 16분', goal: 110, how: '두 발로 16분음을 끝까지. 페달이 하나면 느리게 한 발로.', bars: [{ r: HATS, s: BACK, k: 'x'.repeat(16) }] },
  { id: 'rk-over', group: 'rock', name: '셋씩 하이햇', goal: 95, how: '하이햇만 16분음 셋마다. 세 마디가 지나야 처음으로 돌아와.', bars: ['x..x..x..x..x..x', '..x..x..x..x..x.', '.x..x..x..x..x..'].map(h => ({ h, s: BACK, k: 'x.......x.......' })) },
  // 변박
  { id: 'od-7', group: 'odd', name: '7/8 펑크', meter: '7/8', goal: 105, how: '둘 둘 셋. 고스트가 마지막 셋을 이어 줘.', bars: [{ h: 'x.x.x.x.x.x.x.', s: '....X..g.g..X.', k: 'x..x......x...' }] },
  { id: 'od-5', group: 'odd', name: '5/4 스윙', meter: '5/4', slot: 't', goal: 150, how: '셋과 둘로 나눠서 세어. 왼발은 2박과 4박.', bars: [{ r: 'x..x.xx..x..x.x', k: 'x........x.....', p: '...x.....x.....' }] },
];

const FULL = { h: HH, s: BACK, k: 'x.......x.......' }, FIRST = { ...FULL, c: 'x...............', h: '..x.x.x.x.x.x.x.' };
const FILLS = [
  { id: 'f4', step: 1, name: '4분음 필인', goal: 90, how: '한 박에 하나씩 스네어, 작은 톰, 플로어 톰으로 돌아. 끝나면 크래시와 킥으로 다시 시작.', fill: { s: 'x...x...........', t: '........x.......', f: '............x...' } },
  { id: 'f8', step: 1, name: '8분음 필인', goal: 90, how: '두 번씩 옮겨 가. 팔이 아니라 몸을 살짝 돌리면 편해.', fill: { s: 'x.x.x.x.........', t: '........x.x.....', f: '............x.x.' } },
  { id: 'f16', step: 2, name: '16분음 필인', goal: 80, how: '한 북에 네 번씩. 북을 옮기는 순간에 박이 늘어지지 않게.', fill: { s: 'xxxx........xxxx', t: '....xxxx........', f: '........xxxx....', st: 'RLRLRLRLRLRLRLRL' } },
  { id: 'fmix', step: 2, name: '8분+16분 필인', goal: 85, how: '"따 다다 따 다다". 노래에 가장 많이 나오는 필인 모양이야.', fill: { s: 'x.xxx.xx........', t: '........x.xx....', f: '............x.xx' } },
  { id: 'fhalf', step: 3, name: '반 마디 필인', goal: 90, how: '비트를 두 박 치고 뒤의 두 박만 필인. 노래에서는 이게 더 흔해.', fill: { h: 'x.x.x.x.........', s: '....x...xxxx....', k: 'x...............', f: '............xxxx' } },
  { id: 'ftrip', step: 4, name: '셋잇단 필인', goal: 85, how: '똑바른 비트에서 셋잇단으로 바뀌는 순간이 어려워. 발로 박을 밟으면서.', fill: { slot: 't', s: 'xxx.........', t: '...xxx......', f: '......xxx...', c: '.........x..', k: '.........x..', st: 'RLRLRLRLRR..' } },
  { id: 'fflam', step: 5, name: '플램 필인', goal: 90, how: '두 손을 살짝 어긋나게 떨어뜨려 두꺼운 소리를 내.', fill: { s: 'f...f.f.........', t: '........f.f.....', f: '............f...' } },
  { id: 'frlk', step: 6, name: '손 둘 발 하나 필인', goal: 70, how: '오른손, 왼손, 발을 여섯잇단으로. 세 소리의 크기를 똑같이.', fill: { slot: 's', s: 'xx.xx.xx.xx.............', t: '............xx.xx.......', f: '..................xx.xx.', k: '..x..x..x..x..x..x..x..x', st: 'RL.RL.RL.RL.RL.RL.RL.RL.' } },
  { id: 'fsix', step: 7, name: '6연타 롤 필인', goal: 75, how: '6연타 롤의 악센트 둘을 톰으로 옮긴 거야. 루디먼트가 필인이 되는 방법이지.', fill: { slot: 's', s: '.xxxx..xxxx..xxxx..xxxx.', t: 'X....XX....X............', f: '............X....XX....X', st: 'RLLRRLRLLRRLRLLRRLRLLRRL' } },
].map(f => ({ ...f, bars: [FIRST, f.fill] }));

const COORD = [
  { id: 'c-feet', step: 1, name: '두 발 번갈아 밟기', goal: 90, how: '킥과 하이햇 발을 번갈아. 손은 그대로 번갈아 치고, 발이 손을 따라가지 않게.', bars: [{ s: 'x.x.x.x.x.x.x.x.', k: 'x.......x.......', p: '....x.......x...', st: 'R.L.R.L.R.L.R.L.' }] },
  { id: 'c-accent', step: 2, name: '악센트 옮기기', goal: 75, how: '16분음은 똑같이 두고 악센트만 한 칸씩 뒤로. 악센트는 높이, 나머지는 3cm.', bars: ['Xggg', 'gXgg', 'ggXg', 'gggX'].map(c => ({ s: c.repeat(4), k: 'x...x...x...x...', st: 'RLRL'.repeat(4) })) },
  { id: 'c-kick', step: 3, name: '킥 자리 옮기기', goal: 75, how: '손은 그대로 두고 킥만 16분음 한 칸씩 옮겨. 막히는 마디만 따로 연습해.', bars: ['x.......x.......', '.x.......x......', '..x.......x.....', '...x.......x....'].map(k => ({ h: HH, s: BACK, k })) },
  { id: 'c-dyn', step: 3, name: '작게에서 크게', goal: 80, how: '여린 소리(p)부터 센 소리(f)까지. 작아져도 빨라지거나 느려지지 않게.', bars: ['pp', 'mp', 'f', 'mp'].map(dyn => ({ s: 'x.x.x.x.x.x.x.x.', k: 'x...x...x...x...', dyn, st: 'R.L.R.L.R.L.R.L.' })) },
  { id: 'c-rlk', step: 4, name: '오른손 왼손 발', goal: 90, how: '셋잇단을 손 둘과 발 하나로 나눠. 발이 늦기 쉬우니 천천히.', slot: 't', bars: [{ s: 'xx.xx.xx.xx.', k: '..x..x..x..x', st: 'RL.RL.RL.RL.' }] },
  { id: 'c-rlkk', step: 5, name: '손 둘 발 둘', goal: 80, how: '킥 두 번이 손과 같은 크기로. 두 번째 킥이 약해지기 쉬워.', bars: [{ s: 'xx..xx..xx..xx..', k: '..xx..xx..xx..xx', st: 'RL..RL..RL..RL..' }] },
  { id: 'c-para', step: 5, name: '패러디들 비트', goal: 80, how: '패러디들의 오른손은 하이햇, 왼손은 스네어. 악센트 자리가 저절로 비트가 돼.', bars: [{ h: 'X.xx.x..X.xx.x..', s: '.g..X.gg.g..X.gg', k: 'x.......x.......', st: 'RLRRLRLLRLRRLRLL' }] },
  { id: 'c-follow', step: 6, name: '킥이 오른손 따라가기', goal: 75, how: '패러디들을 치면서 오른손이 나올 때마다 킥도 함께.', bars: [{ s: '.x..x.xx.x..x.xx', f: 'x.xx.x..x.xx.x..', k: 'x.xx.x..x.xx.x..', st: 'RLRRLRLLRLRRLRLL' }] },
  { id: 'c-32', step: 7, name: '3 대 2 폴리리듬', meter: '3/4', slot: 8, goal: 100, how: '오른손 셋, 왼손 둘을 같은 시간에. "같이, 오, 왼, 오"로 소리 내어 읽어 봐.', bars: [{ r: 'x.x.x.', s: 'x..x..', st: 'R..L..' }] },
  { id: 'c-43', step: 8, name: '4 대 3 폴리리듬', meter: '3/4', goal: 80, how: '오른손 넷, 왼손 셋. 메트로놈의 폴리리듬으로 먼저 귀에 익혀.', bars: [{ r: 'x..x..x..x..', s: 'x...x...x...' }] },
  { id: 'c-samba', step: 8, name: '삼바 발 위에 싱글', goal: 90, how: '발은 삼바를 되풀이하고 손은 16분음 싱글. 익숙해지면 손을 다른 루디먼트로 바꿔.', bars: [{ s: 'XgggXgggXgggXggg', k: 'x..xx..xx..xx..x', p: '..x...x...x...x.', st: 'RLRL'.repeat(4) }] },
];

const L = 'RL'.repeat(8);
const FILLS2 = [
  { id: 'f-herta', name: '허타 필인', goal: 80, how: '빠른 둘과 느린 둘을 북마다 한 번씩.', fill: { slot: 's', s: 'xxx.x.xxx.x.............', t: '............xxx.x.......', f: '..................xxx.x.', k: 'x.....x.....x.....x.....', st: 'RLR.L.RLR.L.RLR.L.RLR.L.' } },
  { id: 'f-lin53', name: '리니어 5 + 3 필인', goal: 90, how: '다섯과 셋을 번갈아. 킥이 손 사이를 메워.', src: 'chaffee', fill: { s: 'xxxx....xx......', t: '.....xx...xx....', f: '.............xx.', k: '....x..x....x..x', st: 'RLRL.RL.RLRL.RL.' } },
  { id: 'f-over', name: '셋씩 넘어가는 필인', goal: 95, how: '16분음을 셋씩 묶어서 박을 넘어가. 마지막 하나로 제자리에 돌아와.', fill: { s: 'xx....xx....xx.x', t: '...xx...........', f: '.........xx.....', k: '..x..x..x..x..x.', st: 'RL.RL.RL.RL.RL.R' } },
  { id: 'f-quint', name: '다섯잇단 필인', goal: 75, how: '손 넷에 킥 하나. 네 개로 줄거나 여섯 개로 늘지 않게.', fill: { slot: 'q', s: 'xxxx...........xxxx.', t: '.....xxxx...........', f: '..........xxxx......', k: '....x....x....x....x', st: 'RLRL.RLRL.RLRL.RLRL.' } },
  { id: 'f-kk', name: '손 넷 발 둘 필인', goal: 80, how: '여섯잇단. 킥 두 번이 손만큼 크게 나야 해.', fill: { slot: 's', s: 'xxxx..............xxxx..', t: '......xxxx..............', f: '............xxxx........', k: '....xx....xx....xx....xx', st: 'RLRL..RLRL..RLRL..RLRL..' } },
  { id: 'f-332', name: '3 + 3 + 2 톰 필인', goal: 100, how: '싱글을 그대로 굴리고 오른손과 왼손의 악센트만 톰으로.', fill: { s: '.gg.gg.g.gg.gg.g', t: 'X..X....X..X....', f: '......X.......X.', k: 'x...x...x...x...', st: L } },
  { id: 'f-cheese', name: '플램 셋잇단 필인', goal: 100, how: '셋잇단의 첫 음마다 플램. 오른손과 왼손이 번갈아 앞장서.', fill: { slot: 't', s: 'fxx......fxx', t: '...fxx......', f: '......fxx...', k: 'x..x..x..x..', st: 'RLRLRLRLRLRL' } },
].map(f => ({ ...f, group: 'adv', bars: [FIRST, f.fill] }));

const COORD2 = [
  { id: 'c-clave', name: '왼발 클라베', slot: 8, goal: 100, how: '왼발로 2-3 손 클라베를 밟고 손은 8분음 싱글. 발이 편해지면 손을 다른 루디먼트로.', src: 'clark', bars: [{ s: 'xxxxxxxx', k: 'x...x...', p: '..x.x...', st: 'RLRLRLRL' }, { s: 'xxxxxxxx', k: 'x...x...', p: 'x..x..x.', st: 'RLRLRLRL' }] },
  { id: 'c-tumbao', name: '툼바오 발 위에 3 + 3 + 2', slot: 8, goal: 120, how: '킥은 2박 반과 4박에만. 1박이 비어서 허전한 게 맞아.', src: 'clark', bars: [{ s: 'XggXggXg', k: '...x..x.', p: '..x...x.', st: 'RLRLRLRL' }] },
  { id: 'c-sambapara', name: '삼바 발 위에 패러디들', goal: 95, how: '발은 삼바를 되풀이하고 손만 패러디들.', bars: [{ s: 'XgggXgggXgggXggg', k: 'x..xx..xx..xx..x', p: '..x...x...x...x.', st: 'RLRRLRLLRLRRLRLL' }] },
  { id: 'c-baiao', name: '바이앙 발 위에 싱글', goal: 95, how: '킥이 셋 셋 둘. 손의 악센트를 킥에 맞췄다가 박으로 옮겨 봐.', src: 'baiao', bars: [{ s: 'XggXggXgXggXggXg', k: 'x..x..x.x..x..x.', p: '....x.......x...', st: L }, { s: 'XgggXgggXgggXggg', k: 'x..x..x.x..x..x.', p: '....x.......x...', st: L }] },
  { id: 'c-54', name: '5 대 4 폴리리듬', slot: 'q', goal: 70, how: '왼손이 네 박을 지키고 오른손이 그 위에 다섯을 고르게.', bars: [{ r: 'x...x...x...x...x...', s: 'x....x....x....x....', k: 'x...................' }] },
  { id: 'c-comp3', name: '셋잇단 끼어들기', slot: 't', goal: 120, how: '라이드와 왼발은 그대로. 셋잇단의 첫째, 둘째, 셋째에 왼손을 차례로 넣어.', bars: ['x..x..x..x..', '.x..x..x..x.', '..x..x..x..x'].map(s => ({ r: 'x..x.xx..x.x', s: s.replaceAll('x', 'g'), p: '...x.....x..' })) },
].map(x => ({ ...x, group: 'adv' }));

const REAL = [
  { id: 'pyramid', group: 'adv', step: 8, kind: 'coord', name: '음표 피라미드', goal: 65, start: 50, meter: '2/4', rsl: { grade: 'Grade 7', bpm: 65 }, how: '빠르기는 그대로 두고 4분음부터 32분음까지 한 박에 넣는 수만 늘려. 다섯잇단과 일곱잇단에서 박이 흔들리지 않게.',
    text: '4 R L | 8 R L , R L | 8t R L R , L R L | 16 R L R L , R L R L | 16q R L R L R , L R L R L | 16t R L R L R L , R L R L R L | 16s R L R L R L R , L R L R L R L | 32 R L R L R L R L , R L R L R L R L' },
];

const make = (kind, list) => list.map(x => ({ kind, group: x.step <= 4 ? 'basic' : 'adv', start: Math.round(x.goal * 0.65 / 5) * 5, ...x, src: SRC[x.src] ?? null }));
export const ITEMS = [
  ...RUDIMENTS.map(([no, group, step, name, en, text, how, o = {}]) => ({ kind: 'rudiment', id: `r${no}`, no, group, step, name, en, text, how, meter: o.meter ?? '4/4', start: o.start ?? 60, goal: o.goal ?? 80, rsl: o.rsl ? { grade: o.rsl, bpm: o.at } : null })),
  ...[...HYBRIDS.map(x => ['hybrid', ...x]), ...STICKINGS.map(x => ['sticking', ...x])].map(([group, id, name, en, text, how, o]) => ({ kind: 'rudiment', group, id, name, en, text, how, meter: '4/4', start: 60, ...o, src: group === 'hybrid' ? SRC.vf : null })),
  ...make('groove', [...GROOVES, ...GROOVES2]), ...make('fill', [...FILLS2, ...FILLS]), ...make('coord', [...COORD2, ...COORD]), ...REAL,
];
export const KINDS = { rudiment: '손 기술', groove: '리듬', fill: '필인', coord: '네 손발' };
export const findItem = id => ITEMS.find(x => x.id === id) ?? null;

const cache = new Map();
/** 연습의 악보. lead: 'L'이면 손순서를 뒤집는다(루디먼트만). */
export function scoreOf(item, lead = 'R') {
  const key = `${item.id}:${lead}`;
  if (!cache.has(key)) cache.set(key, item.text ? strokes(item.text, { meter: item.meter, lead }) : kit(item.bars, { meter: item.meter, slot: item.slot }));
  return cache.get(key);
}

/** 할 일의 제목에 아는 연습 이름이 들어 있으면 악보를 이어 준다. "패러디들 60부터" → 싱글 패러디들 */
const ALIAS = { 패러디들: 'r16', 싱글스트로크: 'r1', 더블스트로크: 'r6', 플램: 'r20', 드래그: 'r31', 셔플: 'shuffle', 보사노바: 'bossa', 스윙: 'swing', '8비트': 'beat8', '16비트': 'beat16' };
export function matchItem(title = '') {
  const flat = title.replaceAll(' ', '');
  const names = [...ITEMS.map(x => [x.name.replaceAll(' ', ''), x.id]), ...Object.entries(ALIAS)].sort((a, b) => b[0].length - a[0].length);
  const hit = names.find(([n]) => flat.includes(n));
  return hit ? hit[1] : null;
}
export { Q };
