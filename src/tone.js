// 북 하나의 소리를 셈하는 곳. 화면은 모른다. 녹음한 북은 한 벌이고, 통과 상피와 하피가 그것을 얼마나 바꾸는지는 모두 여기서 정한다.
/**
 * 북은 통 속의 공기로 이어진 두 장의 막이다.
 *  통    지름과 깊이가 막과 공기의 무게를, 재료가 밝기와 여운을 정한다(상품의 tone과 size)
 *  상피  스틱이 닿는 쪽. 어택의 밝기와 두께, 여운을 끊는 길이(상품의 tone), 필름의 무게
 *  하피  맞지 않고 공기에 밀려 뒤따라 떤다. 그래서 어택은 그대로 두고 그 뒤를 바꾼다: 음높이, 여운, 높은 울림, 스네어 줄
 * 조인 힘은 그대로 두고 필름만 바꾼 것으로 본다. 처음부터 끼워져 온 하피가 기준이라, 그것을 두면 하피의 몫은 0이다.
 */
const MIL = .0353, AIR = 1.2, SPRING = 141000; // 필름 1mil의 무게(kg/m²), 공기의 무게(kg/m³)와 탄력(Pa)
const STOCK = { snare: 3, tom: 10, floor: 10 }, WORN_OUT = 1.4; // 끼워져 온 하피의 두께(mil)와 떨림을 잃는 정도. 따로 파는 헤드가 1이다
const PULL = { snare: [4000, 3000], tom: [1000, 1000], floor: [1000, 1000] }, DEPTH = { snare: 5.5, tom: 8, floor: 15 }, INCH = { snare: 14, tom: 12, floor: 16 }; // 조인 힘(N/m) [상피, 하피]
const FADE = { snare: 110, tom: 35, floor: 35 }; // 녹음한 북이 잦아드는 빠르기(dB/초)
const { sqrt, log, log10, abs, max, min, tanh, PI } = Math, round = (v, n) => Math.round(v * n) / n;

/** 필름의 두께를 모두 더한 것(mil) */
export const milOf = head => head.film?.match(/[\d.]+(?=\s*\+|mil)/g)?.reduce((n, v) => n + Number(v), 0) || (/두 겹/.test(head.film ?? '') ? 14 : 10);

/** 이어진 두 막이 나란히 움직일 때의 음(hz)과, 힘을 나눠 가진 몫(share: 하피), 두 장의 제 음이 떨어진 정도(apart) */
function pair(kind, inch, deep, top, low) {
  const a = inch * .0127, L = deep * .0254, g = (2.405 / a) ** 2, near = .85 * AIR * a + AIR * L / 2, spring = .69 * SPRING / L;
  const m = [top * MIL + near, low * MIL + near], k = PULL[kind].map(t => t * g), [A, B] = k.map((v, i) => (v + spring) / m[i]);
  const w = (A + B) / 2 - sqrt(((A - B) / 2) ** 2 + spring ** 2 / m[0] / m[1]), x = (k[0] + spring - m[0] * w) / spring, both = m[0] + m[1] * x * x;
  return { hz: sqrt(w) / 2 / PI, share: m[1] * x * x / both, apart: abs(log(k[1] / m[1] / (k[0] / m[0]))) / 2 };
}

/**
 * 하피의 몫. rate: 음높이(배), bend: 치는 순간의 음이 그보다 얼마나 높은가(배), ring: 여운이 늘거나(+) 주는(-) 빠르기(dB/초),
 * air: 여운의 높은 소리(dB) [세게 칠 때, 여리게 칠 때], hz: 높은 소리의 시작
 */
