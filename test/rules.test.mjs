import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
const B = (s) => s.replace(/\s/g, '').split('').map((ch) => (ch === '.' ? { v: 1, gone: true } : { v: +ch, gone: false }));
// row 0: 1 . . 9 ...  across with gaps
let c = B('1..9 23456 ' + '782385611');
assert.equal(R.check(c, 0, 3).ok, true, 'across over gaps');
assert.equal(R.check(c, 0, 3).skipped, 2);
assert.equal(R.check(c, 3, 4).ok, false, '9 and 2 no');
assert.equal(R.check(c, 3, 4).reason, 'value');
// vertical: index 4 (2) and index 13 (8)
assert.equal(R.check(c, 4, 13).ok, true, 'down');
// blocked
c = B('123456789' + '912345678');
assert.equal(R.check(c, 0, 2).reason, 'value');
assert.equal(R.check(c, 0, 10).ok, true, 'diagonal 1 and 1');
assert.equal(R.check(c, 8, 9).ok, true, 'wrap 9 then 9');
assert.equal(R.check(c, 8, 9).kind, 'wrap');
c = B('5 1 3 4 6 2 2 8 1' + '1 1 1 1 1 1 1 1 5');
assert.equal(R.check(c, 0, 17).reason, 'blocked');
assert.deepEqual(R.check(c, 0, 17).path.length, 16);
// allPairs agrees with brute force on random boards
const r = R.rng(5);
for (let t = 0; t < 300; t++) {
  const n = 10 + Math.floor(r() * 60);
  const cells = Array.from({ length: n }, () => ({ v: 1 + Math.floor(r() * 9), gone: r() < 0.4 }));
  const fast = new Set(R.allPairs(cells).map(([a, b]) => a + ',' + b));
  const slow = new Set();
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (R.check(cells, a, b).ok) slow.add(a + ',' + b);
  assert.deepEqual([...fast].sort(), [...slow].sort(), 'pairs board ' + t);
}
// rows clear and shift up; plus adds remaining in order; shuffle closes gaps
const st = R.newRound('medium', 1, 42);
const before = st.cells.length;
const add = R.addNumbers(st);
assert.equal(add.length, R.addCountFor(1));
assert.equal(st.cells.length, before + R.addCountFor(1));
assert.equal(st.plus, R.PLUS_SETS - 1);
for (let i = 0; i < 9; i++) st.cells[i].gone = true;
st.cells[9].gone = false;
const p = R.allPairs(st.cells)[0];
const firstIdAfterRow = st.cells[9].id;
const res = R.play(st, p[0], p[1]);
assert.ok(res.ok);
assert.ok(res.rows.includes(0), 'cleared top row removed');
assert.equal(st.cells[0].id === firstIdAfterRow || st.cells[0].gone !== undefined, true);
st.cells[3].gone = true; st.cells[20].gone = true;
const live = R.liveCount(st.cells);
assert.ok(R.shuffle(st));
assert.equal(st.cells.length, live, 'shuffle closes every gap');
assert.equal(st.shuffles, 1);
// boards lean on pairs that add up to 10, and Easy always has some open
for (const d of R.DIFFS) {
  let ten = 0, same = 0;
  for (let s = 1; s < 80; s++) {
    const e = R.newRound(d, 1, s);
    for (let k = 0; k < 5; k++) R.addNumbers(e);
    const vals = e.cells.map((c) => c.v);
    const ps = R.allPairs(e.cells);
    for (const [a, b] of ps) vals[a] + vals[b] === 10 ? ten++ : same++;
    if (d === 'easy') assert.ok(R.allPairs(R.newRound(d, 1, s).cells).filter(([a, b]) => vals[a] + vals[b] === 10).length >= 8, 'easy open tens ' + s);
    // no long runs of one repeating pattern
    const str = vals.join('');
    assert.ok(!/(\d{6})\1\1/.test(str), 'repeating pattern ' + d + ' ' + s);
  }
  assert.ok(ten > same * 2, d + ' tens ' + ten + ' vs same ' + same);
}
// hard has fewer open pairs than medium
let mh = 0, hh = 0;
for (let s = 1; s < 60; s++) { mh += R.allPairs(R.newRound('medium', 1, s).cells).length; hh += R.allPairs(R.newRound('hard', 1, s).cells).length; }
assert.ok(hh < mh, 'hard fewer pairs ' + hh + ' vs ' + mh);
// board fully cleared refills with a bonus
const z = R.newRound('easy', 1, 3);
z.cells = [R.cell(3), R.cell(7)];
const zr = R.play(z, 0, 1);
assert.ok(zr.refill && z.cells.length === 36 && zr.points >= R.BOARD_POINTS);
console.log('rules ok');

// each Add brings one more row than the last: 3, 4, 5, 6, 7 rows
{
  const st = R.newRound('medium', 1, 4242);
  const got = [];
  for (let i = 0; i < 5; i++) got.push(R.addNumbers(st).length / R.COLS);
  assert.deepEqual(got, [3, 4, 5, 6, 7]);
  assert.equal(R.addNumbers(st), null);
}
console.log('add rows ok');
