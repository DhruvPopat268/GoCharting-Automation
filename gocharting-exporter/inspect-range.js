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

  // Dump all buttons and inputs in the top toolbar
  const toolbar = await page.$$eval('#top-bar button, #top-bar input, #top-bar [class*="toolbar"] *', els =>
    els.map(el => ({ tag: el.tagName, text: el.innerText?.trim().substring(0, 40), class: el.className, title: el.title, id: el.id }))
       .filter(e => e.text || e.title)
  );
  console.log('TOOLBAR:', JSON.stringify(toolbar, null, 2));

  // Check for any range/date input or go-to button
  const rangeEls = await page.$$eval('*', els =>
    els.filter(el => /range|date|goto|go to|from|period/i.test(el.title + el.className + el.innerText) && el.children.length < 4)
       .map(el => ({ tag: el.tagName, text: el.innerText?.trim().substring(0, 50), class: el.className, title: el.title }))
  );
  console.log('RANGE ELEMENTS:', JSON.stringify(rangeEls.slice(0, 15), null, 2));

  // Check gc_config for any chart API
  const gcConfig = await page.evaluate(() => JSON.stringify(window.gc_config || {}));
  console.log('GC_CONFIG:', gcConfig.substring(0, 500));

  await browser.close();
  process.exit(0);
})();
