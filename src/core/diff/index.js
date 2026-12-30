/**
 * Pure pixel-diff and candidate-region clustering.
 * Both inputs are RGBA buffers on the exact same grid (the comparison space).
 */

import { clamp } from '../geometry/index.js';
import { matchElements } from '../elements/index.js';

function readOptions(options) {
  return {
    threshold: clamp(Number(options.threshold ?? 28), 1, 254),
    ignoreTop: Math.max(0, Math.round(Number(options.ignoreTop ?? 0))),
    ignoreBottom: Math.max(0, Math.round(Number(options.ignoreBottom ?? 0))),
    blockSize: Math.max(2, Math.round(Number(options.blockSize ?? 8))),
    minBlockPixels: Math.max(1, Math.round(Number(options.minBlockPixels ?? 5))),
    minRegionPixels: Math.max(1, Math.round(Number(options.minRegionPixels ?? 12))),
    maxRegions: Math.max(1, Math.round(Number(options.maxRegions ?? 12))),
  };
}

/**
 * @param {Uint8ClampedArray} designData RGBA
 * @param {Uint8ClampedArray} actualData RGBA
 * @param {number} width
 * @param {number} height
 * @param {object} options
 * @returns {{width:number,height:number,changedPixels:number,comparedPixels:number,regions:Array,heat:Uint8ClampedArray}}
 */
export function computeDiff(designData, actualData, width, height, options = {}) {
  const opts = readOptions(options);
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const expected = w * h * 4;
  if (designData.length !== expected || actualData.length !== expected) {
    throw new Error('computeDiff: image buffers do not match width*height*4');
  }
  const heat = new Uint8ClampedArray(expected);
  const topRow = clamp(opts.ignoreTop, 0, h);
  const bottomRow = Math.max(topRow, Math.min(h, options.overlapHeight ?? h) - clamp(opts.ignoreBottom, 0, h));
  const right = clamp(options.overlapWidth ?? w, 0, w);
  const clip = { top: topRow, bottom: bottomRow, right, resampled: options.resampled };
  const { threshold } = opts;
  const { changedPixels, comparedPixels } = comparePixels(designData, actualData, w, heat, threshold, clip);
  const { regions, residual } = changedPixels
    ? matchElements(designData, actualData, w, h, clip, heat, threshold)
    : { regions: [], residual: heat };
  collectResidual(regions, residual, opts, w, h, clip);
  regions.sort((a, b) => Number(!!b.kind) - Number(!!a.kind) || b.pixels - a.pixels);
  return {
    width: w,
    height: h,
    changedPixels,
    comparedPixels,
    regions: regions.slice(0, opts.maxRegions),
    heat,
  };
}

