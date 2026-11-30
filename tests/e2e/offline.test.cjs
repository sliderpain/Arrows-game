// After one online visit the game must open and play with no network, and keep progress.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { start } = require('./server.cjs');

let server, base, browser;
before(async () => {
  if (process.env.SITE) base = process.env.SITE; else ({ server, base } = await start());
  browser = await chromium.launch();
});
after(async () => { await browser.close(); if (server) server.close(); });

// Clears the level by tapping arrows in reverse placement order.
async function solve(page) {
  const box = await page.locator('#c').boundingBox();
  const pts = await page.evaluate(() => {
    const { board, L } = window.__game;
    return board.arrows.map(a => { const [x, y] = a.pts.at(-1); return [L.ox + (x + .5) * L.cell, L.oy + (y + .5) * L.cell]; }).reverse();
  });
  for (const [x, y] of pts) await page.touchscreen.tap(box.x + x, box.y + y);
  await page.locator('#win').waitFor({ state: 'visible', timeout: 10000 });
}

test('installed game works offline and keeps progress after reopening', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  let page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => caches.keys().then(k => k.length > 0));

  await ctx.setOffline(true);                       // airplane mode
  await page.close();
  page = await ctx.newPage();                       // reopen the app
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base);
  await page.waitForFunction(() => window.__game && window.__game.board);
  assert.equal(await page.textContent('#title'), 'שלב 1');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(10, 11, 36)', 'stylesheet loaded offline');

  await solve(page);
  await page.click('#next');
  await page.click('[data-d="2"]');                 // switch to קשה

  await page.close();
  page = await ctx.newPage();                       // close and reopen, still offline
  await page.goto(base);
  await page.waitForFunction(() => window.__game && window.__game.board);
  const p = await page.evaluate(() => window.__game.progress);
  assert.equal(p.diff, 2, 'selected difficulty kept');
  assert.deepEqual(p.levels, [2, 1, 1, 1, 1, 1], 'level progress kept');
  await page.click('[data-d="0"]');
  assert.equal(await page.textContent('#title'), 'שלב 2');
  assert.deepEqual(errors, []);
  await ctx.close();
});
