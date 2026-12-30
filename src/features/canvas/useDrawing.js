import { useState, useEffect } from 'react';
import { buildIssueNumberMap } from '../../services/export/index.js';
import { createMarkers } from './markers.js';
import { createOverlays } from './overlays.js';
import { drawSide, drawComparison } from './modes.js';
function prepareCanvas(canvas, viewport) {
  const width = viewport.width;
  const height = viewport.height;
  if (!width || !height) return;
  const dpr = viewport.dpr || 1;
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}
function drawFrame({ camera, task, assets, shell, selection, tools, analysis }) {
  const { canvasRef, viewport, zoom, hitBoxes, panX, panY } = camera;
  const { view, issues, mode, opacity, swipeX } = task;
  const { designImage, actualImage, layout, designLogical, actualLogical } = assets;
  const { rootRef } = shell;
  const { flashOn, flashSide, pick, dragRect } = tools;
  const { heat } = analysis;
  const canvas = canvasRef.current;
  if (!canvas || view !== 'workspace') return;
  const { width, height } = viewport;
  const ctx = prepareCanvas(canvas, viewport);
  if (!ctx) return;
  if (!designImage || !actualImage || !layout || !designLogical || !actualLogical) return;

  const root = rootRef.current;
  const readVar = (name, fallback) => {
    if (!root) return fallback;
    const value = getComputedStyle(root).getPropertyValue(name).trim();
    return value || fallback;
  };
  const borderColor = readVar('--dsw-alias-border-l2', 'rgba(127,127,127,0.28)');
  const paneBg = readVar('--dsw-alias-bg-layer-1', 'rgba(127,127,127,0.06)');
  const z = zoom || 1;
  const designColor = '#3b73e8';
  const actualColor = '#e5484d';
  const font = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", Arial, sans-serif';
  const sideLogical = (side) => (side === 'design' ? designLogical : actualLogical);
  const issueNumbers = buildIssueNumberMap(issues);
  hitBoxes.current = [];
  const badges = [];

  const drawImage = (asset, rect) => {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.bitmap, rect.x, rect.y, rect.width, rect.height);
  };

  const drawIssueBoxes = createMarkers({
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
  });
  const drawOverlays = createOverlays({ tools, sideLogical, ctx, font, width, height });
  const frame = {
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
  };
  if (mode === 'side') drawSide(frame);
  else drawComparison(frame, { mode, flashOn, flashSide, opacity, swipeX, heat, pick });
  if (dragRect) {
    ctx.save();
    ctx.fillStyle = 'rgba(59,115,232,0.14)';
    ctx.fillRect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = '#3b73e8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
    ctx.restore();
  }
}
export function useDrawing(props) {
  const { camera, task, assets, selection, tools, analysis, theme } = props;
  const { viewport, zoom, panX, panY } = camera;
  const { view, issues, mode, opacity, swipeX } = task;
  const { designImage, actualImage, layout, designLogical, actualLogical } = assets;
  const { flashOn, flashSide, pick, dragRect, measure, rulerStart, rulerHover } = tools;
  const { heat } = analysis;
  const { filtered, part, selectedIssueId } = selection;
  const [themeTick, setThemeTick] = useState(0);
  // Redraw canvas when the host theme flips.
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || !document.body) return undefined;
    const observer = new MutationObserver(() => setThemeTick((value) => value + 1));
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-ds-dark-theme', 'data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    drawFrame(props);
  }, [
    view,
    viewport,
    designImage,
    actualImage,
    layout,
    designLogical,
    actualLogical,
    mode,
    zoom,
    panX,
    panY,
    opacity,
    swipeX,
    issues,
    filtered,
    part,
    selectedIssueId,
    heat,
    measure,
    rulerStart,
    rulerHover,
    pick,
    dragRect,
    flashOn,
    flashSide,
    themeTick,
    theme,
  ]);
}
