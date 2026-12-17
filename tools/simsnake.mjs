// Deca Snake: points a practice player reaches on a full board, and how
// often they clear it. node tools/simsnake.mjs 100 medium
import * as S from '../js/snake.js';
import { rng, COLS } from '../js/rules.js';
const runs = +process.argv[2] || 100;
const LV = process.argv[3] || 'medium';
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
// how many numbers would have no live neighbour after this chain
function lonely(cells, chain) {
  const gone = new Set(chain);
  let n = 0;
  const near = new Set();
  for (const i of chain) for (const d of [-COLS - 1, -COLS, -COLS + 1, -1, 1, COLS - 1, COLS, COLS + 1]) { const j = i + d; if (S.live(cells, j) && !gone.has(j) && S.touching(i, j)) near.add(j); }
  for (const j of near) {
    let ok = false;
    for (const d of [-COLS - 1, -COLS, -COLS + 1, -1, 1, COLS - 1, COLS, COLS + 1]) { const k = j + d; if (S.live(cells, k) && !gone.has(k) && S.touching(j, k)) { ok = true; break; } }
    if (!ok) n++;
  }
  return n;
}
for (const name of ['careful', 'casual']) {
  const pts = [], leftArr = [], full = [], s0 = [];
  for (let s = 1; s <= runs; s++) {
    const st = S.newRound(1, s * 9973, LV); st.target = 1e9;
    const r = rng(s); let firstStuck = 0;
    for (let step = 0; step < 2000; step++) {
      let ch = null;
      if (name === 'careful') {
        let best = null, bs = 1e9;
        for (let i = 0; i < st.cells.length; i++) for (const c of S.chainsFrom(st.cells, i, 12)) { const sc = lonely(st.cells, c) * 10 - c.length; if (sc < bs) { bs = sc; best = c; } }
        ch = best;
      } else {
        for (let t = 0; t < 15 && !ch; t++) { const all = S.chainsFrom(st.cells, Math.floor(r() * st.cells.length), 20); if (all.length) ch = all[Math.floor(r() * all.length)]; }
        if (!ch) ch = S.hintChain(st.cells);
      }
      if (ch) { S.play(st, ch); if (st.cleared) break; continue; }
      if (!firstStuck) firstStuck = st.score;
      if (S.shuffle(st)) continue;
      break;
    }
    pts.push(st.score); leftArr.push(S.leftCount(st)); full.push(st.cleared ? 1 : 0); s0.push(firstStuck || st.score);
  }
  const f = (a) => `p10 ${q(a, .1)} p25 ${q(a, .25)} med ${q(a, .5)} p90 ${q(a, .9)}`;
  console.log(LV, name, '| points', f(pts), '| before 1st shuffle', f(s0), '| left', f(leftArr), '| full clear', (full.reduce((a, b) => a + b, 0) / runs).toFixed(2));
}
