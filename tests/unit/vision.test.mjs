import { moving, frame } from '../fixtures/regions.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFindings, validMeasurements } from '../../src/core/vision/index.js';
import { semanticIssues, groupIssues } from '../../src/core/review/index.js';
test('only bounded, typed semantic findings can be displayed', () => {
  const row = { role: 'title', kind: 'copy', ref: 1 };
  for (const invalid of [
    { ...row, ref: 0 },
    { ...row, ref: 2 },
    { ...row, role: 'constructor' },
    { ...row, kind: 'CSS' },
    { ...row, html: '<b>' },
    { kind: 'icon', role: 'icon', box: [0, 0, 2, 1] },
    { kind: 'icon', role: 'icon', box: [0, 0, 0, 1] },
  ]) {
    assert.throws(() => parseFindings(JSON.stringify([invalid]), 1));
  }
  assert.throws(() => parseFindings(JSON.stringify(Array(17).fill(row)), 1));
  const [base] = groupIssues([moving('line', 10, 10, 80, 20)], frame);
  const rows = parseFindings(JSON.stringify([row, row]), 1);
  assert.equal(rows.length, 1);
  const [issue] = semanticIssues(rows, [base], 'zh', 'Stub');
  assert.equal(issue.relatedId, base.id);
  assert.equal(issue.status, 'pending');
  assert.equal(issue.source, 'ai');
  assert.equal(
    validMeasurements([{ ref: 1, category: 'layout', design: null, actual: [0, 0, 1, 1], text: 'edited' }]),
    false,
  );
});
