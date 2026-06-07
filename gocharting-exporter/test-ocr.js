require('dotenv').config();
const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const path = require('path');

(async () => {
  const sessionDir = 'screenshots/session_2026-06-06_15-25-49';
  const file = path.join(__dirname, sessionDir, 'candles_1of16_2026-06-06_15-25-49.png');

  console.log('Running OCR on:', file);

  // Preprocess: grayscale + contrast + upscale for better OCR accuracy
  const processedPath = path.join(__dirname, 'screenshots', 'ocr_test_processed.png');
  await sharp(file)
    .grayscale()
    .normalize()
    .sharpen()
    .resize({ width: 3738, kernel: sharp.kernel.lanczos3 }) // 2x upscale
    .toFile(processedPath);

  const { data } = await Tesseract.recognize(processedPath, 'eng', {
    tessedit_char_whitelist: '0123456789 \n',
  });

  console.log('\nRAW OCR TEXT:\n');
  console.log(data.text);

  // Parse bid/ask pairs — look for lines with 2 numbers separated by space
  const lines = data.text.split('\n').map(l => l.trim()).filter(Boolean);
  const pairs = [];
  for (const line of lines) {
    const nums = line.match(/\d+/g);
    if (nums && nums.length === 2) {
      pairs.push({ bid: parseInt(nums[0]), ask: parseInt(nums[1]) });
    }
  }

  console.log('\nEXTRACTED BID/ASK PAIRS:');
  pairs.forEach((p, i) => console.log(`  Level ${i + 1}: Bid=${p.bid} Ask=${p.ask}`));
})();
