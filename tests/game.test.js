// Rules and tap hit-testing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, blocked, tap, arrowAt, step, removeArrows, inProgress } from '../js/game.js';

test('tapping inside any cell of an arrow selects that arrow (two largest boards)', () => {
  // Points inside a cell: centre and near each corner.
  const offs = [[0.5, 0.5], [0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]];
  for (const d of [4, 5]) for (let level = 1; level <= 100; level++) {
    const b = createBoard(d, level);
    for (const a of b.arrows) for (const [x, y] of a.pts) for (const [u, v] of offs)
      assert.equal(arrowAt(b, x + u, y + v), a, `d${d} L${level} arrow ${a.id} at ${x},${y}`);
  }
});

test('tapping an empty cell picks a neighbouring arrow only when close', () => {
  for (let level = 1; level <= 200; level++) {
    const b = createBoard(5, level);
    for (let i = 0; i < b.W * b.H; i++) {
      if (b.own[i] >= 0) continue;
      const x = i % b.W, y = i / b.W | 0;
      const hit = arrowAt(b, x + 0.5, y + 0.5);
      if (hit) assert.ok(hit.pts.some(([u, v]) => Math.hypot(u - x, v - y) < 0.9), 'too far');
    }
  }
  const b = createBoard(0, 1);
  assert.equal(arrowAt(b, -5, -5), null);
  assert.equal(arrowAt(b, b.W + 3, 2), null);
});

test('blocked arrow shakes and stays; free arrow leaves and frees its cells', () => {
  const b = createBoard(2, 5);
  const free = b.arrows.at(-1);
  const stuck = b.arrows.find(a => blocked(b, a));
  assert.ok(stuck, 'level has a blocked arrow');
  assert.equal(tap(b, stuck), 'blocked');
  assert.ok(stuck.bad > 0 && !stuck.moving);
  assert.equal(tap(b, free), 'moving');
  assert.ok(free.pts.every(([x, y]) => b.own[y * b.W + x] !== free.id));
  assert.equal(tap(b, free), null, 'second tap on a leaving arrow is ignored');
});

test('clearing every arrow reports the level as cleared exactly once', () => {
  const b = createBoard(0, 3);
  for (let n = b.arrows.length - 1; n >= 0; n--) tap(b, b.arrows[n]);
  let cleared = 0, busy = true, steps = 0;
  while (busy && steps++ < 10000) { const r = step(b, 0.016); busy = r.busy; cleared += r.cleared; }
  assert.equal(cleared, 1);
  assert.ok(b.done && b.arrows.every(a => a.gone));
  assert.equal(step(b, 0.016).cleared, false);
});

test('restoring cleared arrows frees their cells and keeps the rest playable', () => {
  const b = createBoard(4, 9), n = b.arrows.length;
  const ids = [n - 1, n - 2, n - 3];
  assert.equal(inProgress(b), false);
  removeArrows(b, [...ids, 99999, -1, n - 1]);      // junk and duplicates are ignored
  for (const id of ids) {
    const a = b.arrows[id];
    assert.ok(a.gone && !a.moving);
    assert.ok(a.pts.every(([x, y]) => b.own[y * b.W + x] === -1));
  }
  assert.equal(inProgress(b), true);
  assert.equal(b.done, false);
  for (let i = n - 4; i >= 0; i--) assert.equal(tap(b, b.arrows[i]), 'moving');
});

test('restoring every arrow marks the board done', () => {
  const b = createBoard(0, 4);
  removeArrows(b, b.arrows.map(a => a.id));
  assert.equal(b.done, true);
  assert.equal(inProgress(b), false);
});

test('a negative or huge time step never breaks a sliding arrow', async () => {
  const { slidPoints } = await import('../js/game.js');
  const b = createBoard(5, 1), a = b.arrows.at(-1);
  tap(b, a);
  step(b, -0.03);
  assert.ok(a.t >= 0);
  assert.ok(slidPoints(a).every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
  a.t = -1;
  assert.ok(slidPoints(a).every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
});
