require('dotenv').config();
const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

(async () => {
  const exportsDir = path.join(__dirname, 'exports');
  const files = fs.readdirSync(exportsDir)
    .filter(f => f.endsWith('.xlsx') && !f.startsWith('~'))
    .sort((a, b) => fs.statSync(path.join(exportsDir, b)).mtimeMs - fs.statSync(path.join(exportsDir, a)).mtimeMs);
  if (!files.length) { console.log('No Excel files found'); process.exit(1); }

  const file = path.join(exportsDir, files[0]);
  console.log('Reading:', files[0]);
  console.log('---');

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);

  const sheet = workbook.getWorksheet('FootprintData');
  const rows = [];

  sheet.eachRow((row, rowNum) => {
    if (rowNum === 1) return; // skip header
    rows.push({
      Candle_Time: row.getCell(1).value,
      Bid_Volume:  row.getCell(2).value,
      Ask_Volume:  row.getCell(3).value,
    });
  });

  // Print first 30 rows
  console.log(`Total rows: ${rows.length}\n`);
  console.log('First 30 rows:');
  rows.slice(0, 30).forEach((r, i) => {
    console.log(`Row ${i+1}: Time=${r.Candle_Time} | Bid=${r.Bid_Volume} | Ask=${r.Ask_Volume}`);
  });

  // Show candle grouping
  console.log('\n--- Candle Groups ---');
  let lastTime = null;
  let candleNum = 0;
  let barCount = 0;
  rows.forEach(r => {
    if (r.Candle_Time !== lastTime) {
      if (lastTime) console.log(`  Candle ${candleNum} [${lastTime}]: ${barCount} bars`);
      candleNum++;
      barCount = 0;
      lastTime = r.Candle_Time;
    }
    barCount++;
  });
  if (lastTime) console.log(`  Candle ${candleNum} [${lastTime}]: ${barCount} bars`);
})();
