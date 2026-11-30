// Level generator. Pure: no DOM, runs in the browser and in Node tests.
// Kept equivalent to the prototype so the same level numbers produce the same boards.

// [columns, rows, max extra length]; arrow length is 3 + rand(max), so ~9/12/16/21/28/32 at most
// before tails are lengthened to fill holes.
export const SIZES = [[7, 9, 7], [10, 13, 10], [13, 17, 14], [17, 23, 19], [22, 30, 26], [25, 34, 30]];
export const COLORS = ['#ff4f9a', '#76ee59', '#3d9bff', '#ffd21f', '#a65cff', '#ff8a3d'];
// right, down, left, up
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// mulberry32
export function rng(s) {
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Each new arrow's exit ray avoids all earlier arrows and its own body, so removing
// the arrows in reverse placement order always solves the board.
// Returns {W, H, arrows:[{dir, color, pts:[[x,y]...tail→head]}]}.
export function generate(d, level) {
  const [W, H, max] = SIZES[d], R = rng(level * 7919 + d * 104729 + 17);
  const own = Array(W * H).fill(-1), arrows = [];
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const free = (x, y) => inside(x, y) && own[y * W + x] < 0;
  const ray = (x, y, dir) => {
    const o = [];
    for (;;) {
      x += DIRS[dir][0]; y += DIRS[dir][1];
      if (!inside(x, y)) return o;
      o.push(y * W + x);
    }
  };
  for (let t = 0; t < W * H * 60; t++) {
    const x = R() * W | 0, y = R() * H | 0, dir = R() * 4 | 0;
    if (!free(x, y)) continue;
    const r = ray(x, y, dir);
    if (r.some(i => own[i] >= 0)) continue;
    const ban = new Set(r);
    const ok = (a, b) => free(a, b) && !ban.has(b * W + a);
    let px = x - DIRS[dir][0], py = y - DIRS[dir][1];
    if (!ok(px, py)) continue;
    const path = [y * W + x, py * W + px], used = new Set(path), len = 3 + (R() * max | 0);
    let last = (dir + 2) % 4;
    while (path.length < len) {
      let best = null, score = 1e9;
      DIRS.forEach(([dx, dy], k) => {
        const a = px + dx, b = py + dy;
        if (!ok(a, b) || used.has(b * W + a)) return;
        const n = DIRS.filter(([u, v]) => ok(a + u, b + v) && !used.has((b + v) * W + a + u)).length;
        const s = n + (k === last ? 0.6 : 0) + R() * 2;
        if (s < score) { score = s; best = [a, b, k]; }
      });
      if (!best) break;
      [px, py, last] = best;
      path.push(py * W + px); used.add(py * W + px);
    }
    if (path.length < 3 && t < W * H * 30) continue;
    path.forEach(i => own[i] = arrows.length);
    arrows.push({ cells: path, dir, ray: ban });
  }
  // Fill leftover holes by lengthening tails, without entering the exit ray
  // of the arrow itself or of any arrow placed later.
  for (let again = true; again;) {
    again = false;
    arrows.forEach((a, n) => {
      const t = a.cells[a.cells.length - 1], x = t % W, y = t / W | 0;
      for (const [dx, dy] of DIRS) {
        const u = x + dx, v = y + dy, i = v * W + u;
        if (!free(u, v) || a.ray.has(i) || arrows.some((b, m) => m > n && b.ray.has(i))) continue;
        a.cells.push(i); own[i] = n; again = true; break;
      }
    });
  }
  return {
    W, H,
    arrows: arrows.map((a, n) => ({
      dir: a.dir,
      color: COLORS[(n + R() * 2 | 0) % COLORS.length],
      pts: a.cells.map(i => [i % W, i / W | 0]).reverse(),
    })),
  };
}
