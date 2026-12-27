// Makes the Home Screen icons (icons/*.png) from the game's own pony.
// Run with: npm run icons
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'icons'), { recursive: true });

const pony = {
  name: 'Pony', coat: '#ffc2d9', mane: '#8f5bff', breed: 'classic', born: Date.now(), last: Date.now(),
  food: 90, fun: 90, energy: 90, clean: 100, hooves: 100, asleep: false, coins: 0, hearts: 0,
  owned: ['stable-rusty'], stable: 'stable-rusty', shoes: 'standard', decor: [], poos: [], pooClock: 0,
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 800 }, deviceScaleFactor: 2 });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
await page.addInitScript((p) => {
  localStorage.setItem('pony-paddock-v1', JSON.stringify(p));
  localStorage.setItem('pony-pals-rider', JSON.stringify({ name: 'You' }));
  Math.random = () => 0.99;   // no poos or surprises
}, pony);
await page.goto(pathToFileURL(join(root, 'index.html')).href);
await page.addStyleTag({ content: '#bubble,#rider,#friendSpot,#zzz{display:none!important} *{animation:none!important;transition:none!important}' });
await page.waitForTimeout(300);

const box = await page.locator('#pony').boundingBox();
const side = Math.max(box.width, box.height) * 1.15;
const clip = { x: box.x + box.width / 2 - side / 2, y: box.y + box.height / 2 - side * 0.62, width: side, height: side };
for (const size of [180, 192, 512]) {
  const shot = await page.screenshot({ clip });
  const out = await browser.newPage({ viewport: { width: size, height: size } });
  await out.setContent(`<body style="margin:0"><img src="data:image/png;base64,${shot.toString('base64')}" style="width:${size}px;height:${size}px;display:block">`);
  await out.screenshot({ path: join(root, 'icons', `icon-${size}.png`) });
  await out.close();
}
await browser.close();
console.log('icons written');
