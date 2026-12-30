import test from 'node:test';
import assert from 'node:assert/strict';
import { groupIssues, semanticIssues } from '../../src/core/review/index.js';
import { parseFindings } from '../../src/core/vision/index.js';
import { moving, frame } from '../fixtures/regions.mjs';

function review(row, local = [], lang = 'zh') {
  const rows = parseFindings(JSON.stringify([row]), local.length);
  return semanticIssues(rows, local, lang, 'Stub', frame)[0];
}
const ref = { role: 'button', kind: 'position', ref: 1 };
test('fixes reverse the local displacement and use only matching root measurements', () => {
  const rect = moving('fill', 20, 100, 300, 52, 10, true);
  rect.actual.height = 44 / 800;
  rect.changed.push('size');
  const local = groupIssues([rect, moving('line', 40, 110, 80, 14, 14)], frame);
  local[0].suggestion = 'user notes';
  assert.equal(review(ref, local).suggestion, '向左移动 10 px，向下移动 10 px');
  assert.match(review(ref, local, 'en').suggestion, /left 10 px/);
  assert.equal(review({ ...ref, kind: 'size' }, local).suggestion, '将高度从 44 px 调整为 52 px');
  assert.match(review({ ...ref, kind: 'color' }, local).suggestion, /#AAB3CF/);
  assert.doesNotMatch(review({ ...ref, kind: 'color' }, local).suggestion, /#FFBC56/);
  rect.actual.height = 60 / 800;
  assert.match(review({ ...ref, kind: 'size' }, groupIssues([rect], frame)).suggestion, /60 px.*52 px/);
});

test('an estimated area, missing side or unrelated measurement never supplies a pixel correction', () => {
  const [issue] = groupIssues([moving('fill', 20, 100, 300, 52)], frame);
  for (const row of [
    review({ role: 'button', kind: 'position', box: [0, 0, 1, 1] }),
    review(ref, [{ ...issue, designRegion: null }]),
    review({ ...ref, kind: 'size' }, [issue]),
    review(ref, [{ ...issue, details: [{ ...issue.details[0], relative: true }] }]),
  ]) {
    assert.doesNotMatch(row.suggestion, /px/);
  }
});

test('only matching target choices are accepted and rendered as actions', () => {
  const row = { role: 'title', kind: 'alignment', target: 'center', box: [0, 0, 1, 0.2] };
  assert.match(review(row).suggestion, /水平居中/);
  for (const target of ['10px', '<b>', 'left\n', 'whiteButton', 'constructor', null, ['center']]) {
    assert.throws(() => review({ ...row, target }));
  }
  assert.throws(() => review({ ...row, extra: 1 }));
  assert.throws(() => review({ ...row, ref: 1 }));
  const linked = review({ kind: 'appearance', role: 'appleLogin', ref: 1, target: 'whiteButton' }, [
    { actualRegion: { x: 0, y: 0, width: 1, height: 1 } },
  ]);
  assert.match(linked.title, /Apple/);
  assert.match(linked.suggestion, /白底黑字/);
});
