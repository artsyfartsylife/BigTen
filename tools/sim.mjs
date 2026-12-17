// Plays many rounds with a simple casual player to see how many points a
// round can reach, so the stage goals need all five Adds.
// Prints: score when the 5th Add is used (before it), final score, share of
// all numbers cleared, share of matches that add up to 10.
import * as R from '../js/rules.js';
const runs = +process.argv[2] || 300;
const q = (a, p) => a[Math.floor(p * (a.length - 1))];
for (const diff of R.DIFFS) {
  const before5 = [], fin = [], cleared = [], tens = [];
  for (let s = 1; s <= runs; s++) {
    const st = R.newRound(diff, 1, s * 9973);
    st.target = 1e9;
    const r = R.rng(s);
    let total = st.cells.length, m = 0, t = 0, b5 = 0;
    for (let step = 0; step < 4000; step++) {
      const ps = R.allPairs(st.cells);
      if (ps.length) {
        const p = r() < 0.6 ? R.hintPair(st.cells) : ps[Math.floor(r() * ps.length)];
        const ten = st.cells[p[0]].v + st.cells[p[1]].v === 10;
        const res = R.play(st, p[0], p[1]);
        if (res.refill) total += st.cells.length;
        m++; if (ten) t++;
      } else if (st.plus > 0) {
        if (st.plus === 1) b5 = st.score;
        total += R.addNumbers(st).length;
      } else if (st.shuffles > 0 && R.shuffle(st)) {
      } else break;
    }
    before5.push(b5); fin.push(st.score); cleared.push((m * 2) / total); tens.push(t / m);
  }
  for (const a of [before5, fin, cleared, tens]) a.sort((x, y) => x - y);
  console.log(diff, 'before 5th add p90', q(before5, 0.9), 'max', q(before5, 1), '| final p10', q(fin, 0.1), 'p25', q(fin, 0.25), 'med', q(fin, 0.5), '| cleared med', q(cleared, 0.5).toFixed(2), '| ten-share med', q(tens, 0.5).toFixed(2));
}
// how often a stage is won before the 5th Add, and how often at all
for (const diff of R.DIFFS) for (const stage of [1, 10]) {
  let early = 0, win = 0;
  for (let s = 1; s <= runs; s++) {
    const st = R.newRound(diff, stage, s * 7717);
    const r = R.rng(s + 5);
    let b5 = -1;
    for (let step = 0; step < 4000 && !R.won(st); step++) {
      const ps = R.allPairs(st.cells);
      if (ps.length) { const p = r() < 0.6 ? R.hintPair(st.cells) : ps[Math.floor(r() * ps.length)]; R.play(st, p[0], p[1]); }
      else if (st.plus > 0) R.addNumbers(st);
      else if (st.shuffles > 0 && R.shuffle(st)) {}
      else break;
    }
    if (R.won(st)) { win++; if (st.plus > 0) early++; }
  }
  console.log(diff, 'stage', stage, 'target', R.targetFor(diff, stage), 'won', (win / runs).toFixed(2), 'won before last add', (early / runs).toFixed(2));
}
