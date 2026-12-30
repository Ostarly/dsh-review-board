// Sample the same visible area in comparison coordinates, excluding canvas padding.
function sample(asset, rect, area, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  const sx = asset.width / rect.width,
    sy = asset.height / rect.height;
  ctx.drawImage(
    asset.bitmap,
    (area.x - rect.x) * sx,
    (area.y - rect.y) * sy,
    area.width * sx,
    area.height * sy,
    0,
    0,
    width,
    height,
  );
  const data = ctx.getImageData(0, 0, width, height).data;
  const freq = new Map();
  let common = 0,
    max = 0;
  for (let i = 0; i < data.length; i += 4) {
    const color = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    const count = (freq.get(color) || 0) + 1;
    freq.set(color, count);
    if (count > max) {
      max = count;
      common = color;
    }
  }
  return { data, color: '#' + common.toString(16).padStart(6, '0').toUpperCase() };
}

export function measureRegion({ layout, designImage, actualImage }, side, region) {
  const { designRect: d, actualRect: a } = layout;
  const rect = layout[`${side}Rect`];
  const left = region.x * rect.width,
    top = region.y * rect.height;
  const w = region.width * rect.width,
    h = region.height * rect.height;
  const bounds = { x: Math.round(left), y: Math.round(top), w: Math.round(w), h: Math.round(h) };
  const x = Math.max(rect.x + left, d.x, a.x),
    y = Math.max(rect.y + top, d.y, a.y);
  const width = Math.min(rect.x + left + w, d.x + d.width, a.x + a.width) - x;
  const height = Math.min(rect.y + top + h, d.y + d.height, a.y + a.height) - y;
  if (width <= 0 || height <= 0) return { bounds };
  const scale = Math.min(1, 256 / Math.max(width, height));
  const cols = Math.max(1, Math.round(width * scale)),
    rows = Math.max(1, Math.round(height * scale));
  const area = { x, y, width, height };
  const design = sample(designImage, d, area, cols, rows);
  const actual = sample(actualImage, a, area, cols, rows);
  let changed = 0;
  for (let i = 0; i < design.data.length; i += 4) {
    for (let channel = i; channel < i + 3; channel++) {
      if (Math.abs(design.data[channel] - actual.data[channel]) > 12) {
        changed++;
        break;
      }
    }
  }
  return {
    bounds,
    sample: {
      design: design.color,
      actual: actual.color,
      ratio: Math.round((changed * 1000) / (rows * cols)) / 10,
    },
  };
}
