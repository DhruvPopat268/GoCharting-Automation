require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 800 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input', { timeout: 15000 });
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  await page.waitForTimeout(3000);

  // Dump full header HTML
  const headerHTML = await page.$eval('header', el => el.innerHTML).catch(() => 'no header');
  console.log('HEADER HTML:\n', headerHTML.substring(0, 5000));

  // Also check for any element with "product" text
  const allEls = await page.$$eval('*', els =>
    els.filter(el => /product/i.test(el.innerText) && el.children.length < 5)
       .map(el => ({ tag: el.tagName, text: el.innerText?.trim().substring(0, 60), class: el.className }))
  );
  console.log('\nPRODUCT ELEMENTS:', JSON.stringify(allEls.slice(0, 10), null, 2));

  await browser.close();
  process.exit(0);
})();
