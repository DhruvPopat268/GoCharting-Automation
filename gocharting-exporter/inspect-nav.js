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
  console.log('Logged in:', page.url());

  await page.waitForTimeout(3000);

  // Find all nav links and dropdowns
  const navItems = await page.$$eval('nav a, nav button, header a, header button', els =>
    els.map(el => ({ tag: el.tagName, text: el.innerText?.trim().substring(0, 60), class: el.className, href: el.href || '' }))
       .filter(e => e.text)
  );
  console.log('NAV ITEMS:', JSON.stringify(navItems, null, 2));

  await browser.close();
  process.exit(0);
})();
