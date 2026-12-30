import { useState, useMemo } from 'react';
import { countIssuesByStatus } from '../../services/export/index.js';

export function useSelection({ task, markUserAction, setIssues, camera }) {
  const { issues } = task;
  const { fitView } = camera;
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [issuesCollapsed, setIssuesCollapsed] = useState(false);
  const [filters, setFilters] = useState({});
  const [part, setPart] = useState(null);
  const level = (i) => (['P0', 'P1'].includes(i.severity) ? 'high' : i.severity === 'P2' ? 'medium' : 'low');
  const filtered = useMemo(
    () =>
      issues.filter(
        (i) =>
          (!filters.level || (filters.level === 'ai' ? i.source === 'ai' : filters.level === level(i))) &&
          (!filters.status || filters.status === i.status) &&
          (!filters.severity || filters.severity === i.severity) &&
          (!filters.category || filters.category === i.category || i.tags?.includes(filters.category)),
      ),
    [issues, filters],
  );
  const selectedIssue = filtered.find((issue) => issue.id === selectedIssueId) || null;
  const counts = useMemo(() => countIssuesByStatus(issues), [issues]);
  function updateIssue(id, patch) {
    markUserAction();
    setIssues((prev) =>
      prev.map((issue) =>
        issue.id === id
          ? {
              ...issue,
              ...(issue.source === 'ai' ? { edited: true } : {}),
              ...('description' in patch
                ? { originalDescription: issue.originalDescription ?? issue.description }
                : {}),
              ...patch,
            }
          : issue,
      ),
    );
  }

  function unfocus() {
    setSelectedIssueId(null);
    setPart(null);
    fitView();
  }
  function resetSelection() {
    setSelectedIssueId(null);
    setPart(null);
    setFilters({});
  }
  return {
    selectedIssueId,
    setSelectedIssueId,
    issuesCollapsed,
    setIssuesCollapsed,
    filters,
    setFilters,
    part,
    setPart,
    level,
    filtered,
    selectedIssue,
    counts,
    updateIssue,
    unfocus,
    resetSelection,
    showResults(found, issue) {
      setFilters(found ? { level: 'ai' } : {});
      setIssuesCollapsed(false);
      if (!issue) return unfocus();
      setPart(null);
      setSelectedIssueId(issue.id);
      camera.focusIssue(issue);
    },
  };
}
