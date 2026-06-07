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
  await page.waitForSelector('canvas', { timeout: 60000 });
  await page.waitForTimeout(5000); // let chart fully render

  // Get all canvas elements with their sizes
  const canvases = await page.$$eval('canvas', els =>
    els.map((el, i) => ({
      index: i,
      width: el.width,
      height: el.height,
      offsetWidth: el.offsetWidth,
      offsetHeight: el.offsetHeight,
      id: el.id,
      class: el.className,
      style: el.getAttribute('style')
    }))
  );
  console.log('ALL CANVASES:', JSON.stringify(canvases, null, 2));

  // Take full page screenshot for reference
  await page.screenshot({ path: 'screenshots/fullpage_debug.png', fullPage: false });
  console.log('Full page screenshot saved: screenshots/fullpage_debug.png');

  await browser.close();
  process.exit(0);
})();
