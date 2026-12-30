import { zipSync } from 'fflate';
import { getCompareLayout, getLogicalSize } from '../../core/geometry/index.js';
import { loadImageBlob, disposeAsset } from '../image/index.js';
import { buildExportFilename, buildMarkdownReport, buildIssueNumberMap, selectExportIssues } from './report.js';
import { renderReportPng } from './png.js';

export function buildJsonReport({
  taskName,
  platform,
  createdAt,
  designLogicalWidth,
  actualLogicalWidth,
  alignByWidth,
  issues,
  includePending,
}) {
  const numbers = buildIssueNumberMap(issues);
  return JSON.stringify(
    {
      taskName,
      platform,
      createdAt,
      designLogicalWidth,
      actualLogicalWidth,
      alignByWidth,
      includePending,
      issues: selectExportIssues(issues, includePending).map((issue) => ({
        ...issue,
        number: numbers.get(issue),
      })),
    },
    null,
    2,
  );
}

async function pngBytes(record, options) {
  let design, actual;
  const decode = (image) => loadImageBlob(image.blob, image.name, image.mime);
  try {
    design = await decode(record.design);
    actual = await decode(record.actual);
    const designLogical = getLogicalSize(design, options.designLogicalWidth);
    const actualLogical = getLogicalSize(actual, options.actualLogicalWidth);
    const layout = getCompareLayout(designLogical, actualLogical, options.alignByWidth);
    const png = await renderReportPng({ ...options, design, actual, designLogical, actualLogical, layout });
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    disposeAsset(design);
    disposeAsset(actual);
  }
}

export async function buildArchive(reports, format) {
  const files = {};
  let count = 0;
  for await (const { record, options } of reports) {
    const filename = buildExportFilename(
      `${String(++count).padStart(3, '0')}-${options.taskName}`,
      format,
      options.lang,
    );
    files[filename] =
      format === 'png'
        ? await pngBytes(record, options)
        : new TextEncoder().encode(format === 'json' ? buildJsonReport(options) : buildMarkdownReport(options));
  }
  if (!count) return null;
  return { count, blob: new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }) };
}
