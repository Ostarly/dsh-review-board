export function useCalibration({
  markUserAction,
  patchTask,
  analysis,
  tools,
  task,
  camera,
  assets,
  isNarrow,
  setError,
}) {
  const { invalidateDiff } = analysis;
  const { resetMeasurements } = tools;
  const { view, mode } = task;
  const { userAdjustedRef } = camera;
  const { designImage, actualImage } = assets;
  function updateSettings(patch) {
    markUserAction();
    if ('ignoreTop' in patch) patch.ignoreTop = Math.max(0, Math.round(patch.ignoreTop));
    if ('ignoreBottom' in patch) patch.ignoreBottom = Math.max(0, Math.round(patch.ignoreBottom));
    patchTask(patch);
    if (Object.keys(patch).every((k) => k === 'platform')) return;
    invalidateDiff();
    resetMeasurements();
    if (view === 'workspace') userAdjustedRef.current = false;
  }
  function enterWorkspace() {
    if (!designImage || !actualImage) return;
    patchTask({
      mode: isNarrow && mode === 'side' ? 'overlay' : mode,
      view: 'workspace',
      createdAt: Date.now(),
      swipeX: 0.5,
    });
    setError(null);
    userAdjustedRef.current = false;
  }
  return { updateSettings, enterWorkspace };
}
