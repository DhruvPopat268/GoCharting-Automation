require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 800 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('https://gocharting.com', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  console.log('CURRENT URL:', page.url());

  const allLinks = await page.$$eval('a', els =>
    els.map(el => ({ text: el.innerText?.trim().substring(0, 60), href: el.href }))
       .filter(e => e.text || e.href)
  );
  console.log('ALL LINKS:');
  allLinks.forEach(l => console.log(l.text, '|', l.href));

  const buttons = await page.$$eval('button', els =>
    els.map(el => ({ text: el.innerText?.trim().substring(0, 60), class: el.className }))
  );
  console.log('BUTTONS:', JSON.stringify(buttons, null, 2));

  await browser.close();
  process.exit(0);
})();
