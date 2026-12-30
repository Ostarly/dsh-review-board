import { translator } from '../../i18n/index.js';
import { useBoard } from './useBoard.js';
import { useNaming } from './useNaming.js';
import { count, VersionStrip, Tiles, Verification } from '../versions/index.jsx';
import { importVersions, checkVersions, exportPagesForBoard, versionKey } from '../../services/versions/index.js';
import { Directory } from './Directory.jsx';
import { ReviewPanel } from '../workspace/index.jsx';
export function Board(props) {
  return <SessionBoard key={props.sessionId} {...props} />;
}

function SessionBoard(props) {
  const { sessionId, getLang } = props;
  const lang = getLang?.()?.toLowerCase().startsWith('en') ? 'en' : 'zh';
  const tr = translator(lang);
  const {
    board,
    project,
    page,
    active,
    records,
    picked,
    pages,
    jump,
    theme,
    overlay,
    notice,
    busy,
    ready,
    reload,
    controller,
    uploads,
    perform,
    persist,
    go,
    onSnapshot,
    refresh,
    isActive,
    setPicked,
    setNotice,
    setOverlay,
    setJump,
    setTheme,
    setPages,
  } = useBoard({ tr, sessionId });
  const { naming, manage, saveName } = useNaming({ tr, setOverlay, board, project, perform, persist });
  if (!page) return null;
  const current = records[active];
  const versions = page.versions;
  const selected = versions.filter((v) => picked.includes(v.id));
  const total = versions.reduce((n, v) => n + (count(records[v.id]?.task) || 0), 0);
  const branch = (next) => next.projects.find((p) => p.id === project.id).pages.find((pg) => pg.id === page.id);
  const previous = versions[versions.findIndex((v) => v.id === active) - 1];
  function add(files) {
    if (!files.length) return;
    perform(async (snapshot) => {
      if (!snapshot.design) return;
      const next = structuredClone(board);
      const result = await importVersions(sessionId, branch(next).versions, files, snapshot, isActive);
      if (!result || !isActive()) return;
      const { added, entries } = result;
      next.active = added[0];
      await persist(next, entries);
      setPicked([...new Set([...picked, ...added])]);
    });
  }
  function batch() {
    perform(async () => {
      try {
        const completed = await checkVersions(sessionId, selected, lang, isActive);
        setNotice(`${tr('board.checkedLocally')} ${completed}/${selected.length}`);
      } finally {
        refresh();
      }
    });
  }
  function exportPages() {
    perform(async () => {
      if (!(await exportPagesForBoard(sessionId, board, pages, lang, current.task.includePending, project.name)))
        setNotice(tr('board.noSavedVersions'));
    });
  }
  const directory = (
    <Directory
      tr={tr}
      manage={manage}
      board={board}
      page={page}
      pages={pages}
      setPages={setPages}
      go={go}
      active={active}
      project={project}
      exportPages={exportPages}
      current={current}
    />
  );
  return (
    <div
      className="pver-board"
      data-theme={theme}
      onKeyDown={(e) => {
        if (e.target.matches('input,textarea,select,[contenteditable]')) return;
        if (e.key === '?') setOverlay('help');
        if (e.key === 'Escape') setOverlay('');
      }}
    >
      <aside className="pver-directory" inert={!ready || busy || !!overlay}>
        {directory}
      </aside>
      <div className="pver-stage" inert={!!overlay}>
        <VersionStrip
          ready={ready}
          busy={busy}
          setOverlay={setOverlay}
          page={page}
          current={current}
          tr={tr}
          versions={versions}
          active={active}
          picked={picked}
          setPicked={setPicked}
          go={go}
          records={records}
          uploads={uploads}
          add={add}
          manage={manage}
          selected={selected}
          batch={batch}
          previous={previous}
          total={total}
          setTheme={setTheme}
          theme={theme}
        />{' '}
        {(notice || busy) && (
          <div className="pver-notice" role="status">
            {busy ? tr('board.working') : notice}
            {!busy && <button onClick={() => setNotice('')}>×</button>}
          </div>
        )}
        <div className="pver-active" inert={busy || !!overlay}>
          <ReviewPanel
            {...props}
            key={`${active}-${reload}`}
            sessionId={versionKey(sessionId, active)}
            controller={controller}
            theme={theme}
            jump={jump?.id === active ? jump : null}
            onJump={() => setJump(null)}
            onSnapshot={onSnapshot}
          />
        </div>
      </div>
      {overlay && (
        <div className="pver-sheet" role="dialog" aria-modal="true">
          {overlay === 'tile' && (
            <strong>
              {page.name}
              {'\u3000'}
              {tr('board.tileComparison')} · {selected.length} {tr('board.versionsSelectAMark')}
            </strong>
          )}
          <button autoFocus={overlay !== 'name'} data-action="close-sheet" onClick={() => setOverlay('')}>
            {tr('board.close')} ×
          </button>
          {overlay === 'name' && (
            <form className="pver-naming" onSubmit={saveName}>
              <label>
                {naming.label}
                <input
                  className="pver-input"
                  name="reviewName"
                  autoFocus
                  required
                  maxLength={80}
                  defaultValue={naming.target?.name || ''}
                />
              </label>
              <button type="submit" disabled={busy}>
                {tr('board.save')}
              </button>
            </form>
          )}
          {overlay === 'directory' && <div className="pver-directory">{directory}</div>}
          {overlay === 'tile' && <Tiles tr={tr} current={current} selected={selected} records={records} go={go} />}
          {overlay === 'verify' && (
            <Verification
              records={records}
              previous={previous}
              current={current}
              tr={tr}
              versions={versions}
              active={active}
            />
          )}
          {overlay === 'help' && <p>{tr('board.help0FitR')}</p>}
        </div>
      )}
    </div>
  );
}
