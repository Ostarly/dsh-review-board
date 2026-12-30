import { getSidePaneGeometry, getSingleSideRects, clamp } from '../../core/geometry/index.js';

function drawSwipe({ ctx, drawImage, drawIssueBoxes, designImage, actualImage, width, height, swipeX, geo }) {
  drawImage(actualImage, geo.actual);
  const divider = swipeX * width;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, divider, height);
  ctx.clip();
  drawImage(designImage, geo.design);
  drawIssueBoxes('design', geo.design, { dashed: true });
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(divider, 0, width - divider, height);
  ctx.clip();
  drawIssueBoxes('actual', geo.actual);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(divider, 0);
  ctx.lineTo(divider, height);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,34,42,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(divider, 0);
  ctx.lineTo(divider, height);
  ctx.stroke();
  const hy = height / 2;
  ctx.beginPath();
  ctx.arc(divider, hy, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,42,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = '#3a4150';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(divider - 5, hy - 4);
  ctx.lineTo(divider - 9, hy);
  ctx.lineTo(divider - 5, hy + 4);
  ctx.moveTo(divider + 5, hy - 4);
  ctx.lineTo(divider + 9, hy);
  ctx.lineTo(divider + 5, hy + 4);
  ctx.stroke();
  ctx.restore();
}
export function drawSide({
  ctx,
  drawImage,
  drawIssueBoxes,
  drawOverlays,
  designImage,
  actualImage,
  width,
  height,
  paneBg,
  borderColor,
  layout,
  z,
  panX,
  panY,
}) {
  const geo = getSidePaneGeometry(width, height, layout, z, panX, panY);
  ctx.fillStyle = paneBg;
  ctx.fillRect(geo.design.pane.x, geo.design.pane.y, geo.design.pane.width, geo.design.pane.height);
  ctx.fillRect(geo.actual.pane.x, geo.actual.pane.y, geo.actual.pane.width, geo.actual.pane.height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.design.pane.x, geo.design.pane.y, geo.design.pane.width, geo.design.pane.height);
  ctx.clip();
  drawImage(designImage, geo.design.screen);
  drawIssueBoxes('design', geo.design.screen);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.actual.pane.x, geo.actual.pane.y, geo.actual.pane.width, geo.actual.pane.height);
  ctx.clip();
  drawImage(actualImage, geo.actual.screen);
  drawIssueBoxes('actual', geo.actual.screen);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(geo.panels.dividerX + 0.5, 0);
  ctx.lineTo(geo.panels.dividerX + 0.5, height);
  ctx.stroke();
  ctx.restore();

  drawOverlays(geo, (side) => geo[side].screen);
}
export function drawComparison(
  {
    ctx,
    drawImage,
    drawIssueBoxes,
    drawOverlays,
    designImage,
    actualImage,
    width,
    height,
    paneBg,
    layout,
    z,
    panX,
    panY,
  },
  { mode, flashOn, flashSide, opacity, swipeX, heat, pick },
) {
  const geo = getSingleSideRects(width, height, layout, z, panX, panY);
  ctx.fillStyle = paneBg;
  ctx.fillRect(geo.cmp.x, geo.cmp.y, geo.cmp.width, geo.cmp.height);
  const sideScreenRect = (side) => geo[side];
  const flash = flashOn && (mode === 'overlay' || mode === 'swipe');
  if (flash) {
    drawImage(flashSide === 'design' ? designImage : actualImage, geo[flashSide]);
  } else if (mode === 'annotate') {
    drawImage(actualImage, geo.actual);
    drawIssueBoxes('actual', geo.actual);
    drawIssueBoxes('design', geo.design, { missingOnly: true, dashed: true });
  } else if (mode === 'overlay') {
    drawImage(actualImage, geo.actual);
    ctx.save();
    ctx.globalAlpha = clamp(opacity, 0, 100) / 100;
    drawImage(designImage, geo.design);
    ctx.restore();
    drawIssueBoxes('design', geo.design, { dashed: true });
    drawIssueBoxes('actual', geo.actual);
  } else if (mode === 'swipe') {
    drawSwipe({ ctx, drawImage, drawIssueBoxes, designImage, actualImage, width, height, swipeX, geo });
  } else if (mode === 'heat') {
    drawImage(actualImage, geo.actual);
    if (heat?.canvas) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(heat.canvas, geo.cmp.x, geo.cmp.y, geo.cmp.width, geo.cmp.height);
      ctx.restore();
    }
    drawIssueBoxes('design', geo.design, { dashed: true });
    drawIssueBoxes('actual', geo.actual);
  }
  if (!flash) drawOverlays(geo, sideScreenRect);
  else if (pick && pick.side === flashSide) drawOverlays(geo, sideScreenRect);
}
