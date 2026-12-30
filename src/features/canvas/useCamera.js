import { useState, useRef, useEffect } from 'react';
import { getFitZoom, clamp, getSidePaneGeometry, imageRegionToCmpRect, GAP } from '../../core/geometry/index.js';

function useViewport(view, wrapRef) {
  const [viewport, setViewport] = useState({ width: 0, height: 0, dpr: 1 });
  useEffect(() => {
    if (view !== 'workspace') return undefined;
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const update = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(0, Math.round(rect.width));
      const height = Math.max(0, Math.round(rect.height));
      const dpr = window.devicePixelRatio || 1;
      setViewport((prev) =>
        prev.width === width && prev.height === height && prev.dpr === dpr ? prev : { width, height, dpr },
      );
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(wrap);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [view]);
  return viewport;
}
function useWheelZoom({
  canvasRef,
  view,
  mode,
  zoom,
  panX,
  panY,
  viewport,
  layout,
  setZoom,
  setPanX,
  setPanY,
  userAdjustedRef,
}) {
  // Wheel zoom around the cursor (native listener to allow preventDefault).
  useEffect(() => {
    if (view !== 'workspace') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const onWheel = (event) => {
      if (!layout) return;
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      const factor = Math.exp(-event.deltaY * 0.0015);
      const nextZoom = clamp(zoom * factor, 0.03, 12);
      if (!Number.isFinite(nextZoom) || nextZoom === zoom) return;
      if (mode === 'side') {
        const geo = getSidePaneGeometry(viewport.width, viewport.height, layout, zoom, panX, panY);
        const side = cx < geo.panels.dividerX ? 'design' : 'actual';
        const g = geo[side];
        const logicalX = (cx - (g.pane.x + g.pane.width / 2 + panX)) / zoom + g.logical.width / 2;
        const logicalY = (cy - (g.pane.y + g.pane.height / 2 + panY)) / zoom + g.logical.height / 2;
        setPanX(cx - (g.pane.x + g.pane.width / 2) - (logicalX - g.logical.width / 2) * nextZoom);
        setPanY(cy - (g.pane.y + g.pane.height / 2) - (logicalY - g.logical.height / 2) * nextZoom);
      } else {
        const centerX = viewport.width / 2;
        const centerY = viewport.height / 2;
        const logicalX = (cx - (centerX + panX)) / zoom + layout.width / 2;
        const logicalY = (cy - (centerY + panY)) / zoom + layout.height / 2;
        setPanX(cx - centerX - (logicalX - layout.width / 2) * nextZoom);
        setPanY(cy - centerY - (logicalY - layout.height / 2) * nextZoom);
      }
      setZoom(nextZoom);
      userAdjustedRef.current = true;
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [view, mode, zoom, panX, panY, viewport.width, viewport.height, layout]);
}
function fitIssue({ mode, viewport, layout, setZoom, setPanX, setPanY, userAdjustedRef }) {
  function focusIssue(issue) {
    if (!issue || !layout || !viewport.width || !viewport.height) return;
    const rects = [];
    for (const side of ['design', 'actual']) {
      const region = issue[`${side}Region`],
        display = layout[`${side}Rect`];
      if (!region) continue;
      const rect = imageRegionToCmpRect(region, display);
      if (mode === 'side') {
        rect.x += (layout.width - display.width) / 2;
        rect.y += (layout.height - display.height) / 2;
      }
      rects.push(rect);
    }
    if (rects.length === 0) return;
    const padX = 48;
    const padY = 80;
    const availableWidth = mode === 'side' ? (viewport.width - GAP) / 2 - padX : viewport.width - padX * 2;
    const x0 = Math.min(...rects.map((r) => r.x));
    const y0 = Math.min(...rects.map((r) => r.y));
    const x1 = Math.max(...rects.map((r) => r.x + r.width));
    const y1 = Math.max(...rects.map((r) => r.y + r.height));
    const bw = Math.max(1, x1 - x0);
    const bh = Math.max(1, y1 - y0);
    const z = clamp(Math.min(availableWidth / bw, (viewport.height - padY) / bh), 0.02, 6);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    setZoom(z);
    setPanX(-(cx - layout.width / 2) * z);
    setPanY(-(cy - layout.height / 2) * z);
    userAdjustedRef.current = true;
  }
  return focusIssue;
}
export function useCamera({ task, layout }) {
  const { view, mode } = task;
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const hitBoxes = useRef([]);
  const userAdjustedRef = useRef(false);
  const viewport = useViewport(view, wrapRef);
  useWheelZoom({
    canvasRef,
    view,
    mode,
    zoom,
    panX,
    panY,
    viewport,
    layout,
    setZoom,
    setPanX,
    setPanY,
    userAdjustedRef,
  });
  const focusIssue = fitIssue({ mode, viewport, layout, setZoom, setPanX, setPanY, userAdjustedRef }); // Fit view on entering workspace / resize while untouched.
  useEffect(() => {
    if (view !== 'workspace' || !layout || !viewport.width || !viewport.height) return;
    if (userAdjustedRef.current) return;
    const fit = getFitZoom(mode, viewport.width, viewport.height, layout, 24, 16);
    setZoom(fit);
    setPanX(0);
    setPanY(0);
  }, [view, viewport.width, viewport.height, mode, layout]);

  function fitView() {
    if (!layout || !viewport.width || !viewport.height) return;
    const fit = getFitZoom(mode, viewport.width, viewport.height, layout, 24, 16);
    setZoom(fit);
    setPanX(0);
    setPanY(0);
    userAdjustedRef.current = false;
  }

  function zoomBy(factor) {
    if (!layout) return;
    const next = clamp(zoom * factor, 0.03, 12);
    if (next === zoom) return;
    setPanX(panX * (next / zoom));
    setPanY(panY * (next / zoom));
    setZoom(next);
    userAdjustedRef.current = true;
  }

  function resetZoom() {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    userAdjustedRef.current = true;
  }

  return {
    wrapRef,
    canvasRef,
    hitBoxes,
    viewport,
    zoom,
    setZoom,
    panX,
    setPanX,
    panY,
    setPanY,
    userAdjustedRef,
    fitView,
    zoomBy,
    resetZoom,
    focusIssue,
  };
}
