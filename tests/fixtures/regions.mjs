import { getCompareLayout } from '../../src/core/geometry/index.js';
export function makeRgba(width, height, fill = [240, 240, 240, 255]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return data;
}

export const frame = getCompareLayout({ width: 400, height: 800 }, { width: 400, height: 800 });
export function moving(kind, x, y, w, h, dx = 0, color = false) {
  const design = { x: x / 400, y: y / 800, width: w / 400, height: h / 800 };
  const actual = { ...design, x: (x + dx) / 400, y: (y - 10) / 800 };
  return {
    ...actual,
    design,
    actual,
    kind,
    pixels: 100,
    colors: [0xaab3cf, 0xffbc56],
    changed: color ? ['position', 'color'] : ['position'],
  };
}
