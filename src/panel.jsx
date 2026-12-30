import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clamp,
  formatNumber,
  normalizeLogicalWidth,
  suggestLogicalWidth,
  getLogicalSize,
  getCompareLayout,
  getFitZoom,
  placeBadge,
  measureTwoPoints,
  imageRegionToCmpRect,
} from './geometry.js';
import { createDiffRunner } from './diff-runner.js';
import { VisionPanel } from './vision-panel.jsx';
import { analyze } from './analysis.js';
import { mergeResults, coordinates } from './review.js';
import {
  loadImageFile,
  loadImageBlob,
  disposeAsset,
  sampleImageAtLogical,
  createHeatCanvas,
  downloadBlob,
  readClipboardImage,
  validateImageFile,
  isEditableTarget,
} from './image-utils.js';
import { renderReportPng } from './export-image.js';
import {
  buildMarkdownReport,
  buildExportFilename,
  selectExportIssues,
  formatIssueNumber,
  buildIssueNumberMap,
  countIssuesByStatus,
} from './report.js';
import {
  saveSnapshot,
  loadTaskState,
} from './storage.js';
import {
  UploadIcon,
  PointerIcon,
  RulerIcon,
  PipetteIcon,
  MarkIcon,
  FitIcon,
  ExpandIcon,
  TrashIcon,
  CloseIcon,
  LocateIcon,
} from './icons.jsx';

const GAP = 16;
const CATEGORIES = ['visual', 'layout', 'spacing', 'size', 'typography', 'color', 'radius', 'icon', 'border', 'content', 'i18n', 'manual'];
const SEVERITIES = ['P0', 'P1', 'P2', 'P3'];

const defaultUseTabInfo = () => ({
  sidebar: { expanded: true, fullscreen: false },
  panel: { id: 'local', isFloating: false },
  tab: { id: 'local-tab', visible: true },
});

function computePanels(width, height, gap = GAP) {
  const paneWidth = (width - gap) / 2;
  return {
    paneWidth,
    design: { x: 0, y: 0, width: paneWidth, height },
    actual: { x: paneWidth + gap, y: 0, width: paneWidth, height },
    dividerX: paneWidth + gap / 2,
    gap,
  };
}

function getSidePaneGeometry(width, height, layout, zoom, panX, panY) {
  const panels = computePanels(width, height, GAP);
  const make = (side, rect) => {
    const pane = panels[side];
    const w = rect.width * zoom;
    const h = rect.height * zoom;
    return {
      side,
      pane,
      logical: rect,
      screen: {
        x: pane.x + pane.width / 2 + panX - w / 2,
        y: pane.y + pane.height / 2 + panY - h / 2,
        width: w,
        height: h,
      },
    };
  };
  return {
    panels,
    design: make('design', layout.designRect),
    actual: make('actual', layout.actualRect),
  };
}

function getSingleCmpRect(width, height, layout, zoom, panX, panY) {
  return {
    x: width / 2 + panX - (layout.width * zoom) / 2,
    y: height / 2 + panY - (layout.height * zoom) / 2,
    width: layout.width * zoom,
    height: layout.height * zoom,
  };
}

function getSingleSideRects(width, height, layout, zoom, panX, panY) {
  const cmp = getSingleCmpRect(width, height, layout, zoom, panX, panY);
  const mapSide = (rect) => ({
    x: cmp.x + rect.x * zoom,
    y: cmp.y + rect.y * zoom,
    width: rect.width * zoom,
    height: rect.height * zoom,
  });
  return {
    cmp,
    design: mapSide(layout.designRect),
    actual: mapSide(layout.actualRect),
  };
}

function screenPointToImage(cx, cy, screenRect, logicalSize) {
  const u = (cx - screenRect.x) / Math.max(1, screenRect.width);
  const v = (cy - screenRect.y) / Math.max(1, screenRect.height);
  return {
    u,
    v,
    inside: u >= 0 && u <= 1 && v >= 0 && v <= 1,
    logical: { x: u * logicalSize.width, y: v * logicalSize.height },
  };
}

function logicalPointToScreen(point, screenRect, logicalSize) {
  return {
    x: screenRect.x + (point.x / logicalSize.width) * screenRect.width,
    y: screenRect.y + (point.y / logicalSize.height) * screenRect.height,
  };
}

