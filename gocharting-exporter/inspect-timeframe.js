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
  await page.waitForTimeout(5000);

  // Find all timeframe related elements
  const tfElements = await page.$$eval('*', els =>
    els.filter(el => /\b1H\b|\b1h\b|\btimeframe\b|\binterval\b/i.test(el.innerText) && el.children.length < 6)
       .map(el => ({ tag: el.tagName, text: el.innerText?.trim().substring(0, 80), class: el.className, id: el.id }))
  );
  console.log('TF ELEMENTS:', JSON.stringify(tfElements.slice(0, 20), null, 2));

  await browser.close();
  process.exit(0);
})();
