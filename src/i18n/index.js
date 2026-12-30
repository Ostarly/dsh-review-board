import { review } from './review.js';
import * as ui from './ui.js';
import { board } from './board.js';
import { vision } from './vision.js';
import { note } from './note.js';
export { getReportLabels, LABELS as reportLabels } from './report.js';
export const zh = { ...ui.zh, ...board.zh, ...vision.zh, ...note.zh, ...review.zh };
export const en = { ...ui.en, ...board.en, ...vision.en, ...note.en, ...review.en };
export function translator(lang) {
  const dictionary = lang === 'zh' ? zh : en;
  return (key, params = {}) => (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params[name]));
}
