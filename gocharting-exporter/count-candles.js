require('dotenv').config();
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

(async () => {
  // Get latest screenshot
  const dir = path.join(__dirname, 'screenshots');
  const files = fs.readdirSync(dir)
    .filter(f => f.match(/^chart_\d{4}-\d{2}-\d{2}_/) && f.endsWith('.png'))
    .sort()
    .reverse();

  if (!files.length) {
    console.log('No screenshots found');
    process.exit(1);
  }

  const latest = path.join(dir, files[0]);
  console.log('Analyzing:', files[0]);

  const { data, info } = await sharp(latest)
    .raw()
    .toBuffer({ resolveWithObject: true });

  console.log(`Image size: ${info.width} x ${info.height}, channels: ${info.channels}`);

  // Scan a horizontal row at 60% height (middle of candle bodies)
  // Look for color transitions that indicate candle edges
  const scanY = Math.floor(info.height * 0.5);
  const rowPixels = [];

  for (let x = 0; x < info.width; x++) {
    const idx = (scanY * info.width + x) * info.channels;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    rowPixels.push({ x, r, g, b });
  }

  // Detect candle wicks/bodies by finding vertical colored columns
  // GoCharting footprint: green candles = greenish, red = reddish, wicks = thin lines
  // Count transitions between background and candle colors
  const bgR = rowPixels[10].r;
  const bgG = rowPixels[10].g;
  const bgB = rowPixels[10].b;
  console.log(`Background color sample: rgb(${bgR},${bgG},${bgB})`);

  // Mark pixels that differ significantly from background
  let inCandle = false;
  let candleCount = 0;
  let candleWidths = [];
  let candleStart = 0;

  for (let x = 0; x < info.width; x++) {
    const { r, g, b } = rowPixels[x];
    const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    const isCandle = diff > 30;

    if (isCandle && !inCandle) {
      inCandle = true;
      candleStart = x;
    } else if (!isCandle && inCandle) {
      inCandle = false;
      const width = x - candleStart;
      if (width > 3) { // ignore noise
        candleCount++;
        candleWidths.push(width);
      }
    }
  }

  console.log(`\nDetected candles: ${candleCount}`);
  if (candleWidths.length > 0) {
    const avgWidth = Math.round(candleWidths.reduce((a, b) => a + b, 0) / candleWidths.length);
    console.log(`Average candle width: ${avgWidth}px`);
    console.log(`Candle widths: ${candleWidths.join(', ')}`);
  }

  // Also scan multiple rows to get better estimate
  console.log('\n--- Multi-row scan ---');
  const scanRows = [0.3, 0.4, 0.5, 0.6, 0.7].map(r => Math.floor(info.height * r));
  for (const y of scanRows) {
    let count = 0;
    let inside = false;
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * info.channels;
      const diff = Math.abs(data[idx] - bgR) + Math.abs(data[idx+1] - bgG) + Math.abs(data[idx+2] - bgB);
      if (diff > 30 && !inside) { inside = true; }
      else if (diff <= 30 && inside) { inside = false; count++; }
    }
    console.log(`Row ${y} (${Math.round(y/info.height*100)}%): ~${count} candles`);
  }
})();
