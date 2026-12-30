import { translator } from '../../i18n/index.js';
import { cmpRegionToImageRegion, formatNumber } from '../geometry/index.js';

const hex = (value) => `#${value.toString(16).padStart(6, '0').toUpperCase()}`;

function addPosition(a, d, parentShift, layout, text, notes, fixes) {
  const dx = (a.x - d.x - (parentShift?.[0] || 0)) * layout.width,
    dy = (a.y - d.y - (parentShift?.[1] || 0)) * layout.height;
  const direction = (x, y) =>
    [
      Math.abs(x) > 0.01 &&
        `${x > 0 ? text('note.moveRight') : text('note.moveLeft')}${formatNumber(Math.abs(x))}px`,
      Math.abs(y) > 0.01 && `${y > 0 ? text('note.down') : text('note.up')}${formatNumber(Math.abs(y))}px`,
    ]
      .filter(Boolean)
      .join(' · ');
  notes.push(
    (parentShift ? text('note.relativeToContainer') : text('note.implementationMoved')) + direction(dx, dy),
  );
  fixes.push(text('note.moveBack') + direction(-dx, -dy));
}
export function annotate(region, layout, lang = 'zh', parentShift) {
  const text = translator(lang);
  const { kind, changed = [], colors = [] } = region;
  const map = (box, rect) => box && cmpRegionToImageRegion(box, layout, rect);
  const designRegion = map(kind ? region.design : region, layout.designRect);
  const actualRegion = map(kind ? region.actual : region, layout.actualRect);
  const size = (r) => `${formatNumber(r.width * layout.width)}×${formatNumber(r.height * layout.height)}`;
  const type =
    {
      line: text('note.textLikeRow'),
      border: text('note.outline'),
      fill: text('note.fill'),
      detail: text('note.graphic'),
    }[kind] || text('note.localDetail');
  const notes = [],
    fixes = [],
    tags = [];
  const { design: d, actual: a } = region;
  const horizontal = region.x + region.width / 2,
    vertical = region.y + region.height / 2;
  const place =
    (vertical < 1 / 3 ? text('note.top') : vertical < 2 / 3 ? text('note.middle') : text('note.bottom')) +
    (horizontal < 1 / 3 ? text('note.left') : horizontal < 2 / 3 ? text('note.center') : text('note.right'));
  let category = 'visual';
  if (!kind) {
    notes.push(
      text('note.region', {
        left: formatNumber(region.x * layout.width),
        top: formatNumber(region.y * layout.height),
        size: size(region),
        pixels: region.pixels,
      }),
    );
    fixes.push(text('note.unmatchedEdgesCheckImagery'));
  } else if (!d || !a) {
    category = 'content';
    tags.push(d ? text('note.possiblyMissing') : text('note.possiblyAdded'));
    notes.push(
      `${d ? text('note.designOnly') : text('note.implementationOnly')} · ${size(d || a)} · ${hex(colors[d ? 0 : 1])}`,
    );
    fixes.push(text('note.checkVisibilityAndPage'));
  } else {
    if (changed.includes('position')) {
      category = 'layout';
      tags.push(text('note.position'));
      addPosition(a, d, parentShift, layout, text, notes, fixes);
    }
    if (changed.includes('size')) {
      category = 'size';
      tags.push(text('note.size'));
      const dw = (a.width - d.width) * layout.width,
        dh = (a.height - d.height) * layout.height;
      const diff = [
        Math.abs(dw) > 0.01 &&
          `${dw > 0 ? text('note.wider') : text('note.narrower')}${formatNumber(Math.abs(dw))}px`,
        Math.abs(dh) > 0.01 &&
          `${dh > 0 ? text('note.taller') : text('note.shorter')}${formatNumber(Math.abs(dh))}px`,
      ].filter(Boolean);
      notes.push(text('note.visibleSize') + `${size(d)} → ${size(a)} px (${diff.join(', ')})`);
      fixes.push(text('note.match') + size(d) + ' px');
    }
    if (changed.includes('color')) {
      if (category === 'visual') category = 'color';
      tags.push(text('note.color'));
      notes.push(text('note.sampleDesignActual') + `${hex(colors[0])} → ${hex(colors[1])}`);
      fixes.push(text('note.checkDesignSample') + hex(colors[0]));
    }
  }
  return {
    designRegion,
    actualRegion,
    category,
    title: [place, type, ...tags].join(' · '),
    description: notes.join('；'),
    suggestion: fixes.join('；'),
    severity: !kind ? 'P3' : 'P2',
    confidence: kind && a && d ? 'medium' : 'low',
  };
}
