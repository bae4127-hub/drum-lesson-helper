// 글과 기록은 localStorage에, 용량이 큰 녹음은 IndexedDB에 둔다. 모두 이 기기 안에만 있다.
import { createState, restore } from './store.js';
import { EXAM_RENAMED } from './articles.js';

const KEY = 'lesson-helper';

export function load() {
  let text = null;
  try { text = localStorage.getItem(KEY); } catch { /* 저장소를 못 쓰는 브라우저 */ }
  if (!text) return { state: createState(), broken: false };
  try {
    const raw = JSON.parse(text), state = restore(raw);
    if (state) state.learn.exam = state.learn.exam.map(x => EXAM_RENAMED[x] ?? x);
    // paid: 점수를 쓰던 때의 자료를 돈으로 바꿨다
    if (state) return { state, broken: false, paid: raw.currency !== state.currency && state.ledger.length > 0 };
  } catch { /* 아래에서 처리 */ }
  // 읽지 못한 원본은 덮어쓰지 않고 따로 남긴다.
  try { localStorage.setItem(`${KEY}:broken:${Date.now()}`, text); } catch { /* 공간 부족 */ }
  return { state: createState(), broken: true };
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

const db = () => new Promise((ok, fail) => {
  const req = indexedDB.open(KEY, 1);
  req.onupgradeneeded = () => req.result.createObjectStore('audio');
  req.onsuccess = () => ok(req.result);
  req.onerror = () => fail(req.error);
});

async function tx(mode, work) {
  const conn = await db();
  try {
    return await new Promise((ok, fail) => {
      const t = conn.transaction('audio', mode);
      const req = work(t.objectStore('audio'));
      t.oncomplete = () => ok(req.result);
      t.onerror = t.onabort = () => fail(t.error);
    });
  } finally { conn.close(); }
}

export const putAudio = (id, blob) => tx('readwrite', s => s.put(blob, id));
export const getAudio = id => tx('readonly', s => s.get(id));
export const deleteAudio = id => tx('readwrite', s => s.delete(id));