function under({ kind, size }, top, low, worn) {
  const inch = parseFloat(size) || INCH[kind], deep = parseFloat(size?.split('×')[1]) || DEPTH[kind], snare = kind === 'snare', up = top ? milOf(top) : 10, mil = milOf(low) + (low.ring ? 1 : 0), loss = (low.loss ?? 1) * (1 + worn), high = loss * (low.ring ? 2 : 1); // 가장자리 링은 높은 울림만 잡는다
  const was = pair(kind, inch, deep, up, STOCK[kind]), is = pair(kind, inch, deep, up, mil), film = (q, l) => 1 - q.share + q.share * l;
  // 두 장의 음이 가까우면 힘을 주고받으며 오래 노래하고, 멀면 빨리 잦아들면서 처음 음이 더 높이 튄다
  const fade = film(is, loss) / film(was, WORN_OUT) * (1 + .3 * is.apart) / (1 + .3 * was.apart);
  // 높은 울림은 무겁고 잘 잃는 필름일수록 작다
  const thin = snare ? .04 : .087, lift = 20 * log10((STOCK[kind] * MIL + thin) * WORN_OUT / ((mil * MIL + thin) * high));
  // 스네어 줄은 하피가 어느 만큼은 떨어야 운다. 그래서 여리게 칠수록 얇은 하피와 두꺼운 하피가 크게 갈린다
  const wires = force => { const r = 10 ** (lift / 20) * force; return 20 * log10(max(.02, r - .08) / (force - .08)); };
  return {
    rate: round(is.hz / was.hz, 1e4), bend: round(1 + max(-.015, min(.025, .2 * (is.apart - was.apart))), 1e4), ring: round(FADE[kind] * (1 - fade) + (snare ? 3 * lift : 0), 10),
    air: (snare ? [wires(1), wires(.25)] : [lift, lift]).map(v => round(v, 10)), hz: snare ? 2500 : Math.round(5000 / inch),
  };
}

/** 여운의 높은 소리는 여리게 칠수록 뒤의 값에 가깝다 */
export const airOf = ({ air: [hard, soft] }, force) => hard + (soft - hard) * min(1, max(0, (1 - force) / .75));

export const CRACK = .85; // 카우벨의 입에 실금이 나는 때
/**
 * 카우벨은 닳을수록 맞은 입이 눌려 어두워지고 울림이 빨리 잦아든다. 실금이 나면 음이 내려앉고 벌어진 틈이 맞부딪쳐 운다(buzz).
 * 금 간 쇠의 음은 반음 가까이 내려간다. 깨지면 울림 없이 딱 소리만 남는다.
 */
function bell({ rate = 1, bright = 0, body = 0, len = 0 }, wear) {
  if (wear >= 1) return { rate: rate * .88, bright: bright - 7, body: body - 3, len: .1, buzz: 1 };
  const open = max(0, (wear - CRACK) / (1 - CRACK)), dull = -2 * wear;
  return { rate: rate * (1 - .012 * wear - .04 * open ** 2), bright: bright - 3 * wear, body, len, ...(wear && { low: { bend: 1, ring: -110 * wear - 40 * open, air: [dull, dull], hz: 2000 } }), ...(open && { buzz: open }) };
}
/** 벌어진 틈이 우는 소리: 떨림이 문턱을 넘나들 때마다 두 입술이 부딪쳐 톡 튄다. top은 가장 센 떨림의 크기 */
export const chatter = (x, buzz, top) => { const s = x / top, step = at => (tanh((s - at) * 60) + tanh((s + at) * 60)) / 2; return x + buzz * top * (.2 * step(.12) + .09 * step(.03)); };

/**
 * 이 북이나 카우벨을 치면 나는 소리: 녹음을 바꾸는 값. rate 높낮이, bright와 body 높은 소리와 낮은 소리(dB), len 울림의 길이(초, 0은 녹음 그대로).
 * 하피(bottom)를 갈아 끼운 북에는 그 몫이 low로 붙고, 끼워져 온 하피 그대로면 low가 없다.
 * wear(0~1)만큼 상피가 닳으면 어두워지고, 다 찢어지면 울리지 않는다. worn은 하피로 끼운 헤드가 상피였을 때 닳은 정도다.
 */
export function toneOf(p, top, wear = 0, bottom = null, worn = 0) {
  if (p.kind === 'cowbell') return bell(p.tone ?? {}, wear);
  const a = p.tone ?? {}, b = top?.tone ?? {}, len = [a.len, b.len].filter(Boolean);
  if (wear >= 1) return { rate: (a.rate ?? 1) * .72, bright: -14, body: -4, len: .07 };
  const { rate = 1, ...low } = bottom && p.kind in STOCK ? under(p, top, bottom, worn) : {};
  return { rate: (a.rate ?? 1) * (1 - .05 * wear) * rate, bright: (a.bright ?? 0) + (b.bright ?? 0) - 5 * wear ** 2, body: (a.body ?? 0) + (b.body ?? 0), len: len.length ? min(...len) : 0, ...(low.air && { low }) };
}
