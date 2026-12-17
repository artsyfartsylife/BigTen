// BIG TEN: screens, taps and animation. Game rules live in rules.js.
import * as R from './rules.js';
import { Sound } from './audio.js';
import { trackFor } from './music.js';
import * as S from './snake.js';

const $ = (id) => document.getElementById(id);
const KEY = 'bigten:v1';
// Two sets of levels: the BIG TEN pairs game, and Deca Snake with its own three.
const SETS = { pairs: R.DIFFS, snake: S.SNAKE_MODES };
const MODES = [...SETS.pairs, ...SETS.snake];
const setOf = (d) => (S.isSnake(d) ? 'snake' : 'pairs');
const NAMES = {
  easy: 'Easy', medium: 'Medium', hard: 'Hard',
  'snake-easy': 'Easy', 'snake-medium': 'Medium', 'snake-hard': 'Hard',
};
const fullName = (d) => (S.isSnake(d) ? 'Deca Snake ' : '') + NAMES[d];
const SUBS = {
  easy: 'Lots of pairs that make 10, close together. Great for kids.',
  medium: 'Pairs spread out more. A little more looking.',
  hard: 'Fewer pairs to start. Use your adds well.',
  'snake-easy': 'Lots of small numbers, so tens are easy to find. Great for kids.',
  'snake-medium': 'A few more big numbers to work around.',
  'snake-hard': 'Big numbers come up as often as small ones. Plan your chains.',
};
const isSnake = () => st && S.isSnake(st.diff);
// the rules for the mode being played
const G = () => (isSnake() ? S : R);
const SNAKE_CHEERS = [
  ['🐍', 'Long snake!'], ['🔥', 'Hot streak!'], ['🧮', 'Math whiz!'], ['🎯', 'Right on 10!'],
  ['🚀', 'Big chain!'], ['✨', 'Beautiful!'], ['💥', 'Boom!'], ['🙌', 'Nice one!'],
];
const UNLOCK_AT = 3; // stages to win before the next level opens
const CHEERS = [
  ['🌟', 'Long reach!'], ['👀', 'Sharp eyes!'], ['🎯', 'Great spot!'], ['🙌', 'Nice stretch!'],
  ['🚀', 'Super find!'], ['😎', 'Smooth move!'], ['✨', 'Well spotted!'], ['🎉', 'Big match!'],
  ['🦉', 'Wise pick!'], ['💫', 'Way to look!'],
];
const PRAISE = [
  'Nicely done.', 'You made that look easy.', 'Smooth matching.', 'Great eyes.', 'That was fun to watch.',
  'Right on target.', 'Another one down.', 'Lovely work.', 'Keep it rolling.', 'Sharp as ever.',
];

// ---------- saved data ----------
function load() {
  let s = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY));
  } catch (e) {}
  s = s || {};
  s.music = s.music !== false;
  s.sound = s.sound !== false;
  s.prog = s.prog || {};
  s.rounds = s.rounds || {};
  // rounds saved before the new number mix and goals start fresh
  if (s.rv !== 3) {
    s.rounds = {};
    s.rv = 3;
  }
  for (const d of MODES) s.prog[d] = s.prog[d] || { stage: 1, done: 0 };
  let maxId = 1;
  for (const d of MODES) {
    let r = s.rounds[d];
    // Deca Snake rounds from before the full board start fresh
    if (r && S.isSnake(d) && r.ver !== S.VER) r = s.rounds[d] = null;
    if (r && Array.isArray(r.cells)) for (const c of r.cells) maxId = Math.max(maxId, c.id + 1);
    else s.rounds[d] = null;
  }
  R.setIdBase(maxId);
  return s;
}
const save = load();
let saveTimer = 0;
function store(now) {
  clearTimeout(saveTimer);
  const put = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch (e) {}
  };
  if (now) put();
  else saveTimer = setTimeout(put, 150);
}
// In each set, Medium opens after Easy and Hard after Medium. Deca Snake
// itself is always open.
const prevOf = (d) => {
  const set = SETS[setOf(d)];
  return set[set.indexOf(d) - 1] || null;
};
const unlocked = (d) => !prevOf(d) || save.prog[prevOf(d)].done >= UNLOCK_AT;
const goalFor = (d, stage) => (S.isSnake(d) ? S.targetFor(stage, S.levelOf(d)) : R.targetFor(d, stage));

// ---------- sound ----------
const sound = new Sound({ base: 'sounds/' });
sound.musicOn = save.music;
sound.soundOn = save.sound;
const unlockAudio = () => sound.unlock();
document.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('touchend', unlockAudio, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sound.pause();
    store(true);
  }
});

