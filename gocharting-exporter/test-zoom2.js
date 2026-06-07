require('dotenv').config();
const { launchBrowser, login, getPage, closeBrowser } = require('./services/browser.service');
const path = require('path');

(async () => {
  try {
    await launchBrowser();
    await login();

    const page = getPage();
    await page.goto(process.env.CHART_LAYOUT_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas#main', { timeout: 60000 });
    await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
    await page.click('button:has-text("1h")');

    const canvas = page.locator('canvas#main');
    const box = await canvas.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(3000);

    // Go to latest candle
    await page.keyboard.press('Alt+Shift+ArrowRight');
    await page.waitForTimeout(1000);

    // Zoom in more — 35 scroll steps to get ~2 candles visible
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 80); await page.waitForTimeout(80); }

    // Go to latest candle again
    await page.keyboard.press('Alt+Shift+ArrowRight');
    await page.waitForTimeout(3000);

    // Take 1 screenshot to verify
    const filepath = path.join(__dirname, 'screenshots', 'zoom2_test.png');
    await page.locator('canvas#main').screenshot({ path: filepath });
    console.log('[Test] Screenshot saved:', filepath);
    console.log('[Test] Check if ~2 candles are visible. If more/less, adjust zoom steps.');

    await closeBrowser();
  } catch (err) {
    console.error('[Test] FAILED:', err.message);
    await closeBrowser();
    process.exit(1);
  }
})();
