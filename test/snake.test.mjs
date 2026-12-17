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
// play removes the chain and the rest slide back in order
const st = S.newRound(1, 7);
st.cells = mk(cells.map((c) => c.v));
const before = st.cells.map((c) => c.id).filter((id) => !['c0', 'c1', 'c11', 'c19'].includes(id));
const res = S.play(st, [0, 1, 11, 19]);
assert.equal(res.ok, true);
assert.equal(res.points, S.pointsFor(4));
assert.equal(S.pointsFor(2), 10);
assert.equal(S.pointsFor(4), 20);
assert.ok(res.long);
assert.deepEqual(st.cells.map((c) => c.id), before);
assert.equal(st.score, 20);
// hint finds a valid chain; stuck board has none
const s3 = S.newRound(2, 11);
const h = S.hintChain(s3.cells);
assert.ok(h && S.checkChain(s3.cells, h).ok, 'hint is a real chain');
assert.equal(S.hasChain(mk([9, 9, 9, 9])), false);
// adds grow 3,4,5,6,7 rows then stop
const s2 = S.newRound(1, 3);
assert.equal(s2.cells.length, S.START_ROWS * COLS);
const got = [];
for (let i = 0; i < 5; i++) got.push(S.addNumbers(s2).length / COLS);
assert.deepEqual(got, [3, 4, 5, 6, 7]);
assert.equal(S.addNumbers(s2), null);
// fresh rounds always have a chain
for (let seed = 1; seed < 60; seed++) assert.ok(S.hasChain(S.newRound(1, seed).cells), 'start has a chain ' + seed);
console.log('snake ok');

// three snake levels, each with its own goal and number mix
assert.equal(S.newRound(1, 5, 'easy').diff, 'snake-easy');
assert.equal(S.levelOf('snake-hard'), 'hard');
assert.equal(S.targetFor(1, 'easy'), 1100);
assert.equal(S.targetFor(1, 'medium'), 1150);
assert.equal(S.targetFor(1, 'hard'), 1100);
assert.equal(S.targetFor(99, 'medium'), 1200);
{
  const mean = (lv) => { let t = 0; const st = S.newRound(1, 77, lv); for (let i = 0; i < 6; i++) S.addNumbers(st); for (const c of st.cells) t += c.v; return t / st.cells.length; };
  assert.ok(mean('easy') < mean('medium') && mean('medium') < mean('hard'), 'harder levels bring bigger numbers');
}
console.log('snake levels ok');
