// The offline cache must list every file the game loads, and the manifest must be valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const sw = read('sw.js');
const cached = [...sw.matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);

test('every app file is in the offline cache, and every cached file exists', () => {
  const app = ['index.html', 'manifest.webmanifest',
    ...readdirSync(new URL('css', root)).map(f => 'css/' + f),
    ...readdirSync(new URL('js', root)).map(f => 'js/' + f),
    ...readdirSync(new URL('icons', root)).map(f => 'icons/' + f)];
  for (const f of app) assert.ok(cached.includes(f), `${f} missing from sw.js FILES`);
  for (const f of cached) assert.ok(existsSync(new URL(f, root)), `${f} listed in sw.js but missing`);
});

test('manifest is valid and its icons exist', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.dir, 'rtl');
  assert.equal(m.start_url, './');
  assert.ok(m.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, root)), i.src);
});

test('index.html links the manifest and apple touch icon with relative paths', () => {
  const html = read('index.html');
  assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png"/);
  assert.doesNotMatch(html, /(src|href)="\//, 'absolute paths break under /Arrows-game/');
});
