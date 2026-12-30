import assert from 'node:assert/strict';
import fs from 'node:fs';
import { welcome } from '../fixtures/welcome.mjs';

// The artwork fixtures have no badge red or design blue. Inspect the canvas
// and the screenshot area of the exported PNG independently of the issue list.
async function marks(page, bytes) {
  return page.evaluate(
    async (png) => {
      let canvas = document.querySelector('.pver-canvas');
      if (png) {
        const image = new Image();
        image.src = 'data:image/png;base64,' + png;
        await image.decode();
        canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d').drawImage(image, 0, 0);
      }
      const { width, height } = canvas;
      const pixels = canvas.getContext('2d').getImageData(0, png ? 160 : 0, width, png ? 1000 : height).data;
      const result = [0, 0];
      for (let i = 0; i < pixels.length; i += 4) {
        const color = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
        if (color === 0xe5484d || color === 0x3b73e8) result[Number((i / 4) % width >= width / 2)]++;
      }
      return result;
    },
    bytes ? Buffer.from(bytes).toString('base64') : null,
  );
}

async function openPair({ page, waitForDiffDone, screenshot, clickDownload }, name, design, actual) {
  await page.locator('#sidebar').evaluate((el) => (el.style.width = '1380px'));
  await page.click('[data-action=clear]');
  for (const [slot, options] of Object.entries({ design, actual })) {
    const image = await page.evaluate(welcome, options);
    await page
      .getByTestId(`pver-input-${slot}`)
      .setInputFiles({ name: slot + '.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
    await page.getByTestId(`pver-card-${slot}`).locator('img').waitFor();
  }
  await page.click('[data-action=enter]');
  await waitForDiffDone();
  await page.click('[data-action=fit]');
  await page.locator('.pver-toast').waitFor({ state: 'hidden' });
  await screenshot(name + '.png');
  if (!(await page.locator('.pver-issue').count())) return [];
  await page.check('[data-field=includePending]');
  const file = await clickDownload('[data-action=export-json]', name + '.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')).issues;
}

export async function illustrations(tools) {
  const { page, clickDownload } = tools;
  const changed = await openPair(tools, 'art-replaced', {}, { houses: true, shorter: true });
  const theme = await openPair(tools, 'art-theme', { dark: true }, { houses: true, scale: 1.4 });
  const images = (issues) => issues.filter((i) => i.title.includes('图片区域'));
  for (const issues of [theme, changed]) {
    assert.equal(images(issues).length, 1);
    const image = images(issues)[0];
    assert.ok(Math.abs(image.actualRegion.y * 812 - 114) < 2);
    assert.ok(Math.abs(image.actualRegion.width * 375 - 327) < 3);
    assert.ok(Math.abs(image.actualRegion.height * 812 - 252) < 3);
    assert.ok(
      issues.every(
        (i) => i === image || !i.actualRegion || i.actualRegion.y * 812 < 112 || i.actualRegion.y * 812 >= 365,
      ),
    );
    assert.ok(!issues.some((i) => i.severity === 'P1'));
  }
  assert.equal(changed.length, 2);
  assert.deepEqual(
    changed.map((i) => i.count),
    [1, 1],
  );
  assert.equal(theme.filter((i) => i.actualRegion && i.actualRegion.y * 812 < 40).length, 0);
  assert.equal(
    theme.filter((i) => i.actualRegion && i.actualRegion.y * 812 > 380 && i.actualRegion.y * 812 < 470).length,
    1,
  );
  assert.ok(changed.some((i) => /327×52 → 327×44/.test(i.description)));
  assert.ok(theme.some((i) => i.description.includes('页面')));
  for (const scale of [1.4, 2]) {
    const issues = await openPair(tools, 'art-scale-' + scale, {}, { scale });
    assert.deepEqual(
      issues.map((i) => i.description),
      [],
    );
  }
  const missing = await openPair(tools, 'art-missing', {}, { missing: true });
  assert.equal(missing.length, 1);
  assert.equal(missing[0].actualRegion, null);
  assert.ok(Math.abs(missing[0].designRegion.y * 812 - 551) < 1);
  const png = fs.readFileSync(await clickDownload('[data-action=export-png]', 'art-report.png'));
  for (const [left, right] of [await marks(page), await marks(page, png)]) {
    assert.equal(left, 0);
    assert.ok(right > 30);
  }
  const box = await page.locator('.pver-canvas').boundingBox();
  const pane = (box.width - 16) / 2;
  const scale = Math.min((pane - 48) / 375, (box.height - 48) / 812);
  const x = box.x + pane / 2 + (34 - 187.5) * scale;
  const y = box.y + box.height / 2 + (561 - 406) * scale;
  await page.mouse.move(x, y);
  assert.equal(await page.getByTestId('marker-tip').count(), 0);
  await page.mouse.move(x + pane + 16, y);
  await page.getByTestId('marker-tip').waitFor();
  await page.mouse.click(x + pane + 16, y);
  await page.locator('.pver-issue[data-selected=true]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.__VISION_CALLS__), []);
  const shifted = await openPair(tools, 'offset', {}, { offset: 10, shorter: true });
  const ref = shifted.findIndex((i) => /327×52 → 327×44/.test(i.description)) + 1;
  assert.ok(ref > 0);
  await page.evaluate((n) => {
    window.__MODELS__ = [{ provider: 'Stub', model: 'Vision' }];
    window.__FINDINGS__ = ['position', 'size'].map((kind) => ({ kind, ref: n, role: 'appleLogin' }));
  }, ref);
  await page.click('[data-action=vision]');
  await page.selectOption('[data-field=model]', '0');
  await page.click('[data-action=send-vision]');
  await page.locator('[data-level=ai][aria-pressed=true]').waitFor();
  assert.deepEqual(await page.locator('.pver-issue .pver-fix').allTextContents(), [
    '向左移动 10 px，将高度从 44 px 调整为 52 px',
  ]);
  await page.mouse.move(1, 1);
  await page.locator('.pver-toast').waitFor({ state: 'hidden' });
  await tools.screenshot('actions.png');
  const report = fs.readFileSync(await clickDownload('[data-action=export-md]', 'actions.md'), 'utf8');
  assert.match(report, /向左移动 10 px/);
  assert.match(report, /将高度从 44 px 调整为 52 px/);
  await clickDownload('[data-action=export-png]', 'actions-report.png');
}
