import assert from 'node:assert/strict';
export async function projects({ page, waitForReady, waitForDiffDone, screenshot }) {
  const action = (name) => page.locator(`[data-action="${name}"]`);
  await page.reload();
  await waitForReady();
  await waitForDiffDone();
  assert.match(await page.locator('.pver-version[data-current=true]').textContent(), /实现稿 02/);
  await page.click('[data-version=first]');
  await page.waitForSelector('.pver-issue:has-text("已核对的整卡位移")');
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue[data-status=confirmed]').count(), 1);
  await page.click('.pver-issue');
  // Hold one real Worker request until the user deletes the selected finding.
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...args) {
      Worker.prototype.postMessage = send;
      window.releaseDiff = () => send.apply(this, args);
    };
  });
  await action('recheck').click();
  await page.waitForFunction(() => !!window.releaseDiff);
  await action('delete-issue').click();
  await page.evaluate(() => window.releaseDiff());
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 0, 'late results must respect deletion');
  await action('recheck').click();
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 0);
  const versions = page.locator('.pver-version input[type=checkbox]');
  assert.equal(await versions.count(), 5);
  for (const version of await versions.all()) await version.check();
  await action('batch').click();
  await page.waitForSelector('.pver-notice:has-text("5/5")');
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 0);
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1380px';
  });
  async function create(kind) {
    await action(kind).click();
    await page.fill('[name=reviewName]', 'Review QA');
    await page.click('.pver-naming button');
  }
  await create('add-page');
  await page.waitForSelector('.pver-page:has-text("Review QA")');
  await page.waitForSelector('.pver-root[data-view=setup]');
  assert.equal(await page.locator('.pver-version').count(), 1);
  await create('add-project');
  await page.waitForSelector('.pver-directory strong:has-text("Review QA")');
  await page.locator('.pver-page').first().click();
  await page.waitForSelector('.pver-version:nth-of-type(4)');
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 0);
  await action('clear').click();
  await page.locator('[data-version]').nth(1).click();
  await waitForDiffDone();
  assert.match(await page.locator('.pver-issue-copy').first().textContent(), /2 项差异/);
  await page.locator('.pver-root').focus();
  await page.keyboard.press('?');
  await page.waitForSelector('.pver-sheet');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pver-sheet', { state: 'hidden' });
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '355px';
  });
  await page.waitForSelector('.pver-drawer');
  await page.click('.pver-drawer');
  await page.waitForSelector('.pver-sheet .pver-page');
  await action('close-sheet').click();
  await screenshot('small-workspace.png');
}
