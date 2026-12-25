// 부모님께 보내는 연습 소식. 보내기를 누를 때만 글로 만들어진다.
import { daySeconds, streak } from './store.js';
import { findItem } from './course.js';
import { addDays, weekday, WEEKDAYS } from './time.js';

export function reportText(state, today) {
  const { name, goalMinutes } = state.settings;
  const min = d => Math.floor(daySeconds(state, d) / 60);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const total = Math.floor(days.reduce((n, d) => n + daySeconds(state, d), 0) / 60);
  const bySong = new Map();
  for (const s of state.sessions) if (s.day === today) {
    const title = state.tasks.find(t => t.id === s.taskId)?.title ?? (s.itemId === 'sight' ? '악보 읽기' : findItem(s.itemId)?.name) ?? '자유 연습';
    const old = bySong.get(title);
    bySong.set(title, { sec: (old?.sec ?? 0) + s.seconds, from: old?.from ?? s.startBpm, to: s.endBpm });
  }
  const passed = state.tasks.filter(t => t.passedDay === today).map(t => t.title);
  const run = streak(state, today);
  return [
    `🥁 ${name ? `${name} ` : ''}드럼 연습 (${Number(today.slice(5, 7))}월 ${Number(today.slice(8))}일)`,
    `오늘 ${min(today)}분${min(today) >= goalMinutes ? ' · 목표 달성!' : ` / 목표 ${goalMinutes}분`}`,
    ...[...bySong].map(([t, v]) => `- ${t}: ${v.sec < 60 ? '1분 미만' : `${Math.floor(v.sec / 60)}분`}, ${v.from === v.to ? v.to : `${v.from}→${v.to}`} BPM`),
    passed.length ? `통과: ${passed.join(', ')}` : null,
    '',
    `최근 7일 ${total}분${run > 1 ? ` · ${run}일째 이어서` : ''}`,
    days.map(d => `${WEEKDAYS[weekday(d)]} ${min(d)}`).join(' · '),
  ].filter(l => l !== null).join('\n');
}
