require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  await page.goto('https://gocharting.com/terminal/chart/DTmO-s7cc', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#main', { timeout: 60000 });
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');

  const canvas = page.locator('canvas#main');
  const box = await canvas.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  // Zoom in fully
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -80); await page.waitForTimeout(80); }
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(2000);

  // Screenshot before scroll
  let el = await page.$('canvas#main');
  await el.screenshot({ path: 'screenshots/scroll_test_before.png' });
  console.log('Saved: before scroll');

  // Test: mouse drag scroll (click + drag right = scroll chart left = show older candles)
  // Drag from center-right to center-left to pan chart left (revealing older candles)
  const dragDistance = 700; // pixels to drag — 7 candles * ~100px each
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.move(cx + dragDistance, cy, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(5000);

  el = await page.$('canvas#main');
  await el.screenshot({ path: 'screenshots/scroll_test_after_drag.png' });
  console.log('Saved: after drag');

  await browser.close();
  process.exit(0);
})();
