// Deca Snake: the second BIG TEN mode. Drag through numbers that touch
// (across, up and down, or diagonally) so they add up to exactly 10, in any
// order and any direction. A finished chain clears, and the numbers after it
// slide back to fill the gap. Adds, shuffles, hints and the points goal work
// like the rest of BIG TEN. Pure logic, no screen code.
import { COLS, PLUS_SETS, SHUFFLES, BOARD_POINTS, rng, cell, addCountFor } from './rules.js';

export const SNAKE = 'snake';
export const START_ROWS = 5;
export const CHAIN_BASE = 10; // a chain of two numbers
export const CHAIN_EXTRA = 5; // each number past two
export const LONG_CHAIN = 4; // numbers in a chain that gets a cheer

// Deca Snake has its own Easy, Medium and Hard. Easier levels bring more
// small numbers, so chains of 10 are easier to find.
export const SNAKE_MODES = ['snake-easy', 'snake-medium', 'snake-hard'];
export const LEVELS = {
  easy: { weights: [0, 20, 19, 18, 15, 12, 6, 4, 3, 3], goal: 1100 },
  medium: { weights: [0, 18, 17, 16, 14, 11, 8, 6, 5, 4], goal: 1150 },
  hard: { weights: [0, 15, 14, 13, 12, 11, 10, 9, 8, 8], goal: 1100 },
};
export const isSnake = (d) => typeof d === 'string' && d.startsWith(SNAKE);
export const levelOf = (d) => {
  const l = isSnake(d) ? d.slice(SNAKE.length + 1) : '';
  return LEVELS[l] ? l : 'medium';
};

// Points goal for a stage. Set so a stage takes all five Adds.
export function targetFor(stage, level = 'medium') {
  const s = Math.max(1, stage) - 1;
  const g = LEVELS[level].goal;
  return Math.min(g + s * 5, g + 50);
}

export function digit(r, level = 'medium') {
  const w = LEVELS[level].weights;
  let x = r() * (w.reduce((a, b) => a + b, 0));
  for (let d = 1; d <= 9; d++) {
    x -= w[d];
    if (x < 0) return d;
  }
  return 1;
}

export const rowOf = (i) => Math.floor(i / COLS);
export const colOf = (i) => i % COLS;
export function touching(a, b) {
  if (a === b) return false;
  return Math.abs(rowOf(a) - rowOf(b)) <= 1 && Math.abs(colOf(a) - colOf(b)) <= 1;
}

export const sumOf = (cells, chain) => chain.reduce((n, i) => n + cells[i].v, 0);

// Is this list of board spots a chain that clears?
export function checkChain(cells, chain) {
  if (chain.length < 2) return { ok: false, reason: 'short' };
  const seen = new Set();
  for (let k = 0; k < chain.length; k++) {
    const i = chain[k];
    if (i < 0 || i >= cells.length || seen.has(i)) return { ok: false, reason: 'bad' };
    if (k && !touching(chain[k - 1], i)) return { ok: false, reason: 'apart' };
    seen.add(i);
  }
  const sum = sumOf(cells, chain);
  if (sum !== 10) return { ok: false, reason: sum > 10 ? 'over' : 'under', sum };
  return { ok: true, sum };
}

export const pointsFor = (n) => CHAIN_BASE + Math.max(0, n - 2) * CHAIN_EXTRA;

const NEAR = [-COLS - 1, -COLS, -COLS + 1, -1, 1, COLS - 1, COLS, COLS + 1];
function neighbours(cells, i) {
  const out = [];
  for (const d of NEAR) {
    const j = i + d;
    if (j >= 0 && j < cells.length && touching(i, j)) out.push(j);
  }
  return out;
}

