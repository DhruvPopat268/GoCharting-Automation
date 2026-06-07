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
  await page.waitForTimeout(5000);

  const info = await page.evaluate(() => {
    const canvas = document.querySelector('canvas#main');

    // Try to find any exposed chart/series object
    const gcKeys = Object.keys(window).filter(k => /chart|gc|series|bar|candle|layout/i.test(k));

    // Try reading time axis labels from DOM
    const timeLabels = Array.from(document.querySelectorAll('*'))
      .filter(el => el.children.length === 0 && /^\d{2}:\d{2}$|^\d{1,2}[\/\-]\d{1,2}/.test(el.innerText?.trim()))
      .map(el => el.innerText.trim())
      .slice(0, 30);

    return {
      canvasWidth: canvas?.width,
      canvasHeight: canvas?.height,
      gcKeys,
      timeLabels
    };
  });

  console.log('Canvas size:', info.canvasWidth, 'x', info.canvasHeight);
  console.log('Window chart keys:', info.gcKeys);
  console.log('Time axis labels:', info.timeLabels);

  // Estimate: typical footprint candle width on a 1869px canvas
  // Footprint candles are wider than normal (show bid/ask numbers)
  // Usually 40-80px wide per candle on footprint charts
  const minCandles = Math.floor(info.canvasWidth / 80);
  const maxCandles = Math.floor(info.canvasWidth / 40);
  console.log(`\nEstimated visible candles: ${minCandles} to ${maxCandles} (based on canvas width ${info.canvasWidth}px)`);

  // Take annotated screenshot
  await page.screenshot({ path: 'screenshots/chart_analysis.png', fullPage: false });
  console.log('Screenshot saved: screenshots/chart_analysis.png');

  await browser.close();
  process.exit(0);
})();
