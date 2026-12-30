import { useEffect } from 'react';

export function useJump({
  jump,
  restored,
  assets,
  task,
  enterWorkspace,
  analysis,
  camera,
  selection,
  rootRef,
  onJump,
}) {
  const { layout } = assets;
  const { view, issues } = task;
  const { diffState } = analysis;
  const { viewport, focusIssue } = camera;
  const { setFilters, setIssuesCollapsed, setPart, setSelectedIssueId } = selection;
  useEffect(() => {
    if (jump && restored && layout && view === 'setup') {
      enterWorkspace();
      return;
    }
    if (!jump || !restored || diffState.status !== 'done' || !viewport.width || !viewport.height) return;
    const issue = issues.find((i) => i.id === jump.issueId);
    if (issue) {
      setFilters({});
      setIssuesCollapsed(false);
      setPart(null);
      setSelectedIssueId(issue.id);
      focusIssue(issue);
      requestAnimationFrame(() =>
        rootRef.current?.querySelector('.pver-issue[data-selected="true"]')?.scrollIntoView({ block: 'nearest' }),
      );
    }
    onJump();
  }, [jump, restored, view, layout, diffState.status, viewport.width, viewport.height]);
}
