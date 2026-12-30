import { actualMarker, GAP, normalizedRegionToScreen, placeBadge } from '../../core/geometry/index.js';
import { roundedRect } from './roundedRect.js';

function visibleHit(issue, box, mode, swipeX, width, height) {
  const min = mode === 'side' ? (width + GAP) / 2 : mode === 'swipe' ? swipeX * width : 0;
  const hit = { id: issue.id, min, max: width };
  if (box.x > hit.max || box.x + box.width < hit.min || box.y > height || box.y + box.height < 0) return null;
  return hit;
}
function drawDetails({ issue, layout, screenRect, hitBoxes, hit, ctx, part }) {
  issue.details?.forEach((item, index) => {
    const child = actualMarker(item, layout);
    if (!index || !child) return;
    const rect = normalizedRegionToScreen(child, screenRect);
    hitBoxes.current.push({ ...hit, ...rect, part: index });
    ctx.save();
    ctx.setLineDash(item.actualRegion ? [] : [5, 3]);
    ctx.lineWidth = part === index ? 3 : 1.5;
    ctx.globalAlpha = part == null || part === index ? 1 : 0.4;
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    ctx.restore();
  });
}
export function createMarkers({
  layout,
  actualColor: color,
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
  const drawIssueBoxes = (screenRect) => {
    for (const issue of filtered) {
      if (issue.status === 'ignored') continue;
      const region = actualMarker(issue, layout);
      if (!region) continue;
      const box = normalizedRegionToScreen(region, screenRect);
      const hit = visibleHit(issue, box, mode, swipeX, width, height);
      if (!hit) continue;
      hitBoxes.current.push({ ...hit, ...box });
      const selected = issue.id === selectedIssueId;
      const number = issueNumbers.get(issue);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.globalAlpha = selected ? 1 : selectedIssue ? 0.25 : 0.86;
      if (!issue.actualRegion) ctx.setLineDash([5, 3]);
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      if (selected) {
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = color;
        ctx.fillRect(box.x, box.y, box.width, box.height);
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
      }
      if (selected) drawDetails({ issue, layout, screenRect, hitBoxes, hit, ctx, part });
      ctx.font = `700 ${selected ? 12 : 10}px ${font}`;
      const badgeW = ctx.measureText(number).width + 8;
      const badgeH = selected ? 18 : 15;
      const pos = placeBadge(
        box,
        badgeW,
        badgeH,
        { left: hit.min, right: hit.max, top: 0, bottom: height },
        badges,
        true,
      );
      if (!pos) {
        ctx.restore();
        continue;
      }
      const { x: badgeX, y: badgeY } = pos;
      hitBoxes.current.push({ ...hit, badge: true, x: badgeX, y: badgeY, width: badgeW, height: badgeH });
      roundedRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
      ctx.globalAlpha = selectedIssue && !selected ? 0.4 : 1;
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
