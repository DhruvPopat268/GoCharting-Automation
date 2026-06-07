const fs = require('fs');
const path = require('path');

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
      fields.push({ fn, wt, val: Number(vr.value > 0x7FFFFFFFFFFFFFFFn ? vr.value - 0x10000000000000000n : vr.value) });
    } else if (wt === 2) {
      const lr = readVarint(buf, pos); pos = lr.end;
      const len = Number(lr.value);
      if (pos + len > end) break;
      const data = buf.slice(pos, pos + len); pos += len;
      fields.push({ fn, wt, data, len });
    } else if (wt === 1) { pos += 8; }
      else if (wt === 5) { pos += 4; }
      else break;
  }
  return fields;
}

function findProtoStart(buf) {
  let last = -1;
  for (let i = 5; i < Math.min(buf.length, 200); i++) {
    if (buf[i] === 0x7E && buf[i + 1] === 0x62) last = i + 2;
  }
  return last;
}

const buf = fs.readFileSync(path.join(__dirname, 'screenshots/proto_frames/footprint_frame_3.bin'));
const protoStart = findProtoStart(buf);
console.log('protoStart:', protoStart);

// Level 0
const L0 = parseMsg(buf, protoStart);
console.log('\n=== Level 0 fields ===');
L0.forEach(f => {
  if (f.wt === 0) console.log(`  fn=${f.fn} wt=${f.wt} val=${f.val}`);
  else console.log(`  fn=${f.fn} wt=${f.wt} len=${f.len} str="${f.data.slice(0,30).toString('utf8').replace(/[\x00-\x1f]/g,'.')}"`);
});

// Level 1 — expand each L0 bytes field
for (const f0 of L0) {
  if (f0.wt !== 2) continue;
  const L1 = parseMsg(f0.data);
  console.log(`\n=== Level 1 (L0.fn=${f0.fn}, len=${f0.len}) ===`);
  L1.forEach(f => {
    if (f.wt === 0) console.log(`  fn=${f.fn} wt=${f.wt} val=${f.val}`);
    else console.log(`  fn=${f.fn} wt=${f.wt} len=${f.len} str="${f.data.slice(0,40).toString('utf8').replace(/[\x00-\x1f]/g,'.')}"`);
  });

  // Level 2
  for (const f1 of L1) {
    if (f1.wt !== 2) continue;
    const L2 = parseMsg(f1.data);
    console.log(`\n  === Level 2 (L1.fn=${f1.fn}, len=${f1.len}) ===`);
    L2.slice(0, 8).forEach(f => {
      if (f.wt === 0) console.log(`    fn=${f.fn} wt=${f.wt} val=${f.val}`);
      else console.log(`    fn=${f.fn} wt=${f.wt} len=${f.len} str="${f.data.slice(0,50).toString('utf8').replace(/[\x00-\x1f]/g,'.')}"`);
    });
    if (L2.length > 8) console.log(`    ... +${L2.length - 8} more fields`);
  }
}
