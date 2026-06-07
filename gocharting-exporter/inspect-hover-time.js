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

  // Go to latest + zoom
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(1000);
  const canvas = page.locator('canvas#main');
  const box = await canvas.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -80); await page.waitForTimeout(100); }
  await page.waitForTimeout(500);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 80); await page.waitForTimeout(150); }
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(2000);

  // Helper: hover at X position and read the time label that appears on X-axis
  async function getTimeAtX(x) {
    const midY = box.y + box.height / 2;
    await page.mouse.move(x, midY);
    await page.waitForTimeout(800);

    // Dump all small DOM elements that appear after hover (tooltip/crosshair label)
    const texts = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('*'))
        .filter(el => {
          const t = el.innerText?.trim();
          return el.children.length === 0 && t &&
            /\d{1,2}\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)|\d{4}-\d{2}-\d{2}|\d{2}:\d{2}|\d{1,2}\/\d{1,2}/.test(t);
        })
        .map(el => ({ text: el.innerText.trim(), class: el.className }));
    });
    return texts;
  }

  console.log('\n--- Hovering LEFT edge of chart ---');
  const leftTexts = await getTimeAtX(box.x + 20);
  console.log('Left edge time labels:', JSON.stringify(leftTexts, null, 2));

  console.log('\n--- Hovering RIGHT edge of chart ---');
  const rightTexts = await getTimeAtX(box.x + box.width - 20);
  console.log('Right edge time labels:', JSON.stringify(rightTexts, null, 2));

  console.log('\n--- Hovering CENTER of chart ---');
  const centerTexts = await getTimeAtX(cx);
  console.log('Center time labels:', JSON.stringify(centerTexts, null, 2));

  await browser.close();
  process.exit(0);
})();
