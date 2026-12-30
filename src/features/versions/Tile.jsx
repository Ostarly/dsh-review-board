import { useState, useEffect } from 'react';
import { count } from './helpers.js';
import { getCompareLayout, getLogicalSize } from '../../core/geometry/index.js';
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
          let r = issue.actualRegion;
          if (!r && issue.designRegion && record.design && record.actual) {
            const { designLogicalWidth, actualLogicalWidth, alignByWidth } = record.task;
            const layout = getCompareLayout(
              getLogicalSize(record.design, designLogicalWidth),
              getLogicalSize(record.actual, actualLogicalWidth),
              alignByWidth,
            );
            const sx = layout.designRect.width / layout.actualRect.width,
              sy = layout.designRect.height / layout.actualRect.height;
            const { x, y, width, height } = issue.designRegion;
            if (x * sx >= 1 || y * sy >= 1) return null;
            r = {
              x: x * sx,
              y: y * sy,
              width: Math.min(width * sx, 1 - x * sx),
              height: Math.min(height * sy, 1 - y * sy),
            };
          }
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
