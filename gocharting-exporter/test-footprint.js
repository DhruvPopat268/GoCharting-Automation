require('dotenv').config();
const { extractFootprintData } = require('./services/footprint.service');
const { generateExcel } = require('./services/excel.service');

(async () => {
  console.log('[Test] Starting footprint data extraction...\n');

  const rows = await extractFootprintData();

  if (rows.length === 0) {
    console.error('[Test] No rows extracted. Check decoder.');
    process.exit(1);
  }

  // Show sample
  console.log('\n[Test] Sample rows (first 10):');
  rows.slice(0, 10).forEach(r =>
    console.log(`  ${r.candle_time} | price=${r.price} | bid=${r.bid_lots} | ask=${r.ask_lots}`)
  );

  // Group by candle time to show summary
  const byCandle = {};
  for (const r of rows) {
    if (!byCandle[r.candle_time]) byCandle[r.candle_time] = { bid: 0, ask: 0, levels: 0 };
    byCandle[r.candle_time].bid += r.bid_lots;
    byCandle[r.candle_time].ask += r.ask_lots;
    byCandle[r.candle_time].levels++;
  }
  console.log('\n[Test] Candle summary:');
  for (const [time, data] of Object.entries(byCandle)) {
    console.log(`  ${time} → ${data.levels} price levels, total bid=${data.bid}, total ask=${data.ask}`);
  }

  // Write to Excel
  const excelRows = rows.map(r => ({
    Candle_Time: r.candle_time,
    Price:       r.price,
    Bid_Volume:  r.bid_lots,
    Ask_Volume:  r.ask_lots,
  }));

  const { filename } = await generateExcel(excelRows);
  console.log(`\n[Test] ✅ Excel saved: ${filename}`);
})();
