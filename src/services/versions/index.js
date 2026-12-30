import { loadVersionStatus, loadTaskState, saveSnapshots, saveTask } from '../storage/index.js';
import { loadImageBlob, disposeAsset, loadImageFile, downloadBlob } from '../image/index.js';
import { createDiffRunner, analyze } from '../analysis/index.js';
import { getCompareLayout, getLogicalSize, suggestLogicalWidth } from '../../core/geometry/index.js';
import { mergeResults } from '../../core/review/index.js';
import { buildArchive, buildMarkdownReport, buildExportFilename } from '../export/index.js';
const indexKey = (sessionId) => JSON.stringify(['ui-review-board', sessionId]);
export const versionKey = (sessionId, id) =>
  id === 'first' ? sessionId : JSON.stringify(['ui-review-version', sessionId, id]);
export async function loadBoard(sessionId) {
  return (await loadTaskState(indexKey(sessionId))).task?.board;
}
export async function saveBoard(sessionId, board, entries) {
  await saveSnapshots([...entries, { sessionId: indexKey(sessionId), task: { board } }]);
}
export async function loadVersions(sessionId, page, active) {
  return Promise.all(
    page.versions
      .filter((v) => v.id !== active)
      .map(async (v) => [v.id, await loadTaskState(versionKey(sessionId, v.id))]),
  );
}
const decode = (image) => loadImageBlob(image.blob, image.name, image.mime);

export async function checkVersions(sessionId, selected, lang, isActive, onProgress) {
  const runner = createDiffRunner();
  let completed = 0;
  try {
    for (const v of selected) {
      if (!isActive()) return;
      const record = await loadTaskState(versionKey(sessionId, v.id));
      if (!record.design || !record.actual) continue;
      const { task } = record;
      let d, a;
      try {
        d = await decode(record.design);
        a = await decode(record.actual);
        const layout = getCompareLayout(
          getLogicalSize(d, task.designLogicalWidth),
          getLogicalSize(a, task.actualLogicalWidth),
          task.alignByWidth,
        );
        const { fresh } = await analyze(runner, d, a, layout, task.ignoreTop, task.ignoreBottom, lang);
        task.issues = mergeResults(task.issues, fresh, task.dismissed);
        task.checked = true;
        await saveTask(versionKey(sessionId, v.id), task);
        completed++;
        onProgress?.(completed);
      } finally {
        disposeAsset(d);
        disposeAsset(a);
      }
    }

    return completed;
  } finally {
    runner.dispose();
  }
}
export async function importVersions(sessionId, list, files, { task, design, actual: prior }, isActive) {
  const entries = [],
    added = [];
  for (const file of files) {
    if (!isActive()) return;
    const replaceEmpty = !prior && list.length === 1 && !added.length;
    const id = replaceEmpty ? list[0].id : crypto.randomUUID();
    const actual = await loadImageFile(file);
    try {
      const version = {
        ...task,
        issues: [],
        dismissed: [],
        checked: false,
        createdAt: Date.now(),
        view: 'workspace',
        actualLogicalWidth:
          prior?.width === actual.width ? task.actualLogicalWidth : suggestLogicalWidth(actual.width),
      };
      entries.push({
        sessionId: versionKey(sessionId, id),
        task: version,
        design,
        actual: {
          blob: actual.blob,
          name: actual.name,
          mime: actual.mime,
          width: actual.width,
          height: actual.height,
        },
      });
      if (!replaceEmpty) list.push({ id, name: file.name.replace(/\.[^.]+$/, '') || `V${list.length + 1}` });
      added.push(id);
    } finally {
      disposeAsset(actual);
    }
  }

  return { entries, added };
}

function reviewed(task) {
  return task?.checked ?? !!task?.issues?.length;
}
export function pageStatus(versions, records) {
  if (versions.some((v) => reviewed(records[v.id]?.task))) return 'reviewed';
  return versions.some((v) => records[v.id]?.design && records[v.id]?.actual) ? 'pending' : 'missing';
}
export async function loadPageStatus(sessionId, board, activePage) {
  const statuses = {};
  for (const project of board.projects)
    for (const page of project.pages) {
      if (page.id === activePage) continue;
      const records = {};
      for (const v of page.versions) {
        records[v.id] = await loadVersionStatus(versionKey(sessionId, v.id));
        if (reviewed(records[v.id].task)) break;
      }
      statuses[page.id] = pageStatus(page.versions, records);
    }
  return statuses;
}

async function* reviewedPages(sessionId, board, pages, lang, includePending, isActive) {
  for (const p of board.projects)
    for (const pg of p.pages) {
      if (!pages.includes(pg.id)) continue;
      for (const v of pg.versions) {
        if (!isActive()) return;
        const record = await loadTaskState(versionKey(sessionId, v.id));
        if (!reviewed(record.task)) continue;
        const options = { ...record.task, lang, includePending, taskName: [p.name, pg.name, v.name].join(' / ') };
        yield { record, options };
      }
    }
}
export async function exportPagesForBoard({
  sessionId,
  board,
  pages,
  lang,
  includePending,
  projectName,
  format,
  isActive,
}) {
  const reports = reviewedPages(sessionId, board, pages, lang, includePending, isActive);
  if (format) {
    const archive = await buildArchive(reports, format);
    if (!archive || !isActive()) return 0;
    downloadBlob(archive.blob, buildExportFilename(`${projectName}-${format}`, 'zip', lang));
    return archive.count;
  }
  const docs = [];
  for await (const { options } of reports) docs.push(buildMarkdownReport(options));
  if (docs.length && isActive())
    downloadBlob(
      new Blob([docs.join('\n\n---\n\n')], { type: 'text/markdown;charset=utf-8' }),
      buildExportFilename(projectName, 'md', lang),
    );
  return docs.length;
}
