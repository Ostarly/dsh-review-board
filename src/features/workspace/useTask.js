import { useState } from 'react';
import { clamp } from '../../core/geometry/index.js';
export function initialTask(sessionId) {
  return {
    designId: sessionId,
    checked: false,
    view: 'setup',
    taskName: '',
    platform: 'ios',
    designLogicalWidth: 375,
    actualLogicalWidth: 393,
    alignByWidth: false,
    ignoreTop: 0,
    ignoreBottom: 0,
    mode: 'side',
    toolTarget: 'actual',
    opacity: 50,
    swipeX: 0.5,
    issues: [],
    includePending: false,
    createdAt: Date.now(),
    dismissed: [],
  };
}
export function restoredTask(task, sessionId) {
  const restored = initialTask(sessionId);
  if (typeof task.taskName === 'string') restored.taskName = task.taskName;
  if (typeof task.platform === 'string') restored.platform = task.platform;
  if (Number.isFinite(Number(task.designLogicalWidth)))
    restored.designLogicalWidth = Number(task.designLogicalWidth);
  if (Number.isFinite(Number(task.actualLogicalWidth)))
    restored.actualLogicalWidth = Number(task.actualLogicalWidth);
  if (typeof task.alignByWidth === 'boolean') restored.alignByWidth = task.alignByWidth;
  if (Number.isFinite(Number(task.ignoreTop))) restored.ignoreTop = Math.max(0, Number(task.ignoreTop));
  if (Number.isFinite(Number(task.ignoreBottom))) restored.ignoreBottom = Math.max(0, Number(task.ignoreBottom));
  if (typeof task.mode === 'string') restored.mode = task.mode;
  if (typeof task.toolTarget === 'string') restored.toolTarget = task.toolTarget;
  if (Number.isFinite(Number(task.opacity))) restored.opacity = clamp(Number(task.opacity), 0, 100);
  if (Number.isFinite(Number(task.swipeX))) restored.swipeX = clamp(Number(task.swipeX), 0.02, 0.98);
  if (typeof task.includePending === 'boolean') restored.includePending = task.includePending;
  restored.designId = task.designId || sessionId;
  restored.checked = task.checked || false;
  restored.dismissed = task.dismissed || [];
  if (Array.isArray(task.issues)) restored.issues = task.issues;
  if (Number.isFinite(Number(task.createdAt))) restored.createdAt = Number(task.createdAt);
  return restored;
}
export function useTask(sessionId) {
  const [task, setTask] = useState(() => initialTask(sessionId));
  function patchTask(patch) {
    setTask((old) => ({ ...old, ...(typeof patch === 'function' ? patch(old) : patch) }));
  }
  function setIssues(update) {
    setTask((old) => ({ ...old, issues: typeof update === 'function' ? update(old.issues) : update }));
  }
  function removeIssue(issue) {
    setTask((old) => ({
      ...old,
      issues: old.issues.filter((i) => i.id !== issue.id),
      dismissed: issue.source === 'diff' ? [...old.dismissed, issue.id] : old.dismissed,
    }));
  }
  return { task, patchTask, setIssues, removeIssue };
}
