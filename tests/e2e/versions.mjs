import { unzipSync, strFromU8 } from 'fflate';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
export async function versions({ page, waitForDiffDone, context, screenshot, clickDownload, artifactDir }) {
  // Same component across versions: shared motion, additional change, then no change.
  await page.click('[data-action="clear"]');
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1380px';
  });
  const plans = await page.evaluate(() =>
    [0, 1, 2].map((state) => {
      const canvas = document.createElement('canvas');
      canvas.width = 393;
      canvas.height = 852;
      const c = canvas.getContext('2d');
      c.fillStyle = '#111525';
      c.fillRect(0, 0, 393, 852);
      c.fillStyle = 'white';
      c.font = 'bold 24px Arial';
      c.fillText('Choose your plan', 24, 77);
      for (let i = 0; i < 3; i++) {
        const y = 140 + i * 140 - (i === 1 && state ? 10 : 0);
        c.fillStyle = '#626de8';
        c.fillRect(24, y, 345, 112);
        c.fillStyle = '#202640';
        c.fillRect(25, y + 1, 343, 110);
        c.fillStyle = 'white';
        c.font = 'bold 18px Arial';
        c.fillText(['Basic', 'Plus', 'Premium'][i], 43, y + 34);
        c.fillStyle = i === 1 && state === 2 ? '#ffbc56' : '#aab3cf';
        c.font = '16px Arial';
        c.fillText('Unlimited downloads', 43, y + 74);
      }
      return canvas.toDataURL().split(',')[1];
    }),
  );
  const plan = (i, name) => ({
    name: `${name}.png`,
    mimeType: 'image/png',
    buffer: Buffer.from(plans[i], 'base64'),
  });
  const action = (name) => page.locator(`[data-action="${name}"]`);
  for (const [i, slot] of ['design', 'actual'].entries()) {
    await page.setInputFiles(`[data-testid="pver-input-${slot}"]`, plan(i, slot));
    await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
  }
  await action('enter').click();
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 1);
  assert.match(await page.locator('.pver-issue-copy').textContent(), /1 项差异.*向上10px/);
  await page.click('.pver-issue');
  await action('confirm').click();
  await page.fill('[data-field="issueTitle"]', '已核对的整卡位移');
  await page.setInputFiles('.pver-strip input[type=file]', [
    plan(2, '实现稿 02'),
    plan(0, '实现稿 03'),
    plan(2, '实现稿 04'),
    plan(0, '实现稿 05'),
  ]);
  await page.waitForSelector('.pver-version:nth-of-type(2)[data-current=true]');
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 1);
  const note = await page.locator('.pver-issue-copy').textContent();
  assert.match(note, /2 项差异/);
  assert.match(note, /#AAB3CF → #FFBC56/);
  assert.equal(note.match(/向上10px/g).length, 1);
  await page.locator('.pver-expand-row').click();
  await page.locator('.pver-row>.pver-child').nth(1).click();
  assert.equal(await page.locator('[data-part="1"]').getAttribute('aria-pressed'), 'true');
  await page.locator('.pver-expand-row').click();
  await action('unfocus').click();
  await action('filters').click();
  await page.selectOption('[data-filter=category]', 'color');
  await action('filters').click();
  await page.locator('[data-type=size]').click();
  assert.equal(await page.locator('.pver-issue').count(), 0);
  await page.locator('[data-type=color]').click();
  await page.click('.pver-issue');
  await page.click('[data-part="1"]');
  assert.equal(await page.getAttribute('[data-part="1"]', 'aria-pressed'), 'true');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await action('copy').click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('向上10px'));
  await action('unfocus').click();
  await page.locator('[data-type=""]').click();
  await page.click('button[data-mode=annotate]');
  assert.equal(await page.getAttribute('.pver-root', 'data-mode'), 'annotate');
  await action('batch').click();
  await page.waitForSelector('.pver-notice:has-text("5/5")');
  await waitForDiffDone();
  assert.deepEqual(await page.locator('.pver-version b').allTextContents(), ['1', '2', '0', '2', '0']);
  const before = await page.locator('.pver-issue').allTextContents();
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage;
    window.viewRuns = 0;
    Worker.prototype.postMessage = function (...args) {
      window.viewRuns++;
      return send.apply(this, args);
    };
  });
  for (const mode of ['annotate', 'tile', 'overlay', 'tile']) {
    await page.locator(`button[data-mode=${mode}]`).click();
    assert.equal(await page.locator('.pver-root').getAttribute('data-mode'), mode);
    assert.deepEqual(await page.locator('.pver-issue').allTextContents(), before);
  }
  await page.waitForSelector('.pver-canvas-wrap .pver-tiles img');
  assert.equal(await page.locator('.pver-canvas-wrap .pver-tiles img').count(), 6);
  assert.equal(await page.evaluate(() => window.viewRuns), 0);
  await page.locator('.pver-notice button').click();
  await screenshot('inline-tiles.png');
  await page.click('.pver-issue');
  await page.waitForSelector('.pver-tiles', { state: 'detached' });
  await action('unfocus').click();
  await action('tile').click();
  await page.waitForSelector('.pver-tiles img');
  assert.equal(await page.locator('.pver-tiles img').count(), 6);
  assert.equal(await page.locator('.pver-tile-mark').count(), 3);
  const tileTops = await page
    .locator('.pver-tiles img')
    .evaluateAll((imgs) => imgs.map((img) => img.getBoundingClientRect().top));
  assert.equal(new Set(tileTops).size, 1);
  await screenshot('versions.png');
  await page.locator('.pver-tile-mark').last().click();
  await page.waitForSelector('.pver-version:nth-of-type(4)[data-current=true]');
  await page.waitForSelector('.pver-issue[data-selected=true]');
  await page.locator('[data-version]').nth(1).click();
  await page.waitForSelector('.pver-version:nth-of-type(2)[data-current=true]');
  await waitForDiffDone();
  await action('verify').click();
  assert.match(await page.locator('.pver-sheet').textContent(), /有变化 \(1\)/);
  await action('close-sheet').click();
  await page.check('.pver-directory input');
  await page.check('[data-field=includePending]');
  const batchReport = fs.readFileSync(await clickDownload('[data-action=export-pages]', 'pages.md'), 'utf8');
  assert.match(batchReport, /左24 · 顶280 · 345×112 px → 左24 · 顶270 · 345×112 px/);
  assert.match(batchReport, /已核对的整卡位移/);
  assert.match(batchReport, /实现稿 03/);
  assert.match(batchReport, /辅助文字/);
  for (const format of ['json', 'md', 'png']) {
    const files = unzipSync(fs.readFileSync(await clickDownload(`[data-action=pack-${format}]`, `${format}.zip`)));
    assert.equal(Object.keys(files).length, 5);
    for (const [name, bytes] of Object.entries(files)) {
      assert.ok(name.endsWith('.' + format));
      if (format === 'png') assert.equal(Buffer.from(bytes.slice(1, 4)).toString(), 'PNG');
      if (format === 'md') assert.match(strFromU8(bytes), /页面 01/);
      if (format === 'json') assert.ok(JSON.parse(strFromU8(bytes)).issues.every((i) => i.status !== 'ignored'));
    }
  }
  await page.locator('.pver-notice button').click();
  await page.click('button[data-mode=side]');
  await action('fit').click();
  await page.click('.pver-issue');
  await page.locator('#sidebar').screenshot({ path: path.join(artifactDir, 'board.png') });
  await page.click('[data-level=low]');
  assert.equal(await page.locator('.pver-issue').count(), 0);
  await page.click('[data-level=high]');
  assert.equal(await page.locator('.pver-issue').count(), 1);
  await page.click('[data-level=all]');
  await action('theme').click();
  await screenshot('dark.png');
  await action('theme').click();
  await action('theme').click();
}
