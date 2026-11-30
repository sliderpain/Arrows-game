// Regression: on Android Chrome the animation frame's timestamp can be earlier than
// performance.now() read in the tap handler. That made the time step negative, the
// sliding arrow's position went below zero, drawing threw, and the animation loop
// never restarted, so no arrow could leave again, even after restart or skip.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { start } = require('./server.cjs');

let server, base, browser;
before(async () => { ({ server, base } = await start()); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });

async function tapFree(page) {
  const box = await page.locator('#c').boundingBox();
  const t = await page.evaluate(() => {
    const { board, L } = window.__game;
    const a = board.arrows.filter(a => !a.gone && !a.moving).at(-1);
    const [x, y] = a.pts.at(-1);
    return { id: a.id, x: L.ox + (x + .5) * L.cell, y: L.oy + (y + .5) * L.cell };
  });
  await page.touchscreen.tap(box.x + t.x, box.y + t.y);
  return t.id;
}
const goneSoon = (page, id) => page.waitForFunction(id => window.__game.board.arrows[id].gone, id, { timeout: 5000 });

for (const skew of [0, 30, 500]) {
  test(`arrows keep leaving when frame timestamps run ${skew} ms behind the tap`, async () => {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
    // performance.now() runs ahead of the frame timestamps, as seen on Android.
    await ctx.addInitScript(skew => { const now = performance.now.bind(performance); performance.now = () => now() + skew; }, skew);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base);
    await page.waitForFunction(() => window.__game && window.__game.board);
    await page.click('[data-d="5"]');
    for (let i = 0; i < 4; i++) await goneSoon(page, await tapFree(page));
    await page.click('#restart'); await page.click('#yes');
    await goneSoon(page, await tapFree(page));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}
