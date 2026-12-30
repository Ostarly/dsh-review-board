import { translator } from '../../i18n/index.js';
import { correction } from './corrections.js';
const categories = {
  position: 'layout',
  alignment: 'layout',
  overlap: 'layout',
  size: 'size',
  color: 'color',
  icon: 'icon',
  border: 'border',
  typography: 'typography',
  clipping: 'typography',
  appearance: 'visual',
  page: 'visual',
};

export function semanticIssues(rows, local, lang, model, layout) {
  const text = translator(lang);
  const fixes = new Map();
  const results = [];
  for (const { ref, box, kind, role, target } of rows) {
    const related = local[ref - 1];
    const measured = correction(related, kind, layout, text);
    const name = text('vision.role.' + role);
    const region = box && { x: box[0], y: box[1], width: box[2], height: box[3] };
    const key = `${ref}-${role}`;
    const previous = measured && fixes.get(key);
    if (previous) {
      previous.title += ' · ' + text('vision.kind.' + kind);
      previous.suggestion += text('vision.join') + measured;
      previous.tags.push(categories[kind]);
      previous.count++;
      continue;
    }
    const issue = {
      id: `ai-${JSON.stringify([kind, role, related?.id, box])}`,
      source: 'ai',
      model,
      relatedId: related?.id,
      title: `AI · ${name} · ${text('vision.kind.' + kind)}`,
      severity: 'P2',
      status: 'pending',
      confidence: 'low',
      evidenceLevel: 'C',
      measured: !!measured,
      category: categories[kind] || 'content',
      description: measured ? related.details[0].description : text('vision.reason.' + kind, { name }),
      suggestion: measured || text('vision.fix.' + (target || kind), { name }),
      designRegion: kind === 'page' ? null : related ? related.designRegion : kind === 'missing' ? region : null,
      actualRegion: kind === 'page' ? null : related ? related.actualRegion : kind === 'missing' ? null : region,
    };
    if (measured) {
      fixes.set(key, issue);
      issue.tags = [issue.category];
      issue.count = 1;
      issue.id = `ai-${JSON.stringify(['measurement', role, related.id])}`;
    }
    results.push(issue);
  }
  return results;
}