// ---------- home ----------
let homeSet = 'pairs';
function buildHome() {
  const cards = $('cards');
  cards.innerHTML = '';
  const snakeHome = homeSet === 'snake';
  $('home').classList.toggle('snakeHome', snakeHome);
  $('homeBack').classList.toggle('hidden', !snakeHome);
  $('logoPairs').classList.toggle('hidden', snakeHome);
  $('logoSnake').classList.toggle('hidden', !snakeHome);
  $('homeTag').textContent = snakeHome
    ? 'Drag through touching numbers that add up to 10'
    : 'Tap two numbers that match or add up to 10';
  $('snakeBtn').classList.toggle('hidden', snakeHome);
  for (const d of SETS[homeSet]) {
    const p = save.prog[d];
    const r = save.rounds[d];
    const open = unlocked(d);
    const el = document.createElement('div');
    el.className = 'dcard ' + d + (open ? '' : ' locked');
    const nums = Array.from({ length: 36 }, (_, i) => '<span>' + (((i * 7 + d.length * 3) % 9) + 1) + '</span>').join('');
    const inRound = open && r && r.stage === p.stage && r.score > 0;
    let info = '';
    if (!open) {
      info = `<p class="won">Win ${UNLOCK_AT} ${NAMES[prevOf(d)]} stages to open</p>`;
    } else if (inRound) {
      info = `<div class="prog"><i style="width:${Math.min(100, (r.score / r.target) * 100)}%"></i></div><p class="won">${r.score} of ${r.target} points</p>`;
    } else {
      info = `<p class="won">${p.done ? p.done + ' stage' + (p.done === 1 ? '' : 's') + ' won' : 'Points goal: ' + goalFor(d, p.stage)}</p>`;
    }
    el.innerHTML = `
      <div class="art"><div class="nums">${nums}</div><h3>${open ? NAMES[d] : '🔒 ' + NAMES[d]}</h3></div>
      <div class="body">
        <p class="sub">${SUBS[d]}</p>
        <div style="width:100%;display:flex;flex-direction:column;align-items:center">
          <p class="stage">Stage ${p.stage}</p>${info}
        </div>
        <button class="go">${!open ? 'Locked' : inRound ? 'Continue' : 'Play'}</button>
      </div>`;
    el.querySelector('.go').addEventListener('click', () => {
      if (!open) {
        toast(`Win ${UNLOCK_AT} ${NAMES[prevOf(d)]} stages to open ${NAMES[d]}`, true);
        return;
      }
      startGame(d);
    });
    cards.appendChild(el);
  }
  $('dots').innerHTML = SETS[homeSet].map(() => '<i></i>').join('');
  updateDots();
}
function updateDots() {
  const cards = $('cards');
  const w = cards.firstElementChild ? cards.firstElementChild.offsetWidth + 16 : 1;
  const k = Math.round(cards.scrollLeft / w);
  [...$('dots').children].forEach((x, i) => x.classList.toggle('on', i === k));
}
$('cards').addEventListener('scroll', updateDots, { passive: true });

function showHome() {
  flush();
  $('game').classList.add('hidden');
  $('home').classList.remove('hidden');
  homeSet = setOf(diff);
  buildHome();
  landOn(Math.max(0, SETS[homeSet].indexOf(diff)));
}
function landOn(k) {
  window.requestAnimationFrame(() => {
    const cards = $('cards');
    const w = cards.firstElementChild.offsetWidth + 16;
    cards.scrollLeft = k * w;
    updateDots();
  });
}

// ---------- game state ----------
let diff = 'easy';
let st = null;
let sel = null; // selected cell id
let hint = []; // hinted ids
let streak = 0;
let lastMatch = 0;
let pendingSync = 0;
let bubbleTimer = 0;
let armed = 0;
let winTimer = 0;
let winOpen = false;
const els = new Map(); // id -> element
let C = 40; // cell size in px

const board = $('board');
const wrap = $('boardWrap');

function switchHome(set) {
  homeSet = set;
  buildHome();
  // land on the furthest level that is open
  const open = SETS[set].filter(unlocked);
  landOn(SETS[set].indexOf(open[open.length - 1]));
}
$('snakeBtn').addEventListener('click', () => switchHome('snake'));
$('homeBack').addEventListener('click', () => switchHome('pairs'));

function startGame(d, fresh) {
  diff = d;
  const p = save.prog[d];
  const r = save.rounds[d];
  const seed = (Math.random() * 4294967295) >>> 0;
  const rules = S.isSnake(d) ? S : R;
  if (!fresh && r && r.stage === p.stage && !rules.won(r) && (!S.isSnake(d) || r.ver === S.VER)) st = r;
  else {
    st = S.isSnake(d) ? S.newRound(p.stage, seed, S.levelOf(d)) : R.newRound(d, p.stage, seed);
    save.rounds[d] = st;
  }
  $('game').classList.toggle('snake', S.isSnake(d));
  $('home').classList.add('hidden');
  $('game').classList.remove('hidden');
  sound.setTrack(trackFor(st.stage + SETS[setOf(d)].indexOf(d)));
  clearBoard();
  layout();
  sync({ fall: st.cells.map((c) => c.id) });
  wrap.scrollTop = 0;
  hud();
  store();
  if (S.isSnake(d) ? !save.seenSnakeHow : !save.seenHow) openHow();
  setTimeout(afterMove, 700);
}

function clearBoard() {
  clearTimeout(pendingSync);
  pendingSync = 0;
  board.innerHTML = '';
  els.clear();
  sel = null;
  hint = [];
  streak = 0;
  endChain(true);
  hideBubble();
  setStuckUI(false);
}

