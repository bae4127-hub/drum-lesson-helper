// 철물점: 놀이방에서 쓰는 도구와 재료의 목록, 값, 성질. 값은 원, 길이는 m, 무게는 kg.
// 같은 자리에 거는 도구는 한 갈래(kind)로 묶는다. 갈래마다 하는 일은 works.js에, 얼마나 잘하는지는 여기 spec에 적는다.
import { WOODS } from './wood.js';

export const KINDS = { hammer: '망치', punch: '종 틀', shears: '가위', torch: '토치', drill: '드릴', bit: '선반 바이트', cloth: '광택', acid: '녹', pen: '펜', stick: '스틱', saw: '톱', gouge: '끌과 대패', router: '루터', sand: '사포', glue: '풀', paint: '칠', lacquer: '마감', key: '튜닝 키' };
const tool = (id, kind, name, price, say, spec = {}) => ({ id, kind, name, price, say, spec });
/** 값이 0인 것은 처음부터 있는 낡은 도구다 */
export const TOOLS = [
  tool('hammer-old', 'hammer', '낡은 망치', 0, '머리가 녹슬고 자루가 헐거워 조금씩 빗나갑니다.', { r: .012, e: .5, off: .008 }),
  tool('hammer', 'hammer', '심벌 망치', 48000, '둥근 머리가 고른 자국을 남깁니다.', { r: .015, e: 1 }),
  tool('hammer-ball', 'hammer', '볼핀 망치', 26000, '작은 공 모양 머리로 좁고 깊은 자국을 냅니다.', { r: .009, e: .9 }),
  tool('hammer-big', 'hammer', '큰 망치', 42000, '무거워서 달군 쇠를 빨리 넓힙니다.', { r: .023, e: 2.4 }),
  tool('hammer-flat', 'hammer', '평망치', 31000, '넓고 평평한 머리로 울퉁불퉁한 곳을 폅니다.', { r: .026, e: .6, flat: .4 }),
  tool('hammer-wood', 'hammer', '나무 망치', 18000, '쇠를 얇게 하지 않고 모양만 움직입니다.', { r: .032, e: .8, soft: true }),
  tool('punch-s', 'punch', '작은 종 틀', 34000, '스플래시에 어울리는 낮고 좁은 종을 누릅니다.', { r: .042, tall: .018 }),
  tool('punch', 'punch', '종 틀', 46000, '크래시와 라이드에 두루 맞는 종을 누릅니다.', { r: .055, tall: .024 }),
  tool('punch-l', 'punch', '큰 종 틀', 58000, '넓고 높은 종을 눌러 종소리가 커집니다.', { r: .070, tall: .030 }),
  tool('shears-old', 'shears', '무딘 가위', 0, '얇은 판만 겨우 자릅니다.', { thick: .0014 }),
  tool('shears', 'shears', '금속 가위', 23000, '두께 4mm까지 자릅니다.', { thick: .0042 }),
  tool('shears-big', 'shears', '긴 손잡이 가위', 52000, '손잡이가 길어 두께 8mm도 자릅니다.', { thick: .008 }),
  tool('torch-small', 'torch', '작은 토치', 0, '불이 약해서 얇은 쇠만 천천히 달굽니다.', { W: 1500, r: .035 }),
  tool('torch', 'torch', '토치', 39000, '넓은 불꽃으로 고르게 달굽니다.', { W: 5200, r: .045 }),
  tool('torch-oxy', 'torch', '산소 토치', 128000, '좁은 자리를 몇 초 만에 붉게 달굽니다.', { W: 11000, r: .026 }),
  tool('drill-hand', 'drill', '손 드릴', 19000, '손잡이를 돌려 작은 구멍을 천천히 뚫습니다.', { r: .003, wood: .0035, k: .45 }),
  tool('drill', 'drill', '전기 드릴', 69000, '심벌의 가운데 구멍과 북통의 공기 구멍을 뚫습니다.', { r: .006, wood: .005, k: 1 }),
  tool('drill-ring', 'drill', '구멍 톱', 37000, '지름 40mm의 큰 구멍을 냅니다.', { r: .02, wood: .02, k: .6 }),
  tool('bit-fine', 'bit', '가는 바이트', 21000, '촘촘하고 깊은 홈을 팝니다.', { w: .0014, k: 1.3 }),
  tool('bit', 'bit', '둥근 바이트', 24000, '심벌에 흔히 보이는 홈을 팝니다.', { w: .0035, k: 1 }),
  tool('bit-wide', 'bit', '넓은 스크레이퍼', 33000, '넓은 면을 얕고 고르게 깎습니다.', { w: .011, k: .5 }),
  tool('cloth-old', 'cloth', '헌 천', 0, '녹을 조금씩 닦아 냅니다.', { k: .35 }),
  tool('cloth', 'cloth', '광약 천', 9000, '문지를수록 광이 납니다.', { k: 1 }),
  tool('cloth-wool', 'cloth', '양털 광택기', 74000, '모터가 돌아 넓은 면을 빨리 거울처럼 만듭니다.', { k: 3.2 }),
  tool('acid', 'acid', '녹 내는 붓', 14000, '쇠에는 녹을, 나무에는 짙은 얼룩을 입힙니다.'),
  tool('pen', 'pen', '펜', 0, '자를 자리와 때릴 자리를 표시합니다.'),
  tool('stick', 'stick', '드럼 스틱', 0, '만든 것을 두드려 봅니다.', { force: 1 }),
  tool('stick-mallet', 'stick', '말렛', 32000, '펠트로 감싼 머리가 낮고 부드러운 소리를 끌어냅니다.', { force: .3 }),
  tool('saw-old', 'saw', '녹슨 톱', 0, '날이 넓어 자른 자리가 거칠고 많이 갈려 나갑니다.', { w: .0056, l: .016, metal: .0014 }),
  tool('saw', 'saw', '등대기톱', 36000, '등이 곧아 반듯하게 자릅니다.', { w: .0011, l: .020, metal: .003 }),
  tool('saw-fine', 'saw', '실톱', 22000, '가는 날로 굽은 선을 따라 자릅니다.', { w: .0004, l: .003, metal: .002 }),
  tool('saw-metal', 'saw', '쇠톱', 27000, '두꺼운 쇳덩이도 자릅니다.', { w: .0008, l: .012, metal: .02 }),
  tool('gouge-old', 'gouge', '무딘 끌', 0, '깎은 자리가 뜯기고 얕게 들어갑니다.', { ru: .008, d: .5, dull: .5 }),
  tool('gouge', 'gouge', '둥근끌', 28000, '둥근 골을 깊게 팝니다.', { ru: .009, d: 1 }),
  tool('gouge-fine', 'gouge', '조각칼', 17000, '글자와 무늬를 새길 만큼 가늡니다.', { ru: .0035, d: .8 }),
  tool('plane', 'gouge', '손대패', 64000, '넓은 면을 얇게 밀어 매끈하게 만듭니다.', { ru: .024, d: .35, smooth: true }),
  tool('router', 'router', '루터 45도', 88000, '북통 끝을 45도로 날카롭게 깎습니다.', { deg: 45, round: .0015, peak: .72 }),
  tool('router-30', 'router', '루터 30도', 92000, '북통 끝을 30도로 눕혀 깎아 소리를 짧고 따뜻하게 합니다.', { deg: 30, round: .0015, peak: .72 }),
  tool('router-round', 'router', '루터 둥근날', 96000, '바깥쪽 끝을 둥글려 헤드가 넓게 닿습니다.', { deg: 45, round: .0065, peak: .5 }),
  tool('sand-rough', 'sand', '거친 사포', 0, '빨리 갈리지만 긁힌 자국이 남습니다.', { k: 1.7, ro: .5, sh: .22 }),
  tool('sand', 'sand', '사포', 5000, '깎은 자국을 고르게 폅니다.', { k: 1, ro: .2, sh: .45 }),
  tool('sand-fine', 'sand', '고운 사포', 7000, '천천히 갈리는 대신 겉이 매끈해집니다.', { k: .5, ro: .07, sh: .75 }),
  tool('sand-wire', 'sand', '철솔', 11000, '쇠에 잔줄을 내고 두꺼운 녹을 벗깁니다.', { k: 1.4, ro: .7, sh: .32, strip: true }),
  tool('glue-thin', 'glue', '닳은 풀 붓', 0, '좁게 발라져서 여러 번 문질러야 합니다.', { r: .028, k: .5 }),
  tool('glue', 'glue', '풀 붓', 8000, '무늬목에 나무 풀을 바릅니다.', { r: .045, k: 1 }),
  tool('glue-wide', 'glue', '넓은 풀 솔', 15000, '큰 판도 몇 번에 고르게 적십니다.', { r: .075, k: 1.6 }),
  tool('paint-fine', 'paint', '가는 붓', 7000, '선과 글자를 그립니다.', { r: .007, k: 1.6 }),
  tool('paint', 'paint', '칠 붓', 12000, '여섯 가지 물감을 바릅니다.', { r: .026, k: 1 }),
  tool('paint-spray', 'paint', '분사기', 86000, '넓고 옅게 뿌려 색이 서서히 번집니다.', { r: .062, k: .38 }),
  tool('oil', 'lacquer', '오일 천', 13000, '번들거리지 않게 나뭇결을 짙게 살립니다.', { r: .045, k: .8, oil: true }),
  tool('lacquer', 'lacquer', '래커 붓', 26000, '덧바를수록 거울처럼 빛납니다.', { r: .034, k: 1 }),
  tool('key', 'key', '튜닝 키', 0, '나사를 하나씩 조입니다.'),
  tool('key-two', 'key', '두 손 튜닝 키', 24000, '마주 보는 나사 둘을 함께 조여 음을 고르게 맞춥니다.', { two: true }),
];

