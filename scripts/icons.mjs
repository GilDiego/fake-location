// Draws public/icon/*.png from assets/icon.svg. Run: node scripts/icons.mjs
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer';

const root = path.resolve(import.meta.dirname, '..');
const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    const svg = await readFile(path.join(root, 'assets/icon.svg'), 'utf8');
    await page.setViewport({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
    await page.screenshot({ path: path.join(root, `public/icon/${size}.png`), omitBackground: true });
  }
} finally {
  await browser.close();
}
