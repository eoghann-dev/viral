// Renders client/pwa/icon.svg to the PNG app icons (T-016). Needs a Chromium
// and playwright-core: CHROME=/path/to/chrome node client/pwa/icons.cjs
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright-core');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const svg = readFileSync(join(__dirname, 'icon.svg'), 'utf8');
const out = join(__dirname, '..', 'public', 'icons');
const icons = [
  { file: 'icon-192.png', size: 192, pad: 0 },
  { file: 'icon-512.png', size: 512, pad: 0 },
  // Maskable: the artwork inside the 80% safe zone, on the paper colour.
  { file: 'icon-maskable-512.png', size: 512, pad: 0.12 },
];

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--no-sandbox'],
  });
  for (const { file, size, pad } of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const inset = Math.round(size * pad);
    await page.setContent(
      `<body style="margin:0;background:#ecdcb4"><div style="padding:${inset}px">` +
        svg.replace('<svg ', `<svg width="${size - 2 * inset}" height="${size - 2 * inset}" `) +
        '</div></body>',
    );
    await page.screenshot({ path: join(out, file) });
    await page.close();
  }
  await browser.close();
  console.log(`Wrote ${icons.length} icons to ${out}`);
})();
