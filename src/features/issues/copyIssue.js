import { coordinates } from '../../core/review/index.js';

export async function copyIssue(issue, layout, lang, t, tr, notify) {
  const text = [
    issue.title,
    issue.description,
    issue.suggestion,
    ...['design', 'actual'].map(
      (side) => t(`upload.${side}`) + ' ' + coordinates(issue[`${side}Region`], layout?.[`${side}Rect`], lang),
    ),
  ];
  try {
    await navigator.clipboard.writeText(text.join('\n'));
    notify(tr('board.copied'));
  } catch {
    notify(tr('board.clipboardUnavailable'));
  }
}
