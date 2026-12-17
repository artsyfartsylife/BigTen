// BIG TEN rules. Pure logic, no screen code, so it can be tested in node.
//
// The board is a list of cells read left to right, top to bottom, 9 to a row.
// A cell is { id, v (1-9), set (which batch it came in), gone (cleared) }.
// Two numbers match when they are equal or add up to 10, and one of these
// holds with only cleared cells between them:
//   - same row, same column, or same diagonal (a straight line on the grid)
//   - reading order: the end of one row runs on to the start of the next
// A row with every cell cleared is taken out and the rows below move up.

export const COLS = 9;
export const PLUS_SETS = 5;
export const SHUFFLES = 2;
export const BASE_POINTS = 10; // one match
export const SKIP_POINTS = 5; // each cleared cell jumped over
export const MAX_SKIP_BONUS = 40;
export const ROW_POINTS = 20; // each cleared row
export const BOARD_POINTS = 50; // whole board cleared

export const DIFFS = ['easy', 'medium', 'hard'];

// Points goal for a stage. Starts gentle and climbs a little each stage.
export function targetFor(diff, stage) {
  const s = Math.max(1, stage) - 1;
  if (diff === 'easy') return Math.min(200 + s * 10, 400);
  if (diff === 'medium') return Math.min(350 + s * 15, 650);
  return Math.min(500 + s * 20, 800);
}

// ---- random numbers (seeded so a board can be rebuilt and tested) ----------
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fits = (a, b) => a === b || a + b === 10;

const rowOf = (i) => Math.floor(i / COLS);
const colOf = (i) => i % COLS;

// Cells strictly between a and b on a straight grid line, or null if the two
// are not on one line.
export function linePath(a, b) {
  if (a > b) [a, b] = [b, a];
  const dr = rowOf(b) - rowOf(a);
  const dc = colOf(b) - colOf(a);
  let step;
  if (dr === 0) step = 1;
  else if (dc === 0) step = COLS;
  else if (dc === dr) step = COLS + 1;
  else if (dc === -dr) step = COLS - 1;
  else return null;
  const out = [];
  for (let i = a + step; i < b; i += step) out.push(i);
  return out;
}

export function readPath(a, b) {
  if (a > b) [a, b] = [b, a];
  const out = [];
  for (let i = a + 1; i < b; i++) out.push(i);
  return out;
}

const clear = (cells, path) => path.every((i) => cells[i] && cells[i].gone);

// Check a pick of two cells. Returns
//   { ok: true, path, kind, skipped }  or
//   { ok: false, reason: 'value' | 'blocked' | 'same' | 'gone', path }
// path: the cells between them (for the line drawn on a match, or the shake
// on a miss).
export function check(cells, a, b) {
  if (a === b) return { ok: false, reason: 'same', path: [] };
  const A = cells[a];
  const B = cells[b];
  if (!A || !B || A.gone || B.gone) return { ok: false, reason: 'gone', path: [] };
  const lp = linePath(a, b);
  const rp = readPath(a, b);
  const shown = lp || (rp.length <= 40 ? rp : []);
  if (!fits(A.v, B.v)) return { ok: false, reason: 'value', path: shown };
  if (lp && clear(cells, lp)) {
    const kind = rowOf(a) === rowOf(b) ? 'across' : colOf(a) === colOf(b) ? 'down' : 'diagonal';
    return { ok: true, path: lp, kind, skipped: lp.length };
  }
  if (clear(cells, rp)) return { ok: true, path: rp, kind: 'wrap', skipped: rp.length };
  return { ok: false, reason: 'blocked', path: shown };
}

export function pointsFor(res) {
  return BASE_POINTS + Math.min(res.skipped * SKIP_POINTS, MAX_SKIP_BONUS);
}

// A long stretch gets a cheer.
export function isLong(res) {
  return res.skipped >= 3;
}

