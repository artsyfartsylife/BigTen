// Runs main.js in a fake page (jsdom) and plays through the real UI code.
// Needs jsdom: JSDOM_FROM=/path/with/node_modules/x.js node test/ui.smoke.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(process.env.JSDOM_FROM || import.meta.url);
const { JSDOM } = require('jsdom');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'https://example.test/BigTen/', pretendToBeVisual: true });
const w = dom.window;
Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 374; } });
Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 560; } });
Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return 300; } });
w.HTMLElement.prototype.animate = function () { return { cancel() {}, set onfinish(f) {} }; };
w.HTMLElement.prototype.scrollTo = function (o) { this.scrollTop = o.top; };
for (const k of ['window', 'document', 'localStorage', 'navigator', 'HTMLElement']) {
  try { globalThis[k] = w[k]; } catch (e) { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
globalThis.fetch = () => Promise.reject(new Error('no net'));
const errors = [];
w.addEventListener('error', (e) => errors.push(e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await import('../js/main.js');
const g = w.__bigten;
const $ = (id) => document.getElementById(id);
assert.equal(document.querySelectorAll('.dcard').length, 3);
assert.ok(document.querySelectorAll('.dcard.locked').length === 2, 'medium and hard locked');
assert.equal($('snakeBtn').classList.contains('hidden'), false, 'Play Deca Snake button shows');
document.querySelector('.dcard.easy .go').click();
assert.equal($('how').classList.contains('hidden'), false, 'how to play shows first time');
$('howClose').click();
let st = g.st;
assert.equal(st.diff, 'easy');
assert.equal(document.querySelectorAll('.cell').length, 36);
// wrong pick: find two cells that don't fit
const cells = st.cells;
let bad = null;
for (let a = 0; a < cells.length && !bad; a++) for (let b = a + 1; b < cells.length; b++) if (!g.R.check(cells, a, b).ok) { bad = [a, b]; break; }
g.tapCell(cells[bad[0]].id);
assert.ok(g.els.get(cells[bad[0]].id).classList.contains('sel'));
g.tapCell(cells[bad[1]].id);
assert.ok(g.els.get(cells[bad[0]].id).classList.contains('bad'), 'wrong pick turns red');
assert.equal(st.score, 0);
// play matches with hints until the goal
$('hintBtn').click();
assert.equal(document.querySelectorAll('.cell.hint').length, 2, 'hint glows two');
let guard = 0;
while (!g.R.won(g.st) && guard++ < 1500) {
  st = g.st;
  const p = g.R.hintPair(st.cells);
  if (!p) { $('plusBtn').click(); if (g.R.stuck(st)) { $('shuffleBtn').click(); } await sleep(5); continue; }
  g.tapCell(st.cells[p[0]].id);
  g.tapCell(st.cells[p[1]].id);
  // dom matches state
  // (after a row clears the screen catches up 0.4s later)
  if (g.st.cells.some((c) => !g.els.get(c.id))) await sleep(450);
  for (const c of g.st.cells) assert.ok(g.els.get(c.id), 'element for each cell');
}
assert.ok(g.R.won(g.st), 'reached the goal');
await sleep(2000);
assert.equal($('winCard').classList.contains('hidden'), false, 'win card');
const saved = JSON.parse(localStorage.getItem('bigten:v1'));
assert.equal(saved.prog.easy.done, 1);
$('winCard').click();
assert.equal(g.st.stage, 2, 'next stage');
// plus drops 3 new rows, shuffle closes gaps
st = g.st;
const n0 = st.cells.length;
$('plusBtn').click();
assert.equal(st.plus, 4);
assert.equal(st.cells.length - n0, g.R.addCountFor(1));
assert.ok(document.querySelectorAll('.cell.s1').length === g.R.addCountFor(1), 'new set has its own color');
$('shuffleBtn').click();
assert.equal(st.shuffles, 2, 'first tap only arms when pairs exist');
$('shuffleBtn').click();
assert.equal(g.st.shuffles, 1);
await sleep(300);
assert.equal(document.querySelectorAll('.cell').length, g.st.cells.length);
// stuck board: plus pulses
st = g.st;
st.cells = [1, 2, 4, 1, 2, 4].map((v) => g.R.cell(v));
g.sync();
g.tapCell(st.cells[0].id); g.tapCell(st.cells[0].id);
// trigger afterMove through hint (no pair)
$('hintBtn').click();
assert.ok($('plusBtn').classList.contains('pulse'), 'plus pulses when stuck');
assert.equal($('bubble').classList.contains('hidden'), false, 'no-match note shows');
// unlock medium after 3 easy stages
saved.prog.easy.done = 3;
localStorage.setItem('bigten:v1', JSON.stringify(saved));
$('back').click();
// Deca Snake: always open from its own button, with its own Easy, Medium and Hard
{
  $('snakeBtn').click();
  const cards = [...document.querySelectorAll('.dcard')];
  assert.deepEqual(cards.map((c) => c.className.split(' ')[1]), ['snake-easy', 'snake-medium', 'snake-hard']);
  assert.equal(document.querySelectorAll('.dcard.locked').length, 2, 'snake medium and hard start locked');
  assert.equal($('homeBack').classList.contains('hidden'), false);
  assert.ok($('snakeBtn').classList.contains('hidden'));
  g.save.seenSnakeHow = true;
  document.querySelector('.dcard.snake-easy .go').click();
  const ss = g.st;
  assert.equal(ss.diff, 'snake-easy');
  assert.equal(ss.target, g.S.targetFor(1, 'easy'));
  assert.equal($('diffName').textContent, 'Deca Snake Easy');
  assert.ok(document.getElementById('game').classList.contains('snake'));
  assert.equal(document.querySelectorAll('.cell').length, ss.cells.length);
  const path = g.S.hintChain(ss.cells);
  assert.ok(path, 'snake start has a chain');
  const n0 = ss.cells.length;
  assert.equal(n0, g.S.ROWS * 9, 'snake board starts full');
  const spots = path.slice();
  g.snakeClear(path);
  assert.equal(ss.cells.length, n0, 'cleared spots stay on the board, empty');
  assert.ok(ss.score >= 10);
  await sleep(60 * path.length + 1000);
  assert.equal(document.querySelectorAll('.cell').length, n0 - path.length, 'cleared numbers are gone from the screen');
  assert.ok(spots.every((i) => ss.cells[i].gone));
  // Finish waits for the goal
  assert.equal($('finishBtn').classList.contains('ready'), false);
  $('finishBtn').click();
  assert.equal(g.winOpen, false, 'cannot finish before the goal');
  // shuffle closes the gaps
  const sh = ss.shuffles;
  $('shuffleBtn').click();
  $('shuffleBtn').click();
  assert.equal(ss.shuffles, sh - 1);
  assert.equal(ss.cells.length, n0 - path.length);
  await sleep(700);
  assert.equal(document.querySelectorAll('.cell').length, ss.cells.length);
  $('hintBtn').click();
  // reach the goal, then Finish passes the stage
  ss.score = ss.target;
  g.hud && g.hud();
  $('finishBtn').click();
  assert.equal(g.winOpen, true, 'Finish passes the stage once the goal is reached');
  assert.equal(g.save.prog['snake-easy'].done, 1);
  g.nextStage();
  // back to the snake levels, then back to BIG TEN
  $('back').click();
  assert.ok(document.querySelector('.dcard.snake-easy'), 'back lands on the snake levels');
  $('homeBack').click();
  assert.ok(document.querySelector('.dcard.easy'), 'back arrow returns to BIG TEN');
  assert.ok(errors.length === 0, errors.join('\n'));
}
assert.ok(errors.length === 0, errors.join('\n'));
console.log('ui ok');
process.exit(0);