const idx = (id) => st.cells.findIndex((c) => c.id === id);
const posOf = (i) => ({ x: (i % R.COLS) * C, y: Math.floor(i / R.COLS) * C });

function layout() {
  const w = wrap.clientWidth - 6;
  C = Math.max(26, Math.min(60, Math.floor(w / R.COLS)));
  if (isSnake()) C = Math.max(24, Math.min(C, Math.floor((wrap.clientHeight - 30) / S.ROWS)));
  board.style.setProperty('--c', C + 'px');
  document.documentElement.style.setProperty('--c', C + 'px');
  sizeBoard();
}
function sizeBoard() {
  if (isSnake()) {
    board.style.height = S.ROWS * C + 'px';
    return;
  }
  const rows = Math.ceil(st.cells.length / R.COLS);
  const fillRows = Math.ceil((wrap.clientHeight + 2) / C);
  board.style.height = Math.max(rows + 1, fillRows) * C + 'px';
}

function makeEl(c) {
  const el = document.createElement('div');
  el.className = 'cell';
  el.dataset.id = c.id;
  el.innerHTML = '<span class="n">' + c.v + '</span>';
  board.appendChild(el);
  els.set(c.id, el);
  return el;
}

// Bring the screen in line with the state. New cells listed in opts.fall drop
// in from above the visible part of the board.
function sync(opts = {}) {
  clearTimeout(pendingSync);
  pendingSync = 0;
  const live = new Set();
  const fall = new Set(opts.fall || []);
  const startY = (opts.fromY != null ? opts.fromY : wrap.scrollTop) - C * 2;
  const falling = [];
  const snake = isSnake();
  st.cells.forEach((c, i) => {
    if (snake && c.gone) return;
    live.add(c.id);
    let el = els.get(c.id);
    const { x, y } = posOf(i);
    if (!el) {
      el = makeEl(c);
      if (fall.has(c.id)) {
        el.style.transition = 'none';
        el.style.opacity = '0';
        el.style.transform = `translate(${x}px, ${Math.min(startY, y - C)}px)`;
        falling.push([el, x, y]);
      } else el.style.transform = `translate(${x}px, ${y}px)`;
    } else el.style.transform = `translate(${x}px, ${y}px)`;
    el.className = 'cell s' + Math.min(5, c.set) + (c.gone ? ' gone' : '') + (c.id === sel ? ' sel' : '') + (hint.includes(c.id) ? ' hint' : '');
    const n = el.firstChild;
    if (n.textContent !== String(c.v)) n.textContent = c.v;
  });
  for (const [id, el] of els) {
    if (!live.has(id)) {
      els.delete(id);
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 320);
    }
  }
  if (falling.length) {
    board.offsetWidth; // start the drop from the top position
    const per = Math.min(16, 700 / falling.length);
    falling.forEach(([el, x, y], k) => {
      el.style.transition = `transform .5s cubic-bezier(.25,.9,.3,1.12) ${k * per}ms, opacity .25s ${k * per}ms`;
      el.style.opacity = '1';
      el.style.transform = `translate(${x}px, ${y}px)`;
      setTimeout(() => (el.style.transition = ''), 560 + k * per);
    });
  }
  sizeBoard();
}
function flush() {
  if (pendingSync) sync();
}

// ---------- heads-up ----------
function hud() {
  const pct = Math.min(1, st.score / st.target);
  $('fill').style.width = pct * 100 + '%';
  $('scoreText').textContent = `${st.score} / ${st.target}`;
  const left = G().matchesLeft(st);
  const noun = isSnake() ? 'tens' : 'matches';
  const close = left <= 5 || pct >= 0.8;
  $('goal').classList.toggle('close', close && left > 0);
  $('goalText').textContent =
    left <= 0
      ? 'Goal reached!'
      : left === 1
        ? `Just 1 more ${isSnake() ? 'ten' : 'match'} to win!`
        : close
          ? `Only ${left} more ${noun} to win!`
          : `${left} more ${noun} to win`;
  $('diffName').textContent = fullName(st.diff);
  $('stageName').textContent = 'Stage ' + st.stage;
  if (isSnake()) {
    const ready = S.reached(st);
    $('finishBtn').classList.toggle('ready', ready);
    if (ready) $('goalText').textContent = 'Goal reached! Clear the board for the grand prize';
  }
  $('plusBadge').textContent = st.plus;
  $('plusBtn').classList.toggle('empty', st.plus <= 0);
  $('shuffleBadge').textContent = st.shuffles;
  $('shuffleBtn').classList.toggle('empty', st.shuffles <= 0);
}

function toast(text, home) {
  const t = $('toast');
  const host = home ? $('home') : $('game');
  if (t.parentElement !== host) host.appendChild(t);
  t.classList.add('hidden');
  t.textContent = text;
  t.offsetWidth;
  t.classList.remove('hidden');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.add('hidden'), 2300);
}

