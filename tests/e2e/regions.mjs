import assert from 'node:assert/strict';

export async function regions({ page }) {
  const [same, partial, missing, threshold] = await page.evaluate(() => {
    const image = (width, color) => {
      const bitmap = document.createElement('canvas');
      bitmap.width = width;
      bitmap.height = 400;
      const ctx = bitmap.getContext('2d');
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, 400);
      return { bitmap, width, height: 400 };
    };
    const designImage = image(1200, '#3C3E46');
    const layout = {
      designRect: { x: 0, y: 0, width: 600, height: 200 },
      actualRect: { x: 0, y: 0, width: 300, height: 200 },
    };
    const sample = (color, x, width) =>
      window.__TEST_RUNTIME__.measureRegion({ layout, designImage, actualImage: image(600, color) }, 'design', {
        x,
        y: 0.25,
        width,
        height: 0.5,
      });
    return [
      sample('#3C3E46', 0, 1),
      sample('#012345', 0.25, 0.5),
      sample('#FFFFFF', 0.75, 0.25),
      sample('#483E46', 0, 0.5),
    ];
  });
  assert.deepEqual(same.sample, { design: '#3C3E46', actual: '#3C3E46', ratio: 0 });
  assert.deepEqual(partial.bounds, { x: 150, y: 50, w: 300, h: 100 });
  assert.deepEqual(partial.sample, { design: '#3C3E46', actual: '#012345', ratio: 100 });
  assert.deepEqual(missing, { bounds: { x: 450, y: 50, w: 150, h: 100 } });
  assert.equal(threshold.sample.ratio, 0);
}
