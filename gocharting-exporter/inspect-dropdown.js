require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 800 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  await page.waitForTimeout(3000);

  // Hover over Products navitem
  await page.hover('li.gc-has-dropdown span.gc-navlink');
  await page.waitForTimeout(1500);

  // Grab all links inside the dropdown
  const dropdownLinks = await page.$$eval('li.gc-has-dropdown a', els =>
    els.map(el => ({ text: el.innerText?.trim(), href: el.href, class: el.className }))
  );
  console.log('DROPDOWN LINKS:', JSON.stringify(dropdownLinks, null, 2));

  await browser.close();
  process.exit(0);
})();
