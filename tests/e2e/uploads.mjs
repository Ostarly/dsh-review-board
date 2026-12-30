import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { buildFixtures } from '../fixtures/png.mjs';

export async function uploads({ page, artifactDir, waitForDiffDone, screenshot, clickDownload }) {
  const { actualBuffer } = buildFixtures(artifactDir);
  await page.locator('#sidebar').evaluate((el) => (el.style.width = '1380px'));
  const design = path.join(artifactDir, 'design.png');
  const actual = path.join(artifactDir, 'actual.png');
  const action = (name) => page.locator(`[data-action=${name}]`);
  const boxes = page.locator('.pver-projects input');
  const versions = page.locator('.pver-version');
  await screenshot('empty.png');
  assert.equal(await page.locator('.pver-version:visible').count(), 0);
  const picker = page.waitForEvent('filechooser');
  await action('start-design').click();
  assert.equal(await (await picker).element().getAttribute('data-testid'), 'pver-input-design');
  assert.ok(await boxes.first().isDisabled());
  for (const method of ['picker', 'drop']) {
    await page.getByTestId('pver-input-design').setInputFiles(design);
    await page.getByTestId('pver-card-design').locator('img').waitFor();
    const input = page.getByTestId('pver-input-actual');
    assert.ok(await input.evaluate((el) => el.multiple));
    if (method === 'picker') await input.setInputFiles([actual, design]);
    else
      await page.getByTestId('pver-card-actual').evaluate((el, base64) => {
        const dataTransfer = new DataTransfer();
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        for (const name of ['A.png', 'B.png'])
          dataTransfer.items.add(new File([bytes], name, { type: 'image/png' }));
        el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
      }, actualBuffer.toString('base64'));
    await waitForDiffDone();
    await page.waitForSelector('.pver-version:nth-of-type(2) img');
    assert.equal(await page.locator('.pver-version:visible').count(), 2);
    assert.equal(await versions.count(), 2);
    assert.equal(await versions.locator('input:checked').count(), 2);
    await action('batch').click();
    await page.waitForSelector('.pver-notice:has-text("2/2")');
    await waitForDiffDone();
    assert.equal(await versions.locator('img').count(), 2);
    if (method === 'picker') {
      await action('add-page').click();
      await page.fill('[name=reviewName]', 'Second');
      await page.click('.pver-naming button');
      await page.waitForSelector('.pver-root[data-view=setup]:not([inert])');
      assert.ok(await boxes.last().isDisabled());
    }
  }
  await page.reload();
  await waitForDiffDone();
  await page.locator('.pver-drawer').click();
  await page.locator('.pver-sheet .pver-projects input:enabled').nth(1).waitFor();
  await action('close-sheet').click();
  await page.locator('#sidebar').evaluate((el) => (el.style.width = '1380px'));
  await page.waitForSelector('.pver-version:nth-of-type(2) img');
  await page.waitForSelector('.pver-projects section > div:nth-child(2) input:enabled');
  await page.check('.pver-batch input');
  assert.equal(await page.locator('.pver-projects input:checked').count(), 2);
  await page.check('[data-field=includePending]');
  await page.locator('[data-action=edit-note]').first().click();
  await page.getByTestId('note-draft').fill('Cross-page update');
  await action('save-note').click();
  const files = unzipSync(fs.readFileSync(await clickDownload('[data-action=pack-json]', 'cross-page.zip')));
  const reports = Object.values(files).map((bytes) => JSON.parse(strFromU8(bytes)));
  assert.equal(reports.length, 4);
  assert.equal(reports.filter((r) => r.taskName.includes('Second')).length, 2);
  assert.equal(reports.filter((r) => !r.issues.length).length, 1);
  assert.equal(reports.flatMap((r) => r.issues).filter((i) => i.description === 'Cross-page update').length, 1);
  assert.doesNotMatch(JSON.stringify(reports), /data:image|sessionId/);
  await page.setInputFiles('.pver-strip input[type=file]', [
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
  ]);
  await page
    .locator('.pver-notice')
    .filter({ hasText: /有图片无法读取/ })
    .waitFor({ timeout: 3000 });
  assert.equal(await versions.count(), 2);
  await page.uncheck('.pver-batch input');
  assert.ok(await action('pack-json').isDisabled());
  assert.deepEqual(await page.evaluate(() => window.__VISION_CALLS__), []);
}
