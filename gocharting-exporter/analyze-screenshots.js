require('dotenv').config();
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

(async () => {
  // Get all session folders, pick latest
  const ssDir = path.join(__dirname, 'screenshots');
  const sessions = fs.readdirSync(ssDir).filter(f => f.startsWith('session_')).sort().reverse();
  if (!sessions.length) { console.log('No sessions found'); process.exit(1); }

  const sessionDir = path.join(ssDir, sessions[0]);
  const files = fs.readdirSync(sessionDir).filter(f => f.endsWith('.png')).sort();
  console.log('Session:', sessions[0]);
  console.log('---');

  for (const file of files) {
    const { data, info } = await sharp(path.join(sessionDir, file)).raw().toBuffer({ resolveWithObject: true });

    // Sample ONLY the inner candle body area (avoid axes, grid lines, UI)
    // Chart body: x 5%-85%, y 10%-85%
    const xStart = Math.floor(info.width * 0.05);
    const xEnd   = Math.floor(info.width * 0.85);
    const yStart = Math.floor(info.height * 0.10);
    const yEnd   = Math.floor(info.height * 0.85);

    let totalPixels = 0;
    let coloredPixels = 0;     // non-white pixels
    let darkPixels = 0;        // dark pixels = text (imbalance numbers are dark/colored text)
    let redPixels = 0;
    let greenPixels = 0;

    for (let y = yStart; y < yEnd; y += 3) {
      for (let x = xStart; x < xEnd; x += 3) {
        const idx = (y * info.width + x) * info.channels;
        const r = data[idx], g = data[idx+1], b = data[idx+2];
        totalPixels++;
        if (!(r > 235 && g > 235 && b > 235)) coloredPixels++;
        if (r < 100 && g < 100 && b < 100) darkPixels++;       // black/dark text
        if (r > 150 && g < 100 && b < 100) redPixels++;        // red candle/text
        if (g > 150 && r < 150 && b < 150) greenPixels++;      // green candle/text
      }
    }

    const pct = (n) => ((n / totalPixels) * 100).toFixed(1) + '%';
    console.log(`${file}`);
    console.log(`  Size: ${(fs.statSync(path.join(sessionDir, file)).size / 1024).toFixed(0)}KB | Colored: ${pct(coloredPixels)} | Dark text: ${pct(darkPixels)} | Red: ${pct(redPixels)} | Green: ${pct(greenPixels)}`);
  }
})();
