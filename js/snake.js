// Deca Snake: the second BIG TEN mode. Drag through numbers that touch
// (across, up and down, or diagonally) so they add up to exactly 10, in any
// order and any direction. The board starts full. A finished chain clears and
// leaves empty spots, so nothing else moves. When the numbers get too far
// apart, a shuffle closes the gaps and mixes them. Reach the points goal to
// pass; clear every number for the grand prize. Pure logic, no screen code.
import { COLS, rng, cell } from './rules.js';

export const SNAKE = 'snake';
export const VER = 2; // saved rounds from older versions start fresh
export const ROWS = 12;
export const SIZE = ROWS * COLS;
export const CHAIN_BASE = 10; // a chain of two numbers
export const CHAIN_EXTRA = 5; // each number past two
export const LONG_CHAIN = 4; // numbers in a chain that gets a cheer
export const GRAND_PRIZE = 250; // every number cleared

// Deca Snake has its own Easy, Medium and Hard. Easier levels bring more
// small numbers. 9s are rare everywhere, since a 9 can only go with a 1.
export const SNAKE_MODES = ['snake-easy', 'snake-medium', 'snake-hard'];
export const LEVELS = {
  easy: { weights: [0, 20, 19, 18, 15, 12, 7, 4, 3, 1], goal: 450, shuffles: 5 },
  medium: { weights: [0, 17, 16, 15, 14, 12, 9, 7, 5, 2], goal: 470, shuffles: 4 },
  hard: { weights: [0, 13, 13, 12, 12, 11, 10, 9, 7, 3], goal: 460, shuffles: 3 },
};
export const isSnake = (d) => typeof d === 'string' && d.startsWith(SNAKE);
export const levelOf = (d) => {
  const l = isSnake(d) ? d.slice(SNAKE.length + 1) : '';
  return LEVELS[l] ? l : 'medium';
};

// Points goal for a stage. Passing should not need a full clear.
export function targetFor(stage, level = 'medium') {
  const s = Math.max(1, stage) - 1;
  const g = LEVELS[level].goal;
  return Math.min(g + s * 2, g + 30);
}

export function digit(r, level = 'medium', max = 9) {
  const w = LEVELS[level].weights;
  let tot = 0;
  for (let d = 1; d <= max; d++) tot += w[d];
  let x = r() * tot;
  for (let d = 1; d <= max; d++) {
    x -= w[d];
    if (x < 0) return d;
  }
  return 1;
}

// One set of numbers that adds up to exactly 10.
function group(r, level) {
  const g = [];
  let rem = 10;
  while (rem > 0) {
    // sometimes finish the set with what's left, less often when that's a big number
    const w = LEVELS[level].weights;
    const close = g.length && r() < 0.45 * Math.min(1, w[rem] / w[4]);
    const d = close ? rem : digit(r, level, Math.min(9, rem - (g.length ? 0 : 1)));
    g.push(d);
    rem -= d;
  }
  return g;
}
// k numbers from 1 to 9 that add up to 10
function split(r, k) {
  const g = Array(k).fill(1);
  for (let left = 10 - k; left > 0; ) {
    const i = Math.floor(r() * k);
    if (g[i] < 9) {
      g[i]++;
      left--;
    }
  }
  return g;
}
// A full board built from sets that each add up to 10, then mixed, so the
// whole board adds up to a multiple of 10 and a full clear is possible.
export function makeBoard(r, level = 'medium', n = SIZE) {
  const vals = [];
  while (vals.length < n) {
    const left = n - vals.length;
    if (left <= 5) {
      vals.push(...split(r, left));
      break;
    }
    let g = group(r, level);
    for (let t = 0; t < 40 && (g.length > left || left - g.length === 1); t++) g = group(r, level);
    if (g.length > left || left - g.length === 1) g = split(r, Math.min(left, 3));
    vals.push(...g);
  }
  for (let i = vals.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [vals[i], vals[j]] = [vals[j], vals[i]];
  }
  return vals;
}

export const rowOf = (i) => Math.floor(i / COLS);
export const colOf = (i) => i % COLS;
export function touching(a, b) {
  if (a === b) return false;
  return Math.abs(rowOf(a) - rowOf(b)) <= 1 && Math.abs(colOf(a) - colOf(b)) <= 1;
}

export const live = (cells, i) => i >= 0 && i < cells.length && !cells[i].gone;
export const sumOf = (cells, chain) => chain.reduce((n, i) => n + cells[i].v, 0);

// Is this list of board spots a chain that clears?
export function checkChain(cells, chain) {
  if (chain.length < 2) return { ok: false, reason: 'short' };
  const seen = new Set();
  for (let k = 0; k < chain.length; k++) {
    const i = chain[k];
    if (!live(cells, i) || seen.has(i)) return { ok: false, reason: 'bad' };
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
    if (live(cells, j) && touching(i, j)) out.push(j);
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
    if (!live(cells, start)) continue;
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
  if (!live(cells, start)) return out;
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
    ver: VER,
    diff: SNAKE + '-' + level,
    stage,
    seed,
    draws: 0,
    cells: makeBoard(r, level).map((v) => cell(v, 0)),
    sets: 0,
    plus: 0,
    shuffles: LEVELS[level].shuffles,
    score: 0,
    target: targetFor(stage, level),
    matches: 0,
    cleared: false,
    finished: false,
  };
}

function roundRng(st) {
  st.draws = (st.draws || 0) + 1;
  return rng((st.seed * 7919 + st.draws * 104729) >>> 0);
}

export const leftCount = (st) => st.cells.reduce((n, c) => n + (c.gone ? 0 : 1), 0);

// Clear a chain. Its spots stay empty, so nothing else moves.
export function play(st, chain) {
  const res = checkChain(st.cells, chain);
  if (!res.ok) return res;
  const ids = chain.map((i) => st.cells[i].id);
  for (const i of chain) st.cells[i].gone = true;
  const mp = pointsFor(chain.length);
  let pts = mp;
  st.matches++;
  let grand = false;
  if (leftCount(st) === 0) {
    pts += GRAND_PRIZE;
    grand = true;
    st.cleared = true;
    st.finished = true;
  }
  st.score += pts;
  return { ok: true, ids, points: pts, matchPoints: mp, grand, long: chain.length >= LONG_CHAIN };
}

// Deca Snake has no Adds.
export const addNumbers = () => null;

// Close every gap and mix the numbers that are left.
export function shuffle(st) {
  const p = st.cells.filter((c) => !c.gone);
  if (st.shuffles <= 0 || p.length < 2) return false;
  st.shuffles--;
  const r = roundRng(st);
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  st.cells = p;
  return true;
}

export const reached = (st) => st.score >= st.target;
// A stage is over when the board is clear, when the player finishes after
// reaching the goal, or when no tens and no shuffles are left.
export const won = (st) => !!st.finished && reached(st);
export function finish(st) {
  if (!reached(st)) return false;
  st.finished = true;
  return true;
}
export const stuck = (st) => !hasChain(st.cells);
// "12 more tens to win": most chains take two or three numbers
export const matchesLeft = (st) => Math.max(0, Math.ceil((st.target - st.score) / 12));
