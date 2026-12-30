import { useState, useRef, useEffect } from 'react';
import { createDiffRunner, analyze } from '../../services/analysis/index.js';
import { createHeatCanvas } from '../../services/image/index.js';
import { mergeResults } from '../../core/review/index.js';

export function useAnalysis({ patchTask, setIssues, task, selection, assets, currentLang }) {
  const { issues, ignoreTop, ignoreBottom, view } = task;
  const { selectedIssueId, setSelectedIssueId, resetSelection } = selection;
  const { designImage, actualImage, layout, designLogical, actualLogical } = assets;
  const [heat, setHeat] = useState(null);
  const [diffState, setDiffState] = useState({ status: 'idle', count: 0, changed: 0, message: null });
  const diffRunnerRef = useRef(null);
  const diffSeqRef = useRef(0);
  useEffect(
    () => () => {
      diffSeqRef.current++;
      diffRunnerRef.current?.dispose?.();
      diffRunnerRef.current = null;
    },
    [],
  );
  function resetAnalysis() {
    diffSeqRef.current++;
    setHeat(null);
    setDiffState({ status: 'idle', count: 0, changed: 0, message: null });
    patchTask({ checked: false, dismissed: [] });
  }
  function invalidateDiff() {
    resetAnalysis();
    setIssues((prev) => {
      return prev.filter((issue) => issue.source === 'manual');
    });
    const selected = issues.find((issue) => issue.id === selectedIssueId);
    if (selected && selected.source === 'diff') setSelectedIssueId(null);
  }
  function invalidateResults() {
    resetAnalysis();
    resetSelection();
    setIssues([]);
  }
  async function runDiff() {
    if (!designImage || !actualImage || !layout || !designLogical || !actualLogical) return;
    if (!diffRunnerRef.current) diffRunnerRef.current = createDiffRunner();
    const sequence = ++diffSeqRef.current;
    setDiffState({ status: 'computing', count: 0, changed: 0, message: null });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (sequence !== diffSeqRef.current) return;
      const { result, gridScale, fresh } = await analyze(
        diffRunnerRef.current,
        designImage,
        actualImage,
        layout,
        ignoreTop,
        ignoreBottom,
        currentLang(),
      );
      if (sequence !== diffSeqRef.current) return;
      const heatCanvas = createHeatCanvas(result.heat, result.width, result.height);
      setHeat({ canvas: heatCanvas, width: result.width, height: result.height, scale: gridScale });
      // A user may have edited or deleted findings while the Worker was running.
      patchTask((current) => ({
        issues: mergeResults(current.issues, fresh, current.dismissed),
        checked: true,
      }));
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
  }, [view, designImage, actualImage, layout, diffState.status]);

  return { heat, diffState, invalidateDiff, invalidateResults, runDiff, resetAnalysis };
}
