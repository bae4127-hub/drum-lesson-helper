// 메트로놈의 박 소리. 준비된 소리이거나, 내가 가진 스네어를 지금 끼운 헤드 그대로 친 소리다.
import { click, stroke, sing, now, context, speaker, unlock, CLICK_LIST } from './audio.js';
import { voiceOf } from './play/made.js';
import { product } from './gear.js';
import * as S from './store.js';

const MINE = 'gear:';
export const mySnares = state => state.gear.filter(g => product(g.id)?.kind === 'snare');
/** 소리 이름이 가리키는 내 스네어. 이제 없으면 null이고, 그때는 스틱 소리로 센다. */
const snareOf = (state, id) => (id?.startsWith?.(MINE) ? mySnares(state).find(g => MINE + g.uid === id) ?? null : null);
export const soundId = g => MINE + g.uid;
export const soundName = (state, id) => product(snareOf(state, id)?.id)?.name ?? CLICK_LIST.find(x => x.id === id)?.name ?? CLICK_LIST[0].name;
/** 놀이방에서 만든 스네어의 소리는 셈하는 데 시간이 걸려서 시작하기 전에 불러 둔다. */
export function warm(state, id) { const p = product(snareOf(state, id)?.id); if (p?.made) for (const far of [0, .5]) voiceOf(p, far, true); }

const FORCE = [0, .34, .66, 1]; // 아주 여리게, 보통, 강하게. 녹음도 세기마다 다르다
export function beat(state, out, id, t, level, volume, ev) {
  const g = snareOf(state, id); if (!g) return click(out, id, t, level, volume, ev);
  const p = product(g.id), force = FORCE[level]; if (!force) return;
  const soft = context().createGain(); soft.gain.value = volume; soft.connect(out);
  if (p.made) return sing(voiceOf(p, level === 3 ? 0 : .5, true), force, { t, out: soft });
  stroke({ part: 'snare', art: 'tap', force, tone: { ...S.toneAt(state, g.uid), pan: 0 } }, t, soft);
}
export async function preview(state, id, volume) {
  await unlock(); warm(state, id);
  const t = now() + .03;
  beat(state, speaker(), id, t, 3, volume); beat(state, speaker(), id, t + .45, 2, volume, { beat: 1, sub: 0, of: 1 });
}
