import { contentBands } from './bands.js';
import { contrast, rgb } from './color.js';

function inside(box, el) {
  return (
    el.x >= box.x - 1 &&
    el.y >= box.y - 1 &&
    el.x + el.width <= box.x + box.width + 1 &&
    el.y + el.height <= box.y + box.height + 1
  );
}
function consume(box, residual, w) {
  if (!box) return 0;
  let pixels = 0;
  for (let y = box.y; y < box.y + box.height; y++)
    for (let x = box.x; x < box.x + box.width; x++) {
      const i = (y * w + x) * 4 + 3;
      if (residual[i]) pixels++;
      residual[i] = 0;
    }
  return pixels;
}
function similar(a, b, tolerance) {
  return (
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.width - b.width) <= tolerance * 2 &&
    Math.abs(a.height - b.height) <= tolerance
  );
}
function unrelated(a, b, right) {
  const larger = a.bands.length > b.bands.length ? a : b;
  const smaller = larger === a ? b : a;
  if (larger.bands.length < 5 || !smaller.bands.length) return false;
  const unmatched = larger.bands.filter((r) => !smaller.bands.some((s) => similar(r, s, right * 0.055)));
  const fraction = unmatched.length / larger.bands.length;
  return fraction > 0.75 || (fraction >= 0.45 && contrast(a.bg, b.bg) > 36);
}

function isStatusBand(box, { actual, w, clip }, bg) {
  if (clip.top || box.y > clip.right * 0.07 || box.height > clip.right * 0.05 || box.width < clip.right * 0.7)
    return false;
  for (let y = box.y; y < box.y + box.height; y++)
    for (let x = Math.floor(clip.right * 0.25); x < clip.right * 0.75; x++) {
      if (contrast(rgb(actual, y * w + x), bg) > 12) return false;
    }
  return true;
}

// No stable correspondence. Show visible sections on the implementation and
// keep the complete heatmap, without guessing offsets between unrelated items.
function combineLines(bands, right) {
  const merged = [];
  for (const b of bands) {
    const prev = merged.at(-1);
    if (
      prev &&
      !prev.image &&
      !b.image &&
      Math.abs(prev.x - b.x) <= 3 &&
      Math.abs(prev.height - b.height) <= 3 &&
      b.height < right * 0.1 &&
      b.y - prev.y - prev.height <= b.height * 0.8
    ) {
      prev.width = Math.max(prev.x + prev.width, b.x + b.width) - Math.min(prev.x, b.x);
      prev.x = Math.min(prev.x, b.x);
      prev.height = b.y + b.height - prev.y;
    } else merged.push({ ...b });
  }
  return merged;
}
function compareSections(a, b, frame) {
  const { norm, regions, residual, w, clip } = frame;
  const changed = contrast(a.bg, b.bg) > 12;
  const bounds = norm({ x: 0, y: clip.top, width: clip.right, height: clip.bottom - clip.top });
  regions.push({
    ...bounds,
    design: null,
    actual: null,
    kind: 'page',
    pixels: 0,
    colors: changed ? [a.bg, b.bg] : [],
    changed: ['visual'],
  });
  for (const box of combineLines(b.bands, clip.right)) {
    const pixels = consume(box, residual, w);
    if (box.image || pixels < 12 || box.height < 3 || isStatusBand(box, frame, b.bg)) continue;
    const actual = norm(box);
    regions.push({ ...actual, kind: 'section', design: null, actual, pixels, changed: ['visual'] });
  }
  residual.fill(0);
}

function compareImage(left, right, frame) {
  const { regions, norm, residual, w, design, actual, threshold } = frame;
  const pixels = consume(left, residual, w) + consume(right, residual, w);
  if (pixels < 12) return;
  const d = norm(left),
    a = norm(right);
  const changed = [];
  if (left && right) {
    if (left.x !== right.x || left.y !== right.y) changed.push('position');
    if (left.width !== right.width || left.height !== right.height) changed.push('size');
    else {
      let different = 0;
      for (let y = 0; y < left.height && different < 12; y++)
        for (let x = 0; x < left.width; x++) {
          if (
            contrast(rgb(design, (left.y + y) * w + left.x + x), rgb(actual, (right.y + y) * w + right.x + x)) >
            threshold
          )
            different++;
        }
      if (different >= 12) changed.push('visual');
    }
  } else changed.push(left ? 'missing' : 'added');
  if (changed.length) regions.push({ ...(a || d), kind: 'image', design: d, actual: a, pixels, changed });
}

export function matchImagery(frame) {
  const { design, actual, w, clip } = frame;
  const a = contentBands(design, w, clip),
    b = contentBands(actual, w, clip);
  const left = a.bands.filter((r) => r.image),
    right = b.bands.filter((r) => r.image);
  const coarse = unrelated(a, b, clip.right);
  const remaining = new Set(right);
  for (const box of left) {
    let best = null,
      distance = clip.right * 0.55;
    for (const other of remaining) {
      const dy = Math.abs(box.y + box.height / 2 - other.y - other.height / 2);
      if (dy < distance) {
        distance = dy;
        best = other;
      }
    }
    remaining.delete(best);
    compareImage(box, best, frame);
  }
  for (const box of remaining) compareImage(null, box, frame);
  if (coarse) {
    for (const r of frame.regions) if (r.design && r.actual) r.changed = ['visual'];
    compareSections(a, b, frame);
  }
  return {
    coarse,
    keepLeft: (el) => !left.some((r) => inside(r, el)),
    keepRight: (el) => !right.some((r) => inside(r, el)),
  };
}
