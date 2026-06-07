const fs = require('fs');
const path = require('path');
const { decodeFootprintFrame } = require('./services/footprint.service');

const framesDir = path.join(__dirname, 'screenshots', 'proto_frames');
const files = fs.readdirSync(framesDir).filter(f => f.endsWith('.bin')).sort();

for (const fname of files) {
  const buf = fs.readFileSync(path.join(framesDir, fname));
  console.log(`\n=== ${fname} (${buf.length} bytes) ===`);

  // Test findProtoStart manually
  let protoStart = -1;
  for (let i = 5; i < Math.min(buf.length, 200); i++) {
    if (buf[i] === 0x7E && buf[i + 1] === 0x62) protoStart = i + 2;
  }
  console.log('Header:', buf.slice(0, protoStart).toString('utf8').replace(/[\x00-\x08\x0b-\x1f]/g, '.'));
  console.log('protoStart:', protoStart);
  console.log('Bytes at proto start (hex):', buf.slice(protoStart, protoStart + 20).toString('hex'));
  console.log('Bytes at proto start (utf8):', buf.slice(protoStart, protoStart + 50).toString('utf8').replace(/[\x00-\x1f]/g, '.'));

  const rows = decodeFootprintFrame(buf);
  console.log('Rows decoded:', rows.length);
  if (rows.length > 0) rows.slice(0, 3).forEach(r => console.log(' ', JSON.stringify(r)));
}
