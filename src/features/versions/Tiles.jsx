import { Preview, Tile } from './Tile.jsx';

export function Tiles({ tr, current, selected, records, go }) {
  return (
    <div className="pver-tiles">
      <figure>
        <figcaption>{tr('board.design')}</figcaption>
        <Preview image={current?.design} />
      </figure>
      {selected.map((v) => (
        <Tile key={v.id} record={records[v.id]} name={v.name} open={(issueId) => go(v.id, issueId)} />
      ))}
    </div>
  );
}
