import { useState } from 'react';
import { SEVERITIES, CATEGORIES } from './options.js';

export function Filters({ tr, selection, task, t }) {
  const { filters, setFilters, unfocus, level, counts } = selection;
  const { issues } = task;
  const [advanced, setAdvanced] = useState(false);
  return (
    <>
      {' '}
      <div className="pver-issues-counts">
        <div className="pver-levels">
          {Object.entries({
            all: tr('board.all'),
            ...(issues.some((i) => i.source === 'ai') ? { ai: tr('review.aiOnly') } : {}),
            high: tr('board.high'),
            medium: tr('board.medium'),
            low: tr('board.low'),
          }).map(([key, label]) => (
            <button
              key={key}
              data-level={key}
              aria-pressed={(filters.level || 'all') === key}
              onClick={() => {
                setFilters(key === 'all' ? {} : { ...filters, severity: '', level: key });
                unfocus();
              }}
            >
              {label}{' '}
              <b>
                {key === 'all'
                  ? issues.length
                  : issues.filter((i) => (key === 'ai' ? i.source === 'ai' : level(i) === key)).length}
              </b>
            </button>
          ))}
        </div>
        {t('issues.counts', { pending: counts.pending, confirmed: counts.confirmed, ignored: counts.ignored })}
      </div>
      <div className="pver-type-bar">
        <div className="pver-types">
          {['', 'color', 'size', 'layout', 'typography', 'icon', 'border', 'content', 'manual'].map((key) => (
            <button
              key={key}
              data-type={key}
              aria-pressed={(filters.category || '') === key}
              onClick={() => {
                setFilters({ ...filters, category: key });
                unfocus();
              }}
            >
              {key === 'layout'
                ? tr('review.position')
                : key === 'typography'
                  ? tr('review.text')
                  : key
                    ? t(`category.${key}`)
                    : tr('review.allTypes')}
            </button>
          ))}
        </div>
        <button
          className="pver-btn pver-btn-sm"
          data-action="filters"
          aria-expanded={advanced}
          onClick={() => setAdvanced(!advanced)}
        >
          {tr('review.filters')}
          {filters.severity || filters.status || filters.category ? ' •' : ''}
        </button>
      </div>
      {advanced && (
        <div className="pver-filters">
          {Object.entries({
            severity: [tr('board.priority'), ...SEVERITIES],
            category: [tr('board.type'), ...CATEGORIES],
            status: [tr('board.status'), 'pending', 'confirmed', 'ignored'],
          }).map(([key, [label, ...values]]) => (
            <select
              key={key}
              aria-label={label}
              data-filter={key}
              value={filters[key] || ''}
              onChange={(e) => {
                setFilters({ ...filters, level: key === 'severity' ? '' : filters.level, [key]: e.target.value });
                unfocus();
              }}
            >
              <option value="">{label}</option>
              {values.map((value) => (
                <option key={value} value={value}>
                  {key === 'category'
                    ? t(`category.${value}`)
                    : key === 'severity'
                      ? `${value} (${issues.filter((i) => i.severity === value).length})`
                      : {
                          pending: tr('board.pending'),
                          confirmed: tr('board.confirmed'),
                          ignored: tr('board.ignored'),
                        }[value]}
                </option>
              ))}
            </select>
          ))}
        </div>
      )}
    </>
  );
}
