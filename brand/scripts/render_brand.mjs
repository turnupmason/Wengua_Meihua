// Rasterizes brand/svg/*.svg into brand/png (transparent) and brand/app-icon (opaque sizes).
//   node brand/scripts/render_brand.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BRAND = join(dirname(fileURLToPath(import.meta.url)), '..');
const SVG = join(BRAND, 'svg');
mkdirSync(join(BRAND, 'png'), { recursive: true });
mkdirSync(join(BRAND, 'app-icon'), { recursive: true });

const size = (file) => {
  const m = readFileSync(join(SVG, file), 'utf8').match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  return [Number(m[1]), Number(m[2])];
};

const browser = await chromium.launch();
async function render(file, out, w, h, transparent) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const data = readFileSync(join(SVG, file), 'utf8');
  await page.setContent(`<html><body style="margin:0;background:transparent">${data.replace('<svg ', `<svg style="display:block;width:${w}px;height:${h}px" `)}</body></html>`);
  await page.screenshot({ path: out, omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
}

for (const f of readdirSync(SVG).filter((f) => f.endsWith('.svg') && !f.includes('app-icon'))) {
  const [vw, vh] = size(f);
  const target = f.includes('mark') ? 1024 / vh : 2400 / Math.max(vw, vh);
  await render(f, join(BRAND, 'png', f.replace('.svg', '.png')), Math.round(vw * target), Math.round(vh * target), true);
}
// iOS (Xcode uses the single 1024; the rest for the web, docs and stores), Android Play 512, favicons,
// 108 and 28 for the WeChat Open Platform website app.
for (const px of [1024, 512, 180, 167, 152, 120, 108, 87, 80, 76, 60, 58, 40, 32, 29, 28, 20, 16]) {
  await render('wengua-app-icon-1024.svg', join(BRAND, 'app-icon', `wengua-app-icon-${px}.png`), px, px, false);
}
await browser.close();
console.log('done');
