import assert from 'node:assert/strict';
import fs from 'node:fs';
export async function vision({ page, clickDownload, screenshot }) {
  const action = (name) => page.locator(`[data-action="${name}"]`);
  assert.deepEqual(await page.evaluate(() => window.__VISION_CALLS__), []);
  const state = page.getByTestId('vision-status');
  await action('vision').click();
  await state.getByText(/未找到可用/).waitFor();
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
  await state.locator('[role=progressbar]').waitFor({ timeout: 3000 });
  await state.getByText('等待模型返回').waitFor();
  assert.match(await state.innerText(), /Stub \/ Vision/);
  assert.ok(await action('vision').isDisabled());
  await state.getByText(/已用 [1-9]\d* 秒/).waitFor({ timeout: 4000 });
  assert.equal(await page.locator('.pver-toast').count(), 0);
  await page.click('button[data-mode=annotate]');
  await page.click('button[data-mode=side]');
  for (const width of [355, 393, 460, 820, 1000, 1380]) {
    await page.locator('#sidebar').evaluate((el, w) => (el.style.width = w + 'px'), width);
    await state.scrollIntoViewIfNeeded();
    assert.ok(
      await state.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    assert.ok(await action('cancel-vision').isVisible());
    if (width <= 820) {
      const strip = await page.locator('.pver-strip-scroll').boundingBox();
      const batch = await action('batch').boundingBox();
      assert.ok(strip.x + strip.width <= batch.x, 'batch must not obscure thumbnails');
    }
    if (width === 393) await screenshot('ai-narrow.png');
  }
  await screenshot('ai-wait.png');
  await action('cancel-vision').click();
  assert.match(await state.innerText(), /已取消/);
  const calls = await page.evaluate(
    () => window.__VISION_CALLS__.filter((c) => c.endpoint.endsWith('/inspect')).length,
  );
  assert.equal(calls, 1);
  await page.clock.install();
  await choose();
  await action('send-vision').click();
  await state.getByText('等待模型返回').waitFor();
  await page.clock.fastForward(61000);
  await state.getByText(/超时/).waitFor();
  await action('retry-vision').click();
  await page.waitForSelector('[data-field=model]');
  assert.ok(await action('send-vision').isDisabled());
  await action('cancel-vision').click();
  assert.equal(
    await page.evaluate(() => window.__VISION_CALLS__.filter((c) => c.endpoint.endsWith('/inspect')).length),
    2,
  );
  await page.evaluate(() => {
    window.__STALL__ = false;
    window.__REJECT__ = true;
  });
  await choose();
  await action('send-vision').click();
  await state.getByText(/请求失败/).waitFor();
  await page.evaluate(() => {
    window.__REJECT__ = false;
    window.__FINDINGS__ = [];
  });
  await choose();
  await action('send-vision').click();
  await state.getByText(/未发现/).waitFor();
  await page.evaluate(() => {
    window.__STALL__ = false;
    window.__FINDINGS__ = [{ role: 'other', kind: 'clipping', ref: 901 }];
  });
  await choose();
  await action('send-vision').click();
  await state.getByText(/格式/).waitFor();
  assert.equal(await page.locator('.pver-issue').count(), 1);
  await page.evaluate(() => {
    window.__FINDINGS__ = [{ role: 'subtitle', kind: 'clipping', ref: 1 }];
  });
  await choose();
  await action('send-vision').click();
  await page.waitForSelector('.pver-issue:has-text("AI · 辅助文字")');
  await state.getByText(/1 条/).waitFor();
  await action('show-vision').click();
  await page.waitForSelector('.pver-issue[data-selected=true]:has-text("AI · 辅助文字")');
  assert.match(await page.locator('.pver-issue[data-selected=true] .pver-fix').innerText(), /显示完整/);
  assert.equal(await page.locator('.pver-issue').count(), 1);
  await page.locator('[data-level=all]').click();
  assert.equal(await page.locator('.pver-issue').count(), 2);
  await page.locator('[data-level=ai]').click();
  await page.locator('.pver-issue').click();
  await page.fill('[data-field=issueSuggestion]', '加高文字区域，显示完整副标题');
  await action('copy-note').click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('显示完整副标题'));
  await choose();
  await action('send-vision').click();
  await state.getByText(/1 条/).waitFor();
  await page.getByText('加高文字区域，显示完整副标题', { exact: true }).first().waitFor();
  const payload = await page.evaluate(() => window.__VISION_CALLS__.at(-1).payload.args.review);
  assert.equal(payload.images.length, 2);
  assert.deepEqual(Object.keys(payload.local[0]), ['ref', 'category', 'design', 'actual']);
  assert.match(
    fs.readFileSync(await clickDownload('[data-action=export-md]', 'ai.md'), 'utf8'),
    /AI \(Stub \/ Vision\)/,
  );
  assert.match(
    fs.readFileSync(await clickDownload('[data-action=export-json]', 'ai.json'), 'utf8'),
    /显示完整副标题/,
  );
  await page.evaluate(() => {
    window.__DELAY__ = true;
  });
  await choose();
  await action('send-vision').click();
  await page.waitForFunction(() => !!window.finishLate);
  await page.locator('[data-version=first]').click();
  await page.waitForSelector('.pver-version[data-current=true] [data-version=first]');
  await page.evaluate(() => window.finishLate());
  await page.waitForSelector('.pver-issue:has-text("已核对的整卡位移")');
  assert.equal(await page.locator('.pver-issue:has-text("AI ·")').count(), 0);
  assert.equal(await state.count(), 0);
  await page.locator('[data-version]').nth(1).click();
  await page.waitForSelector('.pver-issue:has-text("AI · 辅助文字")');
}
