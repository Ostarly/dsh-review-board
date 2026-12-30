import { toggle } from '../versions/index.jsx';

export function Directory({
  tr,
  manage,
  board,
  page,
  pages,
  setPages,
  go,
  active,
  project,
  exportPages,
  current,
}) {
  const directory = (
    <>
      <h4>{tr('board.projectsAndPages')}</h4>
      <button data-action="add-project" onClick={() => manage('project')}>
        ＋ {tr('board.newProject')}
      </button>
      {board.projects.map((p) => (
        <section key={p.id}>
          <div>
            <strong>{p.name}</strong>
            <small>
              {p.pages.length} {tr('board.pages')}
            </small>
            <button aria-label={tr('board.renameProject')} onClick={() => manage('project', p)}>
              ✎
            </button>
          </div>
          {p.pages.map((pg) => (
            <div key={pg.id} data-current={page.id === pg.id}>
              <input
                type="checkbox"
                aria-label={pg.name}
                checked={pages.includes(pg.id)}
                onChange={() => setPages(toggle(pages, pg.id))}
              />
              <button className="pver-page" onClick={() => go(pg.id === page.id ? active : pg.versions.at(-1).id)}>
                {pg.name}
              </button>
              <button aria-label={tr('board.renamePage')} onClick={() => manage('page', pg)}>
                ✎
              </button>
            </div>
          ))}
          {p.id === project.id && (
            <button data-action="add-page" onClick={() => manage('page')}>
              ＋ {tr('board.newPage')}
            </button>
          )}
        </section>
      ))}
      <button data-action="export-pages" disabled={!pages.length} onClick={exportPages}>
        {tr('board.exportPages')} ({pages.length})
      </button>
      <small>{current?.task.includePending ? tr('board.withPending') : tr('board.confirmedOnly')}</small>
    </>
  );
  return directory;
}
