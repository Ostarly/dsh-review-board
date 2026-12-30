import { formatNumber, imageRegionToCmpRect } from '../geometry/index.js';

export const hex = (value) => `#${value.toString(16).padStart(6, '0').toUpperCase()}`;

export function moveBy(dx, dy, text) {
  const axis = (value, negative, positive) =>
    Math.abs(value) >= 0.05 &&
    text('vision.' + (value < 0 ? negative : positive), { n: formatNumber(Math.abs(value)) });
  return [axis(dx, 'left', 'right'), axis(dy, 'up', 'down')].filter(Boolean).join(text('vision.join'));
}

export function resizeTo(actual, design, text) {
  return ['width', 'height']
    .filter((key) => Math.abs(actual[key] - design[key]) >= 0.05)
    .map((key) => text('vision.' + key, { from: formatNumber(actual[key]), to: formatNumber(design[key]) }))
    .join(text('vision.join'));
}

// A ref identifies the group root only. Its children may have independent, relative changes.
export function correction(issue, kind, layout, text) {
  const detail = issue?.details?.[0];
  if (
    !layout ||
    issue?.source !== 'diff' ||
    !issue.designRegion ||
    !issue.actualRegion ||
    !detail?.changes?.includes(kind) ||
    detail.relative ||
    detail.confidence !== 'medium'
  )
    return;
  const design = imageRegionToCmpRect(issue.designRegion, layout.designRect);
  const actual = imageRegionToCmpRect(issue.actualRegion, layout.actualRect);
  if (kind === 'position') return moveBy(design.x - actual.x, design.y - actual.y, text);
  if (kind === 'size') return resizeTo(actual, design, text);
  if (kind === 'color' && Number.isInteger(detail.colors?.[0]))
    return text('note.checkDesignSample') + hex(detail.colors[0]);
}
