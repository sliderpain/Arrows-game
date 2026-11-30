// Real taps in a mobile browser (Chromium with iPhone emulation): every arrow on the two
// largest boards is tapped at a random cell of its body, and must be the arrow that reacts.
// Run: npm run test:e2e   (uses the preinstalled Playwright)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let server, base, browser;

before(async () => {
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, path.normalize(p));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, r));
  base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); });

for (const device of ['iPhone SE', 'iPhone 13']) for (const d of [3, 4]) {
  test(`${device}: taps select the intended arrow on difficulty ${d}`, async () => {
    const ctx = await browser.newContext({ ...devices[device] });
    const page = await ctx.newPage();
    for (const level of [1, 2, 3, 4, 5]) {
      await page.addInitScript(([d, level]) => localStorage.setItem('arrows', JSON.stringify({ diff: d, levels: [1, 1, 1, d === 3 ? level : 1, d === 4 ? level : 1] })), [d, level]);
      await page.goto(base);
      await page.waitForFunction(() => window.__game && window.__game.board);
      const box = await page.locator('#c').boundingBox();
      const targets = await page.evaluate(seed => {
        const { board, L } = window.__game;
        let s = seed;
        const rand = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
        return board.arrows.map(a => {
          const [x, y] = a.pts[rand() * a.pts.length | 0];
          // a random point inside the cell, away from the very edge
          return { id: a.id, x: L.ox + (x + 0.15 + rand() * 0.7) * L.cell, y: L.oy + (y + 0.15 + rand() * 0.7) * L.cell, cell: L.cell };
        });
      }, level * 977);
      for (const t of targets) {
        await page.touchscreen.tap(box.x + t.x, box.y + t.y);
        const hit = await page.evaluate(id => {
          const b = window.__game.board;
          const reacted = b.arrows.filter(a => a.moving || a.bad > 0).map(a => a.id);
          // put the board back so every tap starts from the full level
          for (const a of b.arrows) {
            if (a.moving) a.pts.forEach(([x, y]) => { b.own[y * b.W + x] = a.id; });
            a.moving = false; a.t = 0; a.bad = 0;
          }
          return reacted;
        }, t.id);
        assert.deepEqual(hit, [t.id], `${device} d${d} L${level}: tapped arrow ${t.id} (cell ${t.cell.toFixed(1)}px), got ${hit}`);
      }
    }
    await ctx.close();
  });
}
