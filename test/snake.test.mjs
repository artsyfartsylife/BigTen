import assert from 'node:assert/strict';
import * as S from '../js/snake.js';
import { COLS } from '../js/rules.js';
const mk = (vals) => vals.map((v, i) => ({ id: 'c' + i, v, set: 0 }));
// touching: across, down, diagonal; not across a row edge
assert.ok(S.touching(0, 1) && S.touching(0, COLS) && S.touching(0, COLS + 1));
assert.ok(!S.touching(COLS - 1, COLS), 'row end and next row start do not touch');
assert.ok(!S.touching(0, 2));
// 1 + 4 + 3 + 2 = 10 in a bent line
const cells = mk([1, 4, 8, 6, 9, 7, 7, 7, 7, 5, 6, 3, 7, 7, 7, 7, 7, 7, 9, 2, 9, 9, 9, 9, 9, 9, 9]);
assert.deepEqual(S.checkChain(cells, [0, 1, 11, 19]), { ok: true, sum: 10 });
assert.equal(S.checkChain(cells, [0]).reason, 'short');
assert.equal(S.checkChain(cells, [0, 2]).reason, 'apart');
assert.equal(S.checkChain(cells, [0, 1, 0]).reason, 'bad');
assert.equal(S.checkChain(cells, [1, 2]).reason, 'over');
assert.equal(S.checkChain(cells, [0, 1]).reason, 'under');
// play leaves empty spots; nothing else moves
const st = S.newRound(1, 7);
st.cells = mk(cells.map((c) => c.v));
const ids = st.cells.map((c) => c.id);
const res = S.play(st, [0, 1, 11, 19]);
assert.equal(res.ok, true);
assert.equal(res.points, S.pointsFor(4));
assert.equal(S.pointsFor(2), 10);
assert.equal(S.pointsFor(4), 20);
assert.ok(res.long);
assert.deepEqual(st.cells.map((c) => c.id), ids, 'every number stays in its spot');
assert.ok([0, 1, 11, 19].every((i) => st.cells[i].gone));
assert.equal(S.leftCount(st), ids.length - 4);
assert.equal(st.score, 20);
assert.equal(S.checkChain(st.cells, [0, 9]).reason, 'bad', 'an empty spot cannot be in a chain');
assert.equal(S.checkChain(st.cells, [10, 2]).ok, false, '6 + 8 is over');
// shuffle closes the gaps and keeps the same numbers
const vals = st.cells.filter((c) => !c.gone).map((c) => c.v).sort();
st.shuffles = 1;
assert.ok(S.shuffle(st));
assert.equal(st.cells.length, ids.length - 4);
assert.ok(st.cells.every((c) => !c.gone));
assert.deepEqual(st.cells.map((c) => c.v).sort(), vals);
assert.equal(S.shuffle(st), false, 'no shuffles left');
// hint finds a valid chain; stuck board has none
const s3 = S.newRound(2, 11);
const h = S.hintChain(s3.cells);
assert.ok(h && S.checkChain(s3.cells, h).ok, 'hint is a real chain');
assert.equal(S.hasChain(mk([9, 9, 9, 9])), false);
// the board starts full, adds up to a multiple of 10, with few 9s, and no Adds
for (const lv of ['easy', 'medium', 'hard']) {
  let nines = 0, n = 0;
  for (let seed = 1; seed < 40; seed++) {
    const b = S.newRound(1, seed, lv);
    assert.equal(b.cells.length, S.ROWS * COLS);
    assert.equal(b.cells.reduce((t, c) => t + c.v, 0) % 10, 0, 'board adds up to a multiple of 10');
    assert.ok(b.cells.every((c) => c.v >= 1 && c.v <= 9));
    assert.equal(b.plus, 0);
    assert.equal(S.addNumbers(b), null);
    nines += b.cells.filter((c) => c.v === 9).length;
    n += b.cells.length;
  }
  assert.ok(nines / n < 0.03, lv + ' has few 9s: ' + (nines / n).toFixed(3));
}
// clearing every number wins the grand prize and ends the stage
{
  const g = S.newRound(1, 3, 'easy');
  g.cells = mk([4, 6, 3, 7]);
  assert.equal(S.won(g), false);
  S.play(g, [0, 1]);
  const last = S.play(g, [2, 3]);
  assert.ok(last.grand && g.cleared && g.finished);
  assert.equal(last.points, 10 + S.GRAND_PRIZE);
  assert.equal(S.won(g), g.score >= g.target);
}
// reaching the goal lets the player finish; before that, no
{
  const f = S.newRound(1, 4, 'medium');
  assert.equal(S.finish(f), false);
  f.score = f.target;
  assert.ok(S.finish(f) && S.won(f));
}
// fresh rounds always have a chain
for (let seed = 1; seed < 60; seed++) assert.ok(S.hasChain(S.newRound(1, seed).cells), 'start has a chain ' + seed);
console.log('snake ok');

// three snake levels, each with its own goal and number mix
assert.equal(S.newRound(1, 5, 'easy').diff, 'snake-easy');
assert.equal(S.levelOf('snake-hard'), 'hard');
assert.equal(S.targetFor(1, 'easy'), 450);
assert.equal(S.targetFor(1, 'medium'), 470);
assert.equal(S.targetFor(1, 'hard'), 460);
assert.equal(S.targetFor(99, 'medium'), 500);
{
  const mean = (lv) => { let t = 0, n = 0; for (let k = 1; k < 30; k++) { const st = S.newRound(1, 77 * k, lv); for (const c of st.cells) { t += c.v; n++; } } return t / n; };
  assert.ok(mean('easy') < mean('medium') && mean('medium') < mean('hard'), 'harder levels bring bigger numbers');
}
console.log('snake levels ok');