// Next live cell from i going in steps of `step` (forward only), staying on
// the grid line.
function nextLive(cells, i, step) {
  let j = i;
  for (;;) {
    const pc = colOf(j);
    j += step;
    if (j >= cells.length) return -1;
    const c = colOf(j);
    if (step === COLS + 1 && c !== pc + 1) return -1;
    if (step === COLS - 1 && c !== pc - 1) return -1;
    if (!cells[j].gone) return j;
  }
}

// Every matching pair on the board right now, each once, a < b.
export function allPairs(cells) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < cells.length; i++) {
    if (cells[i].gone) continue;
    for (const step of [1, COLS, COLS + 1, COLS - 1]) {
      const j = nextLive(cells, i, step);
      if (j < 0 || !fits(cells[i].v, cells[j].v)) continue;
      const k = i * 100000 + j;
      if (seen.has(k)) continue;
      // step 1 walks reading order (covers across and wrap); others are lines
      seen.add(k);
      out.push([i, j]);
    }
  }
  return out;
}

export const hasPair = (cells) => allPairs(cells).length > 0;

// The easiest pair to spot: closest together, earliest on the board.
export function hintPair(cells) {
  const ps = allPairs(cells);
  if (!ps.length) return null;
  let best = null;
  let bestScore = Infinity;
  for (const [a, b] of ps) {
    const r = check(cells, a, b);
    const s = r.skipped * 3 + rowOf(a) * 0.1 + (r.kind === 'wrap' ? 2 : 0);
    if (s < bestScore) {
      bestScore = s;
      best = [a, b];
    }
  }
  return best;
}

// Rows (indexes) whose cells are all cleared.
export function clearedRows(cells) {
  const rows = [];
  const n = Math.ceil(cells.length / COLS);
  for (let r = 0; r < n; r++) {
    let all = true;
    for (let i = r * COLS; i < Math.min(cells.length, (r + 1) * COLS); i++) if (!cells[i].gone) all = false;
    if (all) rows.push(r);
  }
  return rows;
}

export function removeRows(cells, rows) {
  const drop = new Set(rows);
  return cells.filter((_, i) => !drop.has(rowOf(i)));
}

export const liveCount = (cells) => cells.reduce((n, c) => n + (c.gone ? 0 : 1), 0);

// ---- making numbers --------------------------------------------------------

let nextId = 1;
export function setIdBase(n) {
  nextId = Math.max(nextId, n);
}
export const cell = (v, set = 0) => ({ id: nextId++, v, set, gone: false });

const digit = (r) => 1 + Math.floor(r() * 9);
const partner = (v, r) => (v === 5 || r() < 0.35 ? v : 10 - v);

// Easy: numbers come in ready-made pairs side by side, so a pair is always
// right next to you. Medium: some pairs side by side, the rest mixed.
// Hard: mixed, with only a handful of pairs open at the start.
export function startValues(diff, r) {
  if (diff === 'easy') {
    const out = [];
    while (out.length < 36) {
      const a = digit(r);
      out.push(a, partner(a, r));
    }
    return out;
  }
  if (diff === 'medium') {
    for (let tries = 0; ; tries++) {
      const out = [];
      while (out.length < 36) {
        const a = digit(r);
        if (r() < 0.4) out.push(a, partner(a, r));
        else out.push(a);
      }
      const vals = out.slice(0, 36);
      const n = allPairs(vals.map((v) => ({ v, gone: false }))).length;
      if ((n >= 9 && n <= 16) || tries > 200) return vals;
    }
  }
  for (let tries = 0; ; tries++) {
    const vals = [];
    while (vals.length < 36) {
      const a = digit(r);
      if (a === 5 && r() < 0.6) continue;
      vals.push(a);
    }
    const n = allPairs(vals.map((v) => ({ v, gone: false }))).length;
    if ((n >= 5 && n <= 9) || tries > 400) return vals;
  }
}

