export function ExportBar({ task, patchTask, t, reports, saveState }) {
  const { includePending } = task;
  const { busy, handleExportMarkdown, handleExportPng } = reports;
  return (
    <div className="pver-issues-foot">
      <label className="pver-check-inline">
        <input
          type="checkbox"
          data-field="includePending"
          checked={includePending}
          onChange={(event) => patchTask({ includePending: event.target.checked })}
        />
        {t('export.includePending')}
      </label>
      <div className="pver-export-row">
        <button
          type="button"
          className="pver-btn pver-btn-sm"
          data-action="export-md"
          disabled={busy}
          onClick={handleExportMarkdown}
        >
          {t('common.exportMd')}
        </button>
        <button
          type="button"
          className="pver-btn pver-btn-sm"
          data-action="export-png"
          disabled={busy}
          onClick={handleExportPng}
        >
          {busy ? '…' : t('common.exportPng')}
        </button>
        <button
          type="button"
          className="pver-btn pver-btn-sm"
          data-action="export-json"
          disabled={busy}
          onClick={reports.handleExportJson}
        >
          JSON
        </button>
      </div>
      <div>{saveState === 'saved' ? t('storage.saved') : saveState === 'failed' ? t('storage.failed') : ''}</div>
    </div>
  );
}
