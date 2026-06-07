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

  // Go to latest + zoom reset + zoom out to 48 candles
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

  // Read time axis labels from the bottom of the chart to count candles
  const timeInfo = await page.evaluate(() => {
    // Find all text nodes in the time axis area (bottom of chart)
    const allEls = Array.from(document.querySelectorAll('*'));
    const timeTexts = allEls
      .filter(el => {
        const t = el.innerText?.trim();
        return el.children.length === 0 && t && /^\d{1,2}:\d{2}$/.test(t);
      })
      .map(el => el.innerText.trim());

    // Also check canvas context for any exposed data
    const canvas = document.querySelector('canvas#main');
    const w = canvas?.width;

    return { timeTexts: [...new Set(timeTexts)], canvasWidth: w };
  });

  console.log('Canvas width:', timeInfo.canvasWidth);
  console.log('Time axis labels found:', timeInfo.timeTexts.length, '->', timeInfo.timeTexts);

  // Each label = 1 visible hour mark, but candles between labels also exist
  // Typically a time label appears every 4-6 candles on 1H chart
  if (timeInfo.timeTexts.length > 0) {
    const estimatedCandles = timeInfo.timeTexts.length * 4;
    console.log(`\nEstimated visible candles: ~${estimatedCandles} (${timeInfo.timeTexts.length} time labels x ~4 candles each)`);
  }

  // Take screenshot for visual reference
  const chartEl = await page.$('canvas#main');
  await chartEl.screenshot({ path: 'screenshots/candle_count_check.png' });
  console.log('\nScreenshot saved: screenshots/candle_count_check.png');
  console.log('Please open this screenshot and manually count the candles to fine-tune.');

  await browser.close();
  process.exit(0);
})();
