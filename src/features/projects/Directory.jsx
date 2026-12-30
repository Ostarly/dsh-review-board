import { EditIcon } from '../../shared/icons.jsx';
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
  available,
  statuses,
  busy,
}) {
  const checked = pages.filter((id) => available.includes(id));
  return (
    <>
      <h4>{tr('board.projectsAndPages')}</h4>
      <button data-action="add-project" onClick={() => manage('project')}>
        ＋ {tr('board.newProject')}
      </button>
      <div className="pver-projects">
        {board.projects.map((p) => (
          <section key={p.id}>
            <div className="pver-project" data-current={p.id === project.id}>
              <button
                className="pver-project-open"
                onClick={() => go(p.id === project.id ? active : p.pages[0].versions.at(-1).id)}
              >
                <strong>{p.name}</strong>
                <small>
                  {p.pages.length} {tr('board.pages')}
                </small>
              </button>
              <button aria-label={tr('board.renameProject')} onClick={() => manage('project', p)}>
                <EditIcon />
              </button>
            </div>
            {p.pages.map((pg) => {
              const ready = available.includes(pg.id);
              return (
                <div key={pg.id} data-current={page.id === pg.id}>
                  <input
                    type="checkbox"
                    aria-label={pg.name}
                    disabled={!ready}
                    checked={checked.includes(pg.id)}
                    onChange={() => setPages(toggle(checked, pg.id))}
                  />
                  <button
                    className="pver-page"
                    onClick={() => go(pg.id === page.id ? active : pg.versions.at(-1).id)}
                  >
                    {pg.name}
                    <small>{tr(`review.${statuses[pg.id] || 'missing'}`)}</small>
                  </button>
                  <button aria-label={tr('board.renamePage')} onClick={() => manage('page', pg)}>
                    <EditIcon />
                  </button>
                </div>
              );
            })}
            {p.id === project.id && (
              <button data-action="add-page" onClick={() => manage('page')}>
                ＋ {tr('board.newPage')}
              </button>
            )}
          </section>
        ))}
      </div>
      <footer className="pver-batch">
        <label>
          <input
            type="checkbox"
            disabled={!available.length}
            checked={!!available.length && checked.length === available.length}
            onChange={(e) => setPages(e.target.checked ? available : [])}
          />
          {tr('review.batch')} ({checked.length})
        </label>
        <div>
          {['png', 'md', 'json'].map((format) => (
            <button
              key={format}
              data-action={`pack-${format}`}
              disabled={busy || !checked.length}
              onClick={() => exportPages(format)}
            >
              {format === 'md' ? 'Markdown' : format.toUpperCase()}
            </button>
          ))}
        </div>
        <small>
          {tr('review.zip')} · {current?.task.includePending ? tr('board.withPending') : tr('board.confirmedOnly')}
        </small>
        <button data-action="export-pages" disabled={busy || !checked.length} onClick={() => exportPages()}>
          {tr('board.exportPages')} · MD
        </button>
      </footer>
    </>
  );
}
