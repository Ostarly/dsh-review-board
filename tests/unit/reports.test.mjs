import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIssueNumberMap,
  buildMarkdownReport,
  buildExportFilename,
  countIssuesByStatus,
  formatReportDate,
  selectExportIssues,
} from '../../src/services/export/index.js';
import { zh, en } from '../../src/i18n/index.js';
test('markdown report includes confirmed issues by default and can include pending', () => {
  const issues = [
    {
      id: 'UI-001',
      source: 'diff',
      category: 'visual',
      severity: 'P2',
      title: '邀请按钮边距不足',
      description: '像素差异候选区域',
      suggestion: '人工复核',
      designRegion: { x: 0.1, y: 0.2, width: 0.3, height: 0.1 },
      actualRegion: { x: 0.1, y: 0.2, width: 0.3, height: 0.1 },
      status: 'confirmed',
    },
    { id: 'UI-002', source: 'manual', title: '待确认项', status: 'pending' },
    { id: 'UI-003', source: 'diff', title: '忽略项', status: 'ignored' },
  ];
  const md = buildMarkdownReport({
    taskName: '邀请好友页',
    platform: 'ios',
    createdAt: new Date(2026, 11, 22, 21, 30).getTime(),
    designLogicalWidth: 375,
    actualLogicalWidth: 393,
    issues,
    lang: 'zh',
  });
  assert.match(md, /# UI 走查报告 — 邀请好友页/);
  assert.match(md, /邀请按钮边距不足/);
  assert.doesNotMatch(md, /待确认项/);
  assert.doesNotMatch(md, /忽略项/);
  assert.match(md, /- 优先级: P2/);
  assert.equal(selectExportIssues(issues, false).length, 1);
  assert.equal(selectExportIssues(issues, true).length, 2);
  const mdPending = buildMarkdownReport({ taskName: 'A', issues, includePending: true, lang: 'en' });
  assert.match(mdPending, /UI Review Report — A/);
  assert.match(mdPending, /Pending item|待确认项/);
});

test('report filename is sanitized', () => {
  assert.equal(buildExportFilename('邀请/好友:页*', 'md'), '邀请_好友_页_.md');
  assert.equal(buildExportFilename('   ', 'png', 'en'), 'ui-review.png');
});

test('report helpers share status counts, issue numbering and date fallback', () => {
  const a = { id: 'a', status: 'confirmed' };
  const b = { id: 'b', status: 'pending' };
  const c = { id: 'c', status: 'ignored' };
  assert.deepEqual(countIssuesByStatus([a, b, c]), { confirmed: 1, pending: 1, ignored: 1 });
  const numbers = buildIssueNumberMap([a, b, c]);
  assert.equal(numbers.get(a), '01');
  assert.equal(numbers.get(c), '03');
  assert.equal(formatReportDate(null), '—');
  assert.equal(formatReportDate('not-a-date'), '—');
  assert.equal(formatReportDate(new Date(2026, 11, 22, 21, 30).getTime()), '2026-12-22 21:30');
});

test('zh and en dictionaries stay in sync', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  for (const key of Object.keys(zh)) {
    assert.ok(zh[key].trim().length > 0, `empty zh value for ${key}`);
    assert.ok(en[key].trim().length > 0, `empty en value for ${key}`);
  }
});
