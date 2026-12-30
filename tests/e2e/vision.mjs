import assert from 'node:assert/strict';
import fs from 'node:fs';
export async function vision({ page, clickDownload }) {
  const action = (name) => page.locator(`[data-action="${name}"]`);
  assert.deepEqual(await page.evaluate(() => window.__VISION_CALLS__), []);
  await action('vision').click();
  await page.waitForSelector('.pver-toast:has-text("AI 走查不可用")');
  await page.evaluate(() => {
    window.__MODELS__ = [{ provider: 'Stub', model: 'Vision' }];
  });
  const choose = async () => {
    await action('vision').click();
    await page.selectOption('[data-field=model]', '0');
  };
  await choose();
  await action('cancel-vision').click();
  assert.equal(
    await page.evaluate(() => window.__VISION_CALLS__.some((c) => c.endpoint.endsWith('/inspect'))),
    false,
  );
  await page.evaluate(() => {
    window.__STALL__ = true;
  });
  await choose();
  await action('send-vision').click();
  await action('cancel-vision').click();
  await page.evaluate(() => {
    window.__STALL__ = false;
    window.__FINDINGS__ = [{ role: 'other', kind: 'clipping', ref: 901 }];
  });
  await choose();
  await action('send-vision').click();
  await page.waitForSelector('.pver-toast:has-text("AI 走查不可用")');
  assert.equal(await page.locator('.pver-issue').count(), 1);
  await page.evaluate(() => {
    window.__FINDINGS__ = [{ role: 'subtitle', kind: 'clipping', ref: 1 }];
  });
  await choose();
  await action('send-vision').click();
  await page.waitForSelector('.pver-issue:has-text("AI · 辅助文字")');
  const payload = await page.evaluate(() => window.__VISION_CALLS__.at(-1).payload.args.review);
  assert.equal(payload.images.length, 2);
  assert.deepEqual(Object.keys(payload.local[0]), ['ref', 'category', 'design', 'actual']);
  assert.match(
    fs.readFileSync(await clickDownload('[data-action=export-md]', 'ai.md'), 'utf8'),
    /AI \(Stub \/ Vision\)/,
  );
}
