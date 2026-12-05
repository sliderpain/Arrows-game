// Half-finished boards survive closing the app and switching difficulty;
// restart and skip ask first only once arrows were cleared.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { start } = require('./server.cjs');

let server, base, browser;
before(async () => { ({ server, base } = await start()); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });

const ready = page => page.waitForFunction(() => window.__game && window.__game.board);
const goneIds = page => page.evaluate(() => window.__game.board.arrows.filter(a => a.gone || a.moving).map(a => a.id).sort((x, y) => x - y));
const title = page => page.textContent('#title');
const askShown = page => page.locator('#ask').isVisible();

// Tap the last `count` arrows in reverse placement order (always free).
async function clear(page, count) {
  const box = await page.locator('#c').boundingBox();
  const pts = await page.evaluate(count => {
    const { board, L } = window.__game;
    return board.arrows.filter(a => !a.gone && !a.moving).slice(-count).reverse()
      .map(a => { const [x, y] = a.pts.at(-1); return [L.ox + (x + .5) * L.cell, L.oy + (y + .5) * L.cell]; });
  }, count);
  for (const [x, y] of pts) await page.touchscreen.tap(box.x + x, box.y + y);
}

async function reopen(ctx, page) {
  await page.close();
  const p = await ctx.newPage();
  await p.goto(base);
  await ready(p);
  return p;
}

test('cleared arrows are kept across reopening and difficulty switches', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  let page = await ctx.newPage();
  await page.goto(base); await ready(page);
  await page.click('[data-d="4"]');
  await clear(page, 5);
  const gone = await goneIds(page);
  assert.equal(gone.length, 5);

  page = await reopen(ctx, page);                        // app closed by iOS
  assert.deepEqual(await goneIds(page), gone);

  await page.click('[data-d="1"]');                      // another difficulty, its own board
  assert.deepEqual(await goneIds(page), []);
  await clear(page, 2);
  await page.click('[data-d="4"]');                      // back: still 5 cleared
  assert.deepEqual(await goneIds(page), gone);
  await page.click('[data-d="1"]');
  assert.equal((await goneIds(page)).length, 2);

  await clear(page, 1);                                  // keeps going on a restored board
  assert.equal((await goneIds(page)).length, 3);
  page = await reopen(ctx, page);
  assert.equal((await goneIds(page)).length, 3);
  await ctx.close();
});

test('restart and skip ask only when arrows were cleared', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(base); await ready(page);

  await page.click('#restart');                          // fresh board: no question
  assert.equal(await askShown(page), false);
  await page.click('#skip');
  assert.equal(await askShown(page), false);
  assert.equal(await title(page), 'שלב 2');

  await clear(page, 2);
  await page.click('#restart');
  assert.equal(await askShown(page), true);
  assert.equal(await page.textContent('#askText'), 'להתחיל את השלב מחדש?');
  await page.click('#no');
  assert.equal(await askShown(page), false);
  assert.equal((await goneIds(page)).length, 2, 'לא keeps the board');

  await page.click('#restart'); await page.click('#yes');
  assert.deepEqual(await goneIds(page), [], 'כן restarts');
  assert.equal(await title(page), 'שלב 2');

  await clear(page, 1);
  await page.click('#skip');
  assert.equal(await page.textContent('#askText'), 'לדלג לשלב הבא?');
  await page.click('#no');
  assert.equal(await title(page), 'שלב 2');
  await page.click('#skip'); await page.click('#yes');
  assert.equal(await title(page), 'שלב 3');
  assert.deepEqual(await goneIds(page), []);

  // While the question is open, the buttons behind it can't be pressed.
  await clear(page, 1);
  await page.click('#restart');
  await assert.rejects(page.click('[data-d="2"]', { timeout: 500 }));
  await ctx.close();
});

test('closing the app while the last arrow leaves still counts the level', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  let page = await ctx.newPage();
  await page.goto(base); await ready(page);
  const n = await page.evaluate(() => window.__game.board.arrows.length);
  await clear(page, n);
  page = await reopen(ctx, page);                        // closed before the animation ended
  assert.equal(await page.locator('#win').isVisible(), true);
  await page.click('#next');
  assert.equal(await title(page), 'שלב 2');
  assert.deepEqual(await goneIds(page), []);
  await ctx.close();
});

test('previous goes back one level, asks when arrows were cleared, and is off on level 1', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  let page = await ctx.newPage();
  await page.goto(base); await ready(page);
  assert.equal(await page.isDisabled('#prev'), true);
  await page.click('#skip'); await page.click('#skip');
  assert.equal(await title(page), 'שלב 3');
  assert.equal(await page.isDisabled('#prev'), false);

  await page.click('#prev');                             // fresh board: no question
  assert.equal(await askShown(page), false);
  assert.equal(await title(page), 'שלב 2');

  await clear(page, 1);
  await page.click('#prev');
  assert.equal(await page.textContent('#askText'), 'לחזור לשלב הקודם?');
  await page.click('#no');
  assert.equal(await title(page), 'שלב 2');
  await page.click('#prev'); await page.click('#yes');
  assert.equal(await title(page), 'שלב 1');
  assert.equal(await page.isDisabled('#prev'), true);

  // From the win screen, previous means the level before the one just solved.
  await page.click('#skip'); await page.click('#skip');  // level 3
  const n = await page.evaluate(() => window.__game.board.arrows.length);
  await clear(page, n);
  await page.locator('#win').waitFor({ state: 'visible', timeout: 10000 });
  await page.click('#prev');
  assert.equal(await title(page), 'שלב 2');

  page = await reopen(ctx, page);                        // remembered after closing
  assert.equal(await title(page), 'שלב 2');
  await ctx.close();
});
