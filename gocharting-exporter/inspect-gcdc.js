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

  // Inspect gc_dc API
  const gcDcInfo = await page.evaluate(() => {
    const gc = window.gc_dc;
    if (!gc) return 'gc_dc not found';
    return {
      type: typeof gc,
      keys: Object.keys(gc).slice(0, 30),
      // Check for setVisibleRange or similar
      methods: Object.keys(gc).filter(k => typeof gc[k] === 'function').slice(0, 30)
    };
  });
  console.log('GC_DC:', JSON.stringify(gcDcInfo, null, 2));

  // Check bottom range buttons selectors
  const rangeButtons = await page.$$eval('*', els =>
    els.filter(el => /^(1D|5D|15D|1M|3M|6M|1Y|5Y|All)$/.test(el.innerText?.trim()))
       .map(el => ({ tag: el.tagName, text: el.innerText.trim(), class: el.className, id: el.id }))
  );
  console.log('RANGE BUTTONS:', JSON.stringify(rangeButtons, null, 2));

  await browser.close();
  process.exit(0);
})();
