import { makeRgba } from '../fixtures/regions.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getCompareLayout } from '../../src/core/geometry/index.js';
import { computeDiff } from '../../src/core/diff/index.js';
import { annotate } from '../../src/core/review/index.js';
function paintRect(data, width, x, y, w, h, color = [220, 30, 40, 255]) {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const i = (py * width + px) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = color[3];
    }
  }
}

test('pixel diff finds the changed block and ignores identical pixels', () => {
  const width = 40;
  const height = 40;
  const design = makeRgba(width, height);
  const actual = makeRgba(width, height);
  paintRect(actual, width, 10, 12, 10, 8);
  const result = computeDiff(design, actual, width, height, {
    threshold: 20,
    blockSize: 4,
    minBlockPixels: 2,
    minRegionPixels: 8,
  });
  assert.equal(result.regions.length, 1);
  const region = result.regions[0];
  assert.ok(region.x <= 10 / width);
  assert.ok(region.y <= 12 / height);
  assert.ok(region.x + region.width >= 20 / width);
  assert.ok(region.y + region.height >= 20 / height);
  assert.equal(result.changedPixels, 80);
  assert.ok(result.heat.some((v, i) => i % 4 === 3 && v > 0));

  const identical = computeDiff(design, design, width, height, { threshold: 20 });
  assert.equal(identical.changedPixels, 0);
  assert.equal(identical.regions.length, 0);
});

test('measure both full boxes, not the two disjoint strips of a moved button', () => {
  const a = makeRgba(160, 120),
    b = a.slice();
  paintRect(a, 160, 20, 40, 120, 40);
  paintRect(b, 160, 20, 32, 120, 40);
  const { regions } = computeDiff(a, b, 160, 120);
  assert.equal(regions.length, 1);
  assert.deepEqual(regions[0].design, { x: 20 / 160, y: 40 / 120, width: 120 / 160, height: 40 / 120 });
  assert.deepEqual(regions[0].actual, { x: 20 / 160, y: 32 / 120, width: 120 / 160, height: 40 / 120 });
  const note = annotate(regions[0], getCompareLayout({ width: 320, height: 240 }, { width: 320, height: 240 }));
  assert.match(note.description, /向上16/);
  assert.match(note.suggestion, /向下移动 16 px/);
});

test('report size and fill color together, ignore non-overlapping padding', () => {
  const a = makeRgba(160, 120),
    b = a.slice();
  paintRect(a, 160, 20, 40, 120, 40, [37, 39, 47]);
  paintRect(b, 160, 20, 40, 114, 26, [22, 24, 33]);
  paintRect(b, 160, 150, 0, 10, 120);
  const { regions } = computeDiff(a, b, 160, 120, { threshold: 12, overlapWidth: 150 });
  assert.equal(regions.length, 1);
  const note = annotate(regions[0], getCompareLayout({ width: 160, height: 120 }, { width: 160, height: 120 }));
  assert.match(note.description, /120×40 → 114×26/);
  assert.match(note.description, /#25272F → #161821/);
});

test('unpaired additions do not invent a corresponding design box', () => {
  const a = makeRgba(80, 100),
    b = a.slice();
  paintRect(b, 80, 25, 10, 25, 20);
  const { regions } = computeDiff(a, b, 80, 100);
  assert.equal(regions[0].design, null);
  assert.equal(regions[0].changed[0], 'added');
  assert.equal(computeDiff(b, a, 80, 100).regions[0].actual, null);
});

test('recolored thin rounded outline retains both full bounds and a separate interior change', () => {
  const a = makeRgba(160, 100),
    b = makeRgba(160, 100);
  for (const image of [a, b]) {
    const color = image === a ? [210, 210, 210, 255] : [186, 40, 69, 255];
    for (let y = 0; y < 40; y++) {
      const inset = [8, 5, 3, 2, 1, 1, 1, 0][Math.min(y, 39 - y)] ?? 0;
      const stroke = [112, 3, 2, 1][Math.min(y, 39 - y)] ?? 1;
      paintRect(image, 160, 16 + inset, 20 + y, stroke, 1, color);
      paintRect(image, 160, 144 - inset - stroke, 20 + y, stroke, 1, color);
    }
  }
  paintRect(b, 160, 60, 32, 35, 14);
  const { regions, heat } = computeDiff(a, b, 160, 100, { threshold: 12 });
  assert.equal(regions.length, 2);
  const outline = regions.find((r) => r.kind === 'border');
  assert.deepEqual(outline.design, { x: 0.1, y: 0.2, width: 0.8, height: 0.4 });
  assert.deepEqual(outline.actual, outline.design);
  assert.deepEqual(outline.changed, ['color']);
  assert.deepEqual(outline.colors, [0xd2d2d2, 0xba2845]);
  assert.ok(regions.some((r) => r.changed?.includes('added')));
  assert.ok(heat[(20 * 160 + 80) * 4 + 3]);
});

test('parallel rules with no sides are not combined into an outline', () => {
  const a = makeRgba(160, 100),
    b = makeRgba(160, 100);
  for (const y of [20, 59]) {
    paintRect(a, 160, 24, y, 112, 1, [210, 210, 210, 255]);
    paintRect(b, 160, 24, y, 112, 1);
  }
  const { regions } = computeDiff(a, b, 160, 100, { threshold: 12 });
  assert.equal(regions.length, 2);
  assert.ok(regions.every((r) => r.kind !== 'border'));
});

test('a dense texture is not a full-width text row', () => {
  const w = 375,
    h = 360,
    a = makeRgba(w, h);
  let seed = 0;
  for (let i = 0; i < w * h; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const c = seed % 256;
    a.set([c, c, c, 255], 4 * i);
  }
  const b = a.slice();
  paintRect(a, w, 30, 150, 315, 50);
  paintRect(b, w, 30, 158, 315, 50);
  const { regions } = computeDiff(a, b, w, h, { threshold: 12 });
  assert.equal(regions.length, 1);
  assert.equal(regions[0].kind, 'fill');
  assert.equal(regions[0].actual.height, 50 / h);
});

test('ignored top region removes candidates in that band', () => {
  const width = 30;
  const height = 40;
  const design = makeRgba(width, height);
  const actual = makeRgba(width, height);
  paintRect(actual, width, 4, 2, 12, 6);
  const full = computeDiff(design, actual, width, height, {
    threshold: 20,
    blockSize: 4,
    minBlockPixels: 1,
    minRegionPixels: 4,
  });
  assert.equal(full.regions.length, 1);
  const ignored = computeDiff(design, actual, width, height, {
    threshold: 20,
    ignoreTop: 12,
    blockSize: 4,
    minBlockPixels: 1,
    minRegionPixels: 4,
  });
  assert.equal(ignored.regions.length, 0);
  assert.equal(ignored.changedPixels, 0);
});
