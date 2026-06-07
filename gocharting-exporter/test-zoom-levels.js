require('dotenv').config();
const { launchBrowser, login, getPage, closeBrowser } = require('./services/browser.service');
const path = require('path');

// Each entry: { label, wheelDelta (negative = zoom in, positive = zoom out), steps }
const ZOOM_LEVELS = [
  { label: 'zoom_01_steps-5in',  delta: -80, steps: 5  },
  { label: 'zoom_02_steps-8in',  delta: -80, steps: 8  },
  { label: 'zoom_03_steps-10in', delta: -80, steps: 10 },
  { label: 'zoom_04_steps-12in', delta: -80, steps: 12 },
  { label: 'zoom_05_steps-15in', delta: -80, steps: 15 },
  { label: 'zoom_06_steps-18in', delta: -80, steps: 18 },
  { label: 'zoom_07_steps-20in', delta: -80, steps: 20 },
  { label: 'zoom_08_steps-23in', delta: -80, steps: 23 },
  { label: 'zoom_09_steps-25in', delta: -80, steps: 25 },
  { label: 'zoom_10_steps-28in', delta: -80, steps: 28 },
  { label: 'zoom_11_steps-30in', delta: -80, steps: 30 },
  { label: 'zoom_12_steps-33in', delta: -80, steps: 33 },
];

(async () => {
  try {
    await launchBrowser();
    await login();

    const page = getPage();

    for (const zl of ZOOM_LEVELS) {
      // Fresh chart load each time to reset zoom
      await page.goto(process.env.CHART_LAYOUT_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('canvas#main', { timeout: 60000 });
      await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
      await page.click('button:has-text("1h")');

      const canvas = page.locator('canvas#main');
      const box = await canvas.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(2000);

      // Go to latest candle
      await page.keyboard.press('Alt+Shift+ArrowRight');
      await page.waitForTimeout(1000);

      // Apply zoom
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      for (let i = 0; i < zl.steps; i++) {
        await page.mouse.wheel(0, zl.delta);
        await page.waitForTimeout(80);
      }

      // Go to latest candle after zoom
      await page.keyboard.press('Alt+Shift+ArrowRight');
      await page.waitForTimeout(2000);

      const filepath = path.join(__dirname, 'screenshots', `${zl.label}.png`);
      await page.locator('canvas#main').screenshot({ path: filepath });
      console.log(`[ZoomTest] Saved: ${zl.label}.png`);
    }

    await closeBrowser();
    console.log('\n[ZoomTest] Done! Check screenshots/ folder and pick your zoom level.');
  } catch (err) {
    console.error('[ZoomTest] FAILED:', err.message);
    await closeBrowser();
    process.exit(1);
  }
})();
