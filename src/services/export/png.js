/** Compose the annotated PNG review report with Canvas 2D. */

import {
  buildIssueNumberMap,
  countIssuesByStatus,
  formatReportDate,
  getReportLabels,
  selectExportIssues,
} from './report.js';

import { drawScreenshots } from './screenshots.js';
const FONT =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", Arial, sans-serif';
const INK = '#15181e';
const MUTED = '#5b6270';
const LINE = '#dfe3ea';

import { wrapLines, fitText } from './canvasText.js';
function measureContent({ exported, issueNumbers, width, pad, L, listStartY }) {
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
    const detailParts = [
      issue.source === 'ai'
        ? `AI · ${issue.model}`
        : issue.source === 'manual'
          ? L.evidenceManual
          : L.evidenceVisual,
    ];
    if (issue.description) detailParts.push(issue.description);
    if (issue.bounds) detailParts.push(`${issue.bounds.design} → ${issue.bounds.actual}`);
    if (issue.suggestion) detailParts.push(`${L.suggestion}: ${issue.suggestion}`);
    if (issue.status === 'pending') detailParts.push(`(${L.statusPending})`);
    const detailLines =
      detailParts.length > 0 ? wrapLines(mctx, detailParts.join('  ').replaceAll('\n', ' · '), descWidth) : [];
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
  return { height, noteStartY, noteLines, issueBlocks };
}
function drawNotes({
  ctx,
  pad,
  imgTop,
  imgAreaHeight,
  width,
  L,
  listStartY,
  exported,
  issueBlocks,
  noteStartY,
  noteLines,
}) {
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
}
function drawHeader(
  ctx,
  {
    width,
    pad,
    L,
    title,
    platform,
    createdAt,
    confirmed,
    pending,
    ignored,
    designLogical,
    actualLogical,
    alignByWidth,
  },
) {
  const titleY = 56;
  const metaY = 86;
  const calY = 110;
  // Header
  ctx.fillStyle = INK;
  ctx.font = `700 26px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    fitText(ctx, `${L.titlePrefix} — ${String(title).replace(/\s+/g, ' ')}`, width - pad * 2),
    pad,
    titleY,
  );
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
  const listStartY = imgTop + imgAreaHeight + 72;

  const content = measureContent({ exported, issueNumbers, width, pad, L, listStartY });
  const { height } = content;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  drawHeader(ctx, {
    width,
    pad,
    L,
    title,
    platform,
    createdAt,
    confirmed,
    pending,
    ignored,
    designLogical,
    actualLogical,
    alignByWidth,
  }); // Column labels
  ctx.fillStyle = INK;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(L.design, pad, imgTop - 12);
  ctx.fillText(L.actual, pad + colW + colGap, imgTop - 12);

  drawScreenshots({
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
  });
  drawNotes({ ctx, pad, imgTop, imgAreaHeight, width, L, listStartY, exported, ...content });
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  return blob;
}
