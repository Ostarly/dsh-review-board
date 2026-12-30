import { normalizedRegionToScreen, placeBadge } from '../../core/geometry/index.js';
import { roundedRect } from './roundedRect.js';

function visibleHit(issue, side, box, mode, swipeX, width, height) {
  const split = mode === 'side' ? width / 2 : mode === 'swipe' ? swipeX * width : null;
  const hit = {
    id: issue.id,
    min: split !== null && side === 'actual' ? split : 0,
    max: split !== null && side === 'design' ? split : width,
  };
  if (box.x > hit.max || box.x + box.width < hit.min || box.y > height || box.y + box.height < 0) return null;
  return hit;
}
function drawDetails({ issue, side, screenRect, hitBoxes, hit, ctx, part }) {
  issue.details?.forEach((item, index) => {
    const child = item[`${side}Region`];
    if (!index || !child) return;
    const rect = normalizedRegionToScreen(child, screenRect);
    hitBoxes.current.push({ ...hit, ...rect, part: index });
    ctx.save();
    ctx.lineWidth = part === index ? 3 : 1.5;
    ctx.globalAlpha = part == null || part === index ? 1 : 0.4;
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    ctx.restore();
  });
}
export function createMarkers({
  designColor,
  actualColor,
  selection,
  task,
  width,
  height,
  camera,
  issueNumbers,
  ctx,
  font,
  badges,
}) {
  const { filtered, selectedIssueId, selectedIssue, part } = selection;
  const { mode, swipeX } = task;
  const { hitBoxes } = camera;
  const drawIssueBoxes = (side, screenRect, options = {}) => {
    const color = side === 'design' ? designColor : actualColor;
    for (const issue of filtered) {
      if (issue.status === 'ignored' || (options.missingOnly && issue.actualRegion)) continue;
      const region = side === 'design' ? issue.designRegion : issue.actualRegion;
      if (!region) continue;
      const box = normalizedRegionToScreen(region, screenRect);
      const hit = visibleHit(issue, side, box, mode, swipeX, width, height);
      if (!hit) continue;
      hitBoxes.current.push({ ...hit, ...box });
      const selected = issue.id === selectedIssueId;
      const number = issueNumbers.get(issue);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.globalAlpha = selected ? 1 : selectedIssue ? 0.25 : 0.86;
      if ((options.dashed || issue.status === 'pending') && !selected) ctx.setLineDash([5, 3]);
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      if (selected) {
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = color;
        ctx.fillRect(box.x, box.y, box.width, box.height);
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
      }
      if (selected) drawDetails({ issue, side, screenRect, hitBoxes, hit, ctx, part });
      ctx.font = `700 ${selected ? 12 : 10}px ${font}`;
      const badgeW = ctx.measureText(number).width + 8;
      const badgeH = selected ? 18 : 15;
      if (side === 'design' && issue.actualRegion && (mode === 'overlay' || mode === 'heat')) {
        ctx.restore();
        continue;
      }
      const pos = placeBadge(
        box,
        badgeW,
        badgeH,
        { left: hit.min, right: hit.max, top: 0, bottom: height },
        badges,
        side === 'actual',
      );
      if (!pos) {
        ctx.restore();
        continue;
      }
      const { x: badgeX, y: badgeY } = pos;
      hitBoxes.current.push({ ...hit, x: badgeX, y: badgeY, width: badgeW, height: badgeH });
      roundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(number, badgeX + 4, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    }
  };
  return drawIssueBoxes;
}
