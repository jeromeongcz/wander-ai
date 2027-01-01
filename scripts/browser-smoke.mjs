import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const modulePath = process.env.PLAYWRIGHT_MODULE;
if (!modulePath) throw new Error('Set PLAYWRIGHT_MODULE to the path of playwright-core/index.mjs.');
const { chromium } = await import(pathToFileURL(modulePath).href);
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await page.route('http://wander-studio.test/**', async route => {
    const name = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    const mapped = name.startsWith('vendor/three/addons/') ? name.replace('vendor/three/addons/', 'node_modules/three/examples/jsm/')
      : name.startsWith('vendor/three/') ? name.replace('vendor/three/', 'node_modules/three/build/') : name;
    const root = path.resolve('.');
    const file = path.resolve(root, mapped);
    if (!file.startsWith(root + path.sep)) return route.fulfill({ status: 403 });
    try {
      const body = await readFile(file);
      const contentType = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(file)] || 'application/octet-stream';
      await route.fulfill({ status: 200, contentType, body });
    } catch { await route.fulfill({ status: 404 }); }
  });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://wander-studio.test');
  await page.locator('canvas').waitFor();
  assert.equal(await page.locator('.stage-error').count(), 0);
  if (process.env.SCREENSHOT_PATH) await page.screenshot({ path: process.env.SCREENSHOT_PATH });
  if (process.env.EXPORT_PATH) {
    await page.locator('[data-action="review"]').click();
    const downloadPromise = page.waitForEvent('download', { timeout: 120000 });
    await page.locator('[data-action="record"]').click();
    const download = await downloadPromise;
    await download.saveAs(process.env.EXPORT_PATH);
    await page.locator('[data-action="page-produce"]').first().click();
  }
  await page.locator('[data-scene="1"]').click();
  assert.equal(await page.locator('[data-field="action"]').inputValue(), 'eat');
  await page.locator('[data-field="cast"]').selectOption('2');
  assert.equal(await page.locator('[data-field="speaker"]').count(), 1);
  await page.locator('[data-field="cast"]').selectOption('1');
  await page.locator('[data-field="caption"]').fill('A sad movie');
  await page.locator('[data-field="caption"]').blur();
  assert.equal(await page.locator('.preview-caption').textContent(), 'A sad movie');
  await page.locator('[data-action="page-story"]').click();
  await page.locator('[data-project="title"]').fill('Test drama');
  await page.locator('[data-project="title"]').blur();
  await page.locator('[data-action="page-produce"]').last().click();
  await page.locator('[data-action="add-scene"]').click();
  assert.equal(await page.locator('.scene-tile').count(), 4);
  await page.locator('[data-action="delete-scene"]').click();
  assert.equal(await page.locator('.scene-tile').count(), 3);
  await page.locator('[data-action="review"]').click();
  assert.equal(await page.locator('[data-action="record"]').count(), 1);
  await page.locator('[data-action="new-project"]').click();
  assert.equal(await page.locator('[data-project="title"]').inputValue(), 'Untitled cartoon');
  await page.locator('[data-library]').selectOption({ label: 'Test drama' });
  assert.equal(await page.locator('h1').textContent(), 'Test drama');
  await page.locator('[data-action="page-story"]').click();
  assert.equal(await page.locator('[data-duration-mode]').inputValue(), 'auto');
  await page.locator('[data-duration-mode]').selectOption('custom');
  await page.locator('[data-project="targetDuration"]').fill('180');
  await page.locator('[data-project="targetDuration"]').blur();
  await page.locator('[data-action="save-draft"]').click();
  await page.locator('[data-draft]').waitFor();
  await page.locator('[data-draft]').first().click();
  await page.locator('[data-action="page-story"]').click();
  assert.equal(await page.locator('[data-project="targetDuration"]').inputValue(), '180');
  assert.deepEqual(errors, []);
  console.log('Browser smoke test passed.');
} finally { await browser?.close(); }
