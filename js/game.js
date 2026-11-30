// Board state and rules. Pure: no DOM.
import { generate, DIRS } from './generator.js';

export const SHAKE_TIME = 0.35;

export function createBoard(d, level) {
  const { W, H, arrows } = generate(d, level);
  const own = new Int16Array(W * H).fill(-1);
  const list = arrows.map((a, id) => {
    a.pts.forEach(([x, y]) => { own[y * W + x] = id; });
    return { ...a, id, gone: false, moving: false, t: 0, bad: 0 };
  });
  return { W, H, d, level, arrows: list, own, done: false };
}

const head = a => a.pts[a.pts.length - 1];

// True if any arrow still on the board lies on the straight line from a's head to the edge.
// Arrows already sliding out are not obstacles (same as the prototype).
export function blocked(board, a) {
  const { W, H, own } = board, [dx, dy] = DIRS[a.dir];
  let [x, y] = head(a);
  for (;;) {
    x += dx; y += dy;
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const o = own[y * W + x];
    if (o >= 0 && o !== a.id) return true;
  }
}

// Arrow at board position (x, y), in cell units where cell (0,0) spans [0,1)×[0,1).
// The cell under the finger wins; otherwise the nearest cell centre within `reach` cells.
export function arrowAt(board, x, y, reach = 0.9) {
  const { W, H, own, arrows } = board;
  const cx = Math.floor(x), cy = Math.floor(y);
  if (cx >= 0 && cy >= 0 && cx < W && cy < H && own[cy * W + cx] >= 0) return arrows[own[cy * W + cx]];
  let best = null, dist = reach;
  for (let v = cy - 1; v <= cy + 1; v++) for (let u = cx - 1; u <= cx + 1; u++) {
    if (u < 0 || v < 0 || u >= W || v >= H || own[v * W + u] < 0) continue;
    const q = Math.hypot(u + 0.5 - x, v + 0.5 - y);
    if (q < dist) { dist = q; best = arrows[own[v * W + u]]; }
  }
  return best;
}

// Player taps an arrow: it either leaves or shakes. Returns 'moving' or 'blocked'.
export function tap(board, a) {
  if (a.gone || a.moving) return null;
  if (blocked(board, a)) { a.bad = SHAKE_TIME; return 'blocked'; }
  release(board, a);
  return 'moving';
}

// Restore a saved board: these arrows were already cleared.
export function removeArrows(board, ids) {
  for (const id of ids) {
    const a = board.arrows[id];
    if (!a || a.gone) continue;
    release(board, a);
    a.moving = false;
    a.gone = true;
  }
  if (board.arrows.every(a => a.gone)) board.done = true;
}

// True once the player has cleared at least one arrow on an unfinished board.
export const inProgress = board => !board.done && board.arrows.some(a => a.gone || a.moving);

function release(board, a) {
  a.moving = true;
  a.pts.forEach(([x, y]) => { board.own[y * board.W + x] = -1; });
}

// Advance animations by dt seconds. Returns {busy, cleared}: busy = something still animating,
// cleared = the last arrow left during this step.
export function step(board, dt) {
  let busy = false, cleared = false;
  for (const a of board.arrows) {
    if (a.gone) continue;
    if (a.moving) {
      a.t = Math.max(0, a.t + Math.max(0, dt) * (22 + a.t * 3));
      if (a.t > board.W + board.H + a.pts.length) {
        a.gone = true;
        if (!board.done && board.arrows.every(b => b.gone)) { board.done = true; cleared = true; }
        continue;
      }
      busy = true;
    }
    if (a.bad > 0) { a.bad = Math.max(0, a.bad - dt); busy = true; }
  }
  return { busy, cleared };
}

// Points of the arrow after it has slid a.t cells along its own path and then straight ahead.
export function slidPoints(a) {
  const n = a.pts.length, [hx, hy] = a.pts[n - 1], [dx, dy] = DIRS[a.dir];
  const at = s => {
    s = Math.max(0, s);
    if (s >= n - 1) return [hx + dx * (s - n + 1), hy + dy * (s - n + 1)];
    const i = Math.floor(s), f = s - i, p = a.pts[i], q = a.pts[i + 1];
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  };
  const o = [at(a.t)];
  for (let i = Math.floor(a.t) + 1; i < n - 1 + a.t; i++) o.push(at(i));
  o.push(at(n - 1 + a.t));
  return o;
}
