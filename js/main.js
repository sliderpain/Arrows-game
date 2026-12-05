import { createBoard, tap, step, removeArrows, inProgress } from './game.js';
import { layout, draw } from './render.js';
import { onTap } from './input.js';
import { loadProgress, saveProgress } from './storage.js';

const $ = s => document.querySelector(s);
const cv = $('#c'), ctx = cv.getContext('2d'), win = $('#win'), askBox = $('#ask');
const progress = loadProgress();
let board, L;

// Loads the current level of the selected difficulty, restoring cleared arrows
// unless `fresh` (restart, next level).
function load(fresh) {
  const d = progress.diff, level = progress.levels[d], saved = progress.boards[d];
  board = createBoard(d, level);
  if (!fresh && saved && saved.level === level) removeArrows(board, saved.gone);
  else progress.boards[d] = null;
  $('#title').textContent = 'שלב ' + level;
  $('#prev').disabled = level <= 1;
  win.style.display = 'none';
  askBox.style.display = 'none';
  document.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', +b.dataset.d === d));
  saveProgress(progress);
  resize();
  if (board.done) finish();   // the app was closed while the last arrow was leaving
}

// Level cleared: count it at once so closing the app keeps it.
function finish() {
  progress.levels[board.d]++;
  progress.boards[board.d] = null;
  saveProgress(progress);
  win.style.display = 'flex';
}

// Remember each cleared arrow as soon as it starts leaving.
function remember(a) {
  const d = board.d;
  if (!progress.boards[d] || progress.boards[d].level !== board.level) progress.boards[d] = { level: board.level, gone: [] };
  progress.boards[d].gone.push(a.id);
  saveProgress(progress);
}

// Yes/no question in large print; `yes` runs only on כן.
function ask(text, yes) {
  $('#askText').textContent = text;
  askBox.style.display = 'flex';
  $('#yes').onclick = () => { askBox.style.display = 'none'; yes(); };
  $('#no').onclick = () => { askBox.style.display = 'none'; };
}

function resize() {
  L = layout(cv, ctx, board);
  draw(ctx, board, L);
}

// Animation loop runs only while something is moving or shaking.
// Time is measured between frame timestamps only: on Android a frame's timestamp can be
// earlier than performance.now() read in the tap handler, which used to give a negative step.
let running = false, prev = null;
function frame(now) {
  let busy = false;
  try {
    const dt = prev === null ? 0 : Math.min(0.05, Math.max(0, (now - prev) / 1000));
    prev = now;
    const r = step(board, dt);
    busy = r.busy;
    draw(ctx, board, L);
    if (r.cleared) finish();
  } finally {
    // Even if a frame fails, the loop must never be left marked as running.
    if (busy) requestAnimationFrame(frame); else running = false;
  }
}
function kick() {
  if (running) return;
  running = true;
  prev = null;
  requestAnimationFrame(frame);
}

onTap(cv, () => ({ board, L }), a => {
  const r = tap(board, a);
  if (r === 'moving') remember(a);
  if (r) kick();
});

// Restart and skip ask first only when some arrows were already cleared.
const restart = () => load(true);
// When the level is already finished, its progress was already counted.
const skip = () => { if (!board.done) progress.levels[board.d]++; load(true); };
$('#restart').onclick = () => inProgress(board) ? ask('להתחיל את השלב מחדש?', restart) : restart();
$('#skip').onclick = () => inProgress(board) ? ask('לדלג לשלב הבא?', skip) : skip();
// Back one level from the level on screen (also from the win screen, where progress already moved on).
const goBack = () => { progress.levels[board.d] = Math.max(1, board.level - 1); load(true); };
$('#prev').onclick = () => { if (board.level > 1) inProgress(board) ? ask('לחזור לשלב הקודם?', goBack) : goBack(); };
$('#next').onclick = () => load(true);
document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { progress.diff = +b.dataset.d; load(); });

addEventListener('resize', resize);
addEventListener('orientationchange', resize);
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (!document.hidden) resize(); });

window.__game = { get board() { return board; }, get L() { return L; }, progress };
load();

// Offline support (needs https or localhost).
if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
