import { deflateSync } from "node:zlib";
import { writeFile } from "node:fs/promises";

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function createIcon(size) {
  const pixels = Buffer.alloc((size * 4 + 1) * size);
  const colors = { green: [11, 75, 71, 255], cream: [245, 241, 232, 255] };
  const set = (x, y, color) => {
    const offset = y * (size * 4 + 1) + 1 + x * 4;
    pixels.set(color, offset);
  };
  const insideRoundedSquare = (x, y) => {
    const margin = size * .19, radius = size * .18;
    const cx = Math.max(margin + radius, Math.min(x, size - margin - radius));
    const cy = Math.max(margin + radius, Math.min(y, size - margin - radius));
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
  };
  for (let y = 0; y < size; y++) {
    pixels[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let color = colors.green;
      if (insideRoundedSquare(x, y)) color = colors.cream;
      const dx = (x - size / 2) / (size * .24);
      const dy = (y - size / 2) / (size * .14);
      const almond = Math.abs(dy) <= 1 - Math.abs(dx);
      const inner = Math.abs(dy / .62) <= 1 - Math.abs(dx / .78);
      if (almond) color = colors.green;
      if (inner) color = colors.cream;
      if (dx * dx + dy * dy < .12) color = colors.green;
      set(x, y, color);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

await writeFile("favicon-32.png", createIcon(32));
await writeFile("apple-touch-icon.png", createIcon(180));
