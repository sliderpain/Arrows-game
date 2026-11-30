// Converts a pointer event on the canvas into the arrow under it.
import { arrowAt } from './game.js';

export function onTap(canvas, getState, handler) {
  canvas.addEventListener('pointerdown', e => {
    const { board, L } = getState();
    if (!board || board.done) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left - L.ox) / L.cell, y = (e.clientY - r.top - L.oy) / L.cell;
    const a = arrowAt(board, x, y);
    if (a && !a.gone && !a.moving) handler(a);
  });
}
