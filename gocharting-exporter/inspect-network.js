require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  const captured = [];

  // Intercept all HTTP requests/responses
  page.on('response', async (response) => {
    const url = response.url();
    const status = response.status();
    const contentType = response.headers()['content-type'] || '';

    // Only capture JSON or binary API calls (skip images, fonts, scripts)
    if (
      (contentType.includes('json') || contentType.includes('octet') || contentType.includes('text')) &&
      !url.includes('.js') && !url.includes('.css') && !url.includes('fonts')
    ) {
      try {
        const body = await response.text();
        if (body.length > 20 && body.length < 200000) {
          captured.push({ url, status, contentType: contentType.substring(0, 40), bodySnippet: body.substring(0, 300) });
        }
      } catch (_) {}
    }
  });

  // Also capture WebSocket frames
  page.on('websocket', (ws) => {
    console.log('\n[WS] WebSocket opened:', ws.url());
    ws.on('framesent', frame => {
      const data = frame.payload?.toString() || '';
      if (data.length < 500) console.log('[WS SENT]', data);
    });
    ws.on('framereceived', frame => {
      const data = frame.payload?.toString() || '';
      if (data.length > 10 && data.length < 1000) console.log('[WS RECV]', data.substring(0, 500));
    });
  });

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  console.log('\n[+] Logged in. Opening chart...\n');
  captured.length = 0; // reset after login

  await page.goto('https://gocharting.com/terminal/chart/DTmO-s7cc', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#main', { timeout: 60000 });
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');
  await page.waitForTimeout(8000); // wait for all data to load

  console.log('\n===== CAPTURED HTTP RESPONSES =====');
  captured.forEach((r, i) => {
    console.log(`\n[${i + 1}] ${r.url}`);
    console.log(`    Status: ${r.status} | Type: ${r.contentType}`);
    console.log(`    Body: ${r.bodySnippet}`);
  });

  await browser.close();
  process.exit(0);
})();
