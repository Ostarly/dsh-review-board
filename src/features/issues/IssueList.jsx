import { Filters } from './Filters.jsx';
import { formatIssueNumber } from '../../services/export/index.js';
import { IssueDetail } from './IssueDetail.jsx';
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
}) {
  const { issues, dismissed } = task;
  const { diffState, runDiff } = analysis;
  const {
    issuesCollapsed,
    filtered,
    setIssuesCollapsed,
    selectedIssueId,
    setPart,
    setSelectedIssueId,
    selectedIssue,
  } = selection;
  const { focusIssue } = camera;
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
    <aside className="pver-issues" data-testid="pver-issues" data-collapsed={issuesCollapsed || undefined}>
      <div className="pver-issues-head">
        <span>
          {filtered.length} {tr('board.groups')} · {filtered.reduce((sum, i) => sum + (i.count || 1), 0)}{' '}
          {tr('board.changes')}
        </span>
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
          <Filters tr={tr} selection={selection} task={task} t={t} />{' '}
          {diffMessage && (
            <div className="pver-issue-msg" data-testid="pver-diff-msg" role="status">
              {diffMessage}
            </div>
          )}
          <div className="pver-issue-list" data-testid="pver-issue-list">
            {filtered.length === 0 ? (
              <div className="pver-issue-empty">
                {issues.length ? tr('board.noMatchingIssues') : t('issues.empty')}
              </div>
            ) : (
              filtered.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  className="pver-issue"
                  data-issue-id={issue.id}
                  data-selected={selectedIssueId === issue.id}
                  data-status={issue.status}
                  title={issue.title}
                  onClick={() => {
                    setPart(null);
                    setSelectedIssueId(issue.id);
                    focusIssue(issue);
                  }}
                >
                  <span className="pver-issue-num" data-status={issue.status}>
                    {formatIssueNumber(issues.indexOf(issue))}
                  </span>
                  <span className="pver-issue-copy">
                    <span className="pver-issue-title">{issue.title}</span>
                    {issue.details?.length > 1 && issue.tags?.length > 0 && (
                      <small>{issue.tags.map((tag) => t(`category.${tag}`)).join(' · ')}</small>
                    )}
                    <span className="pver-note">{issue.description}</span>
                    {issue.suggestion && <span className="pver-fix">{issue.suggestion}</span>}
                  </span>
                  <span className="pver-sev">{issue.severity}</span>
                </button>
              ))
            )}
          </div>
          {selectedIssue && (
            <IssueDetail
              selection={selection}
              tr={tr}
              issue={selectedIssue}
              t={t}
              assets={assets}
              currentLang={currentLang}
              shell={shell}
              removeIssue={removeIssue}
              camera={camera}
            />
          )}
          <ExportBar task={task} patchTask={patchTask} t={t} reports={reports} saveState={saveState} />{' '}
        </>
      )}
    </aside>
  );
}