function showBubble(text, over) {
  const b = $('bubble');
  b.textContent = text;
  const bar = b.parentElement.getBoundingClientRect();
  const btn = $(over).getBoundingClientRect();
  b.classList.remove('hidden');
  const bw = b.offsetWidth;
  let left = btn.left + btn.width / 2 - bar.left;
  const half = bw / 2;
  const cx = Math.max(half + 8, Math.min(bar.width - half - 8, left));
  b.style.left = cx + 'px';
  b.style.setProperty('--arrow', `${half + (left - cx)}px`);
}
function hideBubble() {
  clearTimeout(bubbleTimer);
  $('bubble').classList.add('hidden');
}

function setStuckUI(on) {
  $('plusBtn').classList.toggle('pulse', on && st && st.plus > 0);
  $('shuffleBtn').classList.toggle('pulse', on && st && st.plus <= 0 && st.shuffles > 0);
}

// After every move: won? stuck?
function afterMove() {
  if (!st || winOpen) return;
  if (isSnake()) return snakeAfterMove();
  if (G().won(st)) {
    clearTimeout(winTimer);
    winTimer = setTimeout(winStage, 650);
    return;
  }
  hideBubble();
  if (!G().stuck(st)) {
    setStuckUI(false);
    return;
  }
  if (st.plus > 0 || st.shuffles > 0) {
    setStuckUI(true);
    const plus = st.plus > 0;
    const text = plus
      ? st.shuffles > 0
        ? `No more ${isSnake() ? 'tens' : 'matches'}. Tap the plus to add more numbers, or shuffle the board.`
        : `No more ${isSnake() ? 'tens' : 'matches'}. Tap the plus to add more numbers.`
      : `No more ${isSnake() ? 'tens' : 'matches'}. Shuffle the board to mix the numbers.`;
    bubbleTimer = setTimeout(() => showBubble(text, plus ? 'plusBtn' : 'shuffleBtn'), 2200);
  } else {
    setStuckUI(false);
    setTimeout(() => {
      $('stuckLine').textContent = `You got ${st.score} of ${st.target} points this time.`;
      $('stuckCard').classList.remove('hidden');
    }, 700);
  }
}

function snakeAfterMove() {
  if (S.won(st)) {
    clearTimeout(winTimer);
    winTimer = setTimeout(winStage, st.cleared ? 1800 : 650);
    return;
  }
  hideBubble();
  if (!S.stuck(st)) {
    setStuckUI(false);
    return;
  }
  if (st.shuffles > 0) {
    setStuckUI(true);
    const text = S.reached(st)
      ? 'No more tens. Shuffle to close the gaps and keep going, or tap Finish.'
      : 'No more tens. Shuffle to close the gaps and mix the numbers.';
    bubbleTimer = setTimeout(() => showBubble(text, 'shuffleBtn'), 1200);
    return;
  }
  setStuckUI(false);
  if (S.finish(st)) {
    clearTimeout(winTimer);
    winTimer = setTimeout(winStage, 900);
    return;
  }
  setTimeout(() => {
    $('stuckLine').textContent = `You got ${st.score} of ${st.target} points this time.`;
    $('stuckCard').classList.remove('hidden');
  }, 700);
}

$('finishBtn').addEventListener('click', () => {
  if (!st || winOpen || !isSnake()) return;
  flush();
  hideBubble();
  if (!S.finish(st)) {
    toast(`Reach ${st.target} points to finish. ${S.matchesLeft(st)} more tens to go.`);
    return;
  }
  winStage();
});

// ---------- taps on the board ----------
let down = null;
wrap.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.cell');
  if (!el) return;
  if (isSnake()) return chainDown(e, el);
  down = { id: +el.dataset.id, x: e.clientX, y: e.clientY, el };
  el.classList.add('press');
});
const endPress = () => {
  if (down) down.el.classList.remove('press');
};
wrap.addEventListener('pointercancel', () => {
  if (chain) endChain(true);
  endPress();
  down = null;
});
wrap.addEventListener('pointerup', (e) => {
  if (chain) return chainUp();
  if (!down) return;
  endPress();
  const d = down;
  down = null;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return;
  tapCell(d.id);
});
wrap.addEventListener('scroll', () => {
  if (down && Math.abs(wrap.scrollTop) >= 0) {
    endPress();
  }
}, { passive: true });

