// Drives the built extension in a real browser. Run: npm run e2e
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer';

const root = path.resolve(import.meta.dirname, '..');
const shots = path.join(root, 'test-results');
await mkdir(shots, { recursive: true });
const html = await readFile(path.join(root, 'e2e/fixtures/page.html'));
let header;
const server = createServer((request, response) => {
  if (request.url === '/page.html') header = request.headers['accept-language'];
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/page.html`;

const browser = await puppeteer.launch({ enableExtensions: [path.join(root, '.output/chrome-mv3')], args: ['--lang=es'], env: { ...process.env, LANGUAGE: 'es' } });
try {
  const page = await browser.newPage();
  await page.goto(url);
  const real = await page.evaluate(() => window.seen);
  const realHeader = header;
  const [extension] = [...(await browser.extensions()).values()];

  const openPopup = async () => {
    await page.bringToFront();
    await page.triggerExtensionAction(extension);
    const target = await browser.waitForTarget((t) => t.url().endsWith('/popup.html'), { timeout: 10000 });
    const popup = await target.asPage();
    await popup.waitForSelector('#country:not([disabled])');
    return popup;
  };

  const popup = await openPopup();
  // Typing without the accent finds it, and Enter picks it.
  await popup.click('#country');
  await popup.screenshot({ path: path.join(shots, 'popup-open.png') });
  await popup.type('#country', 'japo');
  assert.deepEqual(await popup.$$eval('#countries li', (all) => all.map((item) => item.dataset.code)), ['JP']);
  await popup.waitForFunction(() => document.querySelector('#countries li img').naturalWidth > 0);
  await popup.screenshot({ path: path.join(shots, 'popup-search.png') });
  await Promise.all([page.waitForNavigation(), popup.keyboard.press('Enter')]);
  assert.deepEqual(await page.evaluate(() => window.seen), { language: 'ja-JP', timeZone: 'Asia/Tokyo', offset: -540 });
  assert.equal(header, 'ja-JP,ja;q=0.9,en;q=0.8');
  const position = await page.evaluate(
    () => new Promise((done, fail) => navigator.geolocation.getCurrentPosition((p) => done([p.coords.latitude, p.coords.longitude]), fail)),
  );
  assert.deepEqual(position, [35.68, 139.69]);
  assert.equal(await page.evaluate(async () => (await navigator.permissions.query({ name: 'geolocation' })).state), 'granted');
  console.log('ok  Japan: language, time zone, position and header, before the page runs');

  await popup.waitForFunction(() => document.querySelector('#status').textContent.includes('Jap'));
  await popup.waitForFunction(() => document.querySelector('#status img').naturalWidth > 0);
  assert.equal(await popup.$eval('#status strong', (element) => element.textContent), 'Japón');
  await popup.screenshot({ path: path.join(shots, 'popup.png') });
  await popup.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await popup.screenshot({ path: path.join(shots, 'popup-light.png') });
  // And with the mouse.
  await popup.click('#country');
  await popup.waitForFunction(() => [...document.querySelectorAll('#countries img')].some((flag) => flag.naturalWidth > 0));
  await popup.screenshot({ path: path.join(shots, 'popup-open-light.png') });
  await Promise.all([page.waitForNavigation(), popup.click('#countries li[data-code=""]')]);
  assert.deepEqual(await page.evaluate(() => window.seen), real);
  assert.equal(header, realHeader);
  console.log('ok  back to the real location');
} finally {
  await browser.close();
  server.close();
}
