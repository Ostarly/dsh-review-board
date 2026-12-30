import { translator } from '../../i18n/index.js';
export function semanticIssues(rows, local, lang, model) {
  const text = translator(lang);
  return rows.map(({ ref, box, kind, role }) => {
    const related = local[ref - 1];
    const region = box && { x: box[0], y: box[1], width: box[2], height: box[3] };
    return {
      id: `ai-${JSON.stringify([kind, role, related?.id, box])}`,
      source: 'ai',
      model,
      relatedId: related?.id,
      title: `AI · ${text('vision.role.' + role)} · ${text('vision.kind.' + kind)}`,
      severity: 'P2',
      status: 'pending',
      confidence: 'low',
      evidenceLevel: 'C',
      category: kind === 'icon' ? 'icon' : kind === 'overlap' ? 'layout' : 'content',
      description: related ? text('vision.linked', { title: related.title }) : text('vision.approximate'),
      suggestion: text('vision.suggestion'),
      designRegion: related ? related.designRegion : kind === 'missing' ? region : null,
      actualRegion: related ? related.actualRegion : kind === 'missing' ? null : region,
    };
  });
}
