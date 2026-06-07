/**
 * GoCharting FOOTPRINT/V2 — Protobuf decoder & WebSocket extractor.
 *
 * Confirmed proto structure (from analyze-proto.js):
 *   Outer field 1 (bytes) → Metadata: exchange/symbol/interval strings
 *   Outer field 2 (repeated bytes) → DayData per trading day
 *     field 1 (string) = date "YYYY-MM-DD"
 *     field 2 (bytes) → CandleContainer
 *       field 1 (string) = ISO timestamp "2026-06-02T18:00:00-04:00"
 *       field 6 (repeated bytes) → PriceLevel
 *         field 1 (varint) = price tick (/1000 = actual price)
 *         field 2 (bytes) → BidSide  { field 1 = lots }
 *         field 3 (bytes) → AskSide  { field 1 = lots }
 */

require('dotenv').config();
const { chromium } = require('playwright');

// ── Protobuf helpers ──────────────────────────────────────────────────────────

function readVarint(buf, pos) {
  let value = 0n, shift = 0n, i = pos;
  while (i < buf.length) {
    const b = buf[i++];
    value |= BigInt(b & 0x7F) << shift;
    shift += 7n;
    if ((b & 0x80) === 0) break;
  }
  return { value, end: i };
}

function parseMsg(buf, start, end) {
  const fields = [];
  let pos = start ?? 0;
  end = end ?? buf.length;
  while (pos < end) {
    const tr = readVarint(buf, pos);
    if (tr.end > end) break;
    const tag = Number(tr.value);
    const fn = tag >>> 3, wt = tag & 7;
    pos = tr.end;
    if (wt === 0) {
      const vr = readVarint(buf, pos); pos = vr.end;
      const raw = vr.value;
      fields.push({ fn, wt, val: Number(raw > 0x7FFFFFFFFFFFFFFFn ? raw - 0x10000000000000000n : raw) });
    } else if (wt === 2) {
      const lr = readVarint(buf, pos); pos = lr.end;
      const len = Number(lr.value);
      if (pos + len > end) break;
      const data = buf.slice(pos, pos + len); pos += len;
      fields.push({ fn, wt, data });
    } else if (wt === 1) { pos += 8; }
      else if (wt === 5) { pos += 4; }
      else break;
  }
  return fields;
}

function findProtoStart(buf) {
  // Find last "~b" (0x7E 0x62) in first 200 bytes — proto data starts right after
  let last = -1;
  for (let i = 5; i < Math.min(buf.length, 200); i++) {
    if (buf[i] === 0x7E && buf[i + 1] === 0x62) last = i + 2;
  }
  return last;
}

// ── Decoder ───────────────────────────────────────────────────────────────────

function decodeFootprintFrame(buf) {
  const protoStart = findProtoStart(buf);
  if (protoStart < 0) return [];

  const rows = [];

  // Level 0: single field 1 wraps the payload
  const level0 = parseMsg(buf, protoStart);

  for (const f0 of level0) {
    if (f0.wt !== 2) continue;

    // Level 1: contains field 2 (repeated DayData)
    const level1 = parseMsg(f0.data);

    for (const f1 of level1) {
      if (f1.fn !== 2 || f1.wt !== 2) continue;

      // Level 2: DayData — field 1 = date string, field 2 = CandleContainer
      const level2 = parseMsg(f1.data);

      for (const f2 of level2) {
        if (f2.fn !== 2 || f2.wt !== 2) continue;

        // Level 3: CandleContainer — field 1 = ISO timestamp, field 6 = price levels
        const level3 = parseMsg(f2.data);

        // Find timestamp
        let candleTime = null;
        for (const f3 of level3) {
          if (f3.wt === 2 && f3.data) {
            const s = f3.data.toString('utf8');
            if (/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(s)) {
              const dt = new Date(s.trim());
              if (!isNaN(dt.getTime())) {
                candleTime = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth()+1).padStart(2,'0')}-${String(dt.getUTCDate()).padStart(2,'0')} ${String(dt.getUTCHours()).padStart(2,'0')}:00`;
              }
              break;
            }
          }
        }
        if (!candleTime) continue;

        // Collect price levels (field 6)
        for (const f3 of level3) {
          if (f3.fn !== 6 || f3.wt !== 2) continue;

          const lvl = parseMsg(f3.data);
          const priceF = lvl.find(x => x.fn === 1 && x.wt === 0);
          const bidF   = lvl.find(x => x.fn === 2 && x.wt === 2);
          const askF   = lvl.find(x => x.fn === 3 && x.wt === 2);
          if (!priceF) continue;

          const price = priceF.val / 1000;
          let bid_lots = 0, ask_lots = 0;

          if (bidF) {
            const bs = parseMsg(bidF.data);
            const bl = bs.find(x => x.fn === 1 && x.wt === 0);
            if (bl) bid_lots = bl.val;
          }
          if (askF) {
            const as_ = parseMsg(askF.data);
            const al = as_.find(x => x.fn === 1 && x.wt === 0);
            if (al) ask_lots = al.val;
          }

          if (bid_lots > 0 || ask_lots > 0) {
            rows.push({ candle_time: candleTime, price, bid_lots, ask_lots });
          }
        }
      }
    }
  }

  return rows;
}

// ── Browser / WS extractor ────────────────────────────────────────────────────

async function extractFootprintData() {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  const allRows = [];
  const receivedDates = new Set();

  page.on('websocket', (ws) => {
    ws.on('framereceived', frame => {
      const payload = frame.payload;
      if (typeof payload === 'string') return;
      const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
      const header = buf.slice(0, 60).toString('utf8');
      if (!header.includes('FOOTPRINT')) return;

      const rows = decodeFootprintFrame(buf);
      if (rows.length > 0) {
        const date = rows[0].candle_time.substring(0, 10);
        if (!receivedDates.has(date)) {
          receivedDates.add(date);
          console.log(`[WS] Decoded ${rows.length} price levels for ${date}`);
        }
        allRows.push(...rows);
      }
    });
  });

  await page.goto('https://gocharting.com/sign-in', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input.auth-input');
  await page.fill('input[type="email"].auth-input', process.env.GOCHARTING_EMAIL);
  await page.fill('input[type="password"].auth-input', process.env.GOCHARTING_PASSWORD);
  await page.click('button.auth-btn');
  await page.waitForURL(url => !url.toString().includes('/sign-in'), { timeout: 20000 });

  await page.goto(process.env.CHART_LAYOUT_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas#main', { timeout: 60000 });
  await page.waitForSelector('button:has-text("1h")', { timeout: 20000 });
  await page.click('button:has-text("1h")');

  console.log('[WS] Waiting for footprint data to load...');
  await page.waitForTimeout(12000);

  await browser.close();
  console.log(`[WS] Total: ${allRows.length} price levels across ${receivedDates.size} candles`);
  return allRows;
}

module.exports = { extractFootprintData, decodeFootprintFrame };
