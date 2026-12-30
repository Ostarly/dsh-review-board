import { useState } from 'react';
import {
  selectExportIssues,
  buildMarkdownReport,
  buildJsonReport,
  buildExportFilename,
  renderReportPng,
} from '../../services/export/index.js';
import { downloadBlob } from '../../services/image/index.js';

export function useExport({ task, showToast, t, currentLang, assets }) {
  const {
    issues,
    includePending,
    taskName,
    platform,
    createdAt,
    designLogicalWidth,
    actualLogicalWidth,
    alignByWidth,
  } = task;
  const { designImage, actualImage, layout, designLogical, actualLogical } = assets;
  const [busy, setBusy] = useState(false);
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

  function handleExportJson() {
    if (!selectExportIssues(issues, includePending).length) return showToast(t('export.needIssues'));
    const blob = new Blob([buildJsonReport(task)], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, buildExportFilename(taskName, 'json', currentLang()));
    showToast(t('review.exported', { n: 1 }));
  }
  return { busy, handleExportMarkdown, handleExportPng, handleExportJson };
}
