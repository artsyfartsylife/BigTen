// Score checkpoints per round: when stuck after the 5th Add (no shuffles yet),
// after the 1st shuffle runs out, and final (after both shuffles).
import * as R from '../js/rules.js';
const runs = +process.argv[2] || 300;
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
for (const [name, hint] of [['careful', 0.9], ['casual', 0.3]]) for (const diff of R.DIFFS) {
  const c0 = [], c1 = [], c2 = [], tot = [], tens = [];
  for (let s = 1; s <= runs; s++) {
    const st = R.newRound(diff, 1, s * 9973); st.target = 1e9;
    const r = R.rng(s); let k = [0, 0, 0], m = 0, t = 0;
    for (let step = 0; step < 6000; step++) {
      const ps = R.allPairs(st.cells);
      if (ps.length) {
        const p = r() < hint ? R.hintPair(st.cells) : ps[Math.floor(r() * ps.length)];
        if (st.cells[p[0]].v + st.cells[p[1]].v === 10) t++; m++;
        R.play(st, p[0], p[1]);
      } else if (st.plus > 0) R.addNumbers(st);
      else { k[2 - st.shuffles] = st.score; if (st.shuffles > 0 && R.shuffle(st)) {} else break; }
    }
    c0.push(k[0]); c1.push(k[1] || k[0]); c2.push(st.score); tens.push(t / m);
  }
  const f = (a) => `p10 ${q(a, .1)} p25 ${q(a, .25)} med ${q(a, .5)}`;
  console.log(name, diff, '| no shuffle', f(c0), '| 1 shuffle', f(c1), '| 2 shuffles', f(c2), '| ten-share', q(tens, .5).toFixed(2));
}
