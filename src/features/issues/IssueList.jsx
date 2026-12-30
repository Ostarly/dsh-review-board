import { Filters } from './Filters.jsx';
import { IssueRows } from './IssueRows.jsx';
import { useState, useEffect } from 'react';
import { ExportBar } from './ExportBar.jsx';

export function IssueList({
  task,
  analysis,
  t,
  tr,
  selection,
  camera,
  assets,
  currentLang,
  shell,
  removeIssue,
  patchTask,
  reports,
  saveState,
  versionName,
}) {
  const { issues, dismissed } = task;
  const { diffState, runDiff } = analysis;
  const { issuesCollapsed, filtered, setIssuesCollapsed } = selection;
  const [expanded, setExpanded] = useState(false);
  const full = shell.isNarrow && expanded && !issuesCollapsed;
  useEffect(() => {
    if (!shell.isNarrow) setExpanded(false);
  }, [shell.isNarrow]);

  const detected = issues.filter((i) => i.source === 'diff').length;
  const diffMessage =
    diffState.status === 'computing'
      ? t('heat.computing')
      : diffState.status === 'error'
        ? t('issues.detectFailed', { message: diffState.message })
        : diffState.status === 'done'
          ? detected > 0
            ? t('issues.analyzed', { count: detected, changed: diffState.changed })
            : dismissed.length
              ? tr('board.noRemainingCandidatesDeleted')
              : t('issues.none')
          : null;
  return (
    <aside
      className="pver-issues"
      data-testid="pver-issues"
      data-collapsed={issuesCollapsed || undefined}
      data-full={full || undefined}
      onKeyDown={(event) => {
        if (full && event.key === 'Escape' && !event.target.closest('dialog')) {
          setExpanded(false);
          event.currentTarget.querySelector('[data-action=expand-list]').focus();
        }
      }}
    >
      <div className="pver-issues-head">
        <strong>{tr('review.list')}</strong>
        <span>
          {filtered.length} {tr('board.groups')} · {filtered.reduce((sum, i) => sum + (i.count || 1), 0)}{' '}
          {tr('board.changes')}
        </span>
        <div className="pver-issues-actions">
          {shell.isNarrow && !issuesCollapsed && (
            <button
              type="button"
              className="pver-btn pver-btn-sm"
              data-action="expand-list"
              aria-expanded={full}
              onClick={() => setExpanded(!full)}
            >
              {tr(full ? 'review.backCanvas' : 'review.fullList')}
            </button>
          )}
          <button
            type="button"
            className="pver-btn pver-btn-sm"
            data-action="toggle-issues"
            aria-expanded={!issuesCollapsed}
            onClick={() => {
              setExpanded(false);
              setIssuesCollapsed((value) => !value);
            }}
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
          <Filters tr={tr} selection={selection} task={task} t={t} />{' '}
          {diffMessage && (
            <div className="pver-issue-msg" data-testid="pver-diff-msg" role="status">
              {selection.filters.level === 'ai' && diffState.status === 'done'
                ? tr('review.aiScope')
                : diffMessage}
            </div>
          )}
          <div key={selection.filters.level} className="pver-issue-list" data-testid="pver-issue-list">
            {filtered.length === 0 ? (
              <div className="pver-issue-empty">
                {issues.length ? tr('board.noMatchingIssues') : t('issues.empty')}
              </div>
            ) : (
              <IssueRows
                {...{ selection, task, camera, assets, tr, t, currentLang, versionName, removeIssue, shell }}
                returnToCanvas={() => setExpanded(false)}
              />
            )}
          </div>
          <ExportBar task={task} patchTask={patchTask} t={t} reports={reports} saveState={saveState} />{' '}
        </>
      )}
    </aside>
  );
}
