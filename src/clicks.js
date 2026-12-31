// 메트로놈의 박 소리. 전자음이거나, 카우벨과 스네어(지금 끼운 헤드 그대로)를 친 소리다.
import { click, recording, tick, now, speaker, unlock, CLICK_LIST } from './audio.js';
import { strike, burst, RATE } from './punch.js';
import { voiceOf } from './play/made.js';
import { product } from './gear.js';
import { airOf } from './tone.js';
import * as S from './store.js';

const MINE = 'gear:';
const kept = state => ['cowbell', 'snare'].flatMap(kind => state.gear.filter(g => !g.stored && product(g.id)?.kind === kind));
/** 박을 셀 수 있는 내 악기: 카우벨, 그다음 스네어. 보관함에 넣어 둔 것과 찢어지거나 깨진 것은 뺀다. */
export const myClicks = state => kept(state).filter(g => !S.isBroken(state, g));
const named = (list, id) => (id?.startsWith?.(MINE) ? list.find(g => MINE + g.uid === id) ?? null : null);
/** 소리 이름이 가리키는 내 악기. 이제 없거나 칠 수 없으면 null이고, 그때는 전자음으로 센다. 헤드를 갈면 다시 그 악기로 센다. */
export const clickGear = (state, id) => named(myClicks(state), id);
export const soundId = g => MINE + g.uid;
export const soundName = (state, id) => product(clickGear(state, id)?.id)?.name ?? CLICK_LIST.find(x => x.id === id)?.name ?? CLICK_LIST[0].name;
const BELL = { id: 'lp-228', plain: true }; // 준비된 카우벨. 상표 없는 모형으로 보인다
/** 박마다 칠 악기. 전자음이면 null */
export const struckGear = (state, id) => (id === 'cowbell' ? BELL : clickGear(state, id));
/** 화면에 놓을 악기. 찢어지거나 깨진 것도 그 모습 그대로 놓여 있다. */
export const shownGear = (state, id) => (id === 'cowbell' ? BELL : named(kept(state), id));

// ── 악기의 높이 ──
export const PITCH_MAX = 7;
/** 악기마다 조율해 둔 높이(반음). 반 칸씩 옮긴다. */
export const pitchOf = ({ pitch }, id) => pitch?.[id] ?? 0;
export function tuned(rhythm, id, n) {
  const { [id]: _, ...rest } = rhythm.pitch ?? {}, v = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, Math.round(n * 2) / 2));
  return v ? { ...rest, [id]: v } : rest;
}

// ── 치기 ──
/**
 * 약, 중, 강을 치는 법. hits는 함께 울리는 녹음 [이름, 세기, 크기]이고 나머지는 punch.js의 strike가 읽는다.
 * 강은 스네어면 테와 헤드를 함께, 카우벨이면 입 쪽을 스틱의 어깨로 친 것이다. 셀수록 높고 밝아서 듣기만 해도 마디가 보인다.
 */
