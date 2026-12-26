// 자유롭게 잘리는 판의 겉면. 격자의 점마다 c(잘린 자리까지의 거리, 양수면 재료가 있음)를 두고 c = 0인 선을 따라 매끈하게 자른다.
// 심벌(평평한 격자)과 북통(둥글게 이어진 격자)이 함께 쓴다. 여기에는 화면 도구가 없다.

/** 삼각형과, 꼭짓점이 어느 두 점 사이에 있는지를 만든다. lay는 0 윗면, 1 아랫면, 그 사이는 옆면. */
export function skin(nu, nv, c, { wrap = false, layers = 1 } = {}) {
  const A = [], B = [], t = [], lay = [], idx = [], N = nu * nv, top = new Int32Array(N * 3).fill(-1), low = new Int32Array(N * 3).fill(-1), at = (i, j) => (i % nu) * nv + j;
  const add = (a, b, k, l) => { A.push(a); B.push(b); t.push(k); lay.push(l); return A.length - 1; };
  // 점은 칸 0, 격자 선 위의 자른 점은 칸 1(u 방향)과 2(v 방향)에 적어 이웃한 칸끼리 나눠 쓴다
  const point = (slot, a, b, k, l) => { const m = l ? low : top; return m[slot] < 0 ? (m[slot] = add(a, b, k, l)) : m[slot]; };
  const wall = (p, q) => { // 옆면: 겹마다 따로 띠를 두른다
    for (let n = 0; n < layers; n++) { const x = n / layers, y = (n + 1) / layers, a = add(...p, x), b = add(...q, x), d = add(...p, y), e = add(...q, y); idx.push(a, b, d, b, e, d); }
  };
  const ring = [], cut = [];
  for (let i = 0; i < (wrap ? nu : nu - 1); i++) for (let j = 0; j < nv - 1; j++) {
    const n = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], v = n.map(k => c[k]);
    if (v[0] <= 0 && v[1] <= 0 && v[2] <= 0 && v[3] <= 0) continue;
    ring.length = cut.length = 0;
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4;
      if (v[e] > 0) ring.push([n[e] * 3, n[e], n[e], 0]);
      if (v[e] > 0 !== v[f] > 0) {
        const along = e % 2 ? 2 : 1, base = [n[0], n[1], n[3], n[0]][e], other = [n[1], n[2], n[2], n[3]][e], k = c[base] / (c[base] - c[other]);
        ring.push([base * 3 + along, base, other, k]); cut.push([ring.length - 1, v[e] > 0]);
      }
    }
    for (const l of [0, 1]) { const w = ring.map(p => point(...p, l)); for (let k = 2; k < w.length; k++) if (l) idx.push(w[0], w[k - 1], w[k]); else idx.push(w[0], w[k], w[k - 1]); }
    for (const [k, leaving] of cut) if (leaving) { const p = ring[k], q = ring[(k + 1) % ring.length]; wall([p[1], p[2], p[3]], [q[1], q[2], q[3]]); }
    if (j === 0) edge(n, v, 0); if (j === nv - 2) edge(n, v, 2);
    if (!wrap && i === 0) edge(n, v, 3); if (!wrap && i === nu - 2) edge(n, v, 1);
  }
  function edge(n, v, e) { // 격자의 바깥 테두리
    const f = (e + 1) % 4, a = v[e], b = v[f]; if (a <= 0 && b <= 0) return;
    const k = a / (a - b); wall(a > 0 ? [n[e], n[e], 0] : [n[e], n[f], k], b > 0 ? [n[f], n[f], 0] : [n[e], n[f], k]);
  }
  return { A: Uint32Array.from(A), B: Uint32Array.from(B), t: Float32Array.from(t), lay: Float32Array.from(lay), idx: Uint32Array.from(idx) };
}

/** 이어진 조각으로 나눈다. 조각마다 점 번호의 목록을 준다. */
export function pieces(nu, nv, c, wrap = false) {
  const seen = new Uint8Array(nu * nv), out = [];
  for (let s = 0; s < seen.length; s++) {
    if (seen[s] || c[s] <= 0) continue;
    const list = [s]; seen[s] = 1;
    for (let k = 0; k < list.length; k++) {
      const n = list[k], i = Math.floor(n / nv), j = n % nv;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (b < 0 || b >= nv || (!wrap && (a < 0 || a >= nu))) continue;
        const m = ((a + nu) % nu) * nv + b; if (!seen[m] && c[m] > 0) { seen[m] = 1; list.push(m); }
      }
    }
    out.push(list);
  }
  return out.sort((a, b) => b.length - a.length);
}

/** 점에서 선분까지의 거리 */
export function away(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }

// ── 저장: 숫자 밭을 짧은 글자로 ───────────────────────
export function pack(field, alive, lo, hi, bytes = 1) {
  const top = bytes === 2 ? 65535 : 255, out = [];
  for (let i = 0; i < field.length; i++) if (alive[i]) { const v = Math.round(Math.min(1, Math.max(0, (field[i] - lo) / (hi - lo))) * top); out.push(v & 255); if (bytes === 2) out.push(v >> 8); }
  let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.slice(i, i + 8192));
  return btoa(s);
}
export function unpack(text, field, alive, lo, hi, bytes = 1) {
  const s = atob(text), top = bytes === 2 ? 65535 : 255; let k = 0;
  for (let i = 0; i < field.length; i++) if (alive[i]) { let v = s.charCodeAt(k++) || 0; if (bytes === 2) v += (s.charCodeAt(k++) || 0) << 8; field[i] = lo + v / top * (hi - lo); }
}
