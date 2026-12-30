import assert from 'node:assert/strict';

export async function issueLayout({ page }) {
  const sidebar = page.locator('#sidebar');
  const original = await sidebar.evaluate((el) => el.style.width);
  const box = (name) => page.locator('.pver-' + name).boundingBox();
  const toggle = page.locator('[data-action=toggle-issues]');
  const expand = page.locator('[data-action=expand-list]');
  const count = await page.locator('.pver-issue').count();
  for (const width of [355, 393, 460, 820, 821, 1000, 1380]) {
    await sidebar.evaluate((el, w) => (el.style.width = w + 'px'), width);
    const narrow = width <= 820;
    if (narrow) await expand.click();
    const board = await box('board');
    const issues = await box('issues');
    const list = await box('issue-list');
    assert.ok(Math.abs(board.y - issues.y) < 1 && Math.abs(issues.height - board.height) < 1);
    assert.ok(Math.abs(board.x + board.width - issues.x - issues.width) < 1);
    assert.ok(list.height > board.height * 0.65);
    assert.ok(await page.locator('.pver-issues').evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (narrow) {
      assert.equal(issues.width, board.width);
      if (width === 355) await page.keyboard.press('Escape');
      else await expand.click();
      assert.ok((await box('issues')).height < board.height / 2);
    } else {
      assert.ok(issues.width >= 350);
      for (const name of ['strip', 'toolbar', 'canvas-wrap']) {
        const rect = await box(name);
        assert.ok(rect.x + rect.width <= issues.x + 1, name);
      }
      await page.locator('.pver-issue').first().click();
      await page.getByTestId('pver-issue-detail').waitFor();
      assert.equal((await box('issue-list')).height, list.height);
      await page.locator('[data-action=unfocus]').click();
      const before = await box('canvas-wrap');
      await toggle.click();
      assert.ok((await box('canvas-wrap')).width > before.width + 250);
      await toggle.click();
    }
    assert.equal(await page.locator('.pver-issue').count(), count);
  }
  await sidebar.evaluate((el, w) => (el.style.width = w), original);
}