const SNARE = { keep: [3000, .5] }, STROKES = {
  snare: [null,
    { ...SNARE, hits: [['snare', .35]], semis: -3, eq: [['body', 260, -5], ['bell', 640, 5, .9], ['air', 2200, -6]], snap: .6, hold: .025, tail: .022, drive: 1, loud: -21.5, top: .5 },
    { ...SNARE, hits: [['snare', .8]], semis: -1, eq: [['body', 260, -3], ['bell', 640, 5, .9], ['air', 2200, -1]], snap: .8, hold: .05, tail: .035, drive: 1.4, loud: -16, top: .74 },
    { ...SNARE, hits: [['rimshot', 1], ['snare', 1, .7]], semis: 2, eq: [['bell', 900, 3, .8], ['air', 2200, 5]], snap: .5, hold: .08, tail: .05, drive: 2.6, loud: -9.5 }],
  cowbell: [null,
    { hits: [['tonk', 0]], semis: -4, eq: [['air', 1800, -4]], snap: .4, hold: .03, tail: .03, loud: -21.5, top: .5 },
    { hits: [['tonk', .6]], semis: -1, eq: [['air', 1800, -3]], snap: .5, hold: .05, tail: .04, loud: -16, top: .74 },
    { hits: [['tonk', 1]], semis: 4, eq: [['air', 1800, 4]], snap: .3, hold: .08, tail: .055, drive: 1.4, loud: -9.5 }],
};
const MADE = [[], [.9], [.5], [0, .5]]; // 놀이방에서 만든 스네어는 친 자리마다 소리를 셈해 둔다
const mono = new WeakMap(), ready = new Map();
const oneSide = b => { let x = mono.get(b); if (!x) { x = b.getChannelData(0).slice(); if (b.numberOfChannels > 1) b.getChannelData(1).forEach((v, i) => { x[i] = (x[i] + v) / 2; }); mono.set(b, x); } return x; };
/** 다듬은 소리. 악기와 세기와 높이마다 한 번만 셈한다. 급하면 셈해 둔 다른 녹음으로 친다. 녹음을 아직 못 불러왔으면 null */
function voice(state, id, g, level, hurry) {
  const p = product(g.id), { hits, semis, ...how } = STROKES[p.kind][level], { rate = 1, low, ...own } = g.uid ? S.toneAt(state, g.uid) : {}, up = pitchOf(state.rhythm, id);
  const step = (v = 0, fine) => Math.round(v * fine) / fine, high = step(rate, 400); // 조금 닳을 때마다 새로 셈하지 않게
  const tone = { bright: step(own.bright, 10), body: step(own.body, 10), len: step(own.len, 100), buzz: step(own.buzz, 20), ...(low && { low: { bend: step(low.bend, 1000), ring: step(low.ring, 1), air: step(airOf(low, hits[0][1]), 5), hz: low.hz } }) };
  const picks = p.made ? MADE[level].map(far => [far, 1]) : hits.map(([key, force, gain = 1]) => [...recording(key, force), gain]);
  if (!picks.every(x => x[1])) return null;
  const same = [p.id, level, high, up, JSON.stringify(tone), ''].join('|');
  let key = same + picks.map(x => x[0]), v = ready.get(key);
  if (!v && hurry) v = ready.get(key = [...ready.keys()].findLast(k => k.startsWith(same)) ?? key);
  if (!v) {
    const parts = p.made ? picks.map(([far]) => ({ data: voiceOf(p, far, true), rate: 44100 })) : picks.map(([, b, gain]) => ({ data: oneSide(b), rate: b.sampleRate, gain }));
    v = strike(parts, { ...how, semis: semis + up + 12 * Math.log2(high), tone });
    if (ready.size > 60) ready.delete(ready.keys().next().value);
  } else ready.delete(key);
  ready.set(key, v);
  return v;
}
/** 다듬는 데 시간이 걸려서 치기 전에 불러 둔다. */
export function warm(state, id, levels = [1, 2, 3]) { const g = struckGear(state, id); if (g) for (const level of levels) voice(state, id, g, level); }

/** 한 번 울린다. 악기로 쳤으면 그 악기를, 전자음이면 null을 돌려준다. last면 그 한 번에 찢어지거나 깨진다. */
export function sound(state, out, id, t, level, volume, last = false) {
  const g = struckGear(state, id); let v = g && voice(state, id, g, level, t - now() < .15);
  if (v && last) v = burst(product(g.id).kind, v);
  if (now() > t + .01) return null; // 다듬다가 박을 놓쳤으면 늦게 치지 않는다
  if (v) tick(out, v, RATE, t, volume); else click(out, id, t, level, volume);
  return v ? g : null;
}
let coming = []; // 예약했지만 아직 울리지 않은 박: [때, 친 악기의 uid]
/** 메트로놈의 박 하나. 박이 내 악기를 정말로 치는 곳은 여기 하나다(미리 듣기는 sound). 찢어진 다음 박부터는 전자음이 이어받는다. */
export function beat(state, out, id, t, level, volume) {
  if (!level) return;
  const mine = clickGear(state, id), left = mine ? S.hitsLeft(state, mine.uid) - coming.filter(x => x[1] === mine.uid).length : 1;
  if (left < 1) return click(out, id, t, level, volume);
  if (sound(state, out, id, t, level, volume, Boolean(mine) && left === 1) && mine) coming.push([t, mine.uid]);
}
/** 그새 울린 박을 그 악기가 맞은 횟수에 더한다. end면 남은 박은 울리지 않은 채 사라진 것이라 세지 않는다. 이번에 찢어지거나 깨졌으면 참 */
export function land(state, end = false) {
  if (!coming.length) return false;
  const t = now(), broke = coming.filter(x => x[0] <= t).map(x => S.countHits(state, x[1])).some(Boolean);
  coming = end ? [] : coming.filter(x => x[0] > t);
  return broke;
}
/** 손으로 친 그 한 번에 찢어지거나 깨졌다. stop은 그때 친 소리의 울림을 잡는 함수 */
export function giveOut(state, uid, stop) { stop?.(now() + .012, .02); tick(speaker(), burst(product(S.gearOf(state, uid).id).kind), RATE, now(), 1); }
export async function preview(state, id, volume, levels = [3, 2]) {
  await unlock(); warm(state, id);
  const t = now() + .03;
  levels.forEach((lv, i) => sound(state, speaker(), id, t + i * .45, lv, volume));
}
