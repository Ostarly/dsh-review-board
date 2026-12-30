import assert from 'node:assert/strict';
export async function resampling({ page, waitForDiffDone }) {
  await page.evaluate(() => {
    document.getElementById('sidebar').style.width = '1250px';
  });
  // Light page with 2x / 3x exported assets and two identical adjacent rows.
  for (const shift of [0, 6]) {
    await page.click('[data-action="clear"]');
    for (const slot of ['design', 'actual']) {
      const data = await page.evaluate(
        ({ slot, shift }) => {
          const canvas = document.createElement('canvas'),
            ratio = slot === 'actual' ? 3 : 2;
          canvas.width = 375 * ratio;
          canvas.height = 720 * ratio;
          const c = canvas.getContext('2d');
          c.scale(ratio, ratio);
          c.fillStyle = '#ffffff';
          c.fillRect(0, 0, 375, 720);
          c.fillStyle = '#25272f';
          c.font = 'bold 20px Arial';
          c.fillText('My account', 24, 60);
          for (const y of [118, 184]) {
            c.fillStyle = '#e1e8f6';
            c.beginPath();
            c.roundRect(24, y, 327, 54, 12);
            c.fill();
            c.fillStyle = '#25272f';
            c.font = '16px Arial';
            c.fillText('Manage subscription', 40 + (slot === 'actual' && y === 184 ? shift : 0), y + 32);
          }
          return canvas.toDataURL().split(',')[1];
        },
        { slot, shift },
      );
      await page.setInputFiles(`[data-testid="pver-input-${slot}"]`, {
        name: `${slot}.png`,
        mimeType: 'image/png',
        buffer: Buffer.from(data, 'base64'),
      });
      await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
    }
    await page.click('[data-action="enter"]');
    await waitForDiffDone();
    const rows = await page.locator('.pver-issue-copy').allTextContents();
    assert.equal(rows.length, shift ? 1 : 0, rows.join('\n'));
    if (shift) assert.match(rows[0], /向右6/);
  }
}
