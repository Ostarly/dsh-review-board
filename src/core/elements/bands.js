import { rgb, contrast } from './color.js';

// Estimate the page colour from both margins, without assuming light mode.
function background(data, w, { top, bottom, right }) {
  const votes = new Map();
  let best = 0,
    colour = null;
  for (let y = top; y < bottom; y++)
    for (const x of [0, right - 1]) {
      const c = rgb(data, y * w + x);
      const n = (votes.get(c) || 0) + 1;
      votes.set(c, n);
      if (n > best) {
        best = n;
        colour = c;
      }
    }
  return best >= (bottom - top) * 0.55 ? colour : null;
}

// Look for multiple substantial colours distributed over the height, or
// texture throughout the band. A few antialiased text rows do not suffice.
function artwork(data, w, box, bg, right) {
  const { x, y, width, height } = box;
  if (width < right * 0.42 || height < Math.max(64, right * 0.23)) return false;
  const bins = new Uint32Array(4096);
  let ink = 0,
    busy = 0,
    textured = 0;
  for (let row = y; row < y + height; row++) {
    let edges = 0;
    let previous = bg;
    for (let col = x; col < x + width; col++) {
      const c = rgb(data, row * w + col);
      if (contrast(c, previous) > 32) edges++;
      previous = c;
      if (contrast(c, bg) <= 12) continue;
      ink++;
      bins[((c >> 12) & 0xf00) | ((c >> 8) & 0xf0) | ((c >> 4) & 15)]++;
    }
    if (edges >= 5) busy++;
    if (edges > width * 0.17) textured++;
  }
  if (ink < width * height * 0.16) return false;
  let colours = 0,
    largest = 0,
    spread = 0;
  for (const n of bins) {
    if (n >= ink * 0.012) colours++;
    if (n >= ink * 0.001) spread++;
    largest = Math.max(largest, n);
  }
  // Smooth gradients cover a wide palette but may have no hard edges.
  if (spread >= 24 && largest < ink * 0.22 && ink > width * height * 0.55) return true;
  return textured > height * 0.53 || (busy >= height * 0.3 && colours >= 4 && largest < ink * 0.86);
}

export function contentBands(data, w, clip) {
  const { top, bottom, right } = clip;
  const bg = background(data, w, clip);
  const bands = [];
  if (bg === null || right < 96) return { bands, bg };
  const gap = Math.max(3, Math.round(right * 0.016));
  let current;
  for (let y = top; y < bottom; y++) {
    let left = right,
      end = -1;
    for (let x = 0; x < right; x++) {
      if (contrast(rgb(data, y * w + x), bg) <= 12) continue;
      left = Math.min(left, x);
      end = x;
    }
    if (end - left < 2) continue;
    if (!current || y - current.y - current.height >= gap) {
      current = { x: left, y, width: end - left + 1, height: 1 };
      bands.push(current);
    } else {
      end = Math.max(end, current.x + current.width - 1);
      current.x = Math.min(current.x, left);
      current.width = end - current.x + 1;
      current.height = y - current.y + 1;
    }
  }
  for (const b of bands) b.image = artwork(data, w, b, bg, right);
  return { bands, bg };
}
