import assert from 'node:assert/strict';
export async function reviewAndMeasure({ page, screenshot }, detectedCount) {
  // Issue confirmation flow
  const issueRows = page.locator('.pver-issue');
  const initialIssueCount = await issueRows.count();
  assert.equal(initialIssueCount, detectedCount);

  await issueRows.nth(0).click();
  await page.waitForSelector('[data-testid="pver-issue-detail"]');
  await page.fill('[data-field="issueTitle"]', '按钮高度不足');
  await page.selectOption('[data-field="issueSeverity"]', 'P1');
  await page.selectOption('[data-field="issueCategory"]', 'size');
  await page.fill('[data-field="issueSuggestion"]', '核查按钮容器高度');
  await page.click('[data-action="confirm"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="pver-issues"]').textContent.includes('已确认 1'),
  );

  const ignoredTitle = (await issueRows.nth(1).locator('.pver-issue-title').textContent()) || '';
  await issueRows.nth(1).click();
  await page.click('[data-action="ignore"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="pver-issues"]').textContent.includes('已忽略 1'),
  );

  let pendingTitle = '';
  if (initialIssueCount > 2) {
    pendingTitle = (await issueRows.nth(2).locator('.pver-issue-title').textContent()) || '';
  }

  // Locate an issue in narrow overlay mode, then widen the panel like fullscreen:
  // zoom and the focused logical point must stay centered in the new viewport.
  await page.click('[data-mode="overlay"]');
  await page.waitForTimeout(100);
  await issueRows.nth(0).click();
  await page.waitForTimeout(200);
  const centerAlpha = () =>
    page.evaluate(() => {
      const canvas = document.querySelector('[data-testid="pver-canvas"]');
      const ctx = canvas.getContext('2d');
      const data = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
      return data[3];
    });
  assert.ok((await centerAlpha()) > 0, 'located issue should be visible at viewport center');
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1100px';
  });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="pver-canvas"]').getBoundingClientRect().width > 700,
  );
  await page.waitForTimeout(200);
  assert.ok((await centerAlpha()) > 0, 'located issue should remain centered after viewport resize');
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '460px';
  });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="pver-canvas"]').getBoundingClientRect().width < 600,
  );
  await page.waitForTimeout(200);
  assert.ok((await centerAlpha()) > 0, 'located issue should remain centered after returning to narrow');
  await page.click('[data-mode="side"]');

  // Fit view before interactive tools.
  await page.click('[data-action="fit"]');
  await page.waitForTimeout(150);
  const canvasBox = await page.locator('[data-testid="pver-canvas"]').boundingBox();
  assert.ok(canvasBox && canvasBox.width > 200 && canvasBox.height > 200);
  const paneW = (canvasBox.width - 16) / 2;
  const actualCenterX = canvasBox.x + paneW + 16 + paneW / 2;
  const actualCenterY = canvasBox.y + canvasBox.height / 2;

  // Manual mark region on the actual pane.
  await page.click('[data-tool="mark"]');
  await page.mouse.move(actualCenterX - 25, actualCenterY - 25);
  await page.mouse.down();
  await page.mouse.move(actualCenterX + 5, actualCenterY - 5, { steps: 4 });
  await page.mouse.move(actualCenterX + 25, actualCenterY + 25, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(
    (expected) => document.querySelectorAll('.pver-issue').length === expected,
    initialIssueCount + 1,
  );
  assert.equal(await page.inputValue('[data-field="issueTitle"]'), '手动标注问题');
  const manual = page.locator('.pver-issue[data-selected=true]');
  const original = await manual.locator('.pver-note').innerText();
  assert.match(original, /\d+×\d+ px.*#[0-9A-F]{6}.*#[0-9A-F]{6}.*%/);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByTestId('pver-canvas').getAttribute('data-tool'), 'pan');
  await page.mouse.move(actualCenterX, actualCenterY);
  await page
    .getByTestId('marker-tip')
    .getByText(/点击定位清单/)
    .waitFor({ timeout: 3000 });
  await page.mouse.click(actualCenterX, actualCenterY);
  assert.equal(await manual.locator('.pver-note').innerText(), original);
  await page.mouse.move(1, 1);
  await page.getByTestId('marker-tip').waitFor({ state: 'detached' });
  const edit = page.locator('.pver-row:has(.pver-issue[data-selected=true]) [data-action=edit-note]');
  await edit.click();
  const draft = page.getByTestId('note-draft');
  await draft.fill('取消修改');
  await page.keyboard.press('Escape');
  assert.equal(await manual.locator('.pver-note').innerText(), original);
  await edit.click();
  await draft.fill('按钮和标题之间需留白');
  await screenshot('edit.png');
  await page.click('[data-action=save-note]');
  assert.equal(await manual.locator('.pver-note').innerText(), '按钮和标题之间需留白');
  assert.match(await page.getByTestId('selection-note').textContent(), /按钮和标题之间需留白/);
  await page.fill('[data-field="issueTitle"]', '手动标注项');
  await page.fill('[data-field="issueSuggestion"]', '请研发确认边距');
  await page.click('[data-action="confirm"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="pver-issues"]').textContent.includes('已确认 2'),
  );

  // Ruler tool
  await page.click('[data-tool="ruler"]');
  await page.mouse.click(actualCenterX - 20, actualCenterY - 10);
  await page.mouse.move(actualCenterX + 10, actualCenterY + 5);
  await page.mouse.click(actualCenterX + 25, actualCenterY + 15);
  await page.waitForSelector('[data-testid="pver-ruler-readout"]');
  const rulerText = await page.locator('[data-testid="pver-ruler-readout"]').textContent();
  assert.match(rulerText, /距离 .* 逻辑单位/);

  // Color picker
  await page.click('[data-tool="pick"]');
  await page.mouse.click(actualCenterX, actualCenterY);
  await page.waitForSelector('[data-testid="pver-pick-readout"]');
  const pickText = await page.locator('[data-testid="pver-pick-readout"]').textContent();
  assert.match(pickText, /#[0-9A-F]{6}/);
  await screenshot('06-tools.png');

  // Switch back to pan for tidy screenshot.
  await page.click('[data-tool="pan"]');
  await page.fill('[data-field="taskName"]', '邀请好友页');

  return { pendingTitle, ignoredTitle };
}
