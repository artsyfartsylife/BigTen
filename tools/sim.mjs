// Plays many rounds with a simple casual player to see how many points a
// round can reach, so the stage goals stay fair.
import * as R from '../js/rules.js';
const runs = +process.argv[2] || 300;
for (const diff of R.DIFFS) {
  const scores = [];
  let maxLen = 0;
  for (let s = 1; s <= runs; s++) {
    const st = R.newRound(diff, 1, s * 9973);
    st.target = 1e9;
    const r = R.rng(s);
    for (let step = 0; step < 3000; step++) {
      const ps = R.allPairs(st.cells);
      if (ps.length) {
        const p = r() < 0.5 ? R.hintPair(st.cells) : ps[Math.floor(r() * ps.length)];
        R.play(st, p[0], p[1]);
      } else if (st.plus > 0 && R.addNumbers(st)) {
      } else if (st.shuffles > 0 && R.shuffle(st)) {
      } else break;
      maxLen = Math.max(maxLen, st.cells.length);
    }
    scores.push(st.score);
  }
  scores.sort((a, b) => a - b);
  const q = (p) => scores[Math.floor(p * (scores.length - 1))];
  console.log(diff, 'p5', q(0.05), 'p10', q(0.1), 'p25', q(0.25), 'median', q(0.5), 'p90', q(0.9), 'max rows', Math.ceil(maxLen / 9));
}
