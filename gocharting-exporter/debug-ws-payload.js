require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  page.on('websocket', (ws) => {
    console.log('[WS OPEN]', ws.url().substring(0, 60));

    ws.on('framereceived', frame => {
      const payload = frame.payload;
      console.log('\n[FRAME] typeof payload:', typeof payload);
      console.log('[FRAME] instanceof Buffer:', payload instanceof Buffer);
      console.log('[FRAME] instanceof Uint8Array:', payload instanceof Uint8Array);
      console.log('[FRAME] constructor:', payload?.constructor?.name);
      console.log('[FRAME] isBuffer check:', Buffer.isBuffer(payload));

      if (typeof payload === 'string') {
        console.log('[FRAME] string length:', payload.length, '| first 80:', payload.substring(0, 80));
      } else if (payload && typeof payload === 'object') {
        console.log('[FRAME] byteLength:', payload.byteLength ?? payload.length);
        const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
        console.log('[FRAME] hex[0..20]:', buf.slice(0, 20).toString('hex'));
        console.log('[FRAME] utf8[0..40]:', buf.slice(0, 40).toString('utf8').replace(/[\x00-\x1f]/g, '.'));
      }
    });
  });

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
  await page.waitForTimeout(8000);

  await browser.close();
  process.exit(0);
})();
