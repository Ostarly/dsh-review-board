import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
export async function typography({ page, waitForDiffDone, artifactDir, clickDownload }) {
  // Rasterized text, nested fills, repeated rows and a one-pixel border. No hand-authored annotations.
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1250px';
  });
  for (const slot of ['design', 'actual']) {
    const data = await page.evaluate((actual) => {
      const canvas = document.createElement('canvas');
      canvas.width = 375;
      canvas.height = 720;
      const c = canvas.getContext('2d');
      c.fillStyle = '#0c0e17';
      c.fillRect(0, 0, 375, 720);
      c.font = 'bold 24px Arial';
      c.fillStyle = '#ffffff';
      c.fillText('Choose your plan', 25, actual ? 70 : 80);
      for (let i = 0; i < 3; i++) {
        const y = 130 + i * 120;
        c.fillStyle = i === 1 && actual ? '#df5778' : '#5d61cb';
        c.fillRect(23, y, 329, 104);
        c.fillStyle = '#161821';
        c.fillRect(24, y + 1, 327, 102);
        c.font = 'bold 16px Arial';
        c.fillStyle = '#ffffff';
        c.fillText(['Basic', 'Plus', 'Premium'][i], 45, y + 32);
        c.font = '14px Arial';
        c.fillStyle = actual && i === 0 ? '#ffbc56' : '#aab3cf';
        c.fillText('Unlimited downloads', 45, y + 70);
      }
      c.fillStyle = '#534add';
      c.fillRect(23, 560, 329, actual ? 42 : 50);
      c.font = 'bold 16px Arial';
      c.fillStyle = '#ffffff';
      c.fillText('Continue', 150, 587);
      return canvas.toDataURL().split(',')[1];
    }, slot === 'actual');
    await page.setInputFiles(`[data-testid="pver-input-${slot}"]`, {
      name: `${slot}.png`,
      mimeType: 'image/png',
      buffer: Buffer.from(data, 'base64'),
    });
    await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
  }
  await page.click('[data-action="enter"]');
  await waitForDiffDone();
  await page.click('button[data-mode="side"]');
  await page.click('[data-action="fit"]');
  await page.locator('#sidebar').screenshot({ path: path.join(artifactDir, 'typography.png') });
  const notes = await page.locator('.pver-issue-copy').allTextContents();
  assert.equal(notes.length, 4, notes.join('\n'));
  for (const re of [/文字行.*向上10/, /文字行.*#AAB3CF → #FFBC56/, /边框.*#5D61CB → #DF5778/, /329×50 → 329×42/])
    assert.ok(
      notes.some((s) => re.test(s)),
      String(re),
    );
  const box = await page.locator('.pver-canvas').boundingBox();
  const scale = Math.min((box.height - 48) / 720, ((box.width - 16) / 2 - 48) / 375);
  await page.mouse.click(
    box.x + (box.width * 3 + 16) / 4 + (100 - 187.5) * scale,
    box.y + box.height / 2 + (63 - 360) * scale,
  );
  await page.waitForSelector('.pver-issue[data-selected="true"]');
  assert.match(await page.inputValue('[data-field="issueDescription"]'), /向上10/);
  await page.click('[data-action="confirm"]');
  await page.check('[data-field="includePending"]');
  const annotated = await clickDownload('[data-action="export-md"]', 'typography.md');
  for (const note of await page.locator('.pver-note').allTextContents())
    assert.ok(fs.readFileSync(annotated, 'utf8').includes(note));
  await clickDownload('[data-action="export-png"]', 'typography-report.png');
  await page.click('[data-action="recheck"]');
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(), 4);
  assert.equal(await page.locator('.pver-issue[data-status="confirmed"]').count(), 1);
}
