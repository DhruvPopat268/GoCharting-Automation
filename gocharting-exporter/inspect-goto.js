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
  await page.waitForTimeout(3000);

  // Click GoTo button
  const gotoBtn = page.locator('text=GoTo...');
  await gotoBtn.click();
  await page.waitForTimeout(2000);

  // Dump what appeared after clicking GoTo
  const newEls = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('input, dialog, [class*="modal"], [class*="popup"], [class*="goto"], [class*="date"]'))
      .map(el => ({ tag: el.tagName, type: el.type, class: el.className, placeholder: el.placeholder, value: el.value }));
  });
  console.log('GOTO DIALOG ELEMENTS:', JSON.stringify(newEls, null, 2));

  // Also screenshot what appeared
  await page.screenshot({ path: 'screenshots/goto_dialog.png' });
  console.log('Screenshot saved: screenshots/goto_dialog.png');

  await browser.close();
  process.exit(0);
})();
