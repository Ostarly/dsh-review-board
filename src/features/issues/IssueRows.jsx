import { useState, useLayoutEffect, useRef } from 'react';
import { IssueDetail } from './IssueDetail.jsx';
import { formatIssueNumber } from '../../services/export/index.js';
import { ReviewDialog } from '../../shared/ReviewDialog.jsx';
import { TrashIcon, EditIcon, CopyIcon } from '../../shared/icons.jsx';
import { copyIssue } from './copyIssue.js';

function EditNote({ issue, number, tr, close, updateIssue }) {
  const [draft, setDraft] = useState(issue.description || '');
  return (
    <ReviewDialog title={tr('review.edit', { number })} onCancel={close}>
      <p>{tr('review.hint')}</p>
      <textarea
        className="pver-input"
        rows={6}
        aria-label={tr('review.edit', { number })}
        data-testid="note-draft"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <footer>
        <button className="pver-btn" onClick={close}>
          {tr('review.cancel')}
        </button>
        <button
          className="pver-btn"
          data-primary="true"
          data-action="save-note"
          disabled={!draft.trim()}
          onClick={() => {
            updateIssue(issue.id, { description: draft.trim() });
            close();
          }}
        >
          {tr('board.save')}
        </button>
      </footer>
    </ReviewDialog>
  );
}

function RowActions({ tr, issue, number, edit, copy, remove }) {
  return (
    <div className="pver-row-actions">
      <button
        data-action="edit-note"
        aria-label={tr('review.edit', { number })}
        title={tr('review.edit', { number })}
        onClick={edit}
      >
        <EditIcon />
      </button>
      <button data-action="copy-note" title={tr('board.copy')} aria-label={tr('board.copy')} onClick={copy}>
        <CopyIcon />
      </button>
      <button
        data-action="remove-note"
        title={tr('board.delete')}
        aria-label={tr('board.delete')}
        onClick={() => {
          if (window.confirm(tr('board.deleteThisGroup'))) remove(issue);
        }}
      >
        <TrashIcon size={13} />
      </button>
    </div>
  );
}

function IssueParts({ issue, number, selection, selected, camera, tr, expanded, onToggle }) {
  const { setSelectedIssueId, setPart } = selection;
  return (
    <>
      {' '}
      {issue.details?.length > 1 && (
        <button className="pver-expand-row" aria-expanded={expanded} onClick={() => onToggle()}>
          {expanded ? tr('review.shrink') : `${tr('review.more')} (${issue.details.length})`}
        </button>
      )}
      {expanded &&
        issue.details?.map((item, i) => (
          <button
            key={i}
            className="pver-child"
            aria-pressed={selected && selection.part === i}
            onClick={() => {
              setSelectedIssueId(issue.id);
              setPart(i);
              camera.focusIssue(item);
            }}
          >
            {number}.{i + 1} {item.role} · {item.description}
          </button>
        ))}
    </>
  );
}

export function IssueRows({
  selection,
  task,
  camera,
  assets,
  tr,
  t,
  currentLang,
  versionName,
  returnToCanvas,
  removeIssue,
  shell,
}) {
  const { filtered, selectedIssueId, setSelectedIssueId, setPart, level, updateIssue, unfocus } = selection;
  const [expanded, setExpanded] = useState(null);
  const [editing, setEditing] = useState(null);
  const selectedRef = useRef(null);
  const lang = currentLang();
  useLayoutEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'start', inline: 'nearest' });
  }, [selectedIssueId]);
  return filtered.map((issue) => {
    const number = formatIssueNumber(task.issues.indexOf(issue));
    const selected = selectedIssueId === issue.id;
    const severity = level(issue);
    function focus() {
      setPart(null);
      setSelectedIssueId(issue.id);
      camera.focusIssue(issue);
    }
    return (
      <div key={issue.id} className="pver-row" data-expanded={expanded === issue.id}>
        <button
          type="button"
          className="pver-issue"
          ref={selected ? selectedRef : null}
          aria-expanded={selected}
          data-issue-id={issue.id}
          data-selected={selected}
          data-status={issue.status}
          title={issue.title}
          onClick={selected ? unfocus : focus}
        >
          <span className="pver-issue-num" data-status={issue.status}>
            {number}
          </span>
          <span className="pver-issue-copy">
            <span className="pver-issue-title">{issue.title}</span>
            {issue.suggestion && <span className="pver-fix">{issue.suggestion}</span>}
            {(issue.source !== 'ai' || issue.measured || selected || issue.edited) && (
              <span className="pver-note">{issue.description}</span>
            )}
            {selected && (
              <small>
                <span className="pver-origin">{versionName}</span>
                {issue.tags?.map((tag) => t(`category.${tag}`)).join(' · ')}
              </small>
            )}
          </span>
          <span className="pver-sev" data-grade={severity}>
            {tr(`board.${severity}`)} · {issue.severity}
          </span>
        </button>
        <RowActions
          {...{ tr, issue, number }}
          edit={() => {
            focus();
            setEditing(issue.id);
          }}
          copy={() => copyIssue(issue, assets.layout, lang, t, tr, shell.showToast)}
          remove={() => {
            removeIssue(issue);
            if (selected) unfocus();
          }}
        />
        <IssueParts
          {...{ issue, number, selection, selected, camera, tr }}
          expanded={expanded === issue.id}
          onToggle={() => setExpanded(expanded === issue.id ? null : issue.id)}
        />
        {selected && (
          <IssueDetail
            {...{ selection, issue, tr, t, assets, currentLang, shell, removeIssue, camera, returnToCanvas }}
          />
        )}
        {editing === issue.id && (
          <EditNote {...{ issue, number, tr, updateIssue }} close={() => setEditing(null)} />
        )}
      </div>
    );
  });
}