// Shuffle: take the numbers left, close up every gap (so thin rows go away),
// and mix them into a new order with plenty of pairs. Easy puts them back in
// side-by-side pairs where it can.
export function shuffleValues(vals, diff, r) {
  if (diff === 'easy') {
    const left = vals.slice();
    const out = [];
    while (left.length) {
      const a = left.splice(Math.floor(r() * left.length), 1)[0];
      let k = left.findIndex((b) => fits(a, b));
      out.push(a);
      if (k >= 0) out.push(left.splice(k, 1)[0]);
    }
    return out;
  }
  const tries = diff === 'medium' ? 40 : 12;
  let best = null;
  let bestN = -1;
  for (let t = 0; t < tries; t++) {
    const p = vals.slice();
    for (let i = p.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    const n = allPairs(p.map((v) => ({ v, gone: false }))).length;
    if (n > bestN) {
      bestN = n;
      best = p;
    }
  }
  return best;
}

// ---- a round ---------------------------------------------------------------

export function newRound(diff, stage, seed) {
  const r = rng(seed);
  return {
    diff,
    stage,
    seed,
    draws: 0,
    cells: startValues(diff, r).map((v) => cell(v, 0)),
    sets: 0, // how many batches were added
    plus: PLUS_SETS,
    shuffles: SHUFFLES,
    score: 0,
    target: targetFor(diff, stage),
    matches: 0,
  };
}

// a fresh random source for this round that survives save and reload
function roundRng(st) {
  st.draws = (st.draws || 0) + 1;
  return rng((st.seed * 7919 + st.draws * 104729) >>> 0);
}

// Make a match. Returns what happened so the screen can show it, or the
// failed check.
export function play(st, a, b) {
  const res = check(st.cells, a, b);
  if (!res.ok) return res;
  st.cells[a].gone = true;
  st.cells[b].gone = true;
  let pts = pointsFor(res);
  st.matches++;
  const rows = clearedRows(st.cells);
  const rowIds = rows.map((rw) => st.cells.slice(rw * COLS, (rw + 1) * COLS).map((c) => c.id));
  pts += rows.length * ROW_POINTS;
  st.cells = removeRows(st.cells, rows);
  let refill = false;
  if (st.cells.length === 0) {
    pts += BOARD_POINTS;
    refill = true;
    const r = roundRng(st);
    st.cells = startValues(st.diff, r).map((v) => cell(v, 0));
    st.sets = 0;
  }
  st.score += pts;
  return { ...res, ok: true, points: pts, matchPoints: pointsFor(res), rows, rowIds, refill, long: isLong(res) };
}

// The plus button: copy every number still on the board, in order, onto the
// end. Returns the new cells.
export function addNumbers(st) {
  if (st.plus <= 0) return null;
  const live = st.cells.filter((c) => !c.gone);
  if (!live.length) return null;
  st.plus--;
  st.sets++;
  const add = live.map((c) => cell(c.v, st.sets));
  st.cells = st.cells.concat(add);
  return add;
}

export function shuffle(st) {
  if (st.shuffles <= 0) return false;
  const live = st.cells.filter((c) => !c.gone);
  if (live.length < 2) return false;
  st.shuffles--;
  const vals = shuffleValues(
    live.map((c) => c.v),
    st.diff,
    roundRng(st)
  );
  // keep each number's batch color with it where values line up
  const pool = new Map();
  for (const c of live) {
    if (!pool.has(c.v)) pool.set(c.v, []);
    pool.get(c.v).push(c);
  }
  st.cells = vals.map((v) => {
    const c = pool.get(v).shift();
    return { id: c.id, v, set: c.set, gone: false };
  });
  return true;
}

export const won = (st) => st.score >= st.target;
export const stuck = (st) => !hasPair(st.cells);
export const outOfMoves = (st) => stuck(st) && (st.plus <= 0 || liveCount(st.cells) === 0) && st.shuffles <= 0;

// "12 more matches to win"
export const matchesLeft = (st) => Math.max(0, Math.ceil((st.target - st.score) / BASE_POINTS));
