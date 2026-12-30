import { makeRgba } from '../fixtures/regions.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  suggestLogicalWidth,
  getLogicalSize,
  getCompareLayout,
  getFitZoom,
  getSidePaneGeometry,
  getDiffGridSize,
  placeBadge,
  cmpRegionToImageRegion,
  imageRegionToCmpRect,
  measureTwoPoints,
  sampleRgba,
  rgbToHex,
} from '../../src/core/geometry/index.js';
test('logical width suggestion covers common export sizes and can be overridden', () => {
  assert.equal(suggestLogicalWidth(1125), 375);
  assert.equal(suggestLogicalWidth(1179), 393);
  assert.equal(suggestLogicalWidth(750), 375);
  assert.equal(suggestLogicalWidth(390), 390);
  assert.equal(suggestLogicalWidth(999), 333);
  assert.equal(suggestLogicalWidth(0), 375);
  assert.equal(suggestLogicalWidth('bad'), 375);
});

test('logical dimensions derive from native width and scale', () => {
  const logical = getLogicalSize({ width: 1179, height: 2556 }, 393);
  assert.equal(logical.width, 393);
  assert.equal(logical.height, 852);
  assert.equal(logical.scale, 3);
});

test('compare layout defaults to design width and respects the original size opt-out', () => {
  const design = { width: 375, height: 812 };
  const actual = { width: 393, height: 852 };
  const plain = getCompareLayout(design, actual, false);
  assert.equal(plain.width, 393);
  assert.equal(plain.height, 852);
  assert.deepEqual(plain.designRect, { x: 0, y: 0, width: 375, height: 812 });
  assert.deepEqual(plain.actualRect, { x: 0, y: 0, width: 393, height: 852 });

  const aligned = getCompareLayout(design, actual, true);
  assert.deepEqual(getCompareLayout(design, actual), aligned);
  assert.equal(aligned.width, 375);
  assert.equal(aligned.designRect.width, 375);
  assert.equal(aligned.designRect.height, 812);
  assert.equal(aligned.actualRect.width, 375);
  assert.ok(Math.abs(aligned.actualRect.height - (852 * 375) / 393) < 1e-6);
});

test('fit zoom fits both images in side-by-side and comparison layout in single view', () => {
  const design = { width: 375, height: 812 };
  const actual = { width: 393, height: 852 };
  const layout = getCompareLayout(design, actual, false);
  const side = getFitZoom('side', 800, 700, layout, 24, 16);
  assert.ok((800 - 16) / 2 - 48 >= actual.width * side);
  assert.ok(700 - 48 >= actual.height * side);
  const single = getFitZoom('overlay', 800, 700, layout, 24, 16);
  assert.ok(800 - 48 >= layout.width * single);
  assert.ok(700 - 48 >= layout.height * single);
});

test('side-by-side fit zoom respects align-by-width layout rects', () => {
  const design = { width: 300, height: 600 };
  const actual = { width: 400, height: 600 };
  const aligned = getCompareLayout(design, actual, true);
  assert.equal(aligned.designRect.width, 300);
  assert.equal(aligned.designRect.height, 600);
  assert.equal(aligned.actualRect.height, 450);
  const side = getFitZoom('side', 1000, 900, aligned, 24, 16);
  const panes = getSidePaneGeometry(1000, 900, aligned, side, 3, 8);
  assert.equal(panes.actual.screen.y, panes.design.screen.y);
  assert.equal(panes.actual.screen.width, panes.design.screen.width);
  const pane = (1000 - 16) / 2;
  const expected = Math.min((pane - 48) / 300, (900 - 48) / 600);
  assert.ok(Math.abs(side - expected) < 1e-9);
});

test('diff grid caps the longest dimension', () => {
  const grid = getDiffGridSize({ width: 390, height: 844 });
  assert.equal(grid.width, 390);
  assert.equal(grid.height, 844);
  const capped = getDiffGridSize({ width: 2400, height: 1200 }, 1200);
  assert.equal(capped.width, 1200);
  assert.equal(capped.height, 600);
});

test('adjacent badges stay disjoint and inside their respective panes', () => {
  const taken = [],
    bounds = { left: 10, right: 200, top: 0, bottom: 160 };
  for (const y of [30, 34, 39]) {
    const pos = placeBadge({ x: 5, y, width: 120, height: 14 }, 20, 16, bounds, taken);
    assert.ok(pos && pos.x >= 10 && pos.x + 20 <= 200 && pos.y >= 0 && pos.y + 16 <= 160);
  }
  for (const a of taken)
    for (const b of taken) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 20 || Math.abs(a.y - b.y) >= 16);
});

test('comparison region maps back and forth to image normalized space', () => {
  const design = { width: 375, height: 812 };
  const actual = { width: 393, height: 852 };
  const layout = getCompareLayout(design, actual, true);
  const norm = { x: 0.25, y: 0.5, width: 0.5, height: 0.25 };
  const designRegion = cmpRegionToImageRegion(norm, layout, layout.designRect);
  const rect = imageRegionToCmpRect(designRegion, layout.designRect);
  const original = {
    x: norm.x * layout.width,
    y: norm.y * layout.height,
    width: norm.width * layout.width,
    height: norm.height * layout.height,
  };
  assert.ok(Math.abs(rect.x - original.x) < 1e-6);
  assert.ok(Math.abs(rect.width - original.width) < 1e-6);
  // region entirely below the shorter image is not mapped onto that image
  const bottom = cmpRegionToImageRegion({ x: 0, y: 0.999, width: 1, height: 0.001 }, layout, layout.designRect);
  assert.equal(bottom, null);
});

test('measurement and 3x3 color sampling', () => {
  const m = measureTwoPoints({ x: 10, y: 10 }, { x: 13, y: 14 }, 3);
  assert.equal(m.dx, 3);
  assert.equal(m.dy, 4);
  assert.equal(m.dist, 5);
  assert.equal(m.nativeDist, 15);

  const data = makeRgba(3, 3, [255, 77, 103, 255]);
  const sample = sampleRgba(data, 3, 3, 1, 1, 1);
  assert.equal(sample.hex, '#FF4D67');
  assert.deepEqual(sample.rgb, [255, 77, 103]);
  assert.equal(sampleRgba(data, 3, 3, 9, 9, 1), null);
  assert.equal(rgbToHex(0, 8, 255), '#0008FF');
});
