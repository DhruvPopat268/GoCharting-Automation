require('dotenv').config();
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, 'screenshots', 'proto_frames');
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  let frameIdx = 0;

  page.on('websocket', (ws) => {
    ws.on('framereceived', frame => {
      const buf = Buffer.from(frame.payload);
      // Only save FOOTPRINT frames (start with 'm' byte = 0x6D, then length bytes, then "FOOTPRINT")
      const str = buf.toString('utf8', 0, 30);
      if (str.includes('FOOTPRINT')) {
        const fname = path.join(OUT_DIR, `footprint_frame_${frameIdx++}.bin`);
        fs.writeFileSync(fname, buf);
        console.log(`[SAVED] ${path.basename(fname)} (${buf.length} bytes)`);

        // Print hex dump of first 200 bytes for analysis
        console.log('HEX:', buf.slice(0, 200).toString('hex'));
        console.log('ASCII:', buf.slice(0, 200).toString('utf8').replace(/[\x00-\x1f]/g, '.'));
        console.log('---');
      }
    });
  });

  // Login
  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  // Open chart
  await page.goto('https://gocharting.com/terminal/chart/DTmO-s7cc', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#main', { timeout: 60000 });
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');

  await page.waitForTimeout(10000);

  console.log(`\n[+] Captured ${frameIdx} FOOTPRINT frames`);
  console.log(`[+] Saved to: ${OUT_DIR}`);

  await browser.close();
  process.exit(0);
})();
