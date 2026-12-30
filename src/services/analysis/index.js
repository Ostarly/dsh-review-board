import { getDiffGridSize } from '../../core/geometry/index.js';
import { rasteriseForDiff } from '../image/index.js';
import { groupIssues } from '../../core/review/index.js';

export { createDiffRunner } from './runner.js';
export async function analyze(runner, designImage, actualImage, layout, ignoreTop, ignoreBottom, lang) {
  const grid = getDiffGridSize(layout, 2048);
  const gridScale = grid.width / layout.width;
  const scaleY = grid.height / layout.height;
  const designData = rasteriseForDiff(designImage, layout.designRect, layout, grid);
  const actualData = rasteriseForDiff(actualImage, layout.actualRect, layout, grid);
  const options = {
    threshold: 12,
    resampled:
      Math.abs(designImage.width / layout.designRect.width - actualImage.width / layout.actualRect.width) > 0.01,
    overlapWidth: Math.floor(Math.min(layout.designRect.width, layout.actualRect.width) * gridScale + 1e-6),
    overlapHeight: Math.floor(Math.min(layout.designRect.height, layout.actualRect.height) * scaleY + 1e-6),
    ignoreTop: Math.round(ignoreTop * scaleY),
    ignoreBottom: Math.round(ignoreBottom * scaleY),
    blockSize: Math.max(4, Math.round(8 * gridScale)),
    minBlockPixels: 5,
    minRegionPixels: 12,
    maxRegions: 80,
  };
  const result = await runner.run(designData, actualData, grid.width, grid.height, options);
  return { result, gridScale, fresh: groupIssues(result.regions, layout, lang) };
}
