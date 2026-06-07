const path = require('path');
const fs = require('fs');
const { getPage, scrollLeftByCandles } = require('./browser.service');

const SCREENSHOTS_DIR = path.join(__dirname, '..', 'screenshots');
const CANDLES_PER_SCREEN = 3;  // 3 candles visible at zoom_05 (15 scroll steps)
const TOTAL_CANDLES = 48;
const TOTAL_SCREENSHOTS = Math.ceil(TOTAL_CANDLES / CANDLES_PER_SCREEN); // = 16

function getTimestamp() {
  return new Date().toISOString().replace(/T/, '_').replace(/:/g, '-').split('.')[0];
}

async function captureAllScreenshots() {
  const page = getPage();

  if (!fs.existsSync(SCREENSHOTS_DIR)) {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  }

  const sessionTimestamp = getTimestamp();
  const sessionDir = path.join(SCREENSHOTS_DIR, `session_${sessionTimestamp}`);
  fs.mkdirSync(sessionDir, { recursive: true });

  const captured = [];

  for (let i = 1; i <= TOTAL_SCREENSHOTS; i++) {
    const filename = `candles_${i}of${TOTAL_SCREENSHOTS}_${sessionTimestamp}.png`;
    const filepath = path.join(sessionDir, filename);

    const chartElement = await page.$('canvas#main');
    await chartElement.screenshot({ path: filepath });
    console.log(`[Screenshot] Captured ${i}/${TOTAL_SCREENSHOTS}: ${filename}`);

    captured.push({
      index: i,
      filename,
      filepath: `screenshots/session_${sessionTimestamp}/${filename}`,
    });

    if (i < TOTAL_SCREENSHOTS) {
      await scrollLeftByCandles(CANDLES_PER_SCREEN);
      await page.waitForTimeout(7000);
    }
  }

  console.log(`[Screenshot] All ${TOTAL_SCREENSHOTS} screenshots captured covering ~${TOTAL_CANDLES} candles`);
  return { sessionTimestamp, sessionDir: `screenshots/session_${sessionTimestamp}`, screenshots: captured };
}

module.exports = { captureAllScreenshots };
