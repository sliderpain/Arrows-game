// Canvas drawing.
import { DIRS } from './generator.js';
import { slidPoints } from './game.js';

// Size the canvas backing store to its CSS box and fit the board inside it.
export function layout(canvas, ctx, board) {
  const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(r.width * k);
  canvas.height = Math.round(r.height * k);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const cell = Math.min(r.width / board.W, r.height / board.H);
  return { cell, ox: (r.width - cell * board.W) / 2, oy: (r.height - cell * board.H) / 2, w: r.width, h: r.height };
}

export function draw(ctx, board, L) {
  const { cell, ox, oy } = L;
  ctx.clearRect(0, 0, L.w, L.h);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = cell * 0.28;
  const s = cell * 0.4;
  for (const a of board.arrows) {
    if (a.gone) continue;
    const [dx, dy] = DIRS[a.dir];
    let sh = 0;
    if (a.bad > 0) sh = Math.sin(a.bad * 50) * cell * 0.12;
    const pts = slidPoints(a).map(([x, y]) => [ox + (x + 0.5) * cell + dx * sh, oy + (y + 0.5) * cell + dy * sh]);
    const col = a.bad > 0 ? '#ff2b2b' : a.color, [hx, hy] = pts[pts.length - 1];
    ctx.strokeStyle = ctx.fillStyle = col;
    ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx + dx * s, hy + dy * s);
    ctx.lineTo(hx - dx * s * 0.4 - dy * s * 0.8, hy - dy * s * 0.4 + dx * s * 0.8);
    ctx.lineTo(hx - dx * s * 0.4 + dy * s * 0.8, hy - dy * s * 0.4 - dx * s * 0.8);
    ctx.fill();
  }
}