const thing = (id, kind, name, price, say, spec) => ({ id, kind, name, price, say, ...spec });
const BAR = [.044, .022, .096], SMALL = [.030, .016, .062], OLD = Object.assign([.034, .018, .066], { old: true }), BIT = Object.assign([.024, .012, .046], { old: true });
const DISC = .178; // 14인치
/** 재료. 하나를 집을 때마다 재고가 하나 준다. base는 작업대를 비울 때마다 다시 채워지는 허름한 재료의 수 */
export const GOODS = [
  thing('scrap-cu', 'metal', '헌 구리 토막', 0, '전선과 배관에서 나온 토막입니다.', { mix: { cu: .4 }, size: OLD, base: 4 }),
  thing('scrap-sn', 'metal', '납땜 주석 조각', 0, '쓰다 남은 작은 조각입니다.', { mix: { sn: .1 }, size: BIT, base: 2 }),
  thing('cu', 'metal', '구리 막대 800g', 12000, '모든 심벌의 바탕이 되는 붉은 쇠입니다.', { mix: { cu: .80 }, size: BAR }),
  thing('sn', 'metal', '주석 막대 200g', 9000, '구리에 섞으면 단단하고 맑은 청동이 됩니다.', { mix: { sn: .20 }, size: SMALL }),
  thing('zn', 'metal', '아연 막대 200g', 2500, '구리에 섞으면 노란 황동이 됩니다.', { mix: { zn: .20 }, size: [.030, .016, .064] }),
  thing('ni', 'metal', '니켈 막대 200g', 7000, '붉은 구리를 은빛으로 바꾸고 질기게 합니다.', { mix: { ni: .20 }, size: [.030, .016, .056] }),
  thing('al', 'metal', '알루미늄 막대 250g', 3500, '가볍고 낮은 온도에서 녹습니다. 구리에 조금 섞으면 금빛이 납니다.', { mix: { al: .25 }, size: [.040, .024, .098] }),
  thing('ag', 'metal', '은 조각 20g', 38000, '아주 조금만 섞는 귀한 쇠입니다.', { mix: { ag: .02 }, size: Object.assign([.024, .0026, .024], { coin: true }) }),
  thing('disc-cu', 'disc', '구리 원판', 19000, '무르고 어두운 소리가 나는 판입니다.', { mix: { cu: 1 }, r: DISC, h: .0012 }),
  thing('disc-brass', 'disc', '황동 원판', 17000, '처음 배우는 심벌에 많이 쓰는 노란 판입니다.', { mix: { cu: .63, zn: .37 }, r: DISC, h: .0012 }),
  thing('disc-ns', 'disc', '양은 원판', 23000, '구리에 니켈과 아연을 섞은 은빛 판입니다.', { mix: { cu: .62, ni: .12, zn: .26 }, r: DISC, h: .0012 }),
  thing('disc-b8', 'disc', 'B8 청동 원판', 34000, '주석이 8%라 두드려도 잘 견딥니다.', { mix: { cu: .92, sn: .08 }, r: DISC, h: .0012 }),
  thing('disc-b20', 'disc', 'B20 청동 원판', 62000, '주석이 20%인 심벌용 청동입니다. 담금질을 마쳤습니다.', { mix: { cu: .80, sn: .20 }, r: DISC, h: .0013, quench: true }),
  thing('disc-al', 'disc', '알루미늄 원판', 9000, '아주 가볍고 소리가 짧습니다.', { mix: { al: 1 }, r: DISC, h: .0016 }),
  thing('disc-fe', 'disc', '강철 원판', 11000, '단단해서 좀처럼 모양이 바뀌지 않습니다. 이 화로로는 녹지 않습니다.', { mix: { fe: 1 }, r: DISC, h: .0009 }),
  ...[['lauan', 0, '합판을 뜯어낸 허름한 판입니다.', 6], ['poplar', 5000, '가볍고 물러서 속에 넣는 겹으로 많이 씁니다.'], ['birch', 7000, '높고 또렷한 소리로 알려진 나무입니다.'], ['beech', 8000, '메이플과 버치 사이의 고른 소리가 납니다.'], ['maple', 9000, '북통에 가장 많이 쓰는 따뜻한 나무입니다.'], ['ash', 9000, '굵은 결이 또렷하게 보입니다.'], ['oak', 10000, '무겁고 단단해 소리가 큽니다.'], ['cherry', 12000, '붉은빛이 돌고 결이 곱습니다.'], ['mahogany', 14000, '낮은 소리가 넉넉한 붉은 나무입니다.'], ['walnut', 18000, '짙은 갈색에 어두운 소리가 납니다.'], ['padauk', 19000, '눈에 띄게 붉은 아프리카 나무입니다.'], ['zebra', 22000, '얼룩말 같은 줄무늬가 있습니다.'], ['bubinga', 27000, '아주 무겁고 낮은 소리가 강합니다.']]
    .map(([wood, price, say, base]) => thing(`wood-${wood}`, 'wood', `${WOODS[wood].name} 무늬목`, price, say, { wood, t: wood === 'lauan' ? .0014 : .001, ...(base && { base }) })),
  ...[['poplar', 32000], ['maple', 58000], ['oak', 64000], ['walnut', 118000]].map(([wood, price]) => thing(`log-${wood}`, 'log', `${WOODS[wood].name} 통나무`, price, '속을 파내 이음매 없는 북통을 만들 수 있습니다.', { wood })),
  thing('head', 'head', '14인치 헤드와 후프', 29000, '북통에 얹고 나사를 조이면 소리가 납니다.', {}),
];
const byId = new Map([...TOOLS, ...GOODS].map(x => [x.id, x]));
export const goodsOf = id => byId.get(id) ?? null;
export const isTool = x => Boolean(x && KINDS[x.kind]);
export const toolsOf = kind => TOOLS.filter(t => t.kind === kind);