// ---------- Deca Snake: drag a chain ----------
let chain = null; // { idx: [board spots], ids: [cell ids], pid }
let chainLine = null;
let scrollTick = 0;
function spotAt(x, y) {
  const b = board.getBoundingClientRect();
  const lx = x - b.left - 2;
  const ly = y - b.top;
  const col = Math.floor(lx / C);
  const row = Math.floor(ly / C);
  if (col < 0 || col >= R.COLS || row < 0) return -1;
  // only count the middle of a cell, so cutting a corner doesn't grab a neighbour
  const dx = lx - (col + 0.5) * C;
  const dy = ly - (row + 0.5) * C;
  if (Math.hypot(dx, dy) > C * 0.47) return -1;
  const i = row * R.COLS + col;
  return i < st.cells.length && !st.cells[i].gone ? i : -1;
}
function chainDown(e, el) {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  disarm();
  clearHint();
  const i = idx(+el.dataset.id);
  if (i < 0) return;
  e.preventDefault();
  chain = { idx: [i], pid: e.pointerId, x: e.clientX, y: e.clientY };
  try {
    wrap.setPointerCapture(e.pointerId);
  } catch (err) {}
  sound.tap();
  drawChain();
}
function chainMove(e) {
  if (!chain || e.pointerId !== chain.pid) return;
  e.preventDefault();
  // a quick swipe can jump past cells between two moves, so walk the line
  // between them in small steps and pick up every cell on the way
  const x0 = chain.x, y0 = chain.y;
  const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - x0, e.clientY - y0) / (C * 0.2)));
  for (let k = 1; k <= steps; k++) stepTo(x0 + ((e.clientX - x0) * k) / steps, y0 + ((e.clientY - y0) * k) / steps);
  chain.x = e.clientX;
  chain.y = e.clientY;
  edgeScroll();
}
function stepTo(x, y) {
  const i = spotAt(x, y);
  if (i < 0) return;
  const path = chain.idx;
  const last = path[path.length - 1];
  if (i === last) return;
  // back up along the chain
  const at = path.indexOf(i);
  if (at >= 0) {
    if (at === path.length - 2) {
      path.pop();
      sound.tap();
      drawChain();
    }
    return;
  }
  if (!S.touching(last, i)) return;
  path.push(i);
  const sum = S.sumOf(st.cells, path);
  if (sum > 10 && S.sumOf(st.cells, path.slice(0, -1)) <= 10) sound.miss();
  else sound.tap();
  drawChain();
}
// keep the board moving when the finger is near the top or bottom
function edgeScroll() {
  if (scrollTick) return;
  const tick = () => {
    scrollTick = 0;
    if (!chain) return;
    const r = wrap.getBoundingClientRect();
    const zone = C * 0.9;
    let dy = 0;
    if (chain.y < r.top + zone) dy = -Math.ceil((r.top + zone - chain.y) / 6);
    else if (chain.y > r.bottom - zone) dy = Math.ceil((chain.y - (r.bottom - zone)) / 6);
    if (!dy) return;
    const before = wrap.scrollTop;
    wrap.scrollTop += dy;
    if (wrap.scrollTop !== before) stepTo(chain.x, chain.y);
    scrollTick = requestAnimationFrame(tick);
  };
  scrollTick = requestAnimationFrame(tick);
}
function drawChain() {
  for (const el of board.querySelectorAll('.cell.link')) el.classList.remove('link', 'over', 'ten');
  if (!chain) {
    if (chainLine) chainLine.remove();
    chainLine = null;
    $('sumChip').classList.add('hidden');
    return;
  }
  const sum = S.sumOf(st.cells, chain.idx);
  const state = sum > 10 ? 'over' : sum === 10 && chain.idx.length > 1 ? 'ten' : '';
  for (const i of chain.idx) {
    const el = els.get(st.cells[i].id);
    if (el) el.classList.add('link');
    if (el && state) el.classList.add(state);
  }
  if (!chainLine) {
    chainLine = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chainLine.setAttribute('class', 'chainLine');
    chainLine.innerHTML = '<polyline/>';
    board.appendChild(chainLine);
  }
  chainLine.setAttribute('class', 'chainLine ' + state);
  chainLine.style.height = board.style.height;
  chainLine.firstChild.setAttribute('points', chain.idx.map((i) => { const c = center(i); return c.x + ',' + c.y; }).join(' '));
  const chip = $('sumChip');
  const parts = chain.idx.map((i) => st.cells[i].v);
  chip.textContent = parts.length > 1 ? parts.join(' + ') + ' = ' + sum : String(sum);
  chip.className = 'sumChip ' + state;
}
function endChain(quiet) {
  if (scrollTick) cancelAnimationFrame(scrollTick);
  scrollTick = 0;
  if (!chain) return;
  if (!quiet) {
    const sum = S.sumOf(st.cells, chain.idx);
    if (sum > 10 || chain.idx.length > 1) {
      for (const i of chain.idx) {
        const el = els.get(st.cells[i].id);
        if (!el) continue;
        if (sum > 10) el.classList.add('bad');
        el.classList.add('shake');
        setTimeout(() => el.classList.remove('bad', 'shake'), 480);
      }
      if (sum > 10) streak = 0;
    }
  }
  chain = null;
  drawChain();
}
function chainUp() {
  const path = chain.idx.slice();
  const res = S.checkChain(st.cells, path);
  if (!res.ok) {
    if (res.reason === 'short') return endChain(true);
    if (res.reason === 'under') toast(`That's ${res.sum}. Keep going until it makes 10.`);
    if (res.reason === 'over') toast(`That's ${res.sum}, over 10. Slide back to drop numbers.`);
    return endChain(false);
  }
  chain = null;
  drawChain();
  snakeClear(path);
}
function snakeClear(path) {
  const centers = path.map((i) => center(i));
  const end = centers[centers.length - 1];
  const res = S.play(st, path);
  const now = performance.now();
  streak = now - lastMatch < 3500 ? streak + 1 : 0;
  lastMatch = now;
  // light up, then burst
  res.ids.forEach((id, k) => {
    const el = els.get(id);
    if (!el) return;
    el.classList.add('ten', 'link');
    setTimeout(() => {
      el.classList.add('boom');
      burst(centers[k]);
    }, 60 * k + 120);
  });
  floatPts('+' + res.matchPoints, end.x, end.y - C * 0.4);
  if (res.grand) setTimeout(grandPrize, 60 * path.length + 300);
  else if (res.long) {
    const [ic, tx] = SNAKE_CHEERS[Math.floor(Math.random() * SNAKE_CHEERS.length)];
    cheer(ic, tx);
  }
  sound.match(streak, res.long);
  const wait = 60 * path.length + 420;
  pendingSync = setTimeout(() => {
    pendingSync = 0;
    if (res.refill) refillSync();
    else sync();
  }, wait);
  hud();
  store();
  setTimeout(afterMove, wait + 50);
}
function grandPrize() {
  const b = document.createElement('div');
  b.className = 'grandBanner';
  b.innerHTML = '<b>Board cleared!</b><span>Grand prize +' + S.GRAND_PRIZE + '</span>';
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1700);
  sound.fanfare();
  confetti();
}
function burst(c) {
  const colors = ['#2f7fe0', '#5ccf9a', '#f3a712', '#7b55d4', '#e5484d'];
  for (let k = 0; k < 7; k++) {
    const d = document.createElement('i');
    d.className = 'spark';
    d.style.left = c.x + 'px';
    d.style.top = c.y + 'px';
    d.style.background = colors[k % colors.length];
    board.appendChild(d);
    const a = (Math.PI * 2 * k) / 7 + Math.random() * 0.6;
    const r = C * (0.6 + Math.random() * 0.5);
    const an = d.animate(
      [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) scale(.3)`, opacity: 0 }],
      { duration: 480, easing: 'cubic-bezier(.2,.7,.3,1)' }
    );
    an.onfinish = () => d.remove();
  }
}
wrap.addEventListener('pointermove', chainMove, { passive: false });
wrap.addEventListener('touchmove', (e) => {
  if (chain) e.preventDefault();
}, { passive: false });

function clearHint() {
  for (const id of hint) {
    const el = els.get(id);
    if (el) el.classList.remove('hint');
  }
  hint = [];
}
function disarm() {
  if (armed) {
    clearTimeout(armed);
    armed = 0;
    $('shuffleBtn').classList.remove('armed');
  }
}

function tapCell(id) {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  disarm();
  const i = idx(id);
  if (i < 0 || st.cells[i].gone) return;
  if (sel === null) {
    clearHint();
    sel = id;
    els.get(id).classList.add('sel');
    sound.tap();
    return;
  }
  if (sel === id) {
    els.get(id).classList.remove('sel');
    sel = null;
    return;
  }
  const a = idx(sel);
  const first = sel;
  sel = null;
  const elA = els.get(first);
  if (elA) elA.classList.remove('sel');
  if (a < 0) {
    sel = id;
    els.get(id).classList.add('sel');
    return;
  }
  const res = R.check(st.cells, a, i);
  if (!res.ok) return miss(first, id, res.path);
  clearHint();
  match(a, i);
}

function miss(idA, idB, path) {
  sound.miss();
  streak = 0;
  for (const id of [idA, idB]) {
    const el = els.get(id);
    if (!el) continue;
    el.classList.add('bad', 'shake');
    setTimeout(() => el.classList.remove('bad', 'shake'), 520);
  }
  for (const k of path) {
    const c = st.cells[k];
    const el = c && els.get(c.id);
    if (!el) continue;
    el.classList.remove('shake');
    el.offsetWidth;
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 460);
  }
}

function center(i) {
  const p = posOf(i);
  return { x: p.x + C / 2, y: p.y + C / 2 };
}

function match(a, b) {
  const A = center(a);
  const Bc = center(b);
  const idA = st.cells[a].id;
  const idB = st.cells[b].id;
  const before = st.cells.slice();
  const res = R.play(st, a, b);
  const now = performance.now();
  streak = now - lastMatch < 3500 ? streak + 1 : 0;
  lastMatch = now;
  for (const id of [idA, idB]) {
    const el = els.get(id);
    if (!el) continue;
    el.classList.remove('sel', 'hint');
    el.classList.add('gone', 'pop');
    setTimeout(() => el.classList.remove('pop'), 400);
  }
  // show the reach
  if (res.kind !== 'wrap') {
    const dx = Bc.x - A.x;
    const dy = Bc.y - A.y;
    const len = Math.hypot(dx, dy);
    const ln = document.createElement('div');
    ln.className = 'mline';
    const h = C * 0.46;
    ln.style.width = len + h + 'px';
    ln.style.left = A.x - h / 2 + 'px';
    ln.style.top = A.y - h / 2 + 'px';
    ln.style.transformOrigin = `${h / 2}px 50%`;
    ln.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    board.appendChild(ln);
    setTimeout(() => ln.remove(), 650);
  } else {
    for (const k of res.path.concat([a, b])) {
      const el = els.get(before[k].id);
      if (!el) continue;
      el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 450);
    }
  }
  floatPts('+' + res.matchPoints, Bc.x, Bc.y - C * 0.4);
  if (res.long) {
    const [ic, tx] = CHEERS[Math.floor(Math.random() * CHEERS.length)];
    cheer(ic, tx);
  }
  sound.match(streak, res.long);

  if (res.rows.length) {
    res.rows.forEach((rw, k) => {
      const sw = document.createElement('div');
      sw.className = 'sweep';
      sw.style.top = rw * C + 'px';
      board.appendChild(sw);
      setTimeout(() => sw.remove(), 480);
      setTimeout(() => floatPts('+' + R.ROW_POINTS, C * 4.5, rw * C + C * 0.2, true), 120 + k * 60);
    });
    setTimeout(() => sound.row(), 120);
    pendingSync = setTimeout(() => {
      pendingSync = 0;
      if (res.refill) refillSync();
      else sync();
    }, 400);
  } else if (res.refill) refillSync();
  else sync();
  hud();
  store();
  afterMove();
}

function refillSync() {
  toast('Board cleared! +' + R.BOARD_POINTS);
  wrap.scrollTo({ top: 0, behavior: 'smooth' });
  sync({ fall: st.cells.map((c) => c.id), fromY: 0 });
}

function floatPts(text, x, y, row) {
  const p = document.createElement('div');
  p.className = 'pts' + (row ? ' row' : '');
  p.textContent = text;
  p.style.left = x + 'px';
  p.style.top = y + 'px';
  board.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

function cheer(icon, text) {
  const c = $('cheer');
  c.querySelector('.ci').textContent = icon;
  c.querySelector('.ct').textContent = text;
  c.classList.add('hidden');
  c.offsetWidth;
  c.classList.remove('hidden');
  clearTimeout(c._h);
  c._h = setTimeout(() => c.classList.add('hidden'), 1350);
}

// ---------- buttons ----------
$('plusBtn').addEventListener('click', () => {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  disarm();
  clearSel();
  if (st.plus <= 0) {
    toast(st.shuffles > 0 ? 'No adds left this stage. Try a shuffle.' : 'No adds left this stage.');
    return;
  }
  const firstNew = st.cells.length;
  const add = G().addNumbers(st);
  if (!add) return;
  clearHint();
  // scroll so the new numbers come into view, then drop them in
  const firstRowY = Math.floor(firstNew / R.COLS) * C;
  const maxTop = Math.max(0, Math.ceil(st.cells.length / R.COLS) * C + C - wrap.clientHeight);
  let top = wrap.scrollTop;
  if (firstRowY + C * 2 > top + wrap.clientHeight) top = Math.min(maxTop, Math.max(0, firstRowY - wrap.clientHeight * 0.35));
  sizeBoard();
  sync({ fall: add.map((c) => c.id), fromY: top });
  if (top !== wrap.scrollTop) wrap.scrollTo({ top, behavior: 'smooth' });
  sound.add();
  hud();
  store();
  setTimeout(afterMove, 400);
});

$('shuffleBtn').addEventListener('click', () => {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  clearSel();
  if (st.shuffles <= 0) {
    toast(st.plus > 0 ? 'No shuffles left this stage. Try the plus.' : 'No shuffles left this stage.');
    return;
  }
  if (!G().stuck(st) && !armed) {
    $('shuffleBtn').classList.add('armed');
    showBubble(`Tap Shuffle again to ${isSnake() ? 'close the gaps and mix the numbers' : 'mix up the numbers'}. ${st.shuffles} left this stage.`, 'shuffleBtn');
    armed = setTimeout(() => {
      armed = 0;
      $('shuffleBtn').classList.remove('armed');
      hideBubble();
    }, 3500);
    return;
  }
  disarm();
  hideBubble();
  doShuffle();
});

function doShuffle() {
  clearHint();
  for (const [id, el] of els) {
    const c = st.cells.find((x) => x.id === id);
    if (c && !c.gone) el.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(.5) rotate(-20deg)', opacity: 0.4 }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-in-out' });
  }
  G().shuffle(st);
  sound.shuffle();
  setTimeout(() => {
    sync();
    wrap.scrollTo({ top: 0, behavior: 'smooth' });
  }, 160);
  hud();
  store();
  setTimeout(afterMove, 500);
}

$('hintBtn').addEventListener('click', () => {
  if (!st || winOpen) return;
  flush();
  hideBubble();
  disarm();
  clearSel();
  clearHint();
  const p = isSnake() ? S.hintChain(st.cells) : R.hintPair(st.cells);
  if (!p) {
    afterMove();
    clearTimeout(bubbleTimer);
    const plus = st.plus > 0;
    if (plus || st.shuffles > 0)
      showBubble(plus ? 'No matches left. Tap the plus to add more numbers.' : isSnake() ? 'No tens left. Shuffle to close the gaps.' : 'No matches left. Shuffle the board.', plus ? 'plusBtn' : 'shuffleBtn');
    return;
  }
  hint = p.map((k) => st.cells[k].id);
  for (const id of hint) els.get(id).classList.add('hint');
  sound.hint();
  // make sure both are on screen
  const ys = p.map((k) => Math.floor(k / R.COLS) * C);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys) + C;
  if (lo < wrap.scrollTop || hi > wrap.scrollTop + wrap.clientHeight - 20) {
    wrap.scrollTo({ top: Math.max(0, lo - C * 1.5), behavior: 'smooth' });
  }
});

function clearSel() {
  if (sel !== null) {
    const el = els.get(sel);
    if (el) el.classList.remove('sel');
    sel = null;
  }
}

$('back').addEventListener('click', () => {
  store(true);
  showHome();
});

// ---------- winning a stage ----------
function winStage() {
  if (!st || !G().won(st) || winOpen) return;
  winOpen = true;
  flush();
  hideBubble();
  setStuckUI(false);
  const d = st.diff;
  const p = save.prog[d];
  const wasOpen = new Set(MODES.filter(unlocked));
  p.done = Math.max(p.done, st.stage);
  p.stage = st.stage + 1;
  save.rounds[d] = null;
  let unlock = '';
  const opened = MODES.find((m) => !wasOpen.has(m) && unlocked(m));
  if (opened) unlock = `${fullName(opened)} is now open!`;
  store(true);
  $('winTitle').textContent = `Stage ${st.stage} done!`;
  $('winLine').textContent = st.cleared
    ? `Whole board cleared! Grand prize included: ${st.score} points.`
    : `${PRAISE[Math.floor(Math.random() * PRAISE.length)]} ${st.score} points.`;
  $('winUnlock').textContent = unlock;
  $('winUnlock').classList.toggle('hidden', !unlock);
  $('winCard').classList.remove('hidden');
  sound.fanfare();
  confetti();
  clearTimeout(winTimer);
  winTimer = setTimeout(nextStage, unlock ? 3200 : 2200);
}
function nextStage() {
  if (!winOpen) return;
  clearTimeout(winTimer);
  winOpen = false;
  $('winCard').classList.add('hidden');
  startGame(diff, true);
}
$('winCard').addEventListener('click', nextStage);

function confetti() {
  const colors = ['#2f7fe0', '#12948f', '#f3a712', '#e5484d', '#7b55d4', '#5ccf9a'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    document.body.appendChild(c);
    const dx = (Math.random() - 0.5) * 160;
    const rot = (Math.random() - 0.5) * 900;
    const a = c.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px, ${window.innerHeight + 40}px) rotate(${rot}deg)`, opacity: 0.8 },
      ],
      { duration: 1600 + Math.random() * 1200, delay: Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }
    );
    a.onfinish = () => c.remove();
  }
}

