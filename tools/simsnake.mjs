// Deca Snake: scores a practice player reaches, by shuffles used, and how
// often a stage is won before the last Add.
import * as S from '../js/snake.js';
import { rng } from '../js/rules.js';
const runs = +process.argv[2] || 200;
const LV = process.argv[3] || 'medium';
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
for (const [name, hintShare] of [['careful', 0.3], ['casual', 0.8]]) {
  const c0 = [], c2 = [], lens = [], b5 = [], early = [];
  for (let s = 1; s <= runs; s++) {
    const st = S.newRound(1, s * 9973, LV); const target = st.target; st.target = 1e9;
    const r = rng(s); let k0 = 0, before5 = 0, won5 = 0;
    for (let step = 0; step < 4000; step++) {
      let ch = null;
      if (r() < hintShare) ch = S.hintChain(st.cells);
      else {
        for (let t = 0; t < 12 && !ch; t++) {
          const all = S.chainsFrom(st.cells, Math.floor(r() * st.cells.length), 30);
          if (all.length) ch = all[Math.floor(r() * all.length)];
        }
        if (!ch) ch = S.hintChain(st.cells);
      }
      if (ch) { lens.push(ch.length); S.play(st, ch); continue; }
      if (st.plus > 0) { if (st.plus === 1) before5 = st.score; S.addNumbers(st); continue; }
      if (st.shuffles === 2) k0 = st.score;
      if (st.shuffles > 0 && S.shuffle(st)) continue;
      break;
    }
    c0.push(k0 || st.score); c2.push(st.score); b5.push(before5); if (before5 >= target) won5++; early.push(won5);
  }
  const f = (a) => `p10 ${q(a, .1)} p25 ${q(a, .25)} med ${q(a, .5)} p90 ${q(a, .9)}`;
  console.log(name, '| before 5th add', f(b5), '| no shuffle', f(c0), '| 2 shuffles', f(c2), '| chain len med', q(lens, .5), 'p90', q(lens, .9), '| won before 5th add', (early.reduce((a, b) => a + b, 0) / runs).toFixed(2));
}
