// Level generator checks: 500 levels per difficulty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, SIZES, DIRS } from '../js/generator.js';
import { createBoard, blocked, tap, rngFor } from './helpers.js';

const LEVELS = +process.env.LEVELS || 500;
const NAMES = ['easy', 'medium', 'hard', 'very hard', 'top', 'hardest'];

for (let d = 0; d < SIZES.length; d++) {
  test(`${NAMES[d]} (${SIZES[d][0]}x${SIZES[d][1]}): ${LEVELS} levels are valid and solvable`, () => {
    const maxLens = [];
    let filled = 0;
    for (let level = 1; level <= LEVELS; level++) {
      const where = `difficulty ${d} level ${level}`;
      const g = generate(d, level);
      const { W, H } = g;
      assert.equal(W, SIZES[d][0]); assert.equal(H, SIZES[d][1]);
      assert.ok(g.arrows.length > 0, where);

      // Shape and overlap checks.
      const owner = new Map();
      g.arrows.forEach((a, n) => {
        assert.ok(a.pts.length >= 2, `${where}: arrow ${n} shorter than 2`);
        assert.ok(a.dir >= 0 && a.dir < 4, where);
        a.pts.forEach(([x, y], i) => {
          assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < W && y < H, `${where}: arrow ${n} out of board`);
          const k = y * W + x;
          assert.ok(!owner.has(k), `${where}: cell ${x},${y} used by arrows ${owner.get(k)} and ${n}`);
          owner.set(k, n);
          if (i) {
            const [px, py] = a.pts[i - 1];
            assert.equal(Math.abs(px - x) + Math.abs(py - y), 1, `${where}: arrow ${n} not continuous`);
          }
        });
        // The head points away from the body.
        const [hx, hy] = a.pts[a.pts.length - 1], [nx, ny] = a.pts[a.pts.length - 2];
        assert.deepEqual([hx - nx, hy - ny], DIRS[a.dir], `${where}: arrow ${n} head not aligned with its direction`);
        // Its own body is never on its exit line.
        const body = new Set(a.pts.map(([x, y]) => y * W + x));
        for (let x = hx + DIRS[a.dir][0], y = hy + DIRS[a.dir][1]; x >= 0 && y >= 0 && x < W && y < H; x += DIRS[a.dir][0], y += DIRS[a.dir][1])
          assert.ok(!body.has(y * W + x), `${where}: arrow ${n} blocks itself`);
      });
      filled += owner.size / (W * H);
      maxLens.push(Math.max(...g.arrows.map(a => a.pts.length)));

      // Solvable by removing arrows in reverse placement order, using the game's own rule.
      const b = createBoard(d, level);
      for (let n = b.arrows.length - 1; n >= 0; n--)
        assert.equal(tap(b, b.arrows[n]), 'moving', `${where}: arrow ${n} blocked in reverse order`);

      // No dead ends: removing any free arrow in random order always clears the board.
      for (let seed = 1; seed <= 3; seed++) {
        const b2 = createBoard(d, level), R = rngFor(level * 31 + seed);
        let left = b2.arrows.slice();
        while (left.length) {
          const free = left.filter(a => !blocked(b2, a));
          assert.ok(free.length > 0, `${where}: dead end with ${left.length} arrows left (order seed ${seed})`);
          tap(b2, free[R() * free.length | 0]);
          left = left.filter(a => !a.moving);
        }
      }
    }
    maxLens.sort((a, b) => a - b);
    const median = maxLens[maxLens.length >> 1];
    console.log(`  ${NAMES[d]}: longest arrow median ${median}, range ${maxLens[0]}-${maxLens.at(-1)}; board filled ${(100 * filled / LEVELS).toFixed(1)}%`);
  });
}

test('generation is deterministic', () => {
  for (let d = 0; d < SIZES.length; d++) for (const level of [1, 2, 77, 1000, 123456])
    assert.equal(JSON.stringify(generate(d, level)), JSON.stringify(generate(d, level)));
});

test('different levels differ', () => {
  for (let d = 0; d < SIZES.length; d++)
    assert.notEqual(JSON.stringify(generate(d, 1)), JSON.stringify(generate(d, 2)));
});

test('generation is fast enough for the phone', () => {
  const t = performance.now();
  for (let level = 1; level <= 50; level++) generate(SIZES.length - 1, level);
  const ms = (performance.now() - t) / 50;
  console.log(`  largest board: ${ms.toFixed(1)} ms per level`);
  assert.ok(ms < 150, `${ms} ms per level`);
});
