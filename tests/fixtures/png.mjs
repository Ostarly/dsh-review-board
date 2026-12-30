import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
// ---------- Minimal PNG encoder + fixtures ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([length, typeBuf, data, crc]);
}

function encodePng(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    pixels.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function makeImage(width, height, bg) {
  const data = Buffer.alloc(width * height * 4);
  const image = {
    width,
    height,
    data,
    rect(x, y, w, h, color) {
      for (let yy = Math.max(0, y); yy < Math.min(height, y + h); yy++) {
        for (let xx = Math.max(0, x); xx < Math.min(width, x + w); xx++) {
          const i = (yy * width + xx) * 4;
          data[i] = color[0];
          data[i + 1] = color[1];
          data[i + 2] = color[2];
          data[i + 3] = 255;
        }
      }
    },
  };
  image.rect(0, 0, width, height, bg);
  return image;
}

export function buildFixtures(artifactDir) {
  const width = 375;
  const height = 667;
  const bg = [242, 243, 247];
  const design = makeImage(width, height, bg);
  const actual = makeImage(width, height, bg);
  for (const img of [design, actual]) {
    img.rect(0, 0, width, 88, [255, 255, 255]);
    img.rect(20, 40, 120, 16, [32, 36, 43]);
    img.rect(335, 34, 20, 20, [91, 98, 112]);
    img.rect(20, 110, 335, 150, [221, 225, 232]);
    img.rect(21, 111, 333, 148, [255, 255, 255]);
    img.rect(36, 126, 44, 44, [124, 156, 245]);
    img.rect(92, 130, 120, 12, [45, 51, 61]);
    img.rect(92, 150, 80, 10, [138, 145, 158]);
    img.rect(36, 186, 303, 1, [228, 231, 238]);
    img.rect(36, 200, 200, 10, [201, 207, 217]);
    img.rect(20, 320, 335, 8, [217, 222, 231]);
    img.rect(20, 338, 280, 8, [217, 222, 231]);
    img.rect(130, 648, 115, 4, [32, 36, 43]);
  }
  // Design-specific
  design.rect(20, 290, 140, 16, [32, 36, 43]);
  design.rect(20, 560, 335, 48, [255, 77, 103]);
  design.rect(130, 577, 115, 14, [255, 255, 255]);
  design.rect(36, 122, 36, 36, [124, 156, 245]);

  // Actual differences: section title shifted 8px, extra badge, shorter button with moved label.
  actual.rect(20, 298, 140, 16, [32, 36, 43]);
  actual.rect(300, 122, 28, 28, [245, 158, 11]);
  actual.rect(20, 560, 335, 40, [255, 77, 103]);
  actual.rect(130, 573, 115, 14, [255, 255, 255]);

  // Re-draw shared bottom part that overlapped the shorter button in the actual image.
  actual.rect(20, 600, 335, 8, bg);

  const designBuffer = encodePng(width, height, design.data);
  const actualBuffer = encodePng(width, height, actual.data);
  fs.writeFileSync(path.join(artifactDir, 'design.png'), designBuffer);
  fs.writeFileSync(path.join(artifactDir, 'actual.png'), actualBuffer);
  return { designBuffer, actualBuffer };
}
