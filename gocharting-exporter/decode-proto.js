/**
 * Manual protobuf decoder for GoCharting FOOTPRINT/V2 frames.
 * 
 * Frame structure (from hex analysis):
 *   [0]       = 0x6D ('m') - frame type marker
 *   [1..4]    = 4 bytes big-endian: flags/length info
 *   [5..]     = header string "FOOTPRINT/V2~<uuid>~<req_id>~b"
 *   then 0x0A = protobuf field 1 (message start)
 *   then the actual protobuf payload
 */

const fs = require('fs');
const path = require('path');

// Read a varint from buffer at offset, return { value, bytesRead }
function readVarint(buf, offset) {
  let value = 0n;
  let shift = 0n;
  let bytesRead = 0;
  while (offset < buf.length) {
    const byte = buf[offset++];
    bytesRead++;
    value |= BigInt(byte & 0x7F) << shift;
    shift += 7n;
    if ((byte & 0x80) === 0) break;
  }
  // Convert to signed 64-bit (zigzag not used here, but handle negative)
  if (value > 0x7FFFFFFFFFFFFFFFn) value = value - 0x10000000000000000n;
  return { value: Number(value), bytesRead };
}

// Parse a length-delimited bytes/string field
function readLenDelim(buf, offset) {
  const { value: len, bytesRead } = readVarint(buf, offset);
  offset += bytesRead;
  const data = buf.slice(offset, offset + len);
  return { data, bytesRead: bytesRead + len };
}

// Find the start of the protobuf payload after the ASCII header
function findProtoStart(buf) {
  // Header ends after "FOOTPRINT/V2~...~b" then 0x0A starts the proto
  // The header is ASCII text ending with "~b"
  for (let i = 5; i < Math.min(buf.length, 200); i++) {
    if (buf[i] === 0x7E && buf[i + 1] === 0x62) { // "~b"
      return i + 2; // start of protobuf after "~b"
    }
  }
  return -1;
}

// Decode one protobuf message, return array of { fieldNum, wireType, value }
function decodeProto(buf, start, end) {
  const fields = [];
  let pos = start;
  end = end || buf.length;

  while (pos < end) {
    const tagResult = readVarint(buf, pos);
    pos += tagResult.bytesRead;
    const tag = tagResult.value;
    const fieldNum = tag >>> 3;
    const wireType = tag & 0x07;

    if (wireType === 0) { // varint
      const { value, bytesRead } = readVarint(buf, pos);
      pos += bytesRead;
      fields.push({ fieldNum, wireType, value });
    } else if (wireType === 2) { // length-delimited
      const { value: len, bytesRead: lb } = readVarint(buf, pos);
      pos += lb;
      const data = buf.slice(pos, pos + len);
      pos += len;
      fields.push({ fieldNum, wireType, data, str: data.toString('utf8') });
    } else if (wireType === 1) { // 64-bit
      pos += 8;
    } else if (wireType === 5) { // 32-bit
      pos += 4;
    } else {
      break; // unknown wire type, stop
    }
  }
  return fields;
}

// Parse a FOOTPRINT frame buffer and extract candle data
function parseFootprintFrame(buf) {
  const protoStart = findProtoStart(buf);
  if (protoStart < 0) {
    console.error('Could not find proto start');
    return [];
  }

  // The outer message has field 1 = inner message (the DayData container)
  const outerFields = decodeProto(buf, protoStart);

  const results = [];

  for (const f of outerFields) {
    if (f.wireType !== 2) continue;

    // Look for field 2 = repeated DayCandles (contains the date string + candle array)
    const dayFields = decodeProto(f.data, 0);

    let dayDate = null;
    for (const df of dayFields) {
      if (df.wireType === 2 && df.str && /^\d{4}-\d{2}-\d{2}$/.test(df.str.trim())) {
        dayDate = df.str.trim();
      }
    }

    // Each repeated field with wireType=2 that contains a timestamp string is a candle
    for (const df of dayFields) {
      if (df.wireType !== 2) continue;

      const candleFields = decodeProto(df.data, 0);

      // Find timestamp field (ISO string like "2026-06-01T18:00:00-04:00")
      let timestamp = null;
      for (const cf of candleFields) {
        if (cf.wireType === 2 && cf.str && /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(cf.str)) {
          timestamp = cf.str.trim();
        }
      }

      if (!timestamp) continue;

      // Now parse each price level sub-message within candle
      for (const cf of candleFields) {
        if (cf.wireType !== 2) continue;

        const levelFields = decodeProto(cf.data, 0);

        // A price level has: price (varint), bid_vol (varint), ask_vol (varint)
        const varints = levelFields.filter(lf => lf.wireType === 0).map(lf => lf.value);

        if (varints.length >= 2) {
          // Typically: [price_tick, bid, ask] or [bid, ask]
          // From hex analysis field pattern: \b<price>\u0010<bid>\u0018<ask>
          // field 1=price, field 2=bid, field 3=ask
          const priceField = levelFields.find(lf => lf.fieldNum === 1 && lf.wireType === 0);
          const bidField   = levelFields.find(lf => lf.fieldNum === 2 && lf.wireType === 0);
          const askField   = levelFields.find(lf => lf.fieldNum === 3 && lf.wireType === 0);

          if (bidField && askField && (bidField.value > 0 || askField.value > 0)) {
            results.push({
              timestamp,
              price_tick: priceField ? priceField.value : null,
              bid: bidField.value,
              ask: askField.value,
            });
          }
        }
      }
    }
  }

  return results;
}

// Test on captured frames
const framesDir = path.join(__dirname, 'screenshots', 'proto_frames');
const frameFiles = fs.readdirSync(framesDir).filter(f => f.endsWith('.bin')).sort();

console.log(`Found ${frameFiles.length} frame files\n`);

for (const fname of frameFiles) {
  const buf = fs.readFileSync(path.join(framesDir, fname));
  console.log(`\n=== ${fname} (${buf.length} bytes) ===`);

  const rows = parseFootprintFrame(buf);
  console.log(`Extracted ${rows.length} price levels`);

  if (rows.length > 0) {
    // Group by timestamp
    const byTime = {};
    for (const r of rows) {
      if (!byTime[r.timestamp]) byTime[r.timestamp] = [];
      byTime[r.timestamp].push(r);
    }
    for (const [ts, levels] of Object.entries(byTime)) {
      const totalBid = levels.reduce((s, l) => s + l.bid, 0);
      const totalAsk = levels.reduce((s, l) => s + l.ask, 0);
      console.log(`  ${ts} → ${levels.length} price levels, total bid=${totalBid}, total ask=${totalAsk}`);
    }
  }
}
