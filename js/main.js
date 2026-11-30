import { createBoard, tap, step } from './game.js';
import { layout, draw } from './render.js';
import { onTap } from './input.js';
import { loadProgress, saveProgress } from './storage.js';

const $ = s => document.querySelector(s);
const cv = $('#c'), ctx = cv.getContext('2d'), win = $('#win');
const progress = loadProgress();
let board, L;

function load() {
  board = createBoard(progress.diff, progress.levels[progress.diff]);
  $('#title').textContent = 'שלב ' + progress.levels[progress.diff];
  win.style.display = 'none';
  document.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', +b.dataset.d === progress.diff));
  saveProgress(progress);
  resize();
}

function resize() {
  L = layout(cv, ctx, board);
  draw(ctx, board, L);
}

// Animation loop runs only while something is moving or shaking.
let running = false, prev = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  const { busy, cleared } = step(board, dt);
  draw(ctx, board, L);
  if (cleared) {
    progress.levels[progress.diff]++;   // saved immediately so closing the app keeps it
    saveProgress(progress);
    win.style.display = 'flex';
  }
  if (busy) requestAnimationFrame(frame); else running = false;
}
function kick() {
  if (running) return;
  running = true;
  prev = performance.now();
  requestAnimationFrame(frame);
}

onTap(cv, () => ({ board, L }), a => { if (tap(board, a)) kick(); });

$('#restart').onclick = load;
// When the level is already finished, its progress was already counted.
const advance = () => { if (!board.done) { progress.levels[progress.diff]++; } load(); };
$('#skip').onclick = advance;
$('#next').onclick = load;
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
