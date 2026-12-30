import { logicalPointToScreen, formatNumber, clamp } from '../../core/geometry/index.js';
import { roundedRect } from './roundedRect.js';

function drawRuler(ctx, p1, p2) {
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
}
export function createOverlays({ tools, sideLogical, ctx, font, width, height }) {
  const { rulerStart, rulerHover, measure, pick } = tools;
  const drawOverlays = (geo, sideScreenRect) => {
    // Pending ruler draft
    if (rulerStart && rulerHover && rulerStart.side === rulerHover.side) {
      const rect = sideScreenRect(rulerStart.side);
      const lg = sideLogical(rulerStart.side);
      const p1 = logicalPointToScreen(rulerStart.point, rect, lg);
      const p2 = logicalPointToScreen(rulerHover.point, rect, lg);
      ctx.save();
      ctx.setLineDash([5, 4]);
      drawRuler(ctx, p1, p2);
      ctx.restore();
    }
    // Final measurement
    if (measure) {
      const rect = sideScreenRect(measure.side);
      const lg = sideLogical(measure.side);
      const p1 = logicalPointToScreen(measure.start, rect, lg);
      const p2 = logicalPointToScreen(measure.end, rect, lg);
      ctx.save();
      drawRuler(ctx, p1, p2);
      for (const point of [p1, p2]) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#0ea5e9';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      const label = `${formatNumber(measure.m.dist, 1)}u · ${formatNumber(measure.m.nativeDist, 0)}px`;
      ctx.font = `700 11px ${font}`;
      const tw = ctx.measureText(label).width;
      const bw = tw + 10;
      const bh = 20;
      let lx = (p1.x + p2.x) / 2 - bw / 2;
      let ly = (p1.y + p2.y) / 2 - bh - 8;
      lx = clamp(lx, 4, Math.max(4, width - bw - 4));
      ly = clamp(ly, 4, Math.max(4, height - bh - 4));
      roundedRect(ctx, lx, ly, bw, bh, 5);
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(label, lx + 5, ly + bh / 2 + 0.5);
      ctx.restore();
    }
    // Color picker marker
    if (pick) {
      const rect = sideScreenRect(pick.side);
      const lg = sideLogical(pick.side);
      const p = logicalPointToScreen(pick.logical, rect, lg);
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = pick.hex;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(20,24,32,0.8)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };
  return drawOverlays;
}
