import { getReportLabels } from '../../i18n/index.js';
export { getReportLabels };
export function formatIssueNumber(index) {
  return String(index + 1).padStart(2, '0');
}

export function buildIssueNumberMap(issues = []) {
  const map = new Map();
  (issues || []).forEach((issue, index) => {
    if (!map.has(issue)) map.set(issue, formatIssueNumber(index));
  });
  return map;
}

export function countIssuesByStatus(issues = []) {
  const counts = { confirmed: 0, pending: 0, ignored: 0 };
  for (const issue of issues || []) {
    if (issue?.status === 'confirmed') counts.confirmed++;
    else if (issue?.status === 'pending') counts.pending++;
    else if (issue?.status === 'ignored') counts.ignored++;
  }
  return counts;
}

export function formatReportDate(value, fallback = '—') {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatRegion(region) {
  if (!region) return '—';
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  return `x ${pct(region.x)}, y ${pct(region.y)}, w ${pct(region.width)}, h ${pct(region.height)}`;
}

export function selectExportIssues(issues, includePending = false) {
  return (issues || []).filter(
    (issue) => issue.status === 'confirmed' || (includePending && issue.status === 'pending'),
  );
}

export function buildMarkdownReport({
  taskName,
  platform = 'unknown',
  createdAt,
  designLogicalWidth,
  actualLogicalWidth,
  alignByWidth = false,
  issues = [],
  includePending = false,
  lang = 'zh',
} = {}) {
  const L = getReportLabels(lang);
  const exported = selectExportIssues(issues, includePending);
  const { confirmed, pending, ignored } = countIssuesByStatus(issues);
  const issueNumbers = buildIssueNumberMap(issues);
  const title = taskName?.trim() || L.defaultTitle;
  const lines = [];
  lines.push(`# ${L.titlePrefix} — ${title}`);
  lines.push('');
  lines.push(`- ${L.platform}: ${L.platformNames[platform] || L.platformNames.unknown}`);
  lines.push(`- ${L.time}: ${formatReportDate(createdAt)}`);
  lines.push(`- ${L.summary}: ${L.confirmed} ${confirmed} · ${L.pending} ${pending} · ${L.ignored} ${ignored}`);
  lines.push(`- ${L.designWidth}: ${designLogicalWidth ?? '—'}`);
  lines.push(`- ${L.actualWidth}: ${actualLogicalWidth ?? '—'}`);
  lines.push(`- ${L.align}: ${alignByWidth ? L.on : L.off}`);
  lines.push('');
  lines.push(`## ${L.issues}`);
  lines.push('');
  if (exported.length === 0) {
    lines.push(L.noIssues);
    lines.push('');
  } else {
    exported.forEach((issue) => {
      lines.push(`### UI-${issueNumbers.get(issue)} ${issue.title || '—'}`);
      lines.push('');
      lines.push(`- ${L.priority}: ${issue.severity || 'P2'}`);
      lines.push(`- ${L.status}: ${issue.status === 'confirmed' ? L.statusConfirmed : L.statusPending}`);
      lines.push(
        `- ${L.evidence}: ${issue.source === 'ai' ? `C · AI (${issue.model})` : issue.source === 'manual' ? L.evidenceManual : L.evidenceVisual}`,
      );
      lines.push(`- ${L.category}: ${issue.category || 'visual'}`);
      lines.push(`- ${L.designRegion}: ${formatRegion(issue.designRegion)}`);
      lines.push(`- ${L.actualRegion}: ${formatRegion(issue.actualRegion)}`);
      if (issue.bounds) lines.push(`- ${L.logical} ${issue.bounds.design} → ${issue.bounds.actual}`);
      if (issue.description) lines.push(`- ${L.description}: ${issue.description}`);
      if (issue.details?.length > 1)
        for (const [index, detail] of issue.details.entries()) {
          lines.push(`  - ${issueNumbers.get(issue)}.${index + 1} ${detail.role}`);
          if (detail.bounds) lines.push(`    - ${detail.bounds.design} → ${detail.bounds.actual}`);
          else
            lines.push(
              `    - ${L.designRegion} ${formatRegion(detail.designRegion)} · ${L.actualRegion} ${formatRegion(detail.actualRegion)}`,
            );
        }
      if (issue.suggestion) lines.push(`- ${L.suggestion}: ${issue.suggestion}`);
      lines.push('');
    });
  }
  lines.push(`## ${L.unverified}`);
  lines.push('');
  lines.push(L.unverifiedBody);
  lines.push('');
  return lines.join('\n');
}

export function buildExportFilename(taskName, extension, lang = 'zh') {
  const base =
    (taskName?.trim() || getReportLabels(lang).filename)
      .split('')
      .map((char) => (char.charCodeAt(0) < 32 ? '_' : char))
      .join('')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'ui-review';
  return `${base}.${extension}`;
}
