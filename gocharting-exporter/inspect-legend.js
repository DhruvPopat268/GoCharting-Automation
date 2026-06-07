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

  // Helper to hover and read OHLC legend time (top-left of chart)
  async function getCandleTimeAtX(x) {
    await page.mouse.move(x, cy);
    await page.waitForTimeout(600);

    const legendText = await page.evaluate(() => {
      // The OHLC legend is in the top-left of chart area
      const legendEl = document.querySelector('.css-1uq5rn0, [class*="e192vnoz"]');
      return legendEl ? legendEl.innerText.trim() : null;
    });
    return legendText;
  }

  // First dump legend HTML to find exact selector
  await page.mouse.move(cx, cy);
  await page.waitForTimeout(600);
  const legendHTML = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*'))
      .filter(el => /OHLC|Open|High|Low|Close|xauusd|oanda/i.test(el.innerText) && el.children.length < 8)
      .map(el => ({ class: el.className, text: el.innerText?.trim().substring(0, 100) }));
    return els;
  });
  console.log('LEGEND ELEMENTS:', JSON.stringify(legendHTML.slice(0, 10), null, 2));

  await browser.close();
  process.exit(0);
})();
