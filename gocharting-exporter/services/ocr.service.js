const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const TEMP_DIR = path.join(__dirname, '..', 'screenshots', 'ocr_temp');

async function preprocessImage(inputPath) {
  if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
  const outputPath = path.join(TEMP_DIR, path.basename(inputPath));
  await sharp(inputPath)
    .grayscale()
    .normalize()
    .sharpen()
    .resize({ width: 3738, kernel: sharp.kernel.lanczos3 })
    .toFile(outputPath);
  return outputPath;
}

// Extract all bid/ask pairs — lines with exactly 2 numbers
function extractPairs(ocrText) {
  const lines = ocrText.split('\n').map(l => l.trim()).filter(Boolean);
  const pairs = [];
  for (const line of lines) {
    const nums = line.match(/\b(\d{2,6})\b/g);
    if (nums && nums.length === 2) {
      const bid = parseInt(nums[0]);
      const ask = parseInt(nums[1]);
      if (bid > 0 && ask > 0 && bid < 999999 && ask < 999999) {
        pairs.push({ bid, ask });
      }
    }
  }
  return pairs;
}

// Format UTC date to YYYY-MM-DD HH:00 floored to hour
function formatTime(date) {
  const d = new Date(date);
  d.setMinutes(0, 0, 0);
  const yyyy = d.getUTCFullYear();
  const mm   = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd   = String(d.getUTCDate()).padStart(2, '0');
  const hh   = String(d.getUTCHours()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:00`;
}

// screenshotTime — exact UTC time the screenshot was centered on (newest candle = rightmost)
// candlesPerScreen — how many candles visible per screenshot (3)
async function processScreenshot(screenshotPath, screenshotTime, candlesPerScreen) {
  console.log(`[OCR] Processing: ${path.basename(screenshotPath)}`);

  const processedPath = await preprocessImage(screenshotPath);
  const { data } = await Tesseract.recognize(processedPath, 'eng', {
    tessedit_char_whitelist: '0123456789 \n',
  });

  const pairs = extractPairs(data.text);
  console.log(`[OCR] Extracted ${pairs.length} bid/ask pairs`);

  const rows = [];
  const basePerCandle = Math.floor(pairs.length / candlesPerScreen);
  const remainder     = pairs.length % candlesPerScreen;

  let pairIdx = 0;
  for (let c = 0; c < candlesPerScreen; c++) {
    // c=0 newest (rightmost), c=1 one hour older, c=2 two hours older
    const count = basePerCandle + (c === 0 ? remainder : 0);
    const candlePairs = pairs.slice(pairIdx, pairIdx + count);
    pairIdx += count;

    const candleTime = new Date(screenshotTime.getTime() - c * 60 * 60 * 1000);
    const timeStr = formatTime(candleTime);

    candlePairs.forEach((pair) => {
      rows.push({
        Candle_Time: timeStr,
        Bid_Volume:  pair.bid,
        Ask_Volume:  pair.ask,
      });
    });
  }

  return rows;
}

module.exports = { processScreenshot };
