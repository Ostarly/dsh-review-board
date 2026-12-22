/** Pure report formatting used by both the UI and Node tests. */

const LABELS = {
  zh: {
    defaultTitle: '未命名页面',
    titlePrefix: 'UI 走查报告',
    platform: '平台',
    time: '走查时间',
    summary: '问题统计',
    confirmed: '已确认',
    pending: '待确认',
    ignored: '已忽略',
    calibration: '校准信息',
    designWidth: '设计稿逻辑宽度',
    actualWidth: '实现稿逻辑宽度',
    align: '按宽度对齐',
    on: '开启',
    off: '关闭',
    issues: '问题清单',
    noIssues: '暂无已确认问题。',
    priority: '优先级',
    status: '状态',
    evidence: '证据等级',
    category: '分类',
    designRegion: '设计区域（归一化）',
    actualRegion: '实现区域（归一化）',
    description: '说明',
    suggestion: '建议',
    unverified: '未验证范围',
    unverifiedBody: '本报告来自本地图像对比与人工确认，不含 AI 语义判断；真实字号、字重、代码属性、交互状态与动效未自动验证。',
    statusConfirmed: '已确认',
    statusPending: '待确认',
    evidenceVisual: 'C · 视觉 / 像素差异候选',
    evidenceManual: 'C · 人工标注',
    platformNames: { ios: 'iOS', android: 'Android', web: 'Web', unknown: '未知' },
  },
  en: {
    defaultTitle: 'Untitled page',
    titlePrefix: 'UI Review Report',
    platform: 'Platform',
    time: 'Reviewed at',
    summary: 'Summary',
    confirmed: 'Confirmed',
    pending: 'Pending',
    ignored: 'Ignored',
    calibration: 'Calibration',
    designWidth: 'Design logical width',
    actualWidth: 'Implementation logical width',
    align: 'Align by width',
    on: 'on',
    off: 'off',
    issues: 'Issues',
    noIssues: 'No confirmed issues.',
    priority: 'Priority',
    status: 'Status',
    evidence: 'Evidence',
    category: 'Category',
    designRegion: 'Design region (normalized)',
    actualRegion: 'Actual region (normalized)',
    description: 'Description',
    suggestion: 'Suggestion',
    unverified: 'Unverified scope',
    unverifiedBody: 'This report comes from local image comparison and manual confirmation, without AI semantic judgement; actual font size/weight, code properties, interaction states and motion are not automatically verified.',
    statusConfirmed: 'Confirmed',
    statusPending: 'Pending',
    evidenceVisual: 'C · visual / pixel-diff candidate',
    evidenceManual: 'C · manual annotation',
    platformNames: { ios: 'iOS', android: 'Android', web: 'Web', unknown: 'Unknown' },
  },
};

export function getReportLabels(lang = 'zh') {
  return LABELS[lang] || LABELS.zh;
}

export function formatIssueNumber(index) {
  return String(index + 1).padStart(2, '0');
}

function formatRegion(region) {
  if (!region) return '—';
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  return `x ${pct(region.x)}, y ${pct(region.y)}, w ${pct(region.width)}, h ${pct(region.height)}`;
}

function formatDate(createdAt) {
  if (!createdAt) return '—';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function selectExportIssues(issues, includePending = false) {
  return (issues || []).filter((issue) => issue.status === 'confirmed' || (includePending && issue.status === 'pending'));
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
  const confirmed = issues.filter((i) => i.status === 'confirmed').length;
  const pending = issues.filter((i) => i.status === 'pending').length;
  const ignored = issues.filter((i) => i.status === 'ignored').length;
  const title = taskName?.trim() || L.defaultTitle;
  const lines = [];
  lines.push(`# ${L.titlePrefix} — ${title}`);
  lines.push('');
  lines.push(`- ${L.platform}: ${L.platformNames[platform] || L.platformNames.unknown}`);
  lines.push(`- ${L.time}: ${formatDate(createdAt)}`);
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
      const index = issues.indexOf(issue);
      lines.push(`### UI-${formatIssueNumber(index)} ${issue.title || '—'}`);
      lines.push('');
      lines.push(`- ${L.priority}: ${issue.severity || 'P2'}`);
      lines.push(`- ${L.status}: ${issue.status === 'confirmed' ? L.statusConfirmed : L.statusPending}`);
      lines.push(`- ${L.evidence}: ${issue.source === 'manual' ? L.evidenceManual : L.evidenceVisual}`);
      lines.push(`- ${L.category}: ${issue.category || 'visual'}`);
      lines.push(`- ${L.designRegion}: ${formatRegion(issue.designRegion)}`);
      lines.push(`- ${L.actualRegion}: ${formatRegion(issue.actualRegion)}`);
      if (issue.description) lines.push(`- ${L.description}: ${issue.description}`);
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
  const base = (taskName?.trim() || (lang === 'en' ? 'ui-review' : 'UI走查'))
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'ui-review';
  return `${base}.${extension}`;
}
