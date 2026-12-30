import { Preview } from './Tile.jsx';
import { toggle, count } from './helpers.js';

export function VersionStrip({
  ready,
  chooseDesign,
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
      <span className="pver-strip-scroll">
        <button className="pver-design" onClick={chooseDesign}>
          {!current?.design && <span>＋</span>}
          <Preview image={current?.design} />
          {tr('board.design')}
        </button>
        <div className="pver-versions" hidden={versions.length === 1 && !current?.actual}>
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
        <button
          data-action="add-version"
          title={tr('review.multiple')}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (current?.design) add([...e.dataTransfer.files]);
          }}
          disabled={!current?.design}
          onClick={() => uploads.current.click()}
        >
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
          {tr('review.fullTiles')}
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
      </span>
      <button disabled={!selected.length} data-action="batch" onClick={batch}>
        {tr(
          selected.length === 1 && records[selected[0].id]?.task.checked
            ? 'review.recheck'
            : selected.length <= 1
              ? 'review.start'
              : 'board.check',
        )}{' '}
        {selected.length > 1 ? `(${selected.length})` : ''}
      </button>
    </div>
  );
}
