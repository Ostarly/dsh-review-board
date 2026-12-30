import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDiff } from '../../src/core/diff/index.js';
import { groupIssues } from '../../src/core/review/index.js';
import { getCompareLayout, actualMarker } from '../../src/core/geometry/index.js';
import { makeRgba } from '../fixtures/regions.mjs';

const width = 375,
  height = 812;
const layout = getCompareLayout({ width, height }, { width, height });
function scene(top, style, icon = true) {
  const data = makeRgba(width, height);
  for (let x = 0; x < 327; x++)
    for (let y = 0; y < 210; y++) {
      const gradient = [20 + Math.floor(x * 0.55), y, 137, 255];
      const grain = (x * 157 + y * 53 + x * y) % 251;
      data.set(style === 'grain' ? [grain, grain, grain, 255] : gradient, 4 * ((y + top) * width + 24 + x));
    }
  if (icon)
    for (let x = 24; x < 44; x++) for (let y = 440; y < 460; y++) data.set([23, 98, 77, 255], 4 * (y * width + x));
  return data;
}

test('gradient and dense texture form a single image without swallowing an adjacent missing icon', () => {
  const d = scene(100, 'gradient');
  const a = scene(100, 'grain', false);
  const result = computeDiff(d, a, width, height, { threshold: 12, maxRegions: 3 });
  const issues = groupIssues(result.regions, layout);
  assert.equal(issues.length, 2);
  const [image, icon] = issues;
  assert.match(image.title, /图片区域/);
  assert.ok(image.designRegion && image.actualRegion);
  assert.equal(image.count, 1);
  assert.equal(icon.actualRegion, null);
  assert.notEqual(icon.severity, 'P1');
  assert.ok(Math.abs(icon.designRegion.y * height - 440) < 0.1);
  assert.ok(result.heat[4 * (200 * width + 101) + 3] > 0);
});

test('moving the same picture measures just the offset', () => {
  const { regions } = computeDiff(scene(120, 'grain'), scene(108, 'grain'), width, height, { threshold: 12 });
  assert.equal(regions.length, 1);
  assert.deepEqual(regions[0].changed, ['position']);
  const [issue] = groupIssues(regions, layout);
  assert.match(issue.description, /向上12px/);
});

test('a small internal texture edit belongs to its image and preserves the heatmap', () => {
  const d = scene(120, 'grain'),
    a = d.slice();
  for (let y = 201; y < 213; y++) a.fill(0, 4 * (width * y + 102), 4 * (width * y + 114));
  const { regions, changedPixels } = computeDiff(d, a, width, height, { threshold: 12 });
  assert.equal(regions.length, 1);
  assert.equal(regions[0].kind, 'image');
  assert.equal(regions[0].width * width, 327);
  assert.equal(changedPixels, 144);
});

test('projection clips the expected box and never invents actual evidence', () => {
  const l = getCompareLayout({ width: 300, height: 600 }, { width: 400, height: 600 });
  const issue = { actualRegion: null, designRegion: { x: 0.25, y: 0.5, width: 0.5, height: 0.4 } };
  const r = actualMarker(issue, l);
  assert.ok(Math.abs(r.y - 2 / 3) < 1e-6);
  assert.equal(r.y + r.height, 1);
  assert.equal(issue.actualRegion, null);
  assert.equal(actualMarker({ designRegion: { ...issue.designRegion, y: 0.8 } }, l), null);
});