function comparePixels(
  designData,
  actualData,
  w,
  heat,
  threshold,
  { top: topRow, bottom: bottomRow, right, resampled },
) {
  let changedPixels = 0;
  let comparedPixels = 0;
  // When two different export densities are downsampled, a one-pixel edge can
  // differ solely due to antialiasing. Keep strong interior changes and shifts.
  function similarNeighbour(data, other, x, y) {
    const j = 4 * (y * w + x);
    // A resampled edge can be a blend of two colours even when neither
    // individual neighbour has the resulting RGB value.
    let low = 0,
      high = 0,
      min = Infinity,
      max = -Infinity;
    for (let row = Math.max(y - 1, topRow); row <= Math.min(y + 1, bottomRow - 1); row++) {
      for (let col = Math.max(x - 1, 0); col <= Math.min(x + 1, right - 1); col++) {
        const k = 4 * (row * w + col);
        const light = other[k] + other[k + 1] + other[k + 2];
        if (light < min) {
          min = light;
          low = k;
        }
        if (light > max) {
          max = light;
          high = k;
        }
        if (
          Math.max(
            Math.abs(data[j] - other[k]),
            Math.abs(data[j + 1] - other[k + 1]),
            Math.abs(data[j + 2] - other[k + 2]),
          ) <= threshold
        )
          return true;
      }
    }
    if (max - min < 48) return false;
    const t = clamp((data[j] + data[j + 1] + data[j + 2] - min) / (max - min), 0, 1);
    for (let c = 0; c < 3; c++)
      if (Math.abs(data[j + c] - other[low + c] - t * (other[high + c] - other[low + c])) > threshold * 1.5)
        return false;
    return true;
  }

  for (let y = topRow; y < bottomRow; y++) {
    for (let x = 0; x < right; x++) {
      const i = (y * w + x) * 4;
      const dr = Math.abs(designData[i] - actualData[i]);
      const dg = Math.abs(designData[i + 1] - actualData[i + 1]);
      const db = Math.abs(designData[i + 2] - actualData[i + 2]);
      const da = Math.abs((designData[i + 3] ?? 255) - (actualData[i + 3] ?? 255));
      let d = Math.max(dr, dg, db);
      if (da > 0) d = Math.max(d, da);
      comparedPixels++;
      if (d <= threshold) continue;
      if (
        resampled &&
        (d < 32 ||
          (similarNeighbour(designData, actualData, x, y) && similarNeighbour(actualData, designData, x, y)))
      )
        continue;
      changedPixels++;
      const t = clamp((d - threshold) / (255 - threshold), 0, 1);
      heat[i] = 255;
      heat[i + 1] = Math.round(196 - 151 * t);
      heat[i + 2] = Math.round(0 + 60 * t);
      heat[i + 3] = Math.round(150 + 85 * t);
    }
  }
  return { changedPixels, comparedPixels };
}
function countBlocks(residual, w, h, bs, { top: topRow, bottom: bottomRow, right }) {
  const bw = Math.ceil(w / bs);
  const bh = Math.ceil(h / bs);
  const blockCounts = new Uint32Array(bw * bh);
  for (let y = topRow; y < bottomRow; y++) {
    for (let x = 0; x < right; x++) {
      if (!residual[4 * (y * w + x) + 3]) continue;
      const bx = Math.floor(x / bs);
      const by = Math.floor(y / bs);
      blockCounts[by * bw + bx]++;
    }
  }
  return { bw, bh, blockCounts };
}
function collectResidual(regions, residual, opts, w, h, clip) {
  const { bottom: bottomRow, right } = clip;
  const bs = opts.blockSize;
  const { bw, bh, blockCounts } = countBlocks(residual, w, h, bs, clip); // Mark blocks that contain enough changed pixels, then 4-connected BFS.
  const marked = new Uint8Array(bw * bh);
  for (let i = 0; i < blockCounts.length; i++) {
    if (blockCounts[i] >= opts.minBlockPixels) marked[i] = 1;
  }
  const visited = new Uint8Array(bw * bh);
  const stack = [];
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const start = by * bw + bx;
      if (!marked[start] || visited[start]) continue;
      let minBx = bx;
      let maxBx = bx;
      let minBy = by;
      let maxBy = by;
      let pixels = 0;
      let blocks = 0;
      stack.length = 0;
      stack.push(start);
      visited[start] = 1;
      while (stack.length > 0) {
        const idx = stack.pop();
        const cx = idx % bw;
        const cy = Math.floor(idx / bw);
        blocks++;
        pixels += blockCounts[idx];
        if (cx < minBx) minBx = cx;
        if (cx > maxBx) maxBx = cx;
        if (cy < minBy) minBy = cy;
        if (cy > maxBy) maxBy = cy;
        const neighbors = [
          cx > 0 ? idx - 1 : -1,
          cx < bw - 1 ? idx + 1 : -1,
          cy > 0 ? idx - bw : -1,
          cy < bh - 1 ? idx + bw : -1,
        ];
        for (const n of neighbors) {
          if (n < 0 || visited[n] || !marked[n]) continue;
          visited[n] = 1;
          stack.push(n);
        }
      }
      if (pixels < opts.minRegionPixels) continue;
      let x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0;
      for (let y = minBy * bs; y < Math.min((maxBy + 1) * bs, bottomRow); y++) {
        for (let x = minBx * bs; x < Math.min((maxBx + 1) * bs, right); x++) {
          if (!residual[4 * (y * w + x) + 3]) continue;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x + 1);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y + 1);
        }
      }
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      regions.push({
        x: x0 / w,
        y: y0 / h,
        width: (x1 - x0) / w,
        height: (y1 - y0) / h,
        pixels,
        blocks,
      });
    }
  }
}
