import { Preview } from './Tile.jsx';
import { toggle, count } from './helpers.js';

export function VersionStrip({
  ready,
  busy,
  setOverlay,
  page,
  current,
  tr,
  versions,
  active,
  picked,
  setPicked,
  go,
  records,
  uploads,
  add,
  manage,
  selected,
  batch,
  previous,
  total,
  setTheme,
  theme,
}) {
  return (
    <div className="pver-strip" inert={!ready || busy}>
      <button className="pver-drawer" onClick={() => setOverlay('directory')}>
        ☰ {page.name}
      </button>
      <div className="pver-design">
        <Preview image={current?.design} />
        {tr('board.design')}
      </div>
      <div className="pver-versions">
        {versions.map((v) => (
          <div key={v.id} className="pver-version" data-current={v.id === active}>
            <input
              type="checkbox"
              aria-label={v.name}
              checked={picked.includes(v.id)}
              onChange={() => setPicked(toggle(picked, v.id))}
            />
            <button title={v.name} data-version={v.id} onClick={() => go(v.id)}>
              <Preview image={records[v.id]?.actual} />
              <span>{v.name}</span>
              <b>{count(records[v.id]?.task) ?? '—'}</b>
            </button>
          </div>
        ))}
      </div>
      <button data-action="add-version" disabled={!current?.design} onClick={() => uploads.current.click()}>
        ＋ {tr('board.addVersions')}
      </button>
      <input
        hidden
        ref={uploads}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          add([...e.target.files]);
          e.target.value = '';
        }}
      />
      <button
        onClick={() =>
          manage(
            'version',
            versions.find((v) => v.id === active),
          )
        }
      >
        {tr('board.rename')}
      </button>
      <button disabled={!selected.length} data-action="tile" onClick={() => setOverlay('tile')}>
        {tr('board.tile')}
      </button>
      <button disabled={!selected.length} data-action="batch" onClick={batch}>
        {tr('board.check')} ({selected.length})
      </button>
      <button disabled={!previous} data-action="verify" onClick={() => setOverlay('verify')}>
        {tr('board.verify')}
      </button>
      <small>
        {tr('board.currentPage')} {total} {tr('board.changes')}
      </small>
      <button
        data-action="theme"
        onClick={() => setTheme(theme === 'host' ? 'dark' : theme === 'dark' ? 'light' : 'host')}
      >
        {theme === 'host' ? tr('board.dark') : theme === 'dark' ? tr('board.light') : tr('board.system')}
      </button>
      <button data-action="help" title={tr('board.shortcuts')} onClick={() => setOverlay('help')}>
        ?
      </button>
    </div>
  );
}
