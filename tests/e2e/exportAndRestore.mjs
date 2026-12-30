import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
export async function exportAndRestore(
  { clickDownload, page, screenshot, waitForReady, waitForDiffDone, waitForNextDialog, artifactDir },
  { pendingTitle, ignoredTitle },
) {
  // Export Markdown (confirmed only by default)
  const mdPath = await clickDownload('[data-action="export-md"]', 'report.md');
  const markdown = fs.readFileSync(mdPath, 'utf8');
  assert.match(markdown, /^# UI 走查报告 — 邀请好友页/);
  assert.match(markdown, /按钮高度不足/);
  assert.match(markdown, /手动标注项/);
  assert.match(markdown, /按钮和标题之间需留白/);
  const json = JSON.parse(
    fs.readFileSync(await clickDownload('[data-action=export-json]', 'review.json'), 'utf8'),
  );
  const manual = json.issues.find((i) => i.source === 'manual');
  assert.equal(manual.description, '按钮和标题之间需留白');
  assert.match(manual.originalDescription, /#[0-9A-F]{6}/);
  assert.ok(json.issues.every((i) => i.status === 'confirmed'));
  assert.ok(!JSON.stringify(json).includes('data:image'));
  assert.match(markdown, /- 优先级: P1/);
  assert.match(markdown, /请研发确认边距/);
  assert.ok(!markdown.includes(ignoredTitle), 'ignored issue leaked into report');
  if (pendingTitle) assert.ok(!markdown.includes(pendingTitle), 'pending issue leaked into default report');

  // Include pending
  if (pendingTitle) {
    await page.check('[data-field="includePending"]');
    const mdPendingPath = await clickDownload('[data-action="export-md"]', 'report-with-pending.md');
    assert.ok(fs.readFileSync(mdPendingPath, 'utf8').includes(pendingTitle));
    await page.uncheck('[data-field="includePending"]');
  }

  // English report
  await page.evaluate(() => {
    window.__TEST_LANG__ = 'en';
  });
  const mdEnPath = await clickDownload('[data-action="export-md"]', 'report-en.md');
  assert.match(fs.readFileSync(mdEnPath, 'utf8'), /^# UI Review Report — 邀请好友页/);
  await page.evaluate(() => {
    window.__TEST_LANG__ = 'zh';
  });

  // Export PNG
  const pngPath = await clickDownload('[data-action="export-png"]', 'report.png');
  const png = fs.readFileSync(pngPath);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(png.length > 20000, 'PNG report looks unexpectedly small');

  // Wide layout screenshot (sidebar widened to full desktop size)
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1100px';
  });
  await page.waitForTimeout(350);
  await page.click('[data-action="fit"]');
  await page.waitForTimeout(200);
  await screenshot('07-wide.png');
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '460px';
  });
  await page.waitForTimeout(300);

  // Persistence: wait for debounce, reload and verify restore.
  await page.waitForTimeout(1000);
  await page.reload({ waitUntil: 'load' });
  await waitForReady();
  await page.waitForSelector('[data-testid="pver-root"][data-view="workspace"]', { timeout: 15000 });
  await waitForDiffDone();
  await page.waitForFunction(
    () => {
      const text = document.querySelector('[data-testid="pver-issues"]')?.textContent || '';
      return text.includes('已确认 2') && text.includes('已忽略 1');
    },
    null,
    { timeout: 15000 },
  );
  assert.equal(await page.inputValue('[data-field="taskName"]'), '邀请好友页');
  assert.ok((await page.locator('.pver-issue').count()) >= 3);
  await screenshot('08-restored.png');

  // Replacing an image warns about invalidated calibration/issues and clears all results.
  await page.click('[data-action="back"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="setup"]');
  const replaceDialog = waitForNextDialog();
  await page.setInputFiles('[data-testid="pver-input-actual"]', path.join(artifactDir, 'actual.png'));
  const replaceMessage = await replaceDialog;
  assert.match(replaceMessage, /校准.*失效/);
  await page.waitForSelector('[data-testid="pver-card-actual"] img.pver-card-preview');
  await page.waitForTimeout(150);
  await page.click('[data-action="enter"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="workspace"]');
  await waitForDiffDone();
  await page.waitForFunction(
    () => {
      const text = document.querySelector('[data-testid="pver-issues"]')?.textContent || '';
      return text.includes('已确认 0') && text.includes('已忽略 0');
    },
    null,
    { timeout: 10000 },
  );
  const resetText = await page.locator('[data-testid="pver-issues"]').textContent();
  assert.ok(!resetText.includes('手动标注项'), 'old manual issue survived image replacement');

  // Removing an image also warns and clears results.
  await page.click('[data-action="back"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="setup"]');
  const removeDialog = waitForNextDialog();
  await page.click('[data-action="remove"][data-slot="design"]');
  const removeMessage = await removeDialog;
  assert.match(removeMessage, /校准.*失效/);
  assert.equal(await page.locator('[data-testid="pver-card-design"] img.pver-card-preview').count(), 0);
  assert.equal(await page.locator('[data-testid="pver-card-actual"] img.pver-card-preview').count(), 1);

  // Clear + confirm dialog; then reload to ensure cleared state persisted.
  await page.click('[data-action="clear"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="setup"]');
  assert.equal(await page.locator('img.pver-card-preview').count(), 0);
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'load' });
  await waitForReady();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('[data-testid="pver-root"]').getAttribute('data-view'), 'setup');
  assert.equal(await page.locator('img.pver-card-preview').count(), 0);
}
