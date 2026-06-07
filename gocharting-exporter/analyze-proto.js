const fs = require('fs');
const path = require('path');

function readVarint(buf, pos) {
  let value = 0n;
  let shift = 0n;
  let i = pos;
  while (i < buf.length) {
    const b = buf[i++];
    value |= BigInt(b & 0x7F) << shift;
    shift += 7n;
    if ((b & 0x80) === 0) break;
  }
  return { value, end: i };
}

function parseMessage(buf, start, end, depth) {
  const indent = '  '.repeat(depth);
  let pos = start;
  end = end ?? buf.length;

  while (pos < end) {
    if (pos >= end) break;
    const tagR = readVarint(buf, pos);
    if (tagR.end >= end) break;
    const tag = Number(tagR.value);
    const fieldNum = tag >>> 3;
    const wireType = tag & 0x07;
    pos = tagR.end;

    if (wireType === 0) {
      const vr = readVarint(buf, pos);
      const val = Number(vr.value > 0x7FFFFFFFFFFFFFFFn ? vr.value - 0x10000000000000000n : vr.value);
      console.log(`${indent}field ${fieldNum} (varint) = ${val}`);
      pos = vr.end;
    } else if (wireType === 2) {
      const lr = readVarint(buf, pos);
      const len = Number(lr.value);
      pos = lr.end;
      const data = buf.slice(pos, pos + len);
      pos += len;

      // Try to display as UTF-8 string
      const str = data.toString('utf8');
      const isPrintable = /^[\x09\x0a\x0d\x20-\x7e\u00a0-\ufffd]*$/.test(str) && str.length > 0;

      if (isPrintable && str.length < 60) {
        console.log(`${indent}field ${fieldNum} (bytes, ${len}) = "${str}"`);
      } else {
        console.log(`${indent}field ${fieldNum} (bytes, ${len}) hex=${data.slice(0, 16).toString('hex')}...`);
        // Try to recursively parse as sub-message if depth < 5
        if (depth < 4 && len > 2) {
          try {
            parseMessage(data, 0, data.length, depth + 1);
          } catch (_) {}
        }
      }
    } else if (wireType === 1) {
      console.log(`${indent}field ${fieldNum} (64-bit) = ${buf.slice(pos, pos + 8).toString('hex')}`);
      pos += 8;
    } else if (wireType === 5) {
      console.log(`${indent}field ${fieldNum} (32-bit) = ${buf.slice(pos, pos + 4).toString('hex')}`);
      pos += 4;
    } else {
      console.log(`${indent}UNKNOWN wireType ${wireType} at pos ${pos}`);
      break;
    }
  }
}

// Find proto start after "~b" header
function findProtoStart(buf) {
  for (let i = 5; i < Math.min(buf.length, 200); i++) {
    if (buf[i] === 0x7E && buf[i + 1] === 0x62) return i + 2;
  }
  return -1;
}

const framesDir = path.join(__dirname, 'screenshots', 'proto_frames');
const fname = 'footprint_frame_3.bin'; // Smallest one for easier analysis
const buf = fs.readFileSync(path.join(framesDir, fname));
console.log(`=== Analyzing ${fname} (${buf.length} bytes) ===\n`);

// Print raw header
const headerEnd = findProtoStart(buf);
console.log('Header:', buf.slice(0, headerEnd).toString('utf8'));
console.log('Proto starts at offset:', headerEnd);
console.log('\n--- PROTO FIELDS (first 3000 bytes) ---\n');

parseMessage(buf, headerEnd, Math.min(headerEnd + 3000, buf.length), 0);
