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
  await page.waitForTimeout(3000);

  // Go to latest candle
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(1000);

  const canvas = page.locator('canvas#main');
  const box = await canvas.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);

  // Zoom in fully first
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -80); await page.waitForTimeout(80); }
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(1000);

  // Take screenshots at different zoom levels
  for (let step = 0; step <= 5; step++) {
    const chartEl = await page.$('canvas#main');
    await chartEl.screenshot({ path: `screenshots/zoom_level_${step}.png` });
    console.log(`Saved zoom_level_${step}.png`);
    // Zoom out 2 steps
    for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, 80); await page.waitForTimeout(200); }
    await page.waitForTimeout(500);
  }

  await browser.close();
  process.exit(0);
})();
