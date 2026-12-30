import { useRef, useState } from 'react';
import {
  computePanels,
  GAP,
  getSidePaneGeometry,
  getSingleSideRects,
  screenPointToImage,
  measureTwoPoints,
  clamp,
} from '../../core/geometry/index.js';
import { sampleImageAtLogical, measureRegion } from '../../services/image/index.js';

function markerAt(boxes, x, y) {
  return boxes
    .filter((b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height && x >= b.min && x <= b.max)
    .sort((a, b) => Number(!!b.badge) - Number(!!a.badge) || a.width * a.height - b.width * b.height)[0];
}

function pointerGeometry(task, camera, assets) {
  const { mode, swipeX, toolTarget } = task;
  const { viewport, zoom, panX, panY } = camera;
  const { layout, designLogical, actualLogical } = assets; // ---------- Canvas geometry for pointer interaction ----------

  function resolveTargetSide(cx) {
    if (mode === 'side') {
      const panels = computePanels(viewport.width, viewport.height, GAP);
      return cx < panels.dividerX ? 'design' : 'actual';
    }
    if (mode === 'swipe') {
      return cx < swipeX * viewport.width ? 'design' : 'actual';
    }
    return mode === 'annotate' ? 'actual' : toolTarget;
  }

  function getSideScreenInfo(side) {
    if (!layout || !viewport.width || !viewport.height || !designLogical || !actualLogical) return null;
    if (mode === 'side') {
      const geo = getSidePaneGeometry(viewport.width, viewport.height, layout, zoom, panX, panY);
      return { rect: geo[side].screen, logical: layout[`${side}Rect`] };
    }
    const geo = getSingleSideRects(viewport.width, viewport.height, layout, zoom, panX, panY);
    return { rect: geo[side], logical: layout[`${side}Rect`] };
  }
  return { resolveTargetSide, getSideScreenInfo };
}
function beginDrag(event, { task, camera, assets, shell, tools, dragStateRef, geometry }) {
  const { resolveTargetSide, getSideScreenInfo } = geometry;
  const { mode, swipeX } = task;
  const { canvasRef, viewport, panX, panY } = camera;
  const { focusRoot } = shell;
  const { designImage, actualImage } = assets;
  const { setDragKind, tool, rulerStart, setRulerStart, setRulerHover, setMeasure, setPick, setDragRect } = tools;
  if (event.button !== 0 && event.button !== 1) return;
  const canvas = canvasRef.current;
  if (!canvas || !designImage || !actualImage) return;
  focusRoot();
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const cx = event.clientX - rect.left;
  const cy = event.clientY - rect.top;
  dragStateRef.current = null;
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch {
    /* ignore */
  }

  if (mode === 'swipe' && event.button === 0 && Math.abs(cx - swipeX * viewport.width) <= 16) {
    dragStateRef.current = { type: 'swipe', pointerId: event.pointerId };
    setDragKind('swipe');
    return;
  }
  if (tool === 'pan' || event.button === 1) {
    dragStateRef.current = {
      type: 'pan',
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      panStartX: panX,
      panStartY: panY,
    };
    setDragKind('pan');
    return;
  }
  if (event.button !== 0) return;
  const side = resolveTargetSide(cx);
  const info = getSideScreenInfo(side);
  if (!info) return;
  const mapped = screenPointToImage(cx, cy, info.rect, info.logical);
  if (tool === 'ruler') {
    if (!mapped.inside) return;
    if (!rulerStart || rulerStart.side !== side) {
      setRulerStart({ side, point: mapped.logical });
      setRulerHover({ side, point: mapped.logical });
      setMeasure(null);
    } else {
      const scale = (side === 'design' ? designImage : actualImage).width / info.logical.width;
      const m = measureTwoPoints(rulerStart.point, mapped.logical, scale);
      setMeasure({ side, start: rulerStart.point, end: mapped.logical, m });
      setRulerStart(null);
      setRulerHover(null);
    }
    return;
  }
  if (tool === 'pick') {
    if (!mapped.inside) return;
    const asset = side === 'design' ? designImage : actualImage;
    const sample = sampleImageAtLogical(asset, info.logical.width, mapped.logical);
    if (sample) setPick({ side, logical: mapped.logical, ...sample });
    return;
  }
  if (tool === 'mark') {
    if (!mapped.inside) return;
    dragStateRef.current = {
      type: 'mark',
      pointerId: event.pointerId,
      side,
      startX: cx,
      startY: cy,
      screenRect: info.rect,
    };
    setDragKind('mark');
    setDragRect({ x: cx, y: cy, width: 0, height: 0, side });
  }
}
function moveDrag(event, { camera, tools, dragStateRef, geometry, patchTask }) {
  const { canvasRef, setPanX, setPanY, userAdjustedRef, viewport } = camera;
  const { tool, rulerStart, setRulerHover, setDragRect } = tools;
  const { getSideScreenInfo } = geometry;
  const canvas = canvasRef.current;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const cx = event.clientX - rect.left;
  const cy = event.clientY - rect.top;
  const drag = dragStateRef.current;
  if (!drag) {
    if (tool === 'ruler' && rulerStart) {
      const info = getSideScreenInfo(rulerStart.side);
      if (info) {
        const mapped = screenPointToImage(cx, cy, info.rect, info.logical);
        setRulerHover(mapped.inside ? { side: rulerStart.side, point: mapped.logical } : null);
      }
    }
    return;
  }
  if (drag.type === 'pan') {
    setPanX(drag.panStartX + (event.clientX - drag.startClientX));
    setPanY(drag.panStartY + (event.clientY - drag.startClientY));
    userAdjustedRef.current = true;
  } else if (drag.type === 'swipe') {
    patchTask({ swipeX: clamp(cx / Math.max(1, viewport.width), 0.02, 0.98) });
  } else if (drag.type === 'mark') {
    setDragRect({
      x: Math.min(drag.startX, cx),
      y: Math.min(drag.startY, cy),
      width: Math.abs(cx - drag.startX),
      height: Math.abs(cy - drag.startY),
      side: drag.side,
    });
  }
}
function finishDrag(event, { camera, tools, selection, shell, dragStateRef, t, setIssues, assets, task }) {
  const { canvasRef, hitBoxes } = camera;
  const { setDragKind, setDragRect } = tools;

  const { setPart, setSelectedIssueId, setIssuesCollapsed, setFilters } = selection;
  const drag = dragStateRef.current;
  dragStateRef.current = null;
  setDragKind(null);
  try {
    canvasRef.current?.releasePointerCapture?.(event.pointerId);
  } catch {
    /* ignore */
  }
  if (!drag) return;
  if (
    drag.type === 'pan' &&
    event.button === 0 &&
    Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY) < 4
  ) {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left,
      y = event.clientY - rect.top;
    const hit = markerAt(hitBoxes.current, x, y);
    setPart(hit?.part ?? null);
    setSelectedIssueId(hit?.id ?? null);
    if (hit) {
      setIssuesCollapsed(false);
    }
    return;
  }
  if (drag.type !== 'mark' || tools.tool !== 'mark') return;
  const canvas = canvasRef.current;
  setDragRect(null);
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const upX = event.clientX - rect.left;
  const upY = event.clientY - rect.top;
  const x = Math.min(drag.startX, upX);
  const y = Math.min(drag.startY, upY);
  const width = Math.abs(upX - drag.startX);
  const height = Math.abs(upY - drag.startY);
  if (width < 5 || height < 5) return;
  const sr = drag.screenRect;
  const u0 = clamp((x - sr.x) / Math.max(1, sr.width), 0, 1);
  const v0 = clamp((y - sr.y) / Math.max(1, sr.height), 0, 1);
  const u1 = clamp((x + width - sr.x) / Math.max(1, sr.width), 0, 1);
  const v1 = clamp((y + height - sr.y) / Math.max(1, sr.height), 0, 1);
  const region = { x: u0, y: v0, width: u1 - u0, height: v1 - v0 };
  if (region.width <= 0.001 || region.height <= 0.001) return;
  const measurement = measureRegion(assets, drag.side, region);
  const description =
    t('review.region', measurement.bounds) +
    ' ' +
    (measurement.sample ? t('review.sample', measurement.sample) : t('review.noOverlap'));
  const issue = {
    id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'manual',
    category: 'manual',
    severity: 'P2',
    title: t('issues.defaultManualTitle'),
    description,
    measurement,
    suggestion: '',
    designRegion: drag.side === 'design' ? region : null,
    actualRegion: drag.side === 'actual' ? region : null,
    evidenceLevel: 'C',
    confidence: 'medium',
    status: 'pending',
  };
  setIssues((prev) => [...prev, issue]);
  setFilters({});
  setPart(null);
  setSelectedIssueId(issue.id);
  setIssuesCollapsed(false);
  shell.showToast(t('review.markAdded', { number: task.issues.length + 1 }));
}
export function usePointer({ task, camera, assets, shell, tools, patchTask, selection, t, setIssues }) {
  const dragStateRef = useRef(null);
  const [hover, setHover] = useState(null);
  const { rulerStart, setDragKind, setDragRect, setRulerHover } = tools;
  const geometry = pointerGeometry(task, camera, assets);
  function handlePointerDown(event) {
    setHover(null);
    beginDrag(event, { task, camera, assets, shell, tools, dragStateRef, geometry });
  }
  function handlePointerMove(event) {
    if (!dragStateRef.current && tools.tool === 'pan') {
      const hit = markerAt(camera.hitBoxes.current, event.nativeEvent.offsetX, event.nativeEvent.offsetY);
      setHover(hit || null);
    }
    moveDrag(event, { camera, tools, dragStateRef, geometry, patchTask });
  }
  const handlePointerUp = (event) =>
    finishDrag(event, { camera, tools, selection, shell, dragStateRef, t, setIssues, assets, task });
  function handlePointerCancel() {
    dragStateRef.current = null;
    setDragKind(null);
    setDragRect(null);
  }

  function handlePointerLeave() {
    setHover(null);
    if (!dragStateRef.current && rulerStart) setRulerHover(null);
  }

  return {
    hover: tools.tool === 'pan' ? hover : null,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handlePointerLeave,
  };
}
