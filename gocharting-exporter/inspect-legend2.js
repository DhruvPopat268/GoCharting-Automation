require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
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
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(1000);

  const canvas = page.locator('canvas#main');
  const box = await canvas.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -80); await page.waitForTimeout(100); }
  await page.waitForTimeout(500);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 80); await page.waitForTimeout(150); }
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(2000);

  const LEGEND_SELECTOR = '.css-1wpp4cl.e1l8va3u1';

  async function readLegendAt(x, label) {
    await page.mouse.move(x, cy);
    await page.waitForTimeout(800);
    const text = await page.$eval(LEGEND_SELECTOR, el => el.innerText.trim()).catch(() => 'not found');
    console.log(`\n[${label}] Legend text:\n${text}`);
    return text;
  }

  await readLegendAt(box.x + 30, 'LEFT EDGE');
  await readLegendAt(box.x + box.width - 30, 'RIGHT EDGE');
  await readLegendAt(cx, 'CENTER');

  await browser.close();
  process.exit(0);
})();
