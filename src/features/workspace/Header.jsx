import { ExpandIcon, TrashIcon, CloseIcon } from '../../shared/icons.jsx';
export function Header({ task, patchTask, t, toggleFullscreen, handleClear, error, setError }) {
  const { view, taskName } = task;
  return (
    <>
      {' '}
      <header className="pver-header">
        <input
          className="pver-title-input"
          data-field="taskName"
          value={taskName}
          placeholder={t('upload.taskNamePlaceholder')}
          aria-label={t('upload.taskName')}
          onChange={(event) => patchTask({ taskName: event.target.value })}
        />
        {view === 'workspace' && (
          <button
            type="button"
            className="pver-btn pver-btn-sm"
            data-action="back"
            onClick={() => patchTask({ view: 'setup' })}
          >
            {t('common.back')}
          </button>
        )}
        {typeof toggleFullscreen === 'function' && (
          <button
            type="button"
            className="pver-btn pver-btn-icon"
            data-action="fullscreen"
            title={t('common.fullscreen')}
            aria-label={t('common.fullscreen')}
            onClick={toggleFullscreen}
          >
            <ExpandIcon size={14} />
          </button>
        )}
        <button
          type="button"
          className="pver-btn pver-btn-icon pver-btn-danger"
          data-action="clear"
          title={t('common.clear')}
          aria-label={t('common.clear')}
          onClick={handleClear}
        >
          <TrashIcon size={14} />
        </button>
      </header>
      {error && (
        <div className="pver-error" role="alert" style={{ margin: '8px 10px 0' }}>
          <span>{error}</span>
          <button
            type="button"
            className="pver-btn pver-btn-icon pver-btn-sm"
            aria-label={t('common.close')}
            onClick={() => setError(null)}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}
    </>
  );
}
