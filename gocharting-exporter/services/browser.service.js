const { chromium } = require('playwright');

let browser = null;
let page = null;

async function launchBrowser() {
  browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  page = await context.newPage();
  console.log('[Browser] Browser launched');
  return page;
}

async function login() {
  const { GOCHARTING_EMAIL, GOCHARTING_PASSWORD } = process.env;

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input', { timeout: 15000 });
  console.log('[Browser] GoCharting sign-in page opened');

  await page.fill('input[type="email"].auth-input', GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');

  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });
  console.log('[Browser] Login successful, redirected to:', page.url());
}

async function openCharts() {
  await page.goto('https://gocharting.com/terminal/chart/DTmO-s7cc', { waitUntil: 'domcontentloaded' });
  console.log('[Browser] Chart layout opened:', page.url());

  await page.waitForSelector('canvas#main', { timeout: 60000 });
  console.log('[Browser] Chart canvas detected');

  // Select 1H timeframe
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');
  console.log('[Browser] 1H timeframe selected');

  // Click on canvas to close the timeframe popup
  const canvas = page.locator('canvas#main');
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(3000);

  // Go to latest candle
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(1000);

  // Zoom in fully (zoom level 0 — best for footprint readability)
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -80); await page.waitForTimeout(80); }

  // Go to latest candle again after zoom
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(2000);
  console.log('[Browser] Zoomed in to footprint level, at latest candle');
}

async function scrollLeftByCandles(candleCount) {
  const box = await page.locator('canvas#main').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  // Each candle ~640px wide at zoom_05 (15 scroll steps, 3 candles on 1920px canvas)
  const pixelsPerCandle = 640;
  let remaining = candleCount * pixelsPerCandle;

  while (remaining > 0) {
    const drag = Math.min(remaining, 600);
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(80);
    await page.mouse.move(cx + drag, cy, { steps: 15 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    remaining -= drag;
  }

  console.log(`[Browser] Scrolled left by ~${candleCount} candles`);
}

async function closeBrowser() {
  if (browser) {
    await browser.close();
    browser = null;
    page = null;
    console.log('[Browser] Browser closed');
  }
}

function getPage() {
  return page;
}

module.exports = { launchBrowser, login, openCharts, scrollLeftByCandles, closeBrowser, getPage };
