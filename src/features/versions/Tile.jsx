import { useState, useEffect } from 'react';
import { count } from './helpers.js';
import { actualMarker, getCompareLayout, getLogicalSize } from '../../core/geometry/index.js';
import { formatIssueNumber } from '../../services/export/index.js';
export function Preview({ image }) {
  const [url, setUrl] = useState();
  useEffect(() => {
    if (!image) {
      setUrl(null);
      return;
    }
    const src = URL.createObjectURL(image.blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [image?.blob]);
  return url ? <img src={url} alt="" /> : null;
}

export function Tile({ record, name, open }) {
  const task = record?.task;
  const layout =
    task && record.design && record.actual
      ? getCompareLayout(
          getLogicalSize(record.design, task.designLogicalWidth),
          getLogicalSize(record.actual, task.actualLogicalWidth),
          task.alignByWidth,
        )
      : null;
  return (
    <figure>
      <figcaption>
        <button onClick={() => open()}>
          {name}
          {'\u3000'}
          {count(record?.task) ?? '—'}
        </button>
      </figcaption>
      <div className="pver-tile-image">
        <button className="pver-tile-open" aria-label={name} onClick={() => open()}>
          <Preview image={record?.actual} />
        </button>
        {record?.task?.issues.map((issue, index) => {
          if (issue.status === 'ignored') return null;
          const r = actualMarker(issue, layout);
          if (!r) return null;
          return (
            <button
              className="pver-tile-mark"
              key={issue.id}
              title={issue.title}
              data-missing={!issue.actualRegion}
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.width * 100}%`,
                height: `${r.height * 100}%`,
              }}
              onClick={() => open(issue.id)}
            >
              <span>{formatIssueNumber(index)}</span>
            </button>
          );
        })}
      </div>
    </figure>
  );
}
