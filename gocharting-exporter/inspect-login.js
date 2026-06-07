require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 800 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);

  console.log('URL:', page.url());

  const inputs = await page.$$eval('input', els =>
    els.map(el => ({ type: el.type, name: el.name, id: el.id, placeholder: el.placeholder, class: el.className }))
  );
  console.log('INPUTS:', JSON.stringify(inputs, null, 2));

  const buttons = await page.$$eval('button', els =>
    els.map(el => ({ text: el.innerText?.trim(), type: el.type, class: el.className, id: el.id }))
  );
  console.log('BUTTONS:', JSON.stringify(buttons, null, 2));

  await browser.close();
  process.exit(0);
})();