// Find a chain that adds up to 10, starting from the top of the board.
// prefer: 'short' finds the fewest numbers it can from each start.
// Returns a list of spots, or null.
export function findChain(cells, opts = {}) {
  const budget = { n: opts.budget || 60000 };
  const maxLen = opts.maxLen || 10;
  for (let start = 0; start < cells.length; start++) {
    for (let len = 2; len <= maxLen; len++) {
      const path = [start];
      const used = new Set(path);
      const hit = dfs(cells, path, used, cells[start].v, len, budget);
      if (hit) return hit;
      if (budget.n <= 0) return null;
    }
  }
  return null;
}
function dfs(cells, path, used, sum, len, budget) {
  if (--budget.n <= 0) return null;
  if (path.length === len) return sum === 10 ? path.slice() : null;
  const last = path[path.length - 1];
  for (const j of neighbours(cells, last)) {
    if (used.has(j)) continue;
    const s = sum + cells[j].v;
    if (s > 10) continue;
    if (path.length + 1 === len ? s !== 10 : s >= 10) continue;
    path.push(j);
    used.add(j);
    const hit = dfs(cells, path, used, s, len, budget);
    path.pop();
    used.delete(j);
    if (hit) return hit;
  }
  return null;
}
// Every chain from a start spot (for tests and the practice player).
export function chainsFrom(cells, start, limit = 50) {
  const out = [];
  const walk = (path, used, sum) => {
    if (out.length >= limit) return;
    if (sum === 10 && path.length >= 2) {
      out.push(path.slice());
      return;
    }
    for (const j of neighbours(cells, path[path.length - 1])) {
      if (used.has(j)) continue;
      const s = sum + cells[j].v;
      if (s > 10) continue;
      path.push(j);
      used.add(j);
      walk(path, used, s);
      path.pop();
      used.delete(j);
    }
  };
  walk([start], new Set([start]), cells[start].v);
  return out;
}

export const hasChain = (cells) => findChain(cells, { budget: 200000 }) !== null;
export const hintChain = (cells) => findChain(cells, { budget: 200000 });

// ---- a round ---------------------------------------------------------------

export function newRound(stage, seed, level = 'medium') {
  const r = rng(seed);
  return {
    diff: SNAKE + '-' + level,
    stage,
    seed,
    draws: 0,
    cells: Array.from({ length: START_ROWS * COLS }, () => cell(digit(r, level), 0)),
    sets: 0,
    plus: PLUS_SETS,
    shuffles: SHUFFLES,
    score: 0,
    target: targetFor(stage, level),
    matches: 0,
  };
}

function roundRng(st) {
  st.draws = (st.draws || 0) + 1;
  return rng((st.seed * 7919 + st.draws * 104729) >>> 0);
}

// Clear a chain. The numbers after it slide back to fill the gap.
export function play(st, chain) {
  const res = checkChain(st.cells, chain);
  if (!res.ok) return res;
  const ids = chain.map((i) => st.cells[i].id);
  const drop = new Set(chain);
  st.cells = st.cells.filter((_, i) => !drop.has(i));
  let pts = pointsFor(chain.length);
  const mp = pts;
  st.matches++;
  let refill = false;
  if (st.cells.length === 0) {
    pts += BOARD_POINTS;
    refill = true;
    const r = roundRng(st);
    st.cells = Array.from({ length: START_ROWS * COLS }, () => cell(digit(r, levelOf(st.diff)), st.sets));
  }
  st.score += pts;
  return { ok: true, ids, points: pts, matchPoints: mp, refill, long: chain.length >= LONG_CHAIN };
}

export function addNumbers(st) {
  if (st.plus <= 0) return null;
  st.plus--;
  st.sets++;
  const r = roundRng(st);
  const add = Array.from({ length: addCountFor(st.sets) }, () => cell(digit(r, levelOf(st.diff)), st.sets));
  st.cells = st.cells.concat(add);
  return add;
}

export function shuffle(st) {
  if (st.shuffles <= 0 || st.cells.length < 2) return false;
  st.shuffles--;
  const r = roundRng(st);
  const p = st.cells.slice();
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  st.cells = p;
  return true;
}

export const won = (st) => st.score >= st.target;
export const stuck = (st) => !hasChain(st.cells);
// "12 more tens to win"
// most chains take three numbers, so count about 15 points a ten
export const matchesLeft = (st) => Math.max(0, Math.ceil((st.target - st.score) / (CHAIN_BASE + CHAIN_EXTRA)));
