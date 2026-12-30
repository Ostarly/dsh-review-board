import { useState, useRef, useEffect, useMemo } from 'react';
import { loadTaskState, saveSnapshot } from '../../services/storage/index.js';
import { restoredTask } from './useTask.js';
import { loadImageBlob, disposeAsset } from '../../services/image/index.js';

async function restoreImage(image, stale, ref, setImage) {
  if (!image?.blob || stale()) return null;
  // A damaged image must not block opening the other side or replacing this slot.
  const asset = await loadImageBlob(image.blob, image.name, image.mime).catch(() => null);
  if (!asset) return null;
  if (stale()) {
    disposeAsset(asset);
    return null;
  }
  ref.current = asset;
  setImage(asset);
  return asset;
}
function useAutoSave({
  restored,
  sessionId,
  restoreFailed,
  persistedImagesRef,
  setSaveState,
  snapshot,
  onSnapshot,
  controller,
}) {
  const pending = useRef(Promise.resolve());
  useEffect(() => {
    if (!restored || !sessionId || restoreFailed.current) return;
    const flush = () => {
      setSaveState('saving');
      const write = pending.current.then(async () => {
        await saveSnapshot(sessionId, snapshot, persistedImagesRef.current);
        persistedImagesRef.current = { design: snapshot.design, actual: snapshot.actual };
      });
      const settled = write.then(
        () => {
          if (pending.current === settled) setSaveState('saved');
        },
        () => {
          if (pending.current === settled) setSaveState('failed');
        },
      );
      pending.current = settled;
      return write;
    };
    onSnapshot?.(snapshot);
    const handle = { snapshot, flush };
    if (controller) controller.current = handle;
    // The queue already handles failures. Explicit flush callers also receive the rejection.
    flush();
    return () => {
      if (controller?.current === handle) controller.current = null;
    };
  }, [restored, sessionId, snapshot]);
}
export function useSession({
  sessionId,
  userActionSeqRef,
  patchTask,
  assets,
  camera,
  task,
  onSnapshot,
  controller,
}) {
  const { designRef, setDesignImage, actualRef, setActualImage, designImage, actualImage } = assets;
  const { userAdjustedRef } = camera;
  const [saveState, setSaveState] = useState('idle');
  const restoreFailed = useRef(false);
  const [restored, setRestored] = useState(false);
  const persistedImagesRef = useRef({ sessionId: null, design: null, actual: null });
  // A new session or version mounts a fresh panel. Ignore late reads from the old one.
  useEffect(() => {
    let cancelled = false;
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
          patchTask(restoredTask(task, sessionId));
        }
        const stale = () => cancelled || userActionSeqRef.current !== actionSeq;
        const restoredDesign = await restoreImage(saved.design, stale, designRef, setDesignImage);
        const restoredActual = await restoreImage(saved.actual, stale, actualRef, setActualImage);
        if (stale()) return;
        persistedImagesRef.current = { design: restoredDesign, actual: restoredActual };
        if (restoredDesign && restoredActual && task?.view === 'workspace') {
          patchTask({ view: 'workspace' });
          userAdjustedRef.current = false;
        }
      } catch {
        // Never overwrite an unreadable previous task with an empty initial state.
        restoreFailed.current = true;
        setSaveState('failed');
      } finally {
        if (!cancelled) setRestored(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);
  const snapshot = useMemo(
    () => ({ design: designImage, actual: actualImage, task }),
    [designImage, actualImage, task],
  );
  useAutoSave({
    restored,
    sessionId,
    restoreFailed,
    persistedImagesRef,
    setSaveState,
    snapshot,
    onSnapshot,
    controller,
  });
  return { restored, saveState };
}
