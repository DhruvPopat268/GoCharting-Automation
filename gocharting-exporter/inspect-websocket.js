require('dotenv').config();
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  const wsLog = [];
  const httpLog = [];

  // Capture WebSocket frames
  page.on('websocket', (ws) => {
    const wsUrl = ws.url();
    console.log('\n[WS OPEN]', wsUrl);

    ws.on('framesent', frame => {
      const data = frame.payload?.toString() || '';
      wsLog.push({ dir: 'SENT', url: wsUrl, data: data.substring(0, 1000) });
      console.log('[WS >]', data.substring(0, 200));
    });

    ws.on('framereceived', frame => {
      const raw = frame.payload;
      let data = '';
      try { data = raw.toString(); } catch (_) { data = '[binary]'; }
      wsLog.push({ dir: 'RECV', url: wsUrl, data: data.substring(0, 1000) });
      if (data.length > 5) console.log('[WS <]', data.substring(0, 300));
    });

    ws.on('close', () => console.log('[WS CLOSED]', wsUrl));
  });

  // Capture HTTP JSON responses
  page.on('response', async (response) => {
    const url = response.url();
    const ct = response.headers()['content-type'] || '';
    if (ct.includes('json') && !url.includes('.js')) {
      try {
        const body = await response.json();
        httpLog.push({ url, body });
        console.log('[HTTP]', url);
        console.log('       ', JSON.stringify(body).substring(0, 200));
      } catch (_) {}
    }
  });

  // Login
  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  wsLog.length = 0;
  httpLog.length = 0;

  // Open chart
  await page.goto('https://gocharting.com/terminal/chart/DTmO-s7cc', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#main', { timeout: 60000 });
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');

  console.log('\n[+] Chart loaded, waiting 10s for all data...\n');
  await page.waitForTimeout(10000);

  // Save full logs to files for analysis
  fs.writeFileSync(
    path.join(__dirname, 'screenshots', 'ws_log.json'),
    JSON.stringify(wsLog, null, 2)
  );
  fs.writeFileSync(
    path.join(__dirname, 'screenshots', 'http_log.json'),
    JSON.stringify(httpLog, null, 2)
  );

  console.log(`\n[+] Saved ${wsLog.length} WS frames to screenshots/ws_log.json`);
  console.log(`[+] Saved ${httpLog.length} HTTP responses to screenshots/http_log.json`);

  // Print summary
  console.log('\n===== WS FRAME SUMMARY =====');
  const uniqueWsUrls = [...new Set(wsLog.map(w => w.url))];
  uniqueWsUrls.forEach(u => {
    const sent = wsLog.filter(w => w.url === u && w.dir === 'SENT').length;
    const recv = wsLog.filter(w => w.url === u && w.dir === 'RECV').length;
    console.log(`  ${u}\n    sent: ${sent}, received: ${recv}`);
  });

  console.log('\n===== HTTP API CALLS =====');
  httpLog.forEach(h => console.log(' ', h.url));

  await browser.close();
  process.exit(0);
})();
