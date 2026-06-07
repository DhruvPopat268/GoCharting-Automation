require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');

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
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(3000);

  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(1000);

  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -80); await page.waitForTimeout(80); }
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(2000);

  // Take screenshot 1 (latest)
  let el = await page.$('canvas#main');
  await el.screenshot({ path: 'screenshots/debug_1_latest.png' });
  console.log('Saved debug_1_latest.png');

  // Click canvas to ensure focus, then scroll left 7 candles
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(500);
  for (let i = 0; i < 7; i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(50); }

  // Take at 1s, 3s, 5s, 7s, 10s to see when data loads
  for (const delay of [1000, 2000, 2000, 2000, 3000]) {
    await page.waitForTimeout(delay);
    const total = [1000,3000,5000,7000,10000];
    const label = total[[1000, 2000, 2000, 2000, 3000].indexOf(delay)];
    el = await page.$('canvas#main');
    await el.screenshot({ path: `screenshots/debug_2_after${label}ms.png` });
    console.log(`Saved debug_2_after${label}ms.png`);
  }

  await browser.close();
  process.exit(0);
})();
