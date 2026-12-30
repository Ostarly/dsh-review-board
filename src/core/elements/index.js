import { rgb, contrast } from './color.js';
import { matchImagery } from './imagery.js';
import { extract } from './extract.js';
import { matchThinOutlines, traceStroke } from './outlines.js';
function score(a, b) {
  if (a.kind !== b.kind) return Infinity;
  const dx = Math.abs(a.x - b.x),
    dy = Math.abs(a.y - b.y);
  const dw = Math.abs(a.width - b.width) / Math.max(a.width, b.width);
  const dh = Math.abs(a.height - b.height) / Math.max(a.height, b.height);
  if (dx > Math.max(40, a.width / 2) || dy > Math.max(40, a.height / 2) || dw > 0.6 || dh > 0.6) return Infinity;
  return (dx + dy) / 40 + dw + dh + contrast(a.color, b.color) / 360;
}

function pairElements(a, b) {
  const pairs = [];
  for (const left of a.elements)
    for (const right of b.elements) {
      const cost = score(left, right);
      if (cost < 1.6) pairs.push({ left, right, cost });
    }
  pairs.sort((p, q) => p.cost - q.cost);
  const used = new Set(),
    groups = [];
  for (const { left, right } of pairs) {
    if (used.has(left) || used.has(right)) continue;
    used.add(left);
    used.add(right);
    groups.push([left, right]);
  }
  for (const left of a.elements) if (!used.has(left)) groups.push([left, null]);
  for (const right of b.elements) if (!used.has(right)) groups.push([null, right]);
  return groups;
}
function traceMovingOutlines(
  groups,
  { design, actual, w, clip, seen, indices, residual, regions, norm, threshold },
) {
  const traced = new Set();
  for (const [left, right] of groups) {
    if (
      left?.kind !== 'fill' ||
      !right ||
      (left.x === right.x && left.y === right.y) ||
      contrast(left.color, right.color) > 16
    )
      continue;
    const d = traceStroke(design, left, w, clip, seen, indices);
    if (!d) continue;
    const r = traceStroke(actual, right, w, clip, seen, indices);
    if (!r) continue;
    const changed = [];
    if (d.box.x !== r.box.x || d.box.y !== r.box.y) changed.push('position');
    if (d.box.width !== r.box.width || d.box.height !== r.box.height) changed.push('size');
    if (contrast(d.color, r.color) > threshold) changed.push('color');
    if (!changed.length) continue;
    let pixels = 0;
    for (const stroke of [d, r])
      for (const i of stroke.ink) {
        if (residual[4 * i + 3]) {
          pixels++;
          residual[4 * i + 3] = 0;
        }
      }
    traced.add(left);
    if (pixels >= 12)
      regions.push({
        ...norm(r.box),
        kind: 'border',
        design: norm(d.box),
        actual: norm(r.box),
        colors: [d.color, r.color],
        changed,
        pixels,
      });
  }
  return traced;
}
function clearTextEdges(left, right, changed, { design, actual, w, h, residual }) {
  for (const box of [left, right]) {
    if (!box) continue;
    for (let y = box.y; y < box.y + box.height; y++) {
      for (let x = box.x; x < box.x + box.width; x++) residual[4 * (y * w + x) + 3] = 0;
    }
  }
  // Only release fringe pixels whose counterpart is present at the measured offset.
  if (left && right && changed.includes('position')) {
    for (let y = -1; y <= Math.min(left.height, right.height); y++)
      for (const x of [-1, Math.min(left.width, right.width)]) {
        if (left.x + x < 0 || right.x + x < 0 || left.x + x >= w || right.x + x >= w) continue;
        const i = (left.y + y) * w + left.x + x,
          j = (right.y + y) * w + right.x + x;
        if (i < 0 || j < 0 || i >= w * h || j >= w * h) continue;
        if (contrast(rgb(design, i), rgb(actual, j)) <= 5 && contrast(rgb(design, i), left.color) < 100) {
          residual[4 * i + 3] = 0;
          residual[4 * j + 3] = 0;
        }
      }
  }
}
function clearBackgroundFringe(groups, { regions, w, h, design, actual, residual }) {
  // A background change also recolors partially covered, unchanged glyph pixels.
  for (const [left, right] of groups) {
    if (left?.kind !== 'line' || !right || score(left, right) !== 0) continue;
    const fill = regions.find(
      (r) =>
        r.kind === 'fill' &&
        r.changed.length === 1 &&
        r.changed[0] === 'color' &&
        r.x * w <= left.x &&
        (r.x + r.width) * w >= left.x + left.width &&
        r.y * h <= left.y &&
        (r.y + r.height) * h >= left.y + left.height,
    );
    if (!fill) continue;
    for (let y = left.y - 1; y <= left.y + left.height; y++)
      for (let x = left.x - 1; x <= left.x + left.width; x++) {
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const i = y * w + x;
        if (!residual[4 * i + 3]) continue;
        const diff = [0, 8, 16].map((k) => ((fill.colors[1] >> k) & 255) - ((fill.colors[0] >> k) & 255));
        const shift = [2, 1, 0].map((k) => actual[4 * i + k] - design[4 * i + k]);
        const channel = diff.reduce((m, d, k) => (Math.abs(d) > Math.abs(diff[m]) ? k : m), 0);
        const alpha = shift[channel] / diff[channel];
        if (alpha >= 0 && alpha <= 1.02 && diff.every((d, k) => Math.abs(shift[k] - d * alpha) < 4))
          residual[4 * i + 3] = 0;
      }
  }
}
// Bound fractional-scale font hinting by both geometry and ink coverage.
function hintingOnly(left, right, changed, count) {
  return (
    left?.kind === 'line' &&
    right &&
    !changed.includes('color') &&
    Math.abs(left.x - right.x) <= 1 &&
    Math.abs(left.y - right.y) <= 1 &&
    Math.abs(left.height - right.height) <= 1 &&
    Math.abs(left.width - right.width) <= Math.max(1, left.width * 0.025) &&
    count < Math.min(left.width * left.height, right.width * right.height) * 0.025
  );
}
function measurePairs(groups, traced, a, b, frame) {
  const { w, residual, indices, seen, norm, clip, threshold, regions } = frame;
  let count = 0;
  function measure(el, side) {
    if (!el) return;
    const labels = new Set(el.labels);
    for (let y = el.y; y < el.y + el.height; y++)
      for (let x = el.x; x < el.x + el.width; x++) {
        const i = y * w + x;
        if (!seen[i] && residual[4 * i + 3] && labels.has(side.owner[i])) {
          seen[i] = 1;
          indices[count++] = i;
        }
      }
  }
  for (const [left, right] of groups) {
    if (traced.has(left)) continue;
    const el = right || left;
    const changed = [];
    if (!left || !right) changed.push(left ? 'missing' : 'added');
    else {
      if (left.x !== right.x || left.y !== right.y) changed.push('position');
      if (left.width !== right.width || left.height !== right.height) changed.push('size');
      const colorTolerance = clip.resampled && el.kind === 'line' ? Math.max(32, threshold) : threshold;
      if (contrast(left.color, right.color) > colorTolerance) changed.push('color');
    }
    if (!changed.length) continue;
    count = 0;
    measure(left, a);
    measure(right, b);
    for (let k = 0; k < count; k++) seen[indices[k]] = 0;
    if (count < Math.min(12, Math.ceil(el.n * 0.4))) continue;
    for (let k = 0; k < count; k++) residual[4 * indices[k] + 3] = 0;
    if (el.kind === 'line') clearTextEdges(left, right, changed, frame);
    if (clip.resampled && hintingOnly(left, right, changed, count)) continue;
    const region = {
      ...norm(el),
      kind: el.kind,
      design: norm(left),
      actual: norm(right),
      colors: [left?.color, right?.color],
      changed,
      pixels: count,
    };
    regions.push(region);
  }
}
export function matchElements(design, actual, w, h, clip, heat, threshold) {
  const residual = heat.slice(),
    regions = [];
  const norm = (r) => r && { x: r.x / w, y: r.y / h, width: r.width / w, height: r.height / h };
  const image = matchImagery({ design, actual, w, clip, threshold, norm, residual, regions });
  if (image.coarse) return { regions, residual };
  const a = extract(design, w, h, clip),
    b = extract(actual, w, h, clip);
  a.elements = a.elements.filter(image.keepLeft);
  b.elements = b.elements.filter(image.keepRight);
  if (a.elements.length + b.elements.length > 1800) return { regions, residual };
  const groups = pairElements(a, b);
  const seen = new Uint8Array(w * h),
    indices = new Int32Array(w * h);
  matchThinOutlines(design, actual, w, clip, residual, seen, indices, (box, colors, pixels) => {
    const bounds = norm(box);
    regions.push({
      ...bounds,
      kind: 'border',
      design: colors[0] === null ? null : bounds,
      actual: colors[1] === null ? null : bounds,
      colors,
      changed: [colors[0] === null ? 'added' : colors[1] === null ? 'missing' : 'color'],
      pixels,
    });
  });
  const frame = { design, actual, w, h, clip, seen, indices, residual, regions, norm, threshold };
  const traced = traceMovingOutlines(groups, frame);
  measurePairs(groups, traced, a, b, frame);
  clearBackgroundFringe(groups, frame);
  return { regions, residual };
}
