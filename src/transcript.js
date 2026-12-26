// 녹취록을 읽는다. 무엇을 배웠고 무엇을 할지는 앱이 고르지 않는다.

const TIME = String.raw`(?:(\d{1,2}):)?(\d{1,2}):(\d{2})`;
const TIME_FIRST = new RegExp(String.raw`^\[?${TIME}\]?\s*(.*)$`);
const SPEAKER_FIRST = new RegExp(String.raw`^(\S{1,12}(?:\s\d{1,2})?)\s+[\[(]?${TIME}[\])]?$`);
const SPEAKER = /^(?:화자|발화자|참석자|발언자|speaker)\s*\d+$/i;
const toSec = (hh, mm, ss) => (Number(hh) || 0) * 3600 + Number(mm) * 60 + Number(ss);

/** 녹음 앱마다 다른 글자 저장 방식(UTF-16, UTF-8, 옛 한글)을 알아서 읽는다. */
export function decodeText(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('euc-kr').decode(b); }
}

/** "00:00:05 화자2" 와 "발화자 2 (00:05)" 다음 줄에 말이 오는 형식, "[00:05] 말" 형식, 시각 없는 글을 읽는다. */
export function parseTranscript(text) {
  const lines = [];
  let cur = null;
  const open = (atSec, speaker, said) => { cur = { atSec, speaker, text: said }; lines.push(cur); };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let m;
    if ((m = TIME_FIRST.exec(line))) {
      const rest = m[4].trim();
      const who = SPEAKER.test(rest);
      open(toSec(m[1], m[2], m[3]), who ? rest : null, who ? '' : rest);
    } else if ((m = SPEAKER_FIRST.exec(line))) {
      open(toSec(m[2], m[3], m[4]), m[1], '');
    } else if (cur && cur.atSec !== null) {
      cur.text += (cur.text ? ' ' : '') + line;
    } else {
      open(null, null, line);
    }
  }
  return lines.filter(l => l.text);
}
