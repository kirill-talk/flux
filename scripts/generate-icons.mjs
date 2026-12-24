import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function writePng(file, size, pixelFn) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x + 0.5, y + 0.5);
      const o = rowStart + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png);
}

// Rounded dark pewter square + sage outer ring + champagne lightning bolt
const bolt = [[0.55, 0.16], [0.30, 0.53], [0.47, 0.53], [0.40, 0.84], [0.70, 0.43], [0.53, 0.43], [0.55, 0.16]];
function insidePoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BG = hex('#292F37'), SAGE = hex('#7FC7B2'), GOLD = hex('#E2C285');

function makeIcon(size) {
  writePng(path.resolve('client/public', `icon-${size}.png`), size, (px, py) => {
    const x = px / size, y = py / size;
    let col = [0, 0, 0, 0];
    if (insidePoly(x, y, bolt)) col = [...GOLD, 255];
    const d = Math.hypot(x - 0.5, y - 0.5);
    if (d < 0.41 && d > 0.375) col = [...SAGE, 255];
    if (d < 0.375 && !insidePoly(x, y, bolt)) col = [...BG, 255];
    if (x < 0.06 || x > 0.94 || y < 0.06 || y > 0.94) col = [0, 0, 0, 0];
    return col;
  });
}
makeIcon(192);
makeIcon(512);
fs.writeFileSync('client/public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#292F37"/><circle cx="32" cy="32" r="25" fill="none" stroke="#7FC7B2" stroke-width="3"/><path d="M35 10 L19 34 H31 L26 54 L45 27 H33 Z" fill="#E2C285"/></svg>\n`);
console.log('Generated Flux PWA icons');
