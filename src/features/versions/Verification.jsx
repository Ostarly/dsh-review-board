import { verifyVersion } from '../../core/review/index.js';

export function Verification({ records, previous, current, tr, versions, active }) {
  const prior = records[previous?.id]?.task,
    now = current?.task;
  if (
    !prior?.checked ||
    !now?.checked ||
    ['designId', 'designLogicalWidth', 'actualLogicalWidth', 'alignByWidth', 'ignoreTop', 'ignoreBottom'].some(
      (k) => prior[k] !== now[k],
    )
  )
    return tr('board.checkBothVersionsWith');
  const results = verifyVersion(prior.issues, now.issues);
  return (
    <>
      <strong>
        {previous.name} → {versions.find((v) => v.id === active).name}
      </strong>
      {Object.entries({
        same: tr('board.stillPresent'),
        changed: tr('board.changed'),
        added: tr('board.new'),
        absent: tr('board.notDetectedVerifyManually'),
      }).map(([kind, title]) => (
        <section key={kind}>
          <h4>
            {title} ({results[kind].length})
          </h4>
          {results[kind].map((i) => (
            <p key={i.id}>
              {i.title}
              {'\u3000'}
              {i.description}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}
