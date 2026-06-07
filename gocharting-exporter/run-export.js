require('dotenv').config();
const path = require('path');
const fs = require('fs');
const { processScreenshot } = require('./services/ocr.service');
const { generateExcel } = require('./services/excel.service');

const CANDLES_PER_SCREEN = 3;

async function runExport(sessionDir) {
  // Get all screenshots sorted 1→16 (latest to oldest)
  const files = fs.readdirSync(sessionDir)
    .filter(f => f.endsWith('.png'))
    .sort((a, b) => {
      const ai = parseInt(a.match(/candles_(\d+)of/)[1]);
      const bi = parseInt(b.match(/candles_(\d+)of/)[1]);
      return ai - bi;
    });

  console.log(`[Export] Found ${files.length} screenshots in ${sessionDir}`);

  const sessionStartTime = new Date();
  const allRows = [];

  for (let i = 0; i < files.length; i++) {
    const filePath = path.join(sessionDir, files[i]);
    // screenshot i=0 is latest, each step goes 3 hours further back
    const screenshotTime = new Date(sessionStartTime.getTime() - i * CANDLES_PER_SCREEN * 60 * 60 * 1000);
    const rows = await processScreenshot(filePath, screenshotTime, CANDLES_PER_SCREEN);
    allRows.push(...rows);
  }

  console.log(`[Export] Total rows extracted: ${allRows.length}`);

  const { filename, filepath } = await generateExcel(allRows);
  console.log(`[Export] Excel saved: ${filepath}`);

  return { filename, filepath, totalRows: allRows.length };
}

// Run on latest session
const screenshotsDir = path.join(__dirname, 'screenshots');
const sessions = fs.readdirSync(screenshotsDir)
  .filter(f => f.startsWith('session_'))
  .sort()
  .reverse();

if (!sessions.length) {
  console.error('No sessions found. Run test-login.js first.');
  process.exit(1);
}

const latestSession = path.join(screenshotsDir, sessions[0]);
console.log(`[Export] Processing session: ${sessions[0]}`);

runExport(latestSession)
  .then(result => {
    console.log(`\n✅ Done! Excel file: ${result.filename}`);
    console.log(`   Total data rows: ${result.totalRows}`);
  })
  .catch(err => {
    console.error('[Export] FAILED:', err.message);
    process.exit(1);
  });
