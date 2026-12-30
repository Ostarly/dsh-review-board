/** Compose the annotated PNG review report with Canvas 2D. */

import {
  buildIssueNumberMap,
  countIssuesByStatus,
  formatReportDate,
  getReportLabels,
  selectExportIssues,
} from './report.js';

const FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", Arial, sans-serif';
import { placeBadge } from './geometry.js';
const INK = '#15181e';
const MUTED = '#5b6270';
const LINE = '#dfe3ea';
const ACCENT = '#e5484d';

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text ?? '').split('\n')) {
    if (paragraph === '') {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of paragraph) {
      const next = current + ch;
      if (current && ctx.measureText(next).width > maxWidth) {
        lines.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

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

function fitText(ctx, text, maxWidth) {
  const value = String(text ?? '');
  if (ctx.measureText(value).width <= maxWidth) return value;
  const ellipsis = '…';
  let end = value.length;
  while (end > 0 && ctx.measureText(value.slice(0, end) + ellipsis).width > maxWidth) end--;
  return end > 0 ? `${value.slice(0, end)}${ellipsis}` : ellipsis;
}

/**
 * Build a PNG report blob with both screenshots, numbered boxes and an issue list.
 */
export async function renderReportPng({
  taskName,
  platform = 'unknown',
  createdAt,
  design,
  actual,
  designLogical,
  actualLogical,
  layout,
  alignByWidth = false,
  issues = [],
  includePending = false,
  lang = 'zh',
}) {
  const L = getReportLabels(lang);
  const exported = selectExportIssues(issues, includePending);
  const issueNumbers = buildIssueNumberMap(issues);
  const { confirmed, pending, ignored } = countIssuesByStatus(issues);
  const title = taskName?.trim() || L.defaultTitle;
  const width = 1240;
  const pad = 36;
  const colGap = 28;
  const colW = (width - pad * 2 - colGap) / 2;
  const maxImgHeight = 1000;
  const scale = Math.min(colW / Math.max(1, layout.width), maxImgHeight / Math.max(1, layout.height));
  const imgAreaHeight = layout.height * scale;
  const imgTop = 160;
  const titleY = 56;
  const metaY = 86;
  const calY = 110;
  const listStartY = imgTop + imgAreaHeight + 72;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = `13px ${FONT}`;
  const descWidth = width - pad * 2 - 20;
  const issueBlocks = exported.map((issue) => {
    const number = issueNumbers.get(issue);
    mctx.font = `600 15px ${FONT}`;
    const heading = `${number} · ${issue.severity || 'P2'} · ${issue.title || '—'}`;
    const headingLines = wrapLines(mctx, heading, descWidth);
    mctx.font = `13px ${FONT}`;
    const detailParts = [issue.source==='ai'?`AI · ${issue.model}`:issue.source==='manual'?L.evidenceManual:L.evidenceVisual];
    if (issue.description) detailParts.push(issue.description);
    if (issue.bounds) detailParts.push(`${issue.bounds.design} → ${issue.bounds.actual}`);
    if (issue.suggestion) detailParts.push(`${L.suggestion}: ${issue.suggestion}`);
    if (issue.status === 'pending') detailParts.push(`(${L.statusPending})`);
    const detailLines = detailParts.length > 0 ? wrapLines(mctx, detailParts.join('  ').replaceAll('\n',' · '), descWidth) : [];
    return { number, headingLines, detailLines };
  });
  mctx.font = `12px ${FONT}`;
  const noteLines = wrapLines(mctx, L.unverifiedBody, width - pad * 2);

  let cursorY = listStartY;
  for (const block of issueBlocks) {
    cursorY += block.headingLines.length * 22;
    cursorY += block.detailLines.length * 19;
    cursorY += 16;
  }
  cursorY += 6;
  const noteStartY = cursorY;
  cursorY += noteLines.length * 18 + pad;
  const height = Math.max(560, Math.ceil(cursorY));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = INK;
  ctx.font = `700 26px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(fitText(ctx, `${L.titlePrefix} — ${String(title).replace(/\s+/g, ' ')}`, width - pad * 2), pad, titleY);
  ctx.fillStyle = MUTED;
  ctx.font = `13px ${FONT}`;
  const platformName = L.platformNames[platform] || L.platformNames.unknown;
  ctx.fillText(
    `${L.platform}: ${platformName} · ${L.time}: ${formatReportDate(createdAt)} · ${L.confirmed} ${confirmed} · ${L.pending} ${pending} · ${L.ignored} ${ignored}`,
    pad,
    metaY,
  );
  ctx.fillText(
    `${L.designWidth}: ${designLogical.width} · ${L.actualWidth}: ${actualLogical.width} · ${L.align}: ${alignByWidth ? L.on : L.off}`,
    pad,
    calY,
  );

  // Column labels
  ctx.fillStyle = INK;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(lang === 'en' ? 'Design' : '设计稿', pad, imgTop - 12);
  ctx.fillText(lang === 'en' ? 'Implementation' : '实现稿', pad + colW + colGap, imgTop - 12);

  const drawColumn = (asset, imageRect, columnX, regionKey) => {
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

    const badges=[];
    exported.forEach((issue) => {
      const region = issue[regionKey];
      if (!region) return;
      const bx = offsetX + region.x * imgW;
      const by = offsetY + region.y * imgH;
      const bw = Math.max(2, region.width * imgW);
      const bh = Math.max(2, region.height * imgH);
      ctx.save();
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);
      const number = issueNumbers.get(issue);
      ctx.font = `700 12px ${FONT}`;
      const badgeW = ctx.measureText(number).width + 10;
      const badgeH = 18;
      const pos=placeBadge({x:bx,y:by,width:bw,height:bh},badgeW,badgeH,
        {left:columnX,right:columnX+colW,top:imgTop,bottom:imgTop+imgAreaHeight},badges);
      if(!pos) {ctx.restore();return;}
      const {x:badgeX,y:badgeY}=pos;
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(number, badgeX + 5, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    });
  };

  drawColumn(design, layout.designRect, pad, 'designRegion');
  drawColumn(actual, layout.actualRect, pad + colW + colGap, 'actualRegion');

  // Issues list
  ctx.fillStyle = LINE;
  ctx.fillRect(pad, imgTop + imgAreaHeight + 20, width - pad * 2, 1);
  ctx.fillStyle = INK;
  ctx.font = `700 18px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(L.issues, pad, imgTop + imgAreaHeight + 44);

  let y = listStartY;
  if (exported.length === 0) {
    ctx.fillStyle = MUTED;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(L.noIssues, pad, y);
    y += 24;
  } else {
    for (const block of issueBlocks) {
      ctx.fillStyle = INK;
      ctx.font = `600 15px ${FONT}`;
      for (const line of block.headingLines) {
        ctx.fillText(line, pad, y);
        y += 22;
      }
      ctx.fillStyle = '#4a515d';
      ctx.font = `13px ${FONT}`;
      for (const line of block.detailLines) {
        ctx.fillText(line, pad, y);
        y += 19;
      }
      y += 16;
    }
  }

  // Unverified footer
  ctx.fillStyle = LINE;
  ctx.fillRect(pad, noteStartY - 10, width - pad * 2, 1);
  ctx.fillStyle = MUTED;
  ctx.font = `12px ${FONT}`;
  let noteY = noteStartY + 10;
  for (const line of noteLines) {
    ctx.fillText(line, pad, noteY);
    noteY += 18;
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  return blob;
}
