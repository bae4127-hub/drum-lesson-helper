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

export const GROUPS = [{ id: 'roll', name: '롤' }, { id: 'diddle', name: '디들' }, { id: 'flam', name: '플램' }, { id: 'drag', name: '드래그' }];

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

const HH = 'x.x.x.x.x.x.x.x.', BACK = '....x.......x...';
const GROOVES = [
  { id: 'beat4', step: 1, name: '4비트', en: '4-beat', goal: 90, how: '하이햇은 네 번, 킥은 1·3박, 스네어는 2·4박. 모든 비트의 뼈대야.', bars: [{ h: 'x...x...x...x...', s: BACK, k: 'x.......x.......' }] },
  { id: 'beat8', step: 1, name: '8비트', en: '8-beat rock', goal: 90, how: '하이햇을 여덟 번 고르게. 스네어와 겹치는 순간에 두 소리가 딱 붙게 쳐.', bars: [{ h: HH, s: BACK, k: 'x.......x.......' }] },
  { id: 'beat8b', step: 2, name: '8비트 킥 변형', en: '8-beat, kick on 3-and', goal: 95, how: '킥이 3박과 3박 반에 두 번. 발목이 급해지지 않게.', bars: [{ h: HH, s: BACK, k: 'x.......x.x.....' }] },
  { id: 'beat8c', step: 2, name: '8비트 당김음', en: 'Syncopated 8-beat', goal: 95, how: '킥이 2박 반에서 먼저 나와. 노래가 앞으로 밀리는 느낌이 나.', bars: [{ h: HH, s: BACK, k: 'x.....x.x.....x.' }] },
  { id: 'open8', step: 3, name: '8비트 오픈 하이햇', en: 'Open hi-hat', goal: 95, how: '4박 반에서 왼발을 떼어 열고, 다음 1박에 밟아 닫아. 소리가 딱 끊겨야 해.', bars: [{ h: 'x.x.x.x.x.x.x.o.', s: BACK, k: 'x.......x.x.....' }] },
  { id: 'beat16', step: 3, name: '16비트', en: '16th-note groove', goal: 80, how: '두 손을 번갈아 하이햇을 치다가 2·4박에는 오른손이 스네어로 내려와.', bars: [{ h: 'xxxx.xxxxxxx.xxx', s: BACK, k: 'x.......x.x.....', st: 'RLRLRLRLRLRLRLRL' }] },
  { id: 'ride8', step: 3, name: '라이드 8비트', en: 'Ride groove', goal: 95, how: '후렴에서는 오른손을 라이드로 옮겨. 왼발은 2·4박에 하이햇을 밟아.', bars: [{ r: HH, s: BACK, k: 'x.......x.x.....', p: '....x.......x...' }] },
  { id: 'ballad6', step: 3, name: '6/8 발라드', en: '6/8 ballad', meter: '6/8', slot: 8, goal: 60, how: '여섯을 둘로 나눠 크게 두 박으로 세어. 스네어는 넷째 음에.', bars: [{ h: 'xxxxxx', s: '...x..', k: 'x.....' }, { h: 'xxxxxx', s: '...x..', k: 'x...x.' }] },
  { id: 'shuffle', step: 4, name: '셔플', en: 'Shuffle', slot: 't', goal: 110, how: '셋잇단에서 가운데를 빼고 "따~따 따~따". 똑바른 8분음이 되지 않게.', bars: [{ h: 'x.xx.xx.xx.x', s: '...x.....x..', k: 'x.....x.....' }] },
  { id: 'half8', step: 4, name: '하프타임', en: 'Half-time', goal: 100, how: '스네어가 3박에 한 번만. 빠르기는 그대로인데 두 배 느리게 들려.', bars: [{ h: HH, s: '........x.......', k: 'x.....x.........' }] },
  { id: 'disco', step: 4, name: '디스코', en: 'Disco', goal: 115, how: '킥은 매 박, 하이햇은 박과 박 사이마다 열어. 왼발이 바빠.', bars: [{ h: 'x.o.x.o.x.o.x.o.', s: BACK, k: 'x...x...x...x...' }] },
  { id: 'funk', step: 5, name: '고스트 노트 펑크', en: 'Funk with ghost notes', goal: 85, how: '괄호 친 음은 스틱을 3cm만 들어서 들릴 듯 말 듯. 2·4박은 세게.', bars: [{ h: HH, s: '....X..g.g..X..g', k: 'x.x.......x.....' }] },
  { id: 'bell', step: 5, name: '라이드 벨 8비트', en: 'Bell of the ride', goal: 95, how: '박에는 라이드 가운데 볼록한 벨을 스틱 어깨로, 사이에는 판을 스틱 끝으로.', bars: [{ r: 'b.x.b.x.b.x.b.x.', s: BACK, k: 'x.....x.x.......', p: '....x.......x...' }] },
  { id: 'train', step: 5, name: '트레인 비트', en: 'Train beat', goal: 90, how: '스네어를 16분음으로 작게 굴리면서 박 사이마다 악센트. 기차가 달리는 소리야.', bars: [{ s: 'ggXgggXgggXgggXg', k: 'x...x...x...x...', st: 'RLRLRLRLRLRLRLRL' }] },
  { id: 'swing', step: 6, name: '재즈 스윙', en: 'Swing', slot: 't', goal: 130, how: '라이드로 "딩 딩가딩 딩가". 왼발 하이햇을 2·4박에 밟는 게 가장 중요해.', bars: [{ r: 'x..x.xx..x.x', p: '...x.....x..' }] },
  { id: 'comp', step: 6, name: '스윙 컴핑', en: 'Swing comping', slot: 't', goal: 115, how: '라이드와 왼발을 그대로 두고 왼손과 킥으로 말을 걸듯 끼어들어.', bars: [{ r: 'x..x.xx..x.x', s: '.....x......', p: '...x.....x..' }, { r: 'x..x.xx..x.x', s: '..x.........', k: '........x...', p: '...x.....x..' }] },
  { id: 'bossa', step: 6, name: '보사노바', en: 'Bossa nova', goal: 120, how: '왼손은 스틱을 눕혀 테를 치는 크로스 스틱. 두 마디가 한 묶음이야. 킥은 부드럽게.', bars: [{ h: HH, s: 'c.....c.....c...', k: 'x.....x.x.....x.', p: '....x.......x...' }, { h: HH, s: '....c.....c.....', k: 'x.....x.x.....x.', p: '....x.......x...' }] },
  { id: 'reggae', step: 6, name: '레게 원 드롭', en: 'Reggae one drop', goal: 80, how: '1박을 비우고 3박에 킥과 크로스 스틱을 함께 떨어뜨려.', bars: [{ h: HH, s: '........c.......', k: '........x.......' }] },
  { id: 'purdie', step: 7, name: '하프타임 셔플', en: 'Half-time (Purdie) shuffle', slot: 't', goal: 90, how: '셋잇단 가운데마다 고스트 노트, 3박에 큰 스네어. 버나드 퍼디가 널리 알린 비트의 기본 모양이야.', bars: [{ h: 'x.xx.xx.xx.x', s: '.g..g.Xg..g.', k: 'x..........x' }] },
  { id: 'wash', step: 7, name: '반 열린 하이햇 록', en: 'Half-open hi-hat rock', goal: 120, how: '왼발을 살짝만 떼어 두 심벌이 스치며 지글거리게.', bars: [{ h: 'w...w...w...w...', s: BACK, k: 'x.....x.x.x.....' }] },
  { id: 'samba', step: 7, name: '삼바', en: 'Samba', goal: 100, how: '발이 "둥, 두둥, 두둥". 박 바로 앞 킥을 작게 해야 가벼워. 손은 라이드로 16분음을 섞어.', bars: [{ r: 'x.xxx.xxx.xxx.xx', k: 'x..xx..xx..xx..x', p: '..x...x...x...x.' }] },
  { id: 'five4', step: 8, name: '5/4 록', en: '5/4 rock', meter: '5/4', goal: 100, how: '"하나 둘 셋 / 하나 둘"처럼 3과 2로 나눠 세면 쉬워.', bars: [{ h: 'x.x.x.x.x.x.x.x.x.x.', s: '....x.......x.......', k: 'x.......x.......x...' }] },
  { id: 'seven8', step: 8, name: '7/8 록', en: '7/8 rock', meter: '7/8', goal: 100, how: '"둘 둘 셋"으로 세어. 마지막 셋에서 서두르지 않기.', bars: [{ h: 'x.x.x.x.x.x.x.', s: '....x.......x.', k: 'x.......x.....' }] },
  { id: 'linear', step: 8, name: '리니어 펑크', en: 'Linear funk', goal: 80, how: '손발이 한 번도 겹치지 않아. 한 줄로 이어지는 이야기처럼 고르게.', bars: [{ h: '.xx..xx.x..x.x..', s: '....X..g.g..X..g', k: 'x..x......x...x.' }] },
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

const REAL = [
  { id: 'pyramid', step: 8, kind: 'coord', name: '음표 피라미드', goal: 65, start: 50, meter: '2/4', rsl: { grade: 'Grade 7', bpm: 65 }, how: '빠르기는 그대로 두고 4분음부터 32분음까지 한 박에 넣는 수만 늘려. 다섯잇단과 일곱잇단에서 박이 흔들리지 않게.',
    text: '4 R L | 8 R L , R L | 8t R L R , L R L | 16 R L R L , R L R L | 16q R L R L R , L R L R L | 16t R L R L R L , R L R L R L | 16s R L R L R L R , L R L R L R L | 32 R L R L R L R L , R L R L R L R L' },
];

const make = (kind, list) => list.map(x => ({ kind, start: Math.round(x.goal * 0.65 / 5) * 5, ...x }));
export const ITEMS = [
  ...RUDIMENTS.map(([no, group, step, name, en, text, how, o = {}]) => ({ kind: 'rudiment', id: `r${no}`, no, group, step, name, en, text, how, meter: o.meter ?? '4/4', start: o.start ?? 60, goal: o.goal ?? 80, rsl: o.rsl ? { grade: o.rsl, bpm: o.at } : null })),
  ...make('groove', GROOVES), ...make('fill', FILLS), ...make('coord', COORD), ...REAL,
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
