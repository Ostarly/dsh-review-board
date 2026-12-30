import { coordinates } from '../../core/review/index.js';
import { SEVERITIES, CATEGORIES } from './options.js';
import { LocateIcon } from '../../shared/icons.jsx';

export function IssueDetail({ selection, tr, issue, t, assets, currentLang, shell, removeIssue, camera }) {
  const { unfocus, part, setPart, updateIssue } = selection;
  const { layout } = assets;
  const { showToast } = shell;
  const { focusIssue } = camera;
  return (
    <div className="pver-issue-detail" data-testid="pver-issue-detail">
      <div className="pver-detail-row">
        <button className="pver-btn pver-btn-sm" data-action="unfocus" onClick={unfocus}>
          {tr('board.resetFocus')}
        </button>
        <button
          className="pver-btn pver-btn-sm"
          data-action="copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                [
                  issue.title,
                  issue.description,
                  issue.suggestion,
                  ...['design', 'actual'].map(
                    (side) =>
                      t(`upload.${side}`) +
                      ' ' +
                      coordinates(issue[`${side}Region`], layout[`${side}Rect`], currentLang()),
                  ),
                ].join('\n'),
              );
              showToast(tr('board.copied'));
            } catch {
              showToast(tr('board.clipboardUnavailable'));
            }
          }}
        >
          {tr('board.copy')}
        </button>
        <button
          className="pver-btn pver-btn-sm pver-btn-danger"
          data-action="delete-issue"
          onClick={() => {
            if (!window.confirm(tr('board.deleteThisGroup'))) return;
            removeIssue(issue);
            unfocus();
          }}
        >
          {tr('board.delete')}
        </button>
      </div>
      {issue.source === 'ai' && (
        <small>
          AI · {issue.model} · {tr('board.semanticCandidateVerifyManually')}
        </small>
      )}
      {issue.details?.length > 1 &&
        issue.details.map((detail, index) => (
          <button
            className="pver-child"
            key={index}
            data-part={index}
            aria-pressed={index === part}
            onClick={() => {
              setPart(index);
              focusIssue(detail);
            }}
          >
            {detail.role}
            {'\u3000'}
            {detail.description}
          </button>
        ))}
      {['design', 'actual'].map((side) => (
        <small key={side}>
          {t(`upload.${side}`)}
          {'\u3000'}
          {coordinates((issue.details?.[part] || issue)[`${side}Region`], layout[`${side}Rect`], currentLang())}
        </small>
      ))}
      <label className="pver-field">
        {t('issue.title')}
        <input
          className="pver-input"
          data-field="issueTitle"
          value={issue.title || ''}
          onChange={(event) => updateIssue(issue.id, { title: event.target.value })}
        />
      </label>
      <div className="pver-detail-row">
        <label className="pver-field" style={{ flex: '0 0 76px' }}>
          {t('issue.priority')}
          <select
            className="pver-input"
            data-field="issueSeverity"
            value={issue.severity || 'P2'}
            onChange={(event) => updateIssue(issue.id, { severity: event.target.value })}
          >
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity}
              </option>
            ))}
          </select>
        </label>
        <label className="pver-field" style={{ flex: '1 1 110px' }}>
          {t('issue.category')}
          <select
            className="pver-input"
            data-field="issueCategory"
            value={issue.category || 'visual'}
            onChange={(event) => updateIssue(issue.id, { category: event.target.value })}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(`category.${category}`)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="pver-btn pver-btn-sm"
          data-action="locate"
          onClick={() => focusIssue(issue)}
        >
          <LocateIcon size={12} />
          {t('issue.locate')}
        </button>
      </div>
      <label className="pver-field">
        {t('issue.description')}
        <textarea
          className="pver-input"
          rows={2}
          data-field="issueDescription"
          value={issue.description || ''}
          onChange={(event) => updateIssue(issue.id, { description: event.target.value })}
        />
      </label>
      <label className="pver-field">
        {t('issue.suggestion')}
        <textarea
          className="pver-input"
          rows={2}
          data-field="issueSuggestion"
          value={issue.suggestion || ''}
          onChange={(event) => updateIssue(issue.id, { suggestion: event.target.value })}
        />
      </label>
      <div className="pver-evidence">
        {issue.source === 'ai' ? tr('board.cAiSuggestion') : t('issue.evidence')}
      </div>
      {!issue.designRegion && issue.actualRegion && (
        <div className="pver-region-note">{t('issues.regionActualOnly')}</div>
      )}
      {issue.designRegion && !issue.actualRegion && (
        <div className="pver-region-note">{t('issues.regionDesignOnly')}</div>
      )}
      <div className="pver-detail-row">
        {issue.status === 'pending' && (
          <button
            type="button"
            className="pver-btn pver-btn-sm"
            data-action="confirm"
            data-primary="true"
            onClick={() => updateIssue(issue.id, { status: 'confirmed' })}
          >
            {t('issue.confirm')}
          </button>
        )}
        {issue.status !== 'ignored' && (
          <button
            type="button"
            className="pver-btn pver-btn-sm"
            data-action="ignore"
            onClick={() => updateIssue(issue.id, { status: 'ignored' })}
          >
            {t('issue.ignore')}
          </button>
        )}
        {issue.status !== 'pending' && (
          <button
            type="button"
            className="pver-btn pver-btn-sm"
            data-action="reopen"
            onClick={() => updateIssue(issue.id, { status: 'pending' })}
          >
            {t('issue.reopen')}
          </button>
        )}
      </div>
    </div>
  );
}
