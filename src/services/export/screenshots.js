import { actualMarker, placeBadge } from '../../core/geometry/index.js';
const ACCENT = '#e5484d';
function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawScreenshots({
  FONT,
  LINE,
  imgAreaHeight,
  ctx,
  scale,
  colW,
  imgTop,
  exported,
  issueNumbers,
  design,
  actual,
  layout,
  pad,
  colGap,
}) {
  const drawColumn = (asset, imageRect, columnX, mark) => {
    const imgW = imageRect.width * scale;
    const imgH = imageRect.height * scale;
    const offsetX = columnX + (colW - imgW) / 2;
    const offsetY = imgTop;
    ctx.save();
    ctx.fillStyle = '#f4f5f7';
    ctx.fillRect(columnX, imgTop, colW, imgAreaHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.bitmap, offsetX, offsetY, imgW, imgH);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(offsetX + 0.5, offsetY + 0.5, imgW - 1, imgH - 1);
    ctx.restore();

    if (!mark) return;
    const badges = [];
    exported.forEach((issue) => {
      const region = actualMarker(issue, layout);
      if (!region) return;
      const bx = offsetX + region.x * imgW;
      const by = offsetY + region.y * imgH;
      const bw = Math.max(2, region.width * imgW);
      const bh = Math.max(2, region.height * imgH);
      ctx.save();
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      if (!issue.actualRegion) ctx.setLineDash([5, 3]);
      ctx.strokeRect(bx, by, bw, bh);
      const number = issueNumbers.get(issue);
      ctx.font = `700 12px ${FONT}`;
      const badgeW = ctx.measureText(number).width + 10;
      const badgeH = 18;
      const pos = placeBadge(
        { x: bx, y: by, width: bw, height: bh },
        badgeW,
        badgeH,
        { left: columnX, right: columnX + colW, top: imgTop, bottom: imgTop + imgAreaHeight },
        badges,
      );
      if (!pos) {
        ctx.restore();
        return;
      }
      const { x: badgeX, y: badgeY } = pos;
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(number, badgeX + 5, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    });
  };

  drawColumn(design, layout.designRect, pad, false);
  drawColumn(actual, layout.actualRect, pad + colW + colGap, true);
}