// ---------- out of moves ----------
$('again').addEventListener('click', () => {
  $('stuckCard').classList.add('hidden');
  startGame(diff, true);
});
$('toLevels').addEventListener('click', () => {
  $('stuckCard').classList.add('hidden');
  save.rounds[diff] = null;
  store(true);
  showHome();
});

// ---------- settings and how to ----------
function openMenu() {
  $('musicSw').checked = save.music;
  $('soundSw').checked = save.sound;
  $('menu').classList.remove('hidden');
}
$('homeMenu').addEventListener('click', openMenu);
$('gameMenu').addEventListener('click', openMenu);
$('menuClose').addEventListener('click', () => $('menu').classList.add('hidden'));
$('menu').addEventListener('click', (e) => {
  if (e.target.id === 'menu') $('menu').classList.add('hidden');
});
const applySound = () => {
  save.music = $('musicSw').checked;
  save.sound = $('soundSw').checked;
  sound.set(save.music, save.sound);
  store();
};
$('musicSw').addEventListener('change', applySound);
$('soundSw').addEventListener('change', applySound);
function openHow() {
  const snake = isSnake() && !$('game').classList.contains('hidden');
  $('howPairs').classList.toggle('hidden', snake);
  $('howSnake').classList.toggle('hidden', !snake);
  $('how').classList.remove('hidden');
}
$('howBtn').addEventListener('click', () => {
  $('menu').classList.add('hidden');
  openHow();
});
const closeHow = () => {
  $('how').classList.add('hidden');
  if ($('howSnake').classList.contains('hidden')) save.seenHow = true;
  else save.seenSnakeHow = true;
  store();
};
$('howClose').addEventListener('click', closeHow);
$('how').addEventListener('click', (e) => {
  if (e.target.id === 'how') closeHow();
});

// ---------- fit the screen ----------
let fitT = 0;
function refit() {
  if (!st || $('game').classList.contains('hidden')) return;
  board.classList.add('still');
  for (const el of els.values()) el.style.transition = 'none';
  layout();
  sync();
  window.requestAnimationFrame(() => {
    for (const el of els.values()) el.style.transition = '';
  });
}
const onResize = () => {
  clearTimeout(fitT);
  fitT = setTimeout(refit, 120);
};
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(refit, 300));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

// ---------- start ----------
buildHome();
if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// test hook
window.__bigten = { get st() { return st; }, get winOpen() { return winOpen; }, R, S, tapCell, startGame, sync, els, snakeClear, save, hud, nextStage };
