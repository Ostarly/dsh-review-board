import { clamp } from './numbers.js';
export function rgbToHex(r, g, b) {
  const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** 3x3 average sample from an RGBA Uint8ClampedArray. */
export function sampleRgba(data, width, height, x, y, radius = 1) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  if (cx < 0 || cy < 0 || cx >= width || cy >= height) return null;
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  let count = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    const py = cy + dy;
    if (py < 0 || py >= height) continue;
    for (let dx = -radius; dx <= radius; dx++) {
      const px = cx + dx;
      if (px < 0 || px >= width) continue;
      const i = (py * width + px) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      a += data[i + 3];
      count++;
    }
  }
  if (count === 0) return null;
  const rgb = [r / count, g / count, b / count];
  return {
    r: rgb[0],
    g: rgb[1],
    b: rgb[2],
    a: a / count,
    hex: rgbToHex(rgb[0], rgb[1], rgb[2]),
    rgb: rgb.map((v) => Math.round(v)),
  };
}
