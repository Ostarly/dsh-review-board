import { moving, frame } from '../fixtures/regions.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

import { groupIssues, mergeResults, verifyVersion } from '../../src/core/review/index.js';
test('one aligned card move, separate color and relative offset, independent adjacent card', () => {
  const card = [
    moving('border', 20, 100, 350, 120),
    moving('fill', 21, 101, 348, 118),
    moving('line', 36, 120, 120, 20),
  ];
  const groups = groupIssues(card, frame, 'zh');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].count, 1);
  const regions = [...card, moving('line', 36, 170, 180, 14, 0, true)];
  const combined = groupIssues(regions, frame, 'zh');
  assert.deepEqual(
    combined[0].details.map((part) => part.role),
    ['整体容器', '辅助文字'],
  );
  assert.deepEqual(
    groupIssues(regions, frame, 'en')[0].details.map((part) => part.role),
    ['Container', 'Supporting text'],
  );
  assert.equal(combined[0].count, 2);
  assert.equal(combined[0].description.match(/向上10/g).length, 1);
  assert.match(combined[0].description, /#AAB3CF → #FFBC56/);
  const other = groupIssues(
    [...card, moving('detail', 200, 160, 12, 12, 6), moving('fill', 20, 252, 350, 120)],
    frame,
    'zh',
  );
  assert.equal(other.length, 2);
  assert.match(other[0].description, /向右6/);
  assert.equal(other[0].description.match(/向上10/g).length, 1);
  assert.equal(verifyVersion(combined, groups).changed.length, 1);
  assert.equal(verifyVersion(groups, []).absent.length, 1);
  assert.equal(verifyVersion(groups, [...groups, ...groups]).added.length, 1);
});

test('group identity survives language changes, but not changed color evidence', () => {
  const region = moving('line', 50, 200, 100, 20, 0, true);
  const [zhIssue] = groupIssues([region], frame, 'zh');
  const enIssues = groupIssues([region], frame, 'en');
  const edited = { ...zhIssue, status: 'confirmed', title: 'Reviewed' };
  assert.equal(mergeResults([edited], enIssues)[0], edited);
  assert.equal(verifyVersion([zhIssue], enIssues).same.length, 1);
  const changed = groupIssues([{ ...region, colors: [0xaab3cf, 0x001122] }], frame);
  assert.equal(mergeResults([edited], changed)[0].status, 'pending');
});

test('a thin independent interior line is retained, including when a card moves', () => {
  const line = { x: 100 / 400, y: 130 / 800, width: 150 / 400, height: 1 / 800, pixels: 45 };
  const [issue] = groupIssues([moving('fill', 20, 100, 350, 120), line], frame);
  assert.equal(issue.count, 2);
});

test('nested button and text share the inner move without double billing it', () => {
  const [issue] = groupIssues(
    [
      moving('border', 20, 100, 350, 120),
      moving('fill', 40, 130, 200, 55, 6),
      moving('line', 60, 140, 100, 18, 6, true),
    ],
    frame,
  );
  assert.equal(issue.count, 3);
  assert.equal(issue.description.match(/向右6/g).length, 1);
  assert.equal(issue.description.match(/向上10/g).length, 1);
  assert.match(issue.description, /#FFBC56/);
});