function normalizedRegionToScreen(region, screenRect) {
  return {
    x: screenRect.x + region.x * screenRect.width,
    y: screenRect.y + region.y * screenRect.height,
    width: region.width * screenRect.width,
    height: region.height * screenRect.height,
  };
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * UI Review workbench rendered inside the DSH right sidebar tab body.
 */
export function ReviewPanel({ t: tProp, useTabInfo = defaultUseTabInfo, toggleFullscreen, getLang, sessionId, controller, onSnapshot, vision, theme, jump, onJump }) {
  const t = typeof tProp === 'function' ? tProp : (key) => key;
  const tabInfo = useTabInfo();
  const currentLang = () => {
    try {
      const value = typeof getLang === 'function' ? getLang() : 'zh';
      return String(value || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en';
    } catch {
      return 'zh';
    }
  };

  const [designId,setDesignId]=useState(sessionId);
  const [checked,setChecked]=useState(false);
  const [designImage, setDesignImage] = useState(null);
  const [actualImage, setActualImage] = useState(null);
  const [view, setView] = useState('setup');
  const [taskName, setTaskName] = useState('');
  const [platform, setPlatform] = useState('ios');
  const [designLogicalWidth, setDesignLogicalWidth] = useState(375);
  const [actualLogicalWidth, setActualLogicalWidth] = useState(393);
  const [alignByWidth, setAlignByWidth] = useState(false);
  const [ignoreTop, setIgnoreTop] = useState(0);
  const [ignoreBottom, setIgnoreBottom] = useState(0);
  const [mode, setMode] = useState('side');
  const [tool, setTool] = useState('pan');
  const [toolTarget, setToolTarget] = useState('actual');
  const [opacity, setOpacity] = useState(50);
  const [swipeX, setSwipeX] = useState(0.5);
  const [issues, setIssues] = useState([]);
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [measure, setMeasure] = useState(null);
  const [rulerStart, setRulerStart] = useState(null);
  const [rulerHover, setRulerHover] = useState(null);
  const [pick, setPick] = useState(null);
  const [dragRect, setDragRect] = useState(null);
  const [dragKind, setDragKind] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0, dpr: 1 });
  const [rootWidth, setRootWidth] = useState(0);
  const [issuesCollapsed, setIssuesCollapsed] = useState(false);
  const [heat, setHeat] = useState(null);
  const [diffState, setDiffState] = useState({ status: 'idle', count: 0, changed: 0, message: null });
  const [flashOn, setFlashOn] = useState(false);
  const [flashSide, setFlashSide] = useState('design');
  const [includePending, setIncludePending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [saveState, setSaveState] = useState('idle');
  const restoreFailed=useRef(false);
  const [restored, setRestored] = useState(false);
  const [activeSlot, setActiveSlot] = useState('design');
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const [createdAt, setCreatedAt] = useState(() => Date.now());
  const [themeTick, setThemeTick] = useState(0);

  const rootRef = useRef(null);
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const hitBoxes = useRef([]);
  const designInputRef = useRef(null);
  const actualInputRef = useRef(null);
  const designRef = useRef(null);
  const actualRef = useRef(null);
  const toastTimerRef = useRef(null);
  const diffRunnerRef = useRef(null);
  const diffSeqRef = useRef(0);
  const dragStateRef = useRef(null);
  const userAdjustedRef = useRef(false);
  const loadedSessionRef = useRef(null);
  const pasteHandlerRef = useRef(null);
  const persistedImagesRef = useRef({ sessionId: null, design: null, actual: null });
  const fileReqRef = useRef({ design: 0, actual: 0 });
  const userActionSeqRef = useRef(0);

  const designLogical = useMemo(
    () => (designImage ? getLogicalSize(designImage, designLogicalWidth) : null),
    [designImage, designLogicalWidth],
  );
  const actualLogical = useMemo(
    () => (actualImage ? getLogicalSize(actualImage, actualLogicalWidth) : null),
    [actualImage, actualLogicalWidth],
  );
  const layout = useMemo(
    () => (designLogical && actualLogical ? getCompareLayout(designLogical, actualLogical, alignByWidth) : null),
    [designLogical, actualLogical, alignByWidth],
  );
  const tr = (zh,en) => currentLang()==='zh' ? zh : en;
  const [filters,setFilters]=useState({});
  const [part,setPart]=useState(null);
  const [dismissed,setDismissed]=useState([]);
  const level=i=>['P0','P1'].includes(i.severity)?'high':i.severity==='P2'?'medium':'low';
  const filtered=useMemo(()=>issues.filter(i=>(!filters.level || filters.level===level(i)) && (!filters.status || filters.status===i.status) &&
    (!filters.severity || filters.severity===i.severity) &&
    (!filters.category || filters.category===i.category || i.tags?.includes(filters.category))),[issues,filters]);
  const selectedIssue = filtered.find((issue) => issue.id === selectedIssueId) || null;
  const counts = useMemo(() => countIssuesByStatus(issues), [issues]);
  const isNarrow = rootWidth > 0 && rootWidth <= 820;

  // Keep refs in sync with the latest rendered assets.
  useEffect(() => { designRef.current = designImage; }, [designImage]);
  useEffect(() => { actualRef.current = actualImage; }, [actualImage]);

  function showToast(message) {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }

  function focusRoot() {
    rootRef.current?.focus?.({ preventScroll: true });
  }

  function markUserAction() {
    userActionSeqRef.current++;
  }

  function invalidateDiff(removeIssues = true) {
    diffSeqRef.current++;
    setHeat(null);
    setChecked(false);
    setDiffState({ status: 'idle', count: 0, changed: 0, message: null });
    if (removeIssues) {
      setDismissed([]);
      setIssues((prev) => {
        return prev.filter((issue) => issue.source === 'manual');
      });
      const selected = issues.find((issue) => issue.id === selectedIssueId);
      if (selected && selected.source === 'diff') setSelectedIssueId(null);
    }
  }

  function invalidateResults() {
    diffSeqRef.current++;
    setHeat(null);
    setChecked(false);
    setDiffState({ status: 'idle', count: 0, changed: 0, message: null });
    setDismissed([]); setFilters({}); setPart(null);
    setIssues([]);
    setSelectedIssueId(null);
  }

  // Restore / reset per session
  useEffect(() => {
    let cancelled = false;
    if (loadedSessionRef.current !== sessionId) {
      loadedSessionRef.current = sessionId;
      diffSeqRef.current++;
      fileReqRef.current.design++;
      fileReqRef.current.actual++;
      persistedImagesRef.current = { sessionId, design: null, actual: null };
      disposeAsset(designRef.current);
      disposeAsset(actualRef.current);
      designRef.current = null;
      actualRef.current = null;
      setDesignImage(null);
      setActualImage(null);
      setView('setup');
      setDismissed([]); setFilters({}); setPart(null);
      setIssues([]);
      setSelectedIssueId(null);
      setHeat(null);
      setChecked(false);
      setDiffState({ status: 'idle', count: 0, changed: 0, message: null });
      setMeasure(null);
      setRulerStart(null);
      setRulerHover(null);
      setPick(null);
      setTaskName('');
      setPlatform('ios');
      setDesignLogicalWidth(375);
      setActualLogicalWidth(393);
      setAlignByWidth(false);
      setIgnoreTop(0);
      setIgnoreBottom(0);
      setMode('side');
      setTool('pan');
      setToolTarget('actual');
      setOpacity(50);
      setSwipeX(0.5);
      setIncludePending(false);
      setFlashOn(false);
      setError(null);
      setActiveSlot('design');
      setRestored(false);
      setZoom(1);
      setPanX(0);
      setPanY(0);
      setIssuesCollapsed(false);
    }
    if (!sessionId) {
      setRestored(true);
      return undefined;
    }
    setRestored(false);
    const actionSeq = userActionSeqRef.current;
    (async () => {
      try {
        const saved = await loadTaskState(sessionId);
        if (cancelled || !saved) return;
        if (userActionSeqRef.current !== actionSeq) return;
        const task = saved.task;
        if (task) {
          if (typeof task.taskName === 'string') setTaskName(task.taskName);
          if (typeof task.platform === 'string') setPlatform(task.platform);
          if (Number.isFinite(Number(task.designLogicalWidth))) setDesignLogicalWidth(Number(task.designLogicalWidth));
          if (Number.isFinite(Number(task.actualLogicalWidth))) setActualLogicalWidth(Number(task.actualLogicalWidth));
          if (typeof task.alignByWidth === 'boolean') setAlignByWidth(task.alignByWidth);
          if (Number.isFinite(Number(task.ignoreTop))) setIgnoreTop(Math.max(0, Number(task.ignoreTop)));
          if (Number.isFinite(Number(task.ignoreBottom))) setIgnoreBottom(Math.max(0, Number(task.ignoreBottom)));
          if (typeof task.mode === 'string') setMode(task.mode);
          if (typeof task.toolTarget === 'string') setToolTarget(task.toolTarget);
          if (Number.isFinite(Number(task.opacity))) setOpacity(clamp(Number(task.opacity), 0, 100));
          if (Number.isFinite(Number(task.swipeX))) setSwipeX(clamp(Number(task.swipeX), 0.02, 0.98));
          if (typeof task.includePending === 'boolean') setIncludePending(task.includePending);
          setDesignId(task.designId || sessionId);
          setChecked(task.checked || false);
          setDismissed(task.dismissed || []);
          if (Array.isArray(task.issues)) setIssues(task.issues);
          if (Number.isFinite(Number(task.createdAt))) setCreatedAt(Number(task.createdAt));
        }
        let restoredDesign = null;
        let restoredActual = null;
        if (saved.design?.blob) {
          try {
            restoredDesign = await loadImageBlob(saved.design.blob, saved.design.name, saved.design.mime);
          } catch { /* ignore broken saved image */ }
        }
        if (cancelled || userActionSeqRef.current !== actionSeq) {
          disposeAsset(restoredDesign);
          return;
        }
        if (restoredDesign) {
          persistedImagesRef.current.design = restoredDesign;
          designRef.current = restoredDesign;
          setDesignImage(restoredDesign);
        }
        if (saved.actual?.blob) {
          try {
            restoredActual = await loadImageBlob(saved.actual.blob, saved.actual.name, saved.actual.mime);
          } catch { /* ignore broken saved image */ }
        }
        if (cancelled || userActionSeqRef.current !== actionSeq) {
          disposeAsset(restoredActual);
          return;
        }
        if (restoredActual) {
          persistedImagesRef.current.actual = restoredActual;
          actualRef.current = restoredActual;
          setActualImage(restoredActual);
        }
        if (restoredDesign && restoredActual && task?.view === 'workspace') {
          setView('workspace');
          userAdjustedRef.current = false;
        }
      } catch {
        // Never overwrite an unreadable previous task with an empty initial state.
        restoreFailed.current=true;
        setSaveState('failed');
      } finally {
        if (!cancelled) setRestored(true);
      }
    })();
    return () => { cancelled = true; };
    // Reset + restore only when the bound DSH session changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Cleanup on unmount
  useEffect(() => () => {
    diffSeqRef.current++;
    fileReqRef.current.design++;
    fileReqRef.current.actual++;
    userActionSeqRef.current++;
    diffRunnerRef.current?.dispose?.();
    diffRunnerRef.current = null;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    disposeAsset(designRef.current);
    disposeAsset(actualRef.current);
  }, []);

  // Redraw canvas when the host theme flips.
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || !document.body) return undefined;
    const observer = new MutationObserver(() => setThemeTick((value) => value + 1));
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme', 'data-theme', 'class'] });
    return () => observer.disconnect();
  }, []);

  const snapshot=useMemo(()=>({design:designImage,actual:actualImage,task:{
    taskName,platform,designLogicalWidth,actualLogicalWidth,alignByWidth,ignoreTop,ignoreBottom,
    mode,view,toolTarget,opacity,swipeX,includePending,issues,createdAt,dismissed,designId,checked,
  }}),[designImage,actualImage,taskName,platform,designLogicalWidth,actualLogicalWidth,alignByWidth,
    ignoreTop,ignoreBottom,mode,view,toolTarget,opacity,swipeX,includePending,issues,createdAt,dismissed,designId,checked]);
  useEffect(()=>{
    if(!restored || !sessionId || restoreFailed.current) return;
    const flush=async()=>{
      setSaveState('saving');
      const baseline=persistedImagesRef.current;
      const next={sessionId,design:snapshot.design,actual:snapshot.actual};
      persistedImagesRef.current=next;
      try {await saveSnapshot(sessionId,snapshot,baseline);}
      catch(error) {persistedImagesRef.current={sessionId};throw error;}
      setSaveState('saved');
    };
    onSnapshot?.(snapshot);
    const handle={snapshot,flush};
    if(controller) controller.current=handle;
    // Enqueue writes immediately so a fast reload cannot lose the last edit.
    flush().catch(()=>setSaveState('failed'));
    return ()=>{if(controller?.current===handle) controller.current=null;};
  },[restored,sessionId,snapshot]);

  useEffect(() => {
    if (view !== 'workspace') return undefined;
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const update = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(0, Math.round(rect.width));
      const height = Math.max(0, Math.round(rect.height));
      const dpr = window.devicePixelRatio || 1;
      setViewport((prev) => (prev.width === width && prev.height === height && prev.dpr === dpr
        ? prev
        : { width, height, dpr }));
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

  // Track the panel width so narrow layouts get the drawer defaults even before
  // the workspace canvas exists.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const update = () => {
      const width = Math.round(root.getBoundingClientRect().width);
      setRootWidth((prev) => (prev === width ? prev : width));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(root);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Flash compare timer.
  useEffect(() => {
    if (!flashOn) {
      setFlashSide('design');
      return undefined;
    }
    const timer = setInterval(() => {
      setFlashSide((side) => (side === 'design' ? 'actual' : 'design'));
    }, 380);
    return () => clearInterval(timer);
  }, [flashOn]);

  // Fit view on entering workspace / resize while untouched.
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

  function updateSettings(patch) {
    markUserAction();
    if ('platform' in patch) {
      setPlatform(patch.platform);
    }
    let changed = false;
    if ('designLogicalWidth' in patch) { setDesignLogicalWidth(patch.designLogicalWidth); changed = true; }
    if ('actualLogicalWidth' in patch) { setActualLogicalWidth(patch.actualLogicalWidth); changed = true; }
    if ('alignByWidth' in patch) { setAlignByWidth(patch.alignByWidth); changed = true; }
    if ('ignoreTop' in patch) { setIgnoreTop(Math.max(0, Math.round(patch.ignoreTop))); changed = true; }
    if ('ignoreBottom' in patch) { setIgnoreBottom(Math.max(0, Math.round(patch.ignoreBottom))); changed = true; }
    if (!changed) return;
    invalidateDiff(true);
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    if (view === 'workspace') userAdjustedRef.current = false;
  }

  function applyAsset(slot, asset, replacing = false) {
    markUserAction();
    if (slot === 'design') {
      const prev = designRef.current;
      designRef.current = asset;
      setDesignId(asset.id);
      setDesignImage(asset);
      setDesignLogicalWidth(suggestLogicalWidth(asset.width));
      if (prev && prev !== asset) disposeAsset(prev);
      if (!actualRef.current) setActiveSlot('actual');
    } else {
      const prev = actualRef.current;
      actualRef.current = asset;
      setActualImage(asset);
      setActualLogicalWidth(suggestLogicalWidth(asset.width));
      if (prev && prev !== asset) disposeAsset(prev);
      if (!designRef.current) setActiveSlot('design');
    }
    invalidateResults();
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    if (view === 'workspace') setView('setup');
    userAdjustedRef.current = false;
    if (replacing) showToast(t('upload.calibrationReset'));
  }

  async function acceptFile(file, slot) {
    markUserAction();
    const targetSession = sessionId;
    const requestId = ++fileReqRef.current[slot];
    setError(null);
    const invalid = validateImageFile(file);
    if (invalid) {
      setError(t(`upload.${invalid}`));
      return;
    }
    const existing = slot === 'design' ? designRef.current : actualRef.current;
    if ((existing || issues.length > 0) && !window.confirm(t('confirm.replaceImage'))) return;
    try {
      const asset = await loadImageFile(file);
      if (requestId !== fileReqRef.current[slot] || loadedSessionRef.current !== targetSession) {
        disposeAsset(asset);
        return;
      }
      applyAsset(slot, asset, Boolean(existing));
    } catch (err) {
      if (requestId !== fileReqRef.current[slot] || loadedSessionRef.current !== targetSession) return;
      const code = err?.code && ['errorType', 'errorSize', 'errorLoad'].includes(err.code) ? err.code : 'errorLoad';
      setError(t(`upload.${code}`));
    }
  }

  function removeImage(slot) {
    markUserAction();
    const prev = slot === 'design' ? designRef.current : actualRef.current;
    if (!prev) return;
    if (!window.confirm(t('confirm.removeImage'))) return;
    fileReqRef.current[slot]++;
    if (slot === 'design') {
      designRef.current = null;
      setDesignImage(null);
      disposeAsset(prev);
    } else {
      actualRef.current = null;
      setActualImage(null);
      disposeAsset(prev);
    }
    invalidateResults();
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    setView('setup');
    setActiveSlot(slot);
    userAdjustedRef.current = false;

  }

  async function pasteFromClipboard(slot) {
    setActiveSlot(slot);
    focusRoot();
    setError(null);
    try {
      const file = await readClipboardImage();
      if (file) await acceptFile(file, slot);
      else showToast(t('upload.pasteUnavailable'));
    } catch {
      showToast(t('upload.pasteUnavailable'));
    }
  }

  function handlePaste(event) {
    if (!tabInfo?.tab?.visible) return;
    let file = null;
    const items = event.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
          file = item.getAsFile();
          if (file) break;
        }
      }
    }
    if (!file && event.clipboardData?.files?.length) {
      for (const candidate of event.clipboardData.files) {
        if (/^image\//i.test(candidate.type)) { file = candidate; break; }
      }
    }
    if (!file) return;
    event.preventDefault();
    const target = activeSlot === 'actual' ? 'actual' : 'design';
    acceptFile(file, target);
  }

  // Keep the latest paste handler available to the window listener below.
  useEffect(() => {
    pasteHandlerRef.current = handlePaste;
  });

  // Auto-focus the panel when its tab becomes visible so Cmd/Ctrl+V works immediately,
  // without stealing paste from the chat composer when focus is elsewhere.
  useEffect(() => {
    if (tabInfo?.tab?.visible) {
      requestAnimationFrame(() => rootRef.current?.focus?.({ preventScroll: true }));
    }
  }, [tabInfo?.tab?.visible]);

  useEffect(() => {
    const onPaste = (event) => {
      if (event.defaultPrevented) return;
      if (!tabInfo?.tab?.visible) return;
      const root = rootRef.current;
      const active = document.activeElement;
      if (!root || !(active === root || root.contains(active))) return;
      if (isEditableTarget(event.target) || isEditableTarget(active)) return;
      pasteHandlerRef.current?.(event);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tabInfo?.tab?.visible]);

  function handleClear() {
    markUserAction();
    if (!window.confirm(t('confirm.clear'))) return;
    diffSeqRef.current++;
    fileReqRef.current.design++;
    fileReqRef.current.actual++;
    disposeAsset(designRef.current);
    disposeAsset(actualRef.current);
    designRef.current = null;
    actualRef.current = null;
    setDesignImage(null);
    setActualImage(null);
    setTaskName('');
    setPlatform('ios');
    setDesignLogicalWidth(375);
    setActualLogicalWidth(393);
    setAlignByWidth(false);
    setIgnoreTop(0);
    setIgnoreBottom(0);
    setMode('side');
    setTool('pan');
    setToolTarget('actual');
    setOpacity(50);
    setSwipeX(0.5);
    setDismissed([]); setFilters({}); setPart(null);
    setIssues([]);
    setSelectedIssueId(null);
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    setHeat(null);
    setChecked(false);
    setDiffState({ status: 'idle', count: 0, changed: 0, message: null });
    setView('setup');
    setError(null);
    setFlashOn(false);
    setActiveSlot('design');
    setIncludePending(false);
    setCreatedAt(Date.now());
    userAdjustedRef.current = false;

    showToast(t('storage.cleared'));
  }

  function enterWorkspace() {
    if (!designImage || !actualImage) return;
    if (isNarrow && mode === 'side') setMode('overlay');
    setView('workspace');
    setCreatedAt(Date.now());
    setSwipeX(0.5);
    setError(null);
    userAdjustedRef.current = false;
  }

  function changeMode(next) {
    setMode(next);
    if (next !== 'overlay' && next !== 'swipe') setFlashOn(false);
    setRulerStart(null);
    setRulerHover(null);
  }

  function changeTool(next) {
    setTool(next);
    setRulerStart(null);
    setRulerHover(null);
  }

  async function runDiff() {
    if (!designImage || !actualImage || !layout || !designLogical || !actualLogical) return;
    if (!diffRunnerRef.current) diffRunnerRef.current = createDiffRunner();
    const sequence = ++diffSeqRef.current;
    setDiffState({ status: 'computing', count: 0, changed: 0, message: null });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if(sequence !== diffSeqRef.current) return;
      const {result,gridScale,fresh}=await analyze(diffRunnerRef.current,designImage,actualImage,layout,ignoreTop,ignoreBottom,currentLang());
      if (sequence !== diffSeqRef.current) return;
      const heatCanvas = createHeatCanvas(result.heat, result.width, result.height);
      setHeat({ canvas: heatCanvas, width: result.width, height: result.height, scale: gridScale });
      setIssues((prev) => mergeResults(prev, fresh).filter(i=>!dismissed.includes(i.id)));
      setChecked(true);
      setDiffState({ status: 'done', count: fresh.length, changed: result.changedPixels, message: null });
    } catch (err) {
      if (sequence !== diffSeqRef.current) return;
      setHeat(null);
      setDiffState({ status: 'error', count: 0, changed: 0, message: String(err?.message || err) });
    }
  }

  // Auto compute diff whenever we arrive in the workspace with a fresh (idle) diff state.
  useEffect(() => {
    if (view !== 'workspace' || !designImage || !actualImage || !layout) return;
    if (diffState.status !== 'idle') return;
    runDiff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, designImage, actualImage, layout, diffState.status]);

  function updateIssue(id, patch) {
    markUserAction();
    setIssues((prev) => prev.map((issue) => (issue.id === id ? { ...issue, ...patch } : issue)));
  }

  function focusIssue(issue) {
    if (!issue || !layout || !viewport.width || !viewport.height) return;
    const rects = [];
    for(const side of ['design','actual']) {
      const region=issue[`${side}Region`], display=layout[`${side}Rect`];
      if(!region) continue;
      const rect=imageRegionToCmpRect(region,display);
      if(mode==='side') {
        rect.x+=(layout.width-display.width)/2;
        rect.y+=(layout.height-display.height)/2;
      }
      rects.push(rect);
    }
    if (rects.length === 0) return;
    const padX = 48;
    const padY = 80;
    const availableWidth = mode==='side' ? (viewport.width-GAP)/2-padX : viewport.width-padX*2;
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

  useEffect(()=>{
    if(jump && restored && layout && view==='setup') {enterWorkspace();return;}
    if(!jump || !restored || diffState.status!=='done' || !viewport.width || !viewport.height) return;
    const issue=issues.find(i=>i.id===jump.issueId);
    if(issue) {
      setFilters({});setIssuesCollapsed(false);setPart(null);setSelectedIssueId(issue.id);
      focusIssue(issue);
      requestAnimationFrame(()=>rootRef.current?.querySelector('.pver-issue[data-selected="true"]')?.scrollIntoView({block:'nearest'}));
    }
    onJump();
  },[jump,restored,view,layout,diffState.status,viewport.width,viewport.height]);

  async function handleExportMarkdown() {
    if (selectExportIssues(issues, includePending).length === 0) {
      showToast(t('export.needIssues'));
      return;
    }
    try {
      const lang = currentLang();
      const markdown = buildMarkdownReport({
        taskName,
        platform,
        createdAt,
        designLogicalWidth,
        actualLogicalWidth,
        alignByWidth,
        issues,
        includePending,
        lang,
      });
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
      downloadBlob(blob, buildExportFilename(taskName, 'md', lang));
      showToast(t('export.mdDone'));
    } catch (err) {
      showToast(t('export.failed', { message: String(err?.message || err) }));
    }
  }

  async function handleExportPng() {
    if (selectExportIssues(issues, includePending).length === 0) {
      showToast(t('export.needIssues'));
      return;
    }
    if (!designImage || !actualImage || !layout) return;
    setBusy(true);
    try {
      const lang = currentLang();
      const blob = await renderReportPng({
        taskName,
        platform,
        createdAt,
        design: designImage,
        actual: actualImage,
        designLogical,
        actualLogical,
        layout,
        alignByWidth,
        issues,
        includePending,
        lang,
      });
      downloadBlob(blob, buildExportFilename(taskName, 'png', lang));
      showToast(t('export.pngDone'));
    } catch (err) {
      showToast(t('export.failed', { message: String(err?.message || err) }));
    } finally {
      setBusy(false);
    }
  }

  // ---------- Canvas geometry for pointer interaction ----------

  function resolveTargetSide(cx) {
    if (mode === 'side') {
      const panels = computePanels(viewport.width, viewport.height, GAP);
      return cx < panels.dividerX ? 'design' : 'actual';
    }
    if (mode === 'swipe') {
      return cx < swipeX * viewport.width ? 'design' : 'actual';
    }
    return mode==='annotate' ? 'actual' : toolTarget;
  }

  function getSideScreenInfo(side) {
    if (!layout || !viewport.width || !viewport.height || !designLogical || !actualLogical) return null;
    if (mode === 'side') {
      const geo = getSidePaneGeometry(viewport.width, viewport.height, layout, zoom, panX, panY);
      return { rect: geo[side].screen, logical: side === 'design' ? designLogical : actualLogical };
    }
    const geo = getSingleSideRects(viewport.width, viewport.height, layout, zoom, panX, panY);
    return { rect: geo[side], logical: side === 'design' ? designLogical : actualLogical };
  }

  function handlePointerDown(event) {
    if (event.button !== 0 && event.button !== 1) return;
    const canvas = canvasRef.current;
    if (!canvas || !designImage || !actualImage) return;
    focusRoot();
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = event.clientY - rect.top;
    dragStateRef.current = null;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }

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
        const scale = side === 'design' ? designLogical.scale : actualLogical.scale;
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

  function handlePointerMove(event) {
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
      setSwipeX(clamp(cx / Math.max(1, viewport.width), 0.02, 0.98));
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

  function handlePointerUp(event) {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    setDragKind(null);
    try { canvasRef.current?.releasePointerCapture?.(event.pointerId); } catch { /* ignore */ }
    if (!drag) return;
    if (drag.type === 'pan' && event.button === 0 && Math.hypot(event.clientX-drag.startClientX,event.clientY-drag.startClientY)<4) {
      const rect = canvasRef.current.getBoundingClientRect();
      const x = event.clientX-rect.left, y = event.clientY-rect.top;
      const hit = hitBoxes.current.filter(b => x>=b.x && x<=b.x+b.width && y>=b.y && y<=b.y+b.height && x>=b.min && x<=b.max)
        .sort((a,b)=>a.width*a.height-b.width*b.height)[0];
      setPart(hit?.part ?? null);
      setSelectedIssueId(hit?.id ?? null);
      if (hit) {
        setIssuesCollapsed(false);
        requestAnimationFrame(()=>rootRef.current?.querySelector('.pver-issue[data-selected="true"]')?.scrollIntoView({block:'nearest'}));
      }
      return;
    }
    if (drag.type !== 'mark') return;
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
    const issue = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: 'manual',
      category: 'manual',
      severity: 'P2',
      title: t('issues.defaultManualTitle'),
      description: t('issues.manualDescription'),
      suggestion: '',
      designRegion: drag.side === 'design' ? region : null,
      actualRegion: drag.side === 'actual' ? region : null,
      evidenceLevel: 'C',
      confidence: 'medium',
      status: 'pending',
    };
    setIssues((prev) => [...prev, issue]);
    setFilters({}); setPart(null); setSelectedIssueId(issue.id);
  }

  function handlePointerCancel() {
    dragStateRef.current = null;
    setDragKind(null);
    setDragRect(null);
  }

  function handlePointerLeave() {
    if (!dragStateRef.current && rulerStart) setRulerHover(null);
  }

  function handleRootMouseDown(event) {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, label')) return;
    focusRoot();
  }

  // ---------- Canvas drawing ----------

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || view !== 'workspace') return;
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
    const badges=[];

    const drawImage = (asset, rect) => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(asset.bitmap, rect.x, rect.y, rect.width, rect.height);
    };

    const drawIssueBoxes = (side, screenRect, options = {}) => {
      const color = side === 'design' ? designColor : actualColor;
      for (const issue of filtered) {
        if (issue.status === 'ignored' || (options.missingOnly && issue.actualRegion)) continue;
        const region = side === 'design' ? issue.designRegion : issue.actualRegion;
        if (!region) continue;
        const box = normalizedRegionToScreen(region, screenRect);
        const split = mode==='side' ? width/2 : mode==='swipe' ? swipeX*width : null;
        const hit = {id:issue.id,min:split!==null && side==='actual'?split:0,max:split!==null && side==='design'?split:width};
        if(box.x>hit.max || box.x+box.width<hit.min || box.y>height || box.y+box.height<0) continue;
        hitBoxes.current.push({...hit,...box});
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
        if(selected) issue.details?.forEach((item,index)=>{
          const child=item[`${side}Region`];
          if(!index || !child) return;
          const rect=normalizedRegionToScreen(child,screenRect);
          hitBoxes.current.push({...hit,...rect,part:index});
          ctx.save();
          ctx.lineWidth=part===index?3:1.5;
          ctx.globalAlpha=part==null || part===index ? 1 : 0.4;
          ctx.strokeRect(rect.x,rect.y,rect.width,rect.height);
          ctx.restore();
        });
        ctx.font = `700 ${selected ? 12 : 10}px ${font}`;
        const badgeW = ctx.measureText(number).width + 8;
        const badgeH = selected ? 18 : 15;
        if (side==='design' && issue.actualRegion && (mode==='overlay'||mode==='heat')) {ctx.restore();continue;}
        const pos=placeBadge(box,badgeW,badgeH,{left:hit.min,right:hit.max,top:0,bottom:height},badges,side==='actual');
        if(!pos) {ctx.restore();continue;}
        const {x:badgeX,y:badgeY}=pos;
        hitBoxes.current.push({...hit,x:badgeX,y:badgeY,width:badgeW,height:badgeH});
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

    const drawOverlays = (geo, sideScreenRect) => {
      // Pending ruler draft
      if (rulerStart && rulerHover && rulerStart.side === rulerHover.side) {
        const rect = sideScreenRect(rulerStart.side);
        const lg = sideLogical(rulerStart.side);
        const p1 = logicalPointToScreen(rulerStart.point, rect, lg);
        const p2 = logicalPointToScreen(rulerHover.point, rect, lg);
        ctx.save();
        ctx.setLineDash([5, 4]);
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
        ctx.restore();
      }
      // Final measurement
      if (measure) {
        const rect = sideScreenRect(measure.side);
        const lg = sideLogical(measure.side);
        const p1 = logicalPointToScreen(measure.start, rect, lg);
        const p2 = logicalPointToScreen(measure.end, rect, lg);
        ctx.save();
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

    if (mode === 'side') {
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
    } else {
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
        drawIssueBoxes('design', geo.design, { missingOnly:true, dashed:true });
      } else if (mode === 'overlay') {
        drawImage(actualImage, geo.actual);
        ctx.save();
        ctx.globalAlpha = clamp(opacity, 0, 100) / 100;
        drawImage(designImage, geo.design);
        ctx.restore();
        drawIssueBoxes('design', geo.design, { dashed: true });
        drawIssueBoxes('actual', geo.actual);
      } else if (mode === 'swipe') {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    view, viewport, designImage, actualImage, layout, designLogical, actualLogical,
    mode, zoom, panX, panY, opacity, swipeX, issues, filtered, part, selectedIssueId, heat, measure,
    rulerStart, rulerHover, pick, dragRect, flashOn, flashSide, themeTick, theme,
  ]);

  // ---------- Render ----------

  const designPreviewUrl = designImage?.url;
  const actualPreviewUrl = actualImage?.url;
  const detected=issues.filter(i=>i.source==='diff').length;
  const diffMessage = diffState.status === 'computing'
    ? t('heat.computing')
    : diffState.status === 'error'
      ? t('issues.detectFailed', { message: diffState.message })
      : diffState.status === 'done'
        ? (detected > 0
          ? t('issues.analyzed', { count: detected, changed: diffState.changed })
          : dismissed.length?tr('没有剩余候选，已删除的组不会在复检中恢复。','No remaining candidates. Deleted groups stay hidden.'):t('issues.none'))
        : null;
  const toolHint = t(`tool.hint${tool === 'pan' ? 'Pan' : tool === 'ruler' ? 'Ruler' : tool === 'pick' ? 'Pick' : 'Mark'}`);
  const modeLabelKey = `mode.${mode}`;
  const showTargetToggle = tool !== 'pan' && mode !== 'annotate' && mode !== 'side' && mode !== 'swipe';

  function renderCard(slot) {
    const asset = slot === 'design' ? designImage : actualImage;
    const logical = slot === 'design' ? designLogical : actualLogical;
    const url = slot === 'design' ? designPreviewUrl : actualPreviewUrl;
    const inputRef = slot === 'design' ? designInputRef : actualInputRef;
    const titleKey = slot === 'design' ? 'upload.design' : 'upload.actual';
    return (
      <div
        key={slot}
        className="pver-card"
        data-slot={slot}
        data-testid={`pver-card-${slot}`}
        data-active={activeSlot === slot}
        data-drag={dragOverSlot === slot}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('button')) return;
          setActiveSlot(slot);
          focusRoot();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
          if (dragOverSlot !== slot) setDragOverSlot(slot);
        }}
        onDragLeave={(event) => {
          if (!(event.currentTarget instanceof Element) || !event.currentTarget.contains(event.relatedTarget)) {
            setDragOverSlot(null);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setDragOverSlot(null);
          setActiveSlot(slot);
          const file = event.dataTransfer?.files?.[0];
          if (file) acceptFile(file, slot);
        }}
      >
        <div className="pver-card-head">
          <span>{t(titleKey)}</span>
          <span className="pver-card-tag">
            {asset ? t('upload.ready') : (activeSlot === slot ? t('upload.pasteTarget') : '')}
          </span>
        </div>
        <div className="pver-card-body">
          {asset ? (
            <img className="pver-card-preview" src={url} alt={asset.name} />
          ) : (
            <>
              <UploadIcon size={24} className="pver-card-empty-icon" />
              <div className="pver-card-empty-title">{t('upload.dropTitle')}</div>
              <div className="pver-card-empty-sub">{t('upload.dropHint')}</div>
            </>
          )}
        </div>
        {asset && logical && (
          <div className="pver-card-info">
            {asset.name ? `${asset.name} · ` : ''}
            {t('upload.imageInfo', {
              width: asset.width,
              height: asset.height,
              lw: formatNumber(logical.width, 1),
              lh: formatNumber(logical.height, 1),
              scale: formatNumber(logical.scale, 1),
            })}
          </div>
        )}
        <div className="pver-card-foot">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            style={{ display: 'none' }}
            data-testid={`pver-input-${slot}`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) {
                setActiveSlot(slot);
                acceptFile(file, slot);
              }
            }}
          />
          <button
            type="button"
            className="pver-btn"
            data-action="choose"
            data-slot={slot}
            onClick={(event) => {
              event.stopPropagation();
              setActiveSlot(slot);
              inputRef.current?.click();
            }}
          >
            {asset ? t('upload.replace') : t('upload.choose')}
          </button>
          <button
            type="button"
            className="pver-btn"
            data-action="paste"
            data-slot={slot}
            onClick={(event) => {
              event.stopPropagation();
              pasteFromClipboard(slot);
            }}
          >
            {t('upload.pasteButton')}
          </button>
          {asset && (
            <button
              type="button"
              className="pver-btn pver-btn-danger"
              data-action="remove"
              data-slot={slot}
              onClick={(event) => {
                event.stopPropagation();
                removeImage(slot);
              }}
            >
              {t('upload.remove')}
            </button>
          )}
        </div>
      </div>
    );
  }

  function renderSetup() {
    return (
      <div className="pver-setup">
        <div className="pver-setup-head">
          <div className="pver-setup-title">{t('upload.title')}</div>
          <div className="pver-hint">{t('upload.pasteHint', { target: t(activeSlot === 'design' ? 'upload.design' : 'upload.actual') })}</div>
        </div>
        <div className="pver-hint">{t('upload.hint')}</div>
        <div className="pver-cards">
          {renderCard('design')}
          {renderCard('actual')}
        </div>
        <div className="pver-calib">
          <div className="pver-calib-title">{t('upload.calibration')}</div>
          <label className="pver-field">
            {t('upload.designLogical')}
            <input
              className="pver-input"
              type="number"
              min="1"
              step="1"
              data-field="designWidth"
              value={designLogicalWidth}
              onChange={(event) => updateSettings({ designLogicalWidth: normalizeLogicalWidth(event.target.value, designLogicalWidth) })}
            />
          </label>
          <label className="pver-field">
            {t('upload.actualLogical')}
            <input
              className="pver-input"
              type="number"
              min="1"
              step="1"
              data-field="actualWidth"
              value={actualLogicalWidth}
              onChange={(event) => updateSettings({ actualLogicalWidth: normalizeLogicalWidth(event.target.value, actualLogicalWidth) })}
            />
          </label>
          <label className="pver-field">
            {t('upload.platform')}
            <select
              className="pver-input"
              data-field="platform"
              value={platform}
              onChange={(event) => updateSettings({ platform: event.target.value })}
            >
              <option value="ios">{t('upload.platform.ios')}</option>
              <option value="android">{t('upload.platform.android')}</option>
              <option value="web">{t('upload.platform.web')}</option>
              <option value="unknown">{t('upload.platform.unknown')}</option>
            </select>
          </label>
          <label className="pver-field">
            {t('upload.ignoreTop')}
            <input
              className="pver-input"
              type="number"
              min="0"
              step="1"
              data-field="ignoreTop"
              value={ignoreTop}
              onChange={(event) => updateSettings({ ignoreTop: Number(event.target.value) || 0 })}
            />
          </label>
          <label className="pver-field">
            {t('upload.ignoreBottom')}
            <input
              className="pver-input"
              type="number"
              min="0"
              step="1"
              data-field="ignoreBottom"
              value={ignoreBottom}
              onChange={(event) => updateSettings({ ignoreBottom: Number(event.target.value) || 0 })}
            />
          </label>
          <label className="pver-check">
            <input
              type="checkbox"
              data-field="align"
              checked={alignByWidth}
              onChange={(event) => updateSettings({ alignByWidth: event.target.checked })}
            />
            <span>{t('upload.alignByWidth')}</span>
          </label>
        </div>
        <div className="pver-setup-actions">
          <button
            type="button"
            className="pver-btn"
            data-action="enter"
            data-primary="true"
            disabled={!designImage || !actualImage}
            title={!designImage || !actualImage ? t('upload.needBoth') : undefined}
            onClick={enterWorkspace}
          >
            {t('upload.enter')}
          </button>
        </div>
      </div>
    );
  }

  function unfocus() {
    setSelectedIssueId(null); setPart(null); fitView();
  }

  function renderIssueDetail(issue) {
    return (
      <div className="pver-issue-detail" data-testid="pver-issue-detail">
        <div className="pver-detail-row">
          <button className="pver-btn pver-btn-sm" data-action="unfocus" onClick={unfocus}>{tr('取消定位','Reset focus')}</button>
          <button className="pver-btn pver-btn-sm" data-action="copy" onClick={async()=>{
            try {await navigator.clipboard.writeText([issue.title,issue.description,issue.suggestion,
              ...['design','actual'].map(side=>t(`upload.${side}`)+' '+coordinates(issue[`${side}Region`],layout[`${side}Rect`],currentLang()))].join('\n'));
              showToast(tr('已复制','Copied'));} catch {showToast(tr('剪贴板不可用','Clipboard unavailable'));}
          }}>{tr('复制','Copy')}</button>
          <button className="pver-btn pver-btn-sm pver-btn-danger" data-action="delete-issue" onClick={()=>{
            if(!window.confirm(tr('删除这一组问题？','Delete this group?'))) return;
            if(issue.source==='diff') setDismissed(old=>[...old,issue.id]);
            setIssues(old=>old.filter(i=>i.id!==issue.id)); unfocus();
          }}>{tr('删除','Delete')}</button>
        </div>
        {issue.source==='ai' && <small>AI · {issue.model} · {tr('语义候选，需复核','Semantic candidate, verify manually')}</small>}
        {issue.details?.length>1 && issue.details.map((detail,index)=><button className="pver-child" key={index} data-part={index} aria-pressed={index===part}
          onClick={()=>{setPart(index);focusIssue(detail);}}>{detail.role}　{detail.description}</button>)}
        {['design','actual'].map(side=><small key={side}>{t(`upload.${side}`)}　{coordinates((issue.details?.[part]||issue)[`${side}Region`],layout[`${side}Rect`],currentLang())}</small>)}
        <label className="pver-field">
          {t('issue.title')}
          <input
            className="pver-input"
            data-field="issueTitle"
            value={issue.title || ''}
            onChange={(event) => updateIssue(issue.id, { title: event.target.value })}
          />
        </label>
        <div className="pver-detail-row">
          <label className="pver-field" style={{ flex: '0 0 76px' }}>
            {t('issue.priority')}
            <select
              className="pver-input"
              data-field="issueSeverity"
              value={issue.severity || 'P2'}
              onChange={(event) => updateIssue(issue.id, { severity: event.target.value })}
            >
              {SEVERITIES.map((severity) => <option key={severity} value={severity}>{severity}</option>)}
            </select>
          </label>
          <label className="pver-field" style={{ flex: '1 1 110px' }}>
            {t('issue.category')}
            <select
              className="pver-input"
              data-field="issueCategory"
              value={issue.category || 'visual'}
              onChange={(event) => updateIssue(issue.id, { category: event.target.value })}
            >
              {CATEGORIES.map((category) => <option key={category} value={category}>{t(`category.${category}`)}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="pver-btn pver-btn-sm"
            data-action="locate"
            onClick={() => focusIssue(issue)}
          >
            <LocateIcon size={12} />
            {t('issue.locate')}
          </button>
        </div>
        <label className="pver-field">
          {t('issue.description')}
          <textarea
            className="pver-input"
            rows={2}
            data-field="issueDescription"
            value={issue.description || ''}
            onChange={(event) => updateIssue(issue.id, { description: event.target.value })}
          />
        </label>
        <label className="pver-field">
          {t('issue.suggestion')}
          <textarea
            className="pver-input"
            rows={2}
            data-field="issueSuggestion"
            value={issue.suggestion || ''}
            onChange={(event) => updateIssue(issue.id, { suggestion: event.target.value })}
          />
        </label>
        <div className="pver-evidence">{issue.source==='ai'?tr('C · AI 语义候选','C · AI suggestion'):t('issue.evidence')}</div>
        {!issue.designRegion && issue.actualRegion && <div className="pver-region-note">{t('issues.regionActualOnly')}</div>}
        {issue.designRegion && !issue.actualRegion && <div className="pver-region-note">{t('issues.regionDesignOnly')}</div>}
        <div className="pver-detail-row">
          {issue.status === 'pending' && (
            <button
              type="button"
              className="pver-btn pver-btn-sm"
              data-action="confirm"
              data-primary="true"
              onClick={() => updateIssue(issue.id, { status: 'confirmed' })}
            >
              {t('issue.confirm')}
            </button>
          )}
          {issue.status !== 'ignored' && (
            <button
              type="button"
              className="pver-btn pver-btn-sm"
              data-action="ignore"
              onClick={() => updateIssue(issue.id, { status: 'ignored' })}
            >
              {t('issue.ignore')}
            </button>
          )}
          {issue.status !== 'pending' && (
            <button
              type="button"
              className="pver-btn pver-btn-sm"
              data-action="reopen"
              onClick={() => updateIssue(issue.id, { status: 'pending' })}
            >
              {t('issue.reopen')}
            </button>
          )}
        </div>
      </div>
    );
  }

  function renderWorkspace() {
    return (
      <div className="pver-workspace">
        <div className="pver-toolbar">
          <VisionPanel vision={vision} design={designImage} actual={actualImage} issues={issues} setIssues={setIssues}
            ready={diffState.status==='done'} lang={currentLang()} notify={showToast}/>

          <div className="pver-group" role="group" aria-label={t('upload.title')}>
            {['side', 'overlay', 'swipe', 'heat', 'annotate'].map((item) => (
              <button
                key={item}
                type="button"
                className="pver-seg"
                data-mode={item}
                data-active={mode === item}
                onClick={() => changeMode(item)}
              >
                {t(`mode.${item}`)}
              </button>
            ))}
          </div>
          <div className="pver-group" role="group">
            <button type="button" className="pver-seg" data-tool="pan" data-active={tool === 'pan'} onClick={() => changeTool('pan')} title={t('tool.pan')}>
              <PointerIcon size={13} />{t('tool.pan')}
            </button>
            <button type="button" className="pver-seg" data-tool="ruler" data-active={tool === 'ruler'} onClick={() => changeTool('ruler')} title={t('tool.ruler')}>
              <RulerIcon size={13} />{t('tool.ruler')}
            </button>
            <button type="button" className="pver-seg" data-tool="pick" data-active={tool === 'pick'} onClick={() => changeTool('pick')} title={t('tool.pick')}>
              <PipetteIcon size={13} />{t('tool.pick')}
            </button>
            <button type="button" className="pver-seg" data-tool="mark" data-active={tool === 'mark'} onClick={() => changeTool('mark')} title={t('tool.mark')}>
              <MarkIcon size={13} />{t('tool.mark')}
            </button>
          </div>
          {showTargetToggle && (
            <div className="pver-group" role="group" aria-label={t('tool.target')}>
              <button type="button" className="pver-seg" data-target="design" data-active={toolTarget === 'design'} onClick={() => setToolTarget('design')}>
                {t('tool.targetDesign')}
              </button>
              <button type="button" className="pver-seg" data-target="actual" data-active={toolTarget === 'actual'} onClick={() => setToolTarget('actual')}>
                {t('tool.targetActual')}
              </button>
            </div>
          )}
          {mode === 'overlay' && (
            <label className="pver-opacity">
              {t('overlay.opacity')}
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                data-field="opacity"
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
              />
              <span>{opacity}%</span>
            </label>
          )}
          {mode === 'overlay' || mode === 'swipe' ? (
            <button
              type="button"
              className="pver-btn pver-btn-sm"
              data-action="flash"
              data-active={flashOn}
              onClick={() => setFlashOn((value) => !value)}
              title={t('flash.toggle')}
            >
              {t('flash.toggle')}
            </button>
          ) : null}
          <div className="pver-toolbar-spacer" />
          <div className="pver-group" role="group">
            <button type="button" className="pver-seg" data-action="zoom-out" onClick={() => zoomBy(1 / 1.25)} title={t('zoom.out')}>−</button>
            <button type="button" className="pver-seg" data-action="zoom-reset" onClick={resetZoom} title={t('zoom.reset')}>
              {Math.round(zoom * 100)}%
            </button>
            <button type="button" className="pver-seg" data-action="zoom-in" onClick={() => zoomBy(1.25)} title={t('zoom.in')}>+</button>
          </div>
          <button type="button" className="pver-btn pver-btn-sm" data-action="fit" onClick={fitView} title={t('common.fit')}>
            <FitIcon size={12} />{t('common.fit')}
          </button>
        </div>

        <div className="pver-main">
          <div className="pver-canvas-wrap" ref={wrapRef}>
            <canvas
              ref={canvasRef}
              className="pver-canvas"
              data-testid="pver-canvas"
              data-tool={tool}
              data-dragging={dragKind || undefined}
              aria-label={t('tab.title')}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onPointerLeave={handlePointerLeave}
              onContextMenu={(event) => event.preventDefault()}
            />
            <div className="pver-canvas-hud">
              <span className="pver-chip">{t(modeLabelKey)}</span>
              <span className="pver-chip">{toolHint}</span>
              {flashOn && (
                <span className="pver-chip" data-testid="pver-flash-side">
                  {t(flashSide === 'design' ? 'canvas.designLabel' : 'canvas.actualLabel')}
                </span>
              )}
              {mode === 'heat' && diffState.status === 'computing' && (
                <span className="pver-chip">{t('heat.computing')}</span>
              )}
            </div>
            <div className="pver-canvas-bottom">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start', minWidth: 0 }}>
                {measure && (
                  <div className="pver-readout" data-testid="pver-ruler-readout">
                    <span className="pver-chip" style={{ padding: '0 5px' }}>{t('ruler.title')}</span>
                    <span>
                      {t('ruler.readout', {
                        dx: formatNumber(measure.m.dx, 1),
                        dy: formatNumber(measure.m.dy, 1),
                        dist: formatNumber(measure.m.dist, 1),
                        native: formatNumber(measure.m.nativeDist, 0),
                      })}
                    </span>
                    <button
                      type="button"
                      className="pver-btn pver-btn-sm"
                      data-action="clear-measure"
                      onClick={() => { setMeasure(null); setRulerStart(null); setRulerHover(null); }}
                    >
                      {t('ruler.clear')}
                    </button>
                  </div>
                )}
                {pick && (
                  <div className="pver-readout" data-testid="pver-pick-readout">
                    <span className="pver-swatch" style={{ background: pick.hex }} />
                    <span>{t('picker.readout', { hex: pick.hex, r: pick.rgb[0], g: pick.rgb[1], b: pick.rgb[2] })}</span>
                    <span className="pver-region-note">
                      {t('picker.image', { target: t(pick.side === 'design' ? 'tool.targetDesign' : 'tool.targetActual') })}
                    </span>
                  </div>
                )}
              </div>
              {mode === 'heat' && <div className="pver-heat-note">{t('heat.note')}</div>}
            </div>
          </div>

          <aside
            className="pver-issues"
            data-testid="pver-issues"
            data-collapsed={issuesCollapsed || undefined}
          >
            <div className="pver-issues-head">
              <span>{filtered.length} {tr('组','groups')} · {filtered.reduce((sum,i)=>sum+(i.count||1),0)} {tr('项','changes')}</span>
              <div className="pver-issues-actions">
                <button
                  type="button"
                  className="pver-btn pver-btn-sm"
                  data-action="toggle-issues"
                  aria-expanded={!issuesCollapsed}
                  onClick={() => setIssuesCollapsed((value) => !value)}
                >
                  {issuesCollapsed ? t('issues.expand') : t('issues.collapse')}
                </button>
                <button
                  type="button"
                  className="pver-btn pver-btn-sm"
                  data-action="recheck"
                  disabled={diffState.status === 'computing'}
                  onClick={() => runDiff()}
                >
                  {diffState.status === 'computing' ? t('issues.checking') : t('issues.recheck')}
                </button>
              </div>
            </div>
            {!issuesCollapsed && (
              <>
                <div className="pver-issues-counts">
                  <div className="pver-levels">
                    {Object.entries({all:tr('全部','All'),high:tr('严重','High'),medium:tr('中等','Medium'),low:tr('轻微','Low')}).map(([key,label])=>
                      <button key={key} data-level={key} aria-pressed={(filters.level||'all')===key} onClick={()=>{setFilters({...filters,severity:'',level:key==='all'?'':key});unfocus();}}>
                        {label} <b>{key==='all'?issues.length:issues.filter(i=>level(i)===key).length}</b>
                      </button>)}
                  </div>
                  {t('issues.counts', { pending: counts.pending, confirmed: counts.confirmed, ignored: counts.ignored })}
                </div>
                <div className="pver-filters">
                  {Object.entries({severity:[tr('优先级','Priority'),...SEVERITIES],category:[tr('类型','Type'),...CATEGORIES],status:[tr('状态','Status'),'pending','confirmed','ignored']}).map(([key,[label,...values]])=>
                    <select key={key} aria-label={label} data-filter={key} value={filters[key]||''} onChange={e=>{setFilters({...filters,level:key==='severity'?'':filters.level,[key]:e.target.value});unfocus();}}>
                      <option value="">{label}</option>
                      {values.map(value=><option key={value} value={value}>{key==='category'?t(`category.${value}`):key==='severity'?`${value} (${issues.filter(i=>i.severity===value).length})`:
                        ({pending:tr('待确认','Pending'),confirmed:tr('已确认','Confirmed'),ignored:tr('忽略','Ignored')})[value]}</option>)}
                    </select>)}
                </div>
                {diffMessage && (
                  <div className="pver-issue-msg" data-testid="pver-diff-msg" role="status">{diffMessage}</div>
                )}
                <div className="pver-issue-list" data-testid="pver-issue-list">
                  {filtered.length === 0 ? (
                    <div className="pver-issue-empty">{issues.length?tr('没有符合筛选条件的问题','No matching issues'):t('issues.empty')}</div>
                  ) : filtered.map(issue => (
                    <button
                      key={issue.id}
                      type="button"
                      className="pver-issue"
                      data-issue-id={issue.id}
                      data-selected={selectedIssueId === issue.id}
                      data-status={issue.status}
                      title={issue.title}
                      onClick={() => {
                        setPart(null); setSelectedIssueId(issue.id);
                        focusIssue(issue);
                      }}
                    >
                      <span className="pver-issue-num" data-status={issue.status}>{formatIssueNumber(issues.indexOf(issue))}</span>
                      <span className="pver-issue-copy">
                        <span className="pver-issue-title">{issue.title}</span>
                        {issue.details?.length>1 && issue.tags?.length>0 && <small>{issue.tags.map(tag=>t(`category.${tag}`)).join(' · ')}</small>}
                        <span className="pver-note">{issue.description}</span>
                        {issue.suggestion && <span className="pver-fix">{issue.suggestion}</span>}
                      </span>
                      <span className="pver-sev">{issue.severity}</span>
                    </button>
                  ))}
                </div>
                {selectedIssue && renderIssueDetail(selectedIssue)}
                <div className="pver-issues-foot">
                  <label className="pver-check-inline">
                    <input
                      type="checkbox"
                      data-field="includePending"
                      checked={includePending}
                      onChange={(event) => setIncludePending(event.target.checked)}
                    />
                    {t('export.includePending')}
                  </label>
                  <div className="pver-export-row">
                    <button type="button" className="pver-btn pver-btn-sm" data-action="export-md" disabled={busy} onClick={handleExportMarkdown}>
                      {t('common.exportMd')}
                    </button>
                    <button type="button" className="pver-btn pver-btn-sm" data-action="export-png" disabled={busy} onClick={handleExportPng}>
                      {busy ? '…' : t('common.exportPng')}
                    </button>
                  </div>
                  <div>{saveState === 'saved' ? t('storage.saved') : saveState === 'failed' ? t('storage.failed') : ''}</div>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div
      inert={!restored}
      ref={rootRef}
      className="pver-root"
      tabIndex={0}
      data-testid="pver-root"
      data-view={view}
      data-mode={mode}
      onMouseDown={handleRootMouseDown}
      onPointerDownCapture={markUserAction}
      onKeyDownCapture={event=>{
        markUserAction();
        if(view!=='workspace' || isEditableTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
        if(event.key==='Escape') unfocus();
        if(event.key==='0') fitView();
        if(event.key.toLowerCase()==='r') runDiff();
      }}
      onInputCapture={markUserAction}
    >
      <header className="pver-header">
        <input
          className="pver-title-input"
          data-field="taskName"
          value={taskName}
          placeholder={t('upload.taskNamePlaceholder')}
          aria-label={t('upload.taskName')}
          onChange={(event) => setTaskName(event.target.value)}
        />
        {view === 'workspace' && (
          <button type="button" className="pver-btn pver-btn-sm" data-action="back" onClick={() => setView('setup')}>
            {t('common.back')}
          </button>
        )}
        {typeof toggleFullscreen === 'function' && (
          <button
            type="button"
            className="pver-btn pver-btn-icon"
            data-action="fullscreen"
            title={t('common.fullscreen')}
            aria-label={t('common.fullscreen')}
            onClick={toggleFullscreen}
          >
            <ExpandIcon size={14} />
          </button>
        )}
        <button
          type="button"
          className="pver-btn pver-btn-icon pver-btn-danger"
          data-action="clear"
          title={t('common.clear')}
          aria-label={t('common.clear')}
          onClick={handleClear}
        >
          <TrashIcon size={14} />
        </button>
      </header>
      {error && (
        <div className="pver-error" role="alert" style={{ margin: '8px 10px 0' }}>
          <span>{error}</span>
          <button
            type="button"
            className="pver-btn pver-btn-icon pver-btn-sm"
            aria-label={t('common.close')}
            onClick={() => setError(null)}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}
      {view === 'setup' ? renderSetup() : renderWorkspace()}
      {toast && <div className="pver-toast" role="status">{toast}</div>}
    </div>
  );
}
