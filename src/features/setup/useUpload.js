import { useState, useRef, useEffect } from 'react';
import { suggestLogicalWidth } from '../../core/geometry/index.js';
import {
  disposeAsset,
  validateImageFile,
  loadImageFile,
  readClipboardImage,
  isEditableTarget,
} from '../../services/image/index.js';

function usePaste({ tabInfo, activeSlot, rootRef, acceptFile, setActiveSlot, focusRoot, setError, showToast, t }) {
  const pasteHandlerRef = useRef(null);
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
        if (/^image\//i.test(candidate.type)) {
          file = candidate;
          break;
        }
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

  return pasteFromClipboard;
}
function useFileImport({ assets, markUserAction, setError, t, issues, applyAsset }) {
  const { fileReqRef, designRef, actualRef } = assets;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function acceptFile(file, slot) {
    markUserAction();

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
      if (requestId !== fileReqRef.current[slot] || !mounted.current) {
        disposeAsset(asset);
        return;
      }
      applyAsset(slot, asset, Boolean(existing));
    } catch (err) {
      if (requestId !== fileReqRef.current[slot] || !mounted.current) return;
      const code =
        err?.code && ['errorType', 'errorSize', 'errorLoad'].includes(err.code) ? err.code : 'errorLoad';
      setError(t(`upload.${code}`));
    }
  }

  return acceptFile;
}
function updateAsset(assets, slot, asset) {
  const design = slot === 'design';
  const ref = design ? assets.designRef : assets.actualRef;
  const prev = ref.current;
  ref.current = asset;
  if (design) assets.setDesignImage(asset);
  else assets.setActualImage(asset);
  if (prev && prev !== asset) disposeAsset(prev);
}
export function useUpload(options) {
  const {
    assets,
    analysis,
    tools,
    task,
    camera,
    markUserAction,
    showToast,
    t,
    patchTask,
    setError,
    tabInfo,
    rootRef,
    focusRoot,
  } = options;
  const { designRef, actualRef, fileReqRef } = assets;
  const { issues } = task;
  const [activeSlot, setActiveSlot] = useState('design');
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const designInputRef = useRef(null);
  const actualInputRef = useRef(null);
  function invalidate() {
    analysis.invalidateResults();
    tools.resetMeasurements();
    patchTask({ view: 'setup' });
    camera.userAdjustedRef.current = false;
  }
  function applyAsset(slot, asset, replacing) {
    markUserAction();
    updateAsset(assets, slot, asset);
    const width = suggestLogicalWidth(asset.width);
    if (slot === 'design') {
      patchTask({ designId: asset.id, designLogicalWidth: width });
      if (!actualRef.current) setActiveSlot('actual');
    } else {
      patchTask({ actualLogicalWidth: width });
      if (!designRef.current) setActiveSlot('design');
    }
    invalidate();
    if (replacing) showToast(t('upload.calibrationReset'));
  }
  const acceptFile = useFileImport({ assets, markUserAction, setError, t, issues, applyAsset });
  function removeImage(slot) {
    markUserAction();
    const prev = slot === 'design' ? designRef.current : actualRef.current;
    if (!prev) return;
    if (!window.confirm(t('confirm.removeImage'))) return;
    fileReqRef.current[slot]++;
    updateAsset(assets, slot, null);
    invalidate();
    setActiveSlot(slot);
  }
  const pasteFromClipboard = usePaste({
    tabInfo,
    activeSlot,
    rootRef,
    acceptFile,
    setActiveSlot,
    focusRoot,
    setError,
    showToast,
    t,
  });
  return {
    activeSlot,
    setActiveSlot,
    dragOverSlot,
    setDragOverSlot,
    designInputRef,
    actualInputRef,
    acceptFile,
    removeImage,
    pasteFromClipboard,
  };
}
