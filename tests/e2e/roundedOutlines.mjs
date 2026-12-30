import assert from 'node:assert/strict';
export async function roundedOutlines({ page, waitForDiffDone, screenshot }) {
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1250px';
  });
  // Browser-rasterized pill: antialiasing breaks its thin outline into several color runs.
  await page.click('[data-action="clear"]');
  for (const slot of ['design', 'actual']) {
    const data = await page.evaluate((actual) => {
      const canvas = document.createElement('canvas');
      canvas.width = 375;
      canvas.height = 720;
      const c = canvas.getContext('2d');
      c.fillStyle = '#f3f4ee';
      c.fillRect(0, 0, 375, 720);
      c.strokeStyle = actual ? '#ba2845' : '#dcdfd4';
      c.beginPath();
      c.roundRect(19.5, 300.5, 336, 43, 21.5);
      c.stroke();
      c.font = '16px Arial';
      c.fillStyle = '#1b211c';
      c.fillText('Continue as a guest', 115, 327);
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
  const outlineNotes = await page.locator('.pver-issue-copy').allTextContents();
  assert.equal(outlineNotes.length, 1, outlineNotes.join('\n'));
  assert.match(outlineNotes[0], /边框.*#DCDFD4 → #BA2845/);
  assert.doesNotMatch(outlineNotes[0], /位置|尺寸|缺失/);
  await screenshot('rounded-outline.png');
  for (const change of ['translate', 'translate-color', 'hide']) {
    await page.click('[data-action="back"]');
    const data = await page.evaluate((change) => {
      const canvas = document.createElement('canvas');
      canvas.width = 375;
      canvas.height = 720;
      const c = canvas.getContext('2d');
      c.fillStyle = '#f3f4ee';
      c.fillRect(0, 0, 375, 720);
      if (change !== 'hide') {
        c.translate(0, -6);
        c.strokeStyle = change === 'translate' ? '#dcdfd4' : '#ba2845';
        c.beginPath();
        c.roundRect(19.5, 300.5, 336, 43, 21.5);
        c.stroke();
        c.font = '16px Arial';
        c.fillStyle = '#1b211c';
        c.fillText('Continue as a guest', 115, 327);
      }
      return canvas.toDataURL().split(',')[1];
    }, change);
    await page.setInputFiles('[data-testid="pver-input-actual"]', {
      name: `${change}.png`,
      mimeType: 'image/png',
      buffer: Buffer.from(data, 'base64'),
    });
    await page.waitForFunction(
      (name) => document.querySelector('[data-testid=pver-card-actual]').textContent.includes(name),
      change + '.png',
    );
    await page.click('[data-action="enter"]');
    await waitForDiffDone();
    const result = await page.locator('.pver-issue-copy').allTextContents();
    assert.equal(result.length, 1, `${change} ${result}`);
    assert.match(result[0], change === 'hide' ? /疑似缺失.*337×44/s : /向上6px/);
    if (change === 'translate-color') assert.match(result[0], /#DCDFD4 → #BA2845/);
  }
}
