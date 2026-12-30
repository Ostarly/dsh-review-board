import { rgb, contrast } from './color.js';
function closedStroke(queue, n, w, first, mid, width, height) {
  // Reject open shapes, filled strips and changes crossing the interior.
  const sides = new Uint8Array(height);
  let valid = true;
  for (let k = 0; k < n; k++) {
    const i = queue[k],
      col = i % w,
      row = Math.floor(i / w) - first;
    sides[row] |= col < mid ? 1 : 2;
    if (row >= 2 && row < height - 2 && Math.abs(col - mid) < width / 4) {
      valid = false;
      break;
    }
  }
  return valid && sides.every((mask) => mask === 3);
}
// A single-pixel rounded stroke can split into many flat-color runs at its corners.
// Follow connected changed pixels, but require a visible stroke on both images.
export function matchThinOutlines(design, actual, w, clip, residual, seen, queue, emit) {
  const { top, bottom, right } = clip;
  const changed = (i) => residual[4 * i + 3] !== 0;
  for (let y = top; y < bottom; y++)
    for (let x = 0; x < right; x++) {
      const start = y * w + x;
      if (seen[start] || !changed(start)) continue;
      let end = x + 1;
      while (end < right && changed(y * w + end)) end++;
      const length = end - x;
      x = end - 1;
      if (length < 24 || y + 2 >= bottom) continue;
      const center = start + Math.floor(length / 2);
      if (changed(center + 2 * w)) continue;
      let left = right,
        last = 0,
        first = bottom,
        base = top,
        n = 1;
      queue[0] = start;
      seen[start] = 1;
      for (let k = 0; k < n; k++) {
        const i = queue[k],
          col = i % w,
          row = Math.floor(i / w);
        left = Math.min(left, col);
        last = Math.max(last, col);
        first = Math.min(first, row);
        base = Math.max(base, row);
        for (let yy = Math.max(top, row - 1); yy <= Math.min(bottom - 1, row + 1); yy++) {
          for (let xx = Math.max(0, col - 1); xx <= Math.min(right - 1, col + 1); xx++) {
            const j = yy * w + xx;
            if (!seen[j] && changed(j)) {
              seen[j] = 1;
              queue[n++] = j;
            }
          }
        }
      }
      const width = last - left + 1,
        height = base - first + 1;
      if (height < 12 || width < height || n > 4 * (width + height)) continue;
      const mid = Math.floor((left + last) / 2),
        a = first * w + mid,
        b = base * w + mid;
      if (!changed(a) || !changed(b)) continue;
      const stroke = (data) =>
        contrast(rgb(data, a), rgb(data, b)) <= 8 &&
        contrast(rgb(data, a), rgb(data, a + 2 * w)) > 8 &&
        contrast(rgb(data, b), rgb(data, b - 2 * w)) > 8;
      const flat = (data) =>
        contrast(rgb(data, a), rgb(data, b)) <= 8 &&
        contrast(rgb(data, a), rgb(data, a + 2 * w)) <= 8 &&
        contrast(rgb(data, b), rgb(data, b - 2 * w)) <= 8;
      const before = stroke(design),
        after = stroke(actual);
      if (!(before || after) || (!before && !flat(design)) || (!after && !flat(actual))) continue;
      if (!closedStroke(queue, n, w, first, mid, width, height)) continue;
      for (let k = 0; k < n; k++) residual[4 * queue[k] + 3] = 0;
      emit(
        { x: left, y: first, width, height },
        [before ? rgb(design, a) : null, after ? rgb(actual, a) : null],
        n,
      );
    }
  seen.fill(0);
}

// A rounded stroke can be split into disconnected color runs by antialiasing.
// Trace the closed ink around a matched interior separately on each original.
export function traceStroke(data, fill, w, clip, visit, queue) {
  if (
    fill.width < 40 ||
    fill.height < 10 ||
    fill.height > fill.width ||
    fill.y < clip.top + 2 ||
    fill.y + fill.height + 1 >= clip.bottom ||
    fill.x < 2 ||
    fill.x + fill.width + 1 >= clip.right
  )
    return;
  const mid = fill.x + Math.floor(fill.width / 2),
    start = (fill.y - 1) * w + mid;
  const bg = rgb(data, start + 3 * w),
    color = rgb(data, start),
    base = start + w * (fill.height + 1);
  if (
    contrast(color, bg) < 12 ||
    contrast(color, rgb(data, base)) > 8 ||
    contrast(rgb(data, start - w), bg) > 8 ||
    contrast(rgb(data, base + w), bg) > 8
  )
    return;
  let n = 1,
    x0 = mid,
    x1 = mid;
  const sides = new Uint8Array(fill.height + 2);
  queue[0] = start;
  visit[start] = 1;
  for (let k = 0; k < n; k++) {
    if (n > 5 * (fill.width + fill.height)) break;
    const p = queue[k],
      x = p % w,
      y = Math.floor(p / w);
    x0 = Math.min(x, x0);
    x1 = Math.max(x, x1);
    sides[y - fill.y + 1] |= x < mid ? 1 : 2;
    for (let j = Math.max(fill.y - 1, y - 1); j <= Math.min(fill.y + fill.height, y + 1); j++) {
      for (let i = Math.max(fill.x - 2, x - 1); i <= Math.min(fill.x + fill.width + 1, x + 1); i++) {
        const q = j * w + i;
        if (!visit[q] && contrast(rgb(data, q), bg) > 5) {
          visit[q] = 1;
          queue[n++] = q;
        }
      }
    }
  }
  for (let k = 0; k < n; k++) visit[queue[k]] = 0;
  if (
    x0 > fill.x ||
    x1 < fill.x + fill.width - 1 ||
    n > 5 * (fill.width + fill.height) ||
    !sides.every((v) => v === 3)
  )
    return;
  return {
    box: { x: x0, y: fill.y - 1, width: x1 - x0 + 1, height: fill.height + 2 },
    color,
    ink: queue.slice(0, n),
  };
}
