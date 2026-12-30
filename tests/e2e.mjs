import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifactDir = process.env.E2E_ARTIFACT_DIR || '/tmp/dsh-ui-review-e2e';
fs.mkdirSync(artifactDir, { recursive: true });

// ---------- Minimal PNG encoder + fixtures ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([length, typeBuf, data, crc]);
}

function encodePng(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    pixels.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function makeImage(width, height, bg) {
  const data = Buffer.alloc(width * height * 4);
  const image = {
    width,
    height,
    data,
    rect(x, y, w, h, color) {
      for (let yy = Math.max(0, y); yy < Math.min(height, y + h); yy++) {
        for (let xx = Math.max(0, x); xx < Math.min(width, x + w); xx++) {
          const i = (yy * width + xx) * 4;
          data[i] = color[0];
          data[i + 1] = color[1];
          data[i + 2] = color[2];
          data[i + 3] = 255;
        }
      }
    },
  };
  image.rect(0, 0, width, height, bg);
  return image;
}

function buildFixtures() {
  const width = 375;
  const height = 667;
  const bg = [242, 243, 247];
  const design = makeImage(width, height, bg);
  const actual = makeImage(width, height, bg);
  for (const img of [design, actual]) {
    img.rect(0, 0, width, 88, [255, 255, 255]);
    img.rect(20, 40, 120, 16, [32, 36, 43]);
    img.rect(335, 34, 20, 20, [91, 98, 112]);
    img.rect(20, 110, 335, 150, [221, 225, 232]);
    img.rect(21, 111, 333, 148, [255, 255, 255]);
    img.rect(36, 126, 44, 44, [124, 156, 245]);
    img.rect(92, 130, 120, 12, [45, 51, 61]);
    img.rect(92, 150, 80, 10, [138, 145, 158]);
    img.rect(36, 186, 303, 1, [228, 231, 238]);
    img.rect(36, 200, 200, 10, [201, 207, 217]);
    img.rect(20, 320, 335, 8, [217, 222, 231]);
    img.rect(20, 338, 280, 8, [217, 222, 231]);
    img.rect(130, 648, 115, 4, [32, 36, 43]);
  }
  // Design-specific
  design.rect(20, 290, 140, 16, [32, 36, 43]);
  design.rect(20, 560, 335, 48, [255, 77, 103]);
  design.rect(130, 577, 115, 14, [255, 255, 255]);
  design.rect(36, 122, 36, 36, [124, 156, 245]);

  // Actual differences: section title shifted 8px, extra badge, shorter button with moved label.
  actual.rect(20, 298, 140, 16, [32, 36, 43]);
  actual.rect(300, 122, 28, 28, [245, 158, 11]);
  actual.rect(20, 560, 335, 40, [255, 77, 103]);
  actual.rect(130, 573, 115, 14, [255, 255, 255]);

  // Re-draw shared bottom part that overlapped the shorter button in the actual image.
  actual.rect(20, 600, 335, 8, bg);

  const designBuffer = encodePng(width, height, design.data);
  const actualBuffer = encodePng(width, height, actual.data);
  fs.writeFileSync(path.join(artifactDir, 'design.png'), designBuffer);
  fs.writeFileSync(path.join(artifactDir, 'actual.png'), actualBuffer);
  return { designBuffer, actualBuffer };
}

// ---------- Test runtime & HTTP server ----------

const runtimeBuild = await build({
  entryPoints: [path.join(root, 'tests/runtime-entry.js')],
  bundle: true,
  format: 'iife',
  globalName: '__TEST_RUNTIME__',
  platform: 'browser',
  write: false,
  minify: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const runtimeJs = runtimeBuild.outputFiles[0].text;
const clientJs = fs.readFileSync(path.join(root, 'lib/client.js'), 'utf8');
const harnessJs = fs.readFileSync(path.join(root, 'tests/harness.js'), 'utf8');

const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>UI Review E2E</title>
<style>
  html, body { margin: 0; height: 100%; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; }
  #shell { display: flex; height: 100vh; }
  #left { flex: 1; background: #f3f4f6; }
  #sidebar { width: 460px; border-left: 1px solid #ddd; display: flex; flex-direction: column; min-height: 0; background: #fff; }
  #header-root { height: 40px; border-bottom: 1px solid #ddd; display: flex; align-items: center; padding: 0 8px; }
  #root { flex: 1; min-height: 0; overflow: hidden; }
</style></head>
<body>
  <div id="shell"><div id="left"></div><div id="sidebar"><div id="header-root"></div><div id="root"></div></div></div>
  <script src="/runtime.js"></script>
  <script>
    window.__MODULE_LOADER_ENTRIES__ = [];
    window.__ModuleLoader__ = { load(entry) { window.__MODULE_LOADER_ENTRIES__.push(entry); } };
  </script>
  <script src="/client.js"></script>
  <script src="/harness.js"></script>
</body></html>`;

const server = http.createServer((req, res) => {
  const url = req.url?.split('?')[0];
  const send = (type, body) => {
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  };
  if (url === '/') return send('text/html; charset=utf-8', html);
  if (url === '/runtime.js') return send('text/javascript; charset=utf-8', runtimeJs);
  if (url === '/client.js') return send('text/javascript; charset=utf-8', clientJs);
  if (url === '/harness.js') return send('text/javascript; charset=utf-8', harnessJs);
  res.writeHead(404);
  res.end('not found');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

// ---------- Playwright ----------

let playwright;
try {
  playwright = await import('/opt/homebrew/lib/node_modules/playwright/index.mjs');
} catch {
  playwright = await import('playwright');
}
const browser = await playwright.chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const pageErrors = [];
const dialogs = [];
let dialogResolvers = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));
page.on('console', (message) => {
  if (message.type() === 'error') pageErrors.push(message.text());
});
page.on('dialog', async (dialog) => {
  dialogs.push(dialog.message());
  const resolvers = dialogResolvers;
  dialogResolvers = [];
  for (const resolve of resolvers) resolve(dialog.message());
  await dialog.accept();
});

function waitForNextDialog() {
  return new Promise((resolve) => { dialogResolvers.push(resolve); });
}

async function waitForReady() {
  await page.waitForFunction(() => window.__HARNESS_READY__ === true, null, { timeout: 15000 });
  await page.waitForSelector('[data-testid="pver-root"]', { timeout: 10000 });
}

async function waitForDiffDone() {
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-testid="pver-diff-msg"]');
    return node && /已识别|未发现|没有剩余候选|失败/.test(node.textContent || '');
  }, null, { timeout: 20000 });
}

async function screenshot(name) {
  await page.screenshot({ path: path.join(artifactDir, name) });
}

async function clickDownload(selector, filename) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10000 }),
    page.click(selector),
  ]);
  const target = path.join(artifactDir, filename);
  await download.saveAs(target);
  return target;
}

try {
  const { designBuffer, actualBuffer } = buildFixtures();
  await page.goto(baseUrl, { waitUntil: 'load' });
  await waitForReady();

  // Module contract: factory returns inject/apply; tab + guide + slots registered.
  const contract = await page.evaluate(() => {
    const mock = window.__MOCK__;
    return {
      inject: window.__PLUGIN__.inject,
      hasApply: typeof window.__PLUGIN__.apply === 'function',
      tabs: mock.tabDefs.map((def) => ({
        id: def.id, kind: def.kind, multiple: def.multiple, keepMounted: def.keepMounted,
        priority: def.priority, title: def.title(), guide: def.guide.map((g) => ({ id: g.id, title: g.title(), description: g.description() })),
      })),
      slots: mock.slotRegs.map((item) => item.options.name),
      stylePresent: Boolean(document.querySelector('style[data-presence-ui-review]')),
    };
  });
  assert.equal(contract.hasApply, true);
  assert.deepEqual(contract.inject, ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs']);
  assert.equal(contract.tabs.length, 1);
  assert.equal(contract.tabs[0].kind, 'ui-review');
  assert.equal(contract.tabs[0].keepMounted, true);
  assert.equal(contract.tabs[0].multiple, false);
  assert.equal(contract.tabs[0].priority, 'extension');
  assert.equal(contract.tabs[0].title, 'UI 走查');
  assert.equal(contract.tabs[0].guide[0].title, 'UI 走查');
  assert.ok(contract.slots.includes('sidebar.right.pane.tab'));
  assert.ok(contract.slots.includes('conversation.session.header.actions'));
  assert.equal(contract.stylePresent, true);

  // Header button opens the tab through ctx.sidebarRight.openTab.
  await page.click('[data-testid="pver-header-button"]');
  assert.deepEqual(await page.evaluate(() => window.__OPENED_TABS__), ['ui-review']);

  // Upload design via file input, paste actual via synthetic paste event.
  await page.setInputFiles('[data-testid="pver-input-design"]', path.join(artifactDir, 'design.png'));
  await page.waitForSelector('[data-testid="pver-card-design"] img.pver-card-preview');
  assert.equal(await page.locator('[data-slot="design"].pver-card').getAttribute('data-active'), 'false');
  assert.equal(await page.locator('[data-slot="actual"].pver-card').getAttribute('data-active'), 'true');

  const actualB64 = actualBuffer.toString('base64');
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const file = new File([bytes], 'actual-pasted.png', { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const root = document.querySelector('[data-testid="pver-root"]');
    root.focus();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: dt });
    root.dispatchEvent(event);
  }, actualB64);
  await page.waitForSelector('[data-testid="pver-card-actual"] img.pver-card-preview');
  assert.match(await page.locator('[data-testid="pver-card-actual"]').textContent(), /375 × 667 px/);
  assert.equal(await page.locator('[data-action="enter"]').isDisabled(), false);
  await screenshot('01-setup.png');

  // Enter workspace; fit + auto diff should run.
  await page.click('[data-action="enter"]');
  await page.waitForSelector('[data-testid="pver-canvas"]');
  await waitForDiffDone();
  const diffText = await page.locator('[data-testid="pver-diff-msg"]').textContent();
  assert.match(diffText, /已识别 \d+ 组候选差异/);
  const detectedCount = Number(diffText.match(/已识别 (\d+) 组/)[1]);
  assert.ok(detectedCount >= 2, `expected at least 2 diff candidates, got ${detectedCount}: ${diffText}`);
  await page.waitForTimeout(300);
  // Narrow layout defaults to overlay and exposes a collapsible issues drawer.
  assert.equal(await page.locator('[data-testid="pver-root"]').getAttribute('data-mode'), 'overlay');
  await screenshot('02-narrow-default.png');
  assert.ok(await page.locator('[data-testid="pver-issue-list"]').isVisible());
  await page.click('[data-action="toggle-issues"]');
  assert.equal(await page.locator('[data-testid="pver-issues"]').getAttribute('data-collapsed'), 'true');
  assert.equal(await page.locator('[data-testid="pver-issue-list"]').count(), 0);
  await page.click('[data-action="toggle-issues"]');
  await page.waitForSelector('[data-testid="pver-issue-list"]');
  await page.click('[data-mode="side"]');
  await page.waitForTimeout(200);
  await screenshot('02-side.png');

  // Compare modes
  for (const item of [
    ['overlay', '03-overlay.png'],
    ['swipe', '04-swipe.png'],
    ['heat', '05-heat.png'],
    ['side', null],
  ]) {
    await page.click(`[data-mode="${item[0]}"]`);
    assert.equal(await page.locator('[data-testid="pver-root"]').getAttribute('data-mode'), item[0]);
    await page.waitForTimeout(250);
    if (item[1]) await screenshot(item[1]);
  }

  // Single-canvas tool target toggle: pick color on the design side in overlay mode.
  await page.click('[data-mode="overlay"]');
  await page.click('[data-action="fit"]');
  await page.click('[data-tool="pick"]');
  await page.click('[data-target="design"]');
  const overlayBox = await page.locator('[data-testid="pver-canvas"]').boundingBox();
  await page.mouse.click(overlayBox.x + overlayBox.width / 2, overlayBox.y + overlayBox.height / 2);
  await page.waitForFunction(() => (document.querySelector('[data-testid="pver-pick-readout"]')?.textContent || '').includes('对象：设计稿'));
  await page.click('[data-tool="pan"]');

  // Fullscreen toggle
  await page.click('[data-action="fullscreen"]');
  assert.equal(await page.evaluate(() => window.__FULLSCREEN_CALLS__), 1);
  await page.click('[data-action="fullscreen"]');
  assert.equal(await page.evaluate(() => window.__MOCK__.sidebarRight.isFullscreen()), false);

  // Flashing compare toggles and stops outside overlay/swipe.
  await page.click('[data-mode="overlay"]');
  await page.click('[data-action="flash"]');
  await page.waitForTimeout(500);
  const flashSide = await page.locator('[data-testid="pver-flash-side"]').textContent();
  assert.ok(['设计稿', '实现稿'].includes(flashSide));
  await page.click('[data-action="flash"]');
  await page.click('[data-mode="side"]');

  // Issue confirmation flow
  const issueRows = page.locator('.pver-issue');
  const initialIssueCount = await issueRows.count();
  assert.equal(initialIssueCount, detectedCount);

  await issueRows.nth(0).click();
  await page.waitForSelector('[data-testid="pver-issue-detail"]');
  await page.fill('[data-field="issueTitle"]', '按钮高度不足');
  await page.selectOption('[data-field="issueSeverity"]', 'P1');
  await page.selectOption('[data-field="issueCategory"]', 'size');
  await page.fill('[data-field="issueSuggestion"]', '核查按钮容器高度');
  await page.click('[data-action="confirm"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="pver-issues"]').textContent.includes('已确认 1'));

  const ignoredTitle = (await issueRows.nth(1).locator('.pver-issue-title').textContent()) || '';
  await issueRows.nth(1).click();
  await page.click('[data-action="ignore"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="pver-issues"]').textContent.includes('已忽略 1'));

  let pendingTitle = '';
  if (initialIssueCount > 2) {
    pendingTitle = (await issueRows.nth(2).locator('.pver-issue-title').textContent()) || '';
  }

  // Locate an issue in narrow overlay mode, then widen the panel like fullscreen:
  // zoom and the focused logical point must stay centered in the new viewport.
  await page.click('[data-mode="overlay"]');
  await page.waitForTimeout(100);
  await issueRows.nth(0).click();
  await page.waitForTimeout(200);
  const centerAlpha = () => page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="pver-canvas"]');
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
    return data[3];
  });
  assert.ok((await centerAlpha()) > 0, 'located issue should be visible at viewport center');
  await page.evaluate(() => { document.getElementById('sidebar').style.width = '1100px'; });
  await page.waitForFunction(() => document.querySelector('[data-testid="pver-canvas"]').getBoundingClientRect().width > 700);
  await page.waitForTimeout(200);
  assert.ok((await centerAlpha()) > 0, 'located issue should remain centered after viewport resize');
  await page.evaluate(() => { document.getElementById('sidebar').style.width = '460px'; });
  await page.waitForFunction(() => document.querySelector('[data-testid="pver-canvas"]').getBoundingClientRect().width < 600);
  await page.waitForTimeout(200);
  assert.ok((await centerAlpha()) > 0, 'located issue should remain centered after returning to narrow');
  await page.click('[data-mode="side"]');

  // Fit view before interactive tools.
  await page.click('[data-action="fit"]');
  await page.waitForTimeout(150);
  const canvasBox = await page.locator('[data-testid="pver-canvas"]').boundingBox();
  assert.ok(canvasBox && canvasBox.width > 200 && canvasBox.height > 200);
  const paneW = (canvasBox.width - 16) / 2;
  const actualCenterX = canvasBox.x + paneW + 16 + paneW / 2;
  const actualCenterY = canvasBox.y + canvasBox.height / 2;

  // Manual mark region on the actual pane.
  await page.click('[data-tool="mark"]');
  await page.mouse.move(actualCenterX - 25, actualCenterY - 25);
  await page.mouse.down();
  await page.mouse.move(actualCenterX + 5, actualCenterY - 5, { steps: 4 });
  await page.mouse.move(actualCenterX + 25, actualCenterY + 25, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction((expected) => document.querySelectorAll('.pver-issue').length === expected, initialIssueCount + 1);
  assert.equal(await page.inputValue('[data-field="issueTitle"]'), '手动标注问题');
  await page.fill('[data-field="issueTitle"]', '手动标注项');
  await page.fill('[data-field="issueSuggestion"]', '请研发确认边距');
  await page.click('[data-action="confirm"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="pver-issues"]').textContent.includes('已确认 2'));

  // Ruler tool
  await page.click('[data-tool="ruler"]');
  await page.mouse.click(actualCenterX - 20, actualCenterY - 10);
  await page.mouse.move(actualCenterX + 10, actualCenterY + 5);
  await page.mouse.click(actualCenterX + 25, actualCenterY + 15);
  await page.waitForSelector('[data-testid="pver-ruler-readout"]');
  const rulerText = await page.locator('[data-testid="pver-ruler-readout"]').textContent();
  assert.match(rulerText, /距离 .* 逻辑单位/);

  // Color picker
  await page.click('[data-tool="pick"]');
  await page.mouse.click(actualCenterX, actualCenterY);
  await page.waitForSelector('[data-testid="pver-pick-readout"]');
  const pickText = await page.locator('[data-testid="pver-pick-readout"]').textContent();
  assert.match(pickText, /#[0-9A-F]{6}/);
  await screenshot('06-tools.png');

  // Switch back to pan for tidy screenshot.
  await page.click('[data-tool="pan"]');
  await page.fill('[data-field="taskName"]', '邀请好友页');

  // Export Markdown (confirmed only by default)
  const mdPath = await clickDownload('[data-action="export-md"]', 'report.md');
  const markdown = fs.readFileSync(mdPath, 'utf8');
  assert.match(markdown, /^# UI 走查报告 — 邀请好友页/);
  assert.match(markdown, /按钮高度不足/);
  assert.match(markdown, /手动标注项/);
  assert.match(markdown, /- 优先级: P1/);
  assert.match(markdown, /请研发确认边距/);
  assert.ok(!markdown.includes(ignoredTitle), 'ignored issue leaked into report');
  if (pendingTitle) assert.ok(!markdown.includes(pendingTitle), 'pending issue leaked into default report');

  // Include pending
  if (pendingTitle) {
    await page.check('[data-field="includePending"]');
    const mdPendingPath = await clickDownload('[data-action="export-md"]', 'report-with-pending.md');
    assert.ok(fs.readFileSync(mdPendingPath, 'utf8').includes(pendingTitle));
    await page.uncheck('[data-field="includePending"]');
  }

  // English report
  await page.evaluate(() => { window.__TEST_LANG__ = 'en'; });
  const mdEnPath = await clickDownload('[data-action="export-md"]', 'report-en.md');
  assert.match(fs.readFileSync(mdEnPath, 'utf8'), /^# UI Review Report — 邀请好友页/);
  await page.evaluate(() => { window.__TEST_LANG__ = 'zh'; });

  // Export PNG
  const pngPath = await clickDownload('[data-action="export-png"]', 'report.png');
  const png = fs.readFileSync(pngPath);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(png.length > 20000, 'PNG report looks unexpectedly small');

  // Wide layout screenshot (sidebar widened to full desktop size)
  await page.evaluate(() => { document.getElementById('sidebar').style.width = '1100px'; });
  await page.waitForTimeout(350);
  await page.click('[data-action="fit"]');
  await page.waitForTimeout(200);
  await screenshot('07-wide.png');
  await page.evaluate(() => { document.getElementById('sidebar').style.width = '460px'; });
  await page.waitForTimeout(300);

  // Persistence: wait for debounce, reload and verify restore.
  await page.waitForTimeout(1000);
  await page.reload({ waitUntil: 'load' });
  await waitForReady();
  await page.waitForSelector('[data-testid="pver-root"][data-view="workspace"]', { timeout: 15000 });
  await waitForDiffDone();
  await page.waitForFunction(() => {
    const text = document.querySelector('[data-testid="pver-issues"]')?.textContent || '';
    return text.includes('已确认 2') && text.includes('已忽略 1');
  }, null, { timeout: 15000 });
  assert.equal(await page.inputValue('[data-field="taskName"]'), '邀请好友页');
  assert.ok((await page.locator('.pver-issue').count()) >= 3);
  await screenshot('08-restored.png');

  // Replacing an image warns about invalidated calibration/issues and clears all results.
  await page.click('[data-action="back"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="setup"]');
  const replaceDialog = waitForNextDialog();
  await page.setInputFiles('[data-testid="pver-input-actual"]', path.join(artifactDir, 'actual.png'));
  const replaceMessage = await replaceDialog;
  assert.match(replaceMessage, /校准.*失效/);
  await page.waitForSelector('[data-testid="pver-card-actual"] img.pver-card-preview');
  await page.waitForTimeout(150);
  await page.click('[data-action="enter"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="workspace"]');
  await waitForDiffDone();
  await page.waitForFunction(() => {
    const text = document.querySelector('[data-testid="pver-issues"]')?.textContent || '';
    return text.includes('已确认 0') && text.includes('已忽略 0');
  }, null, { timeout: 10000 });
  const resetText = await page.locator('[data-testid="pver-issues"]').textContent();
  assert.ok(!resetText.includes('手动标注项'), 'old manual issue survived image replacement');

  // Removing an image also warns and clears results.
  await page.click('[data-action="back"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="setup"]');
  const removeDialog = waitForNextDialog();
  await page.click('[data-action="remove"][data-slot="design"]');
  const removeMessage = await removeDialog;
  assert.match(removeMessage, /校准.*失效/);
  assert.equal(await page.locator('[data-testid="pver-card-design"] img.pver-card-preview').count(), 0);
  assert.equal(await page.locator('[data-testid="pver-card-actual"] img.pver-card-preview').count(), 1);

  // Clear + confirm dialog; then reload to ensure cleared state persisted.
  await page.click('[data-action="clear"]');
  await page.waitForSelector('[data-testid="pver-root"][data-view="setup"]');
  assert.equal(await page.locator('img.pver-card-preview').count(), 0);
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'load' });
  await waitForReady();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('[data-testid="pver-root"]').getAttribute('data-view'), 'setup');
  assert.equal(await page.locator('img.pver-card-preview').count(), 0);

  // Rasterized text, nested fills, repeated rows and a one-pixel border. No hand-authored annotations.
  await page.evaluate(()=>{document.getElementById('sidebar').style.width='1250px';});
  for (const slot of ['design','actual']) {
    const data = await page.evaluate(actual=>{
      const canvas=document.createElement('canvas');
      canvas.width=375; canvas.height=720;
      const c=canvas.getContext('2d');
      c.fillStyle='#0c0e17'; c.fillRect(0,0,375,720);
      c.font='bold 24px Arial'; c.fillStyle='#ffffff';
      c.fillText('Choose your plan',25,actual?70:80);
      for(let i=0;i<3;i++) {
        const y=130+i*120;
        c.fillStyle=i===1&&actual?'#df5778':'#5d61cb'; c.fillRect(23,y,329,104);
        c.fillStyle='#161821'; c.fillRect(24,y+1,327,102);
        c.font='bold 16px Arial'; c.fillStyle='#ffffff'; c.fillText(['Basic','Plus','Premium'][i],45,y+32);
        c.font='14px Arial'; c.fillStyle=actual&&i===0?'#ffbc56':'#aab3cf';
        c.fillText('Unlimited downloads',45,y+70);
      }
      c.fillStyle='#534add'; c.fillRect(23,560,329,actual?42:50);
      c.font='bold 16px Arial'; c.fillStyle='#ffffff'; c.fillText('Continue',150,587);
      return canvas.toDataURL().split(',')[1];
    },slot==='actual');
    await page.setInputFiles(`[data-testid="pver-input-${slot}"]`,{name:`${slot}.png`,mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
  }
  await page.click('[data-action="enter"]');
  await waitForDiffDone();
  await page.click('button[data-mode="side"]');
  await page.click('[data-action="fit"]');
  await page.locator('#sidebar').screenshot({path:path.join(artifactDir,'typography.png')});
  const notes=await page.locator('.pver-issue-copy').allTextContents();
  assert.equal(notes.length,4,notes.join('\n'));
  for(const re of [/文字行.*向上10/,/文字行.*#AAB3CF → #FFBC56/,/边框.*#5D61CB → #DF5778/,/329×50 → 329×42/]) assert.ok(notes.some(s=>re.test(s)),String(re));
  const box=await page.locator('.pver-canvas').boundingBox();
  const scale=Math.min((box.height-48)/720,((box.width-16)/2-48)/375);
  await page.mouse.click(box.x+(box.width*3+16)/4+(100-187.5)*scale,box.y+box.height/2+(63-360)*scale);
  await page.waitForSelector('.pver-issue[data-selected="true"]');
  assert.match(await page.inputValue('[data-field="issueDescription"]'),/向上10/);
  await page.click('[data-action="confirm"]');
  await page.check('[data-field="includePending"]');
  const annotated=await clickDownload('[data-action="export-md"]','typography.md');
  for(const note of await page.locator('.pver-note').allTextContents()) assert.ok(fs.readFileSync(annotated,'utf8').includes(note));
  await clickDownload('[data-action="export-png"]','typography-report.png');
  await page.click('[data-action="recheck"]');
  await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(),4);
  assert.equal(await page.locator('.pver-issue[data-status="confirmed"]').count(),1);

  // Browser-rasterized pill: antialiasing breaks its thin outline into several color runs.
  await page.click('[data-action="clear"]');
  for (const slot of ['design','actual']) {
    const data=await page.evaluate(actual=>{
      const canvas=document.createElement('canvas');
      canvas.width=375; canvas.height=720;
      const c=canvas.getContext('2d');
      c.fillStyle='#f3f4ee'; c.fillRect(0,0,375,720);
      c.strokeStyle=actual?'#ba2845':'#dcdfd4';
      c.beginPath(); c.roundRect(19.5,300.5,336,43,21.5); c.stroke();
      c.font='16px Arial'; c.fillStyle='#1b211c'; c.fillText('Continue as a guest',115,327);
      return canvas.toDataURL().split(',')[1];
    },slot==='actual');
    await page.setInputFiles(`[data-testid="pver-input-${slot}"]`,{name:`${slot}.png`,mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
  }
  await page.click('[data-action="enter"]'); await waitForDiffDone();
  const outlineNotes=await page.locator('.pver-issue-copy').allTextContents();
  assert.equal(outlineNotes.length,1,outlineNotes.join('\n'));
  assert.match(outlineNotes[0],/边框.*#DCDFD4 → #BA2845/);
  assert.doesNotMatch(outlineNotes[0],/位置|尺寸|缺失/);
  await screenshot('rounded-outline.png');
  for(const change of ['translate','translate-color','hide']) {
    await page.click('[data-action="back"]');
    const data=await page.evaluate(change=>{
      const canvas=document.createElement('canvas');canvas.width=375;canvas.height=720;
      const c=canvas.getContext('2d');c.fillStyle='#f3f4ee';c.fillRect(0,0,375,720);
      if(change!=='hide') {
        c.translate(0,-6);c.strokeStyle=change==='translate'?'#dcdfd4':'#ba2845';
        c.beginPath();c.roundRect(19.5,300.5,336,43,21.5);c.stroke();
        c.font='16px Arial';c.fillStyle='#1b211c';c.fillText('Continue as a guest',115,327);
      }
      return canvas.toDataURL().split(',')[1];
    },change);
    await page.setInputFiles('[data-testid="pver-input-actual"]',{name:`${change}.png`,mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    await page.waitForFunction(name=>document.querySelector('[data-testid=pver-card-actual]').textContent.includes(name),change+'.png');
    await page.click('[data-action="enter"]');await waitForDiffDone();
    const result=await page.locator('.pver-issue-copy').allTextContents();
    assert.equal(result.length,1,`${change} ${result}`);
    assert.match(result[0],change==='hide'?/疑似缺失.*337×44/:/向上6px/);
    if(change==='translate-color') assert.match(result[0],/#DCDFD4 → #BA2845/);
  }


  // Light page with 2x / 3x exported assets and two identical adjacent rows.
  for(const shift of [0,6]) {
    await page.click('[data-action="clear"]');
    for(const slot of ['design','actual']) {
      const data=await page.evaluate(({slot,shift})=>{
        const canvas=document.createElement('canvas'), ratio=slot==='actual'?3:2;
        canvas.width=375*ratio; canvas.height=720*ratio;
        const c=canvas.getContext('2d'); c.scale(ratio,ratio);
        c.fillStyle='#ffffff'; c.fillRect(0,0,375,720);
        c.fillStyle='#25272f'; c.font='bold 20px Arial'; c.fillText('My account',24,60);
        for(const y of [118,184]) {
          c.fillStyle='#e1e8f6'; c.beginPath(); c.roundRect(24,y,327,54,12); c.fill();
          c.fillStyle='#25272f'; c.font='16px Arial';
          c.fillText('Manage subscription',40+(slot==='actual'&&y===184?shift:0),y+32);
        }
        return canvas.toDataURL().split(',')[1];
      },{slot,shift});
      await page.setInputFiles(`[data-testid="pver-input-${slot}"]`,{name:`${slot}.png`,mimeType:'image/png',buffer:Buffer.from(data,'base64')});
      await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
    }
    await page.click('[data-action="enter"]'); await waitForDiffDone();
    const rows=await page.locator('.pver-issue-copy').allTextContents();
    assert.equal(rows.length,shift?1:0,rows.join('\n'));
    if(shift) assert.match(rows[0],/向右6/);
  }

  // Same component across versions: shared motion, additional change, then no change.
  await page.click('[data-action="clear"]');
  await page.evaluate(()=>{document.getElementById('sidebar').style.width='1380px';});
  const plans=await page.evaluate(()=>[0,1,2].map(state=>{
    const canvas=document.createElement('canvas');canvas.width=393;canvas.height=852;
    const c=canvas.getContext('2d');c.fillStyle='#111525';c.fillRect(0,0,393,852);
    c.fillStyle='white';c.font='bold 24px Arial';c.fillText('Choose your plan',24,77);
    for(let i=0;i<3;i++) {
      const y=140+i*140-(i===1 && state?10:0);
      c.fillStyle='#626de8';c.fillRect(24,y,345,112);
      c.fillStyle='#202640';c.fillRect(25,y+1,343,110);
      c.fillStyle='white';c.font='bold 18px Arial';c.fillText(['Basic','Plus','Premium'][i],43,y+34);
      c.fillStyle=i===1 && state===2?'#ffbc56':'#aab3cf';c.font='16px Arial';c.fillText('Unlimited downloads',43,y+74);
    }
    return canvas.toDataURL().split(',')[1];
  }));
  const plan=(i,name)=>({name:`${name}.png`,mimeType:'image/png',buffer:Buffer.from(plans[i],'base64')});
  const action=name=>page.locator(`[data-action="${name}"]`);
  for(const [i,slot] of ['design','actual'].entries()) {
    await page.setInputFiles(`[data-testid="pver-input-${slot}"]`,plan(i,slot));
    await page.waitForSelector(`[data-testid="pver-card-${slot}"] img`);
  }
  await action('enter').click();await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(),1);
  assert.match(await page.locator('.pver-issue-copy').textContent(),/1 项差异.*向上10px/);
  await page.click('.pver-issue');await action('confirm').click();
  await page.fill('[data-field="issueTitle"]','已核对的整卡位移');
  await page.setInputFiles('.pver-strip input[type=file]',[plan(2,'实现稿 02'),plan(0,'实现稿 03'),plan(2,'实现稿 04'),plan(0,'实现稿 05')]);
  await page.waitForSelector('.pver-version:nth-of-type(2)[data-current=true]');await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(),1);
  const note=await page.locator('.pver-issue-copy').textContent();
  assert.match(note,/2 项差异/);assert.match(note,/#AAB3CF → #FFBC56/);assert.equal(note.match(/向上10px/g).length,1);
  await page.selectOption('[data-filter=category]','size');assert.equal(await page.locator('.pver-issue').count(),0);
  await page.selectOption('[data-filter=category]','color');await page.click('.pver-issue');
  await page.click('[data-part="1"]');assert.equal(await page.getAttribute('[data-part="1"]','aria-pressed'),'true');
  await context.grantPermissions(['clipboard-read','clipboard-write']);await action('copy').click();
  await page.waitForFunction(async()=> (await navigator.clipboard.readText()).includes('向上10px'));
  await action('unfocus').click();await page.selectOption('[data-filter=category]','');
  await page.click('button[data-mode=annotate]');assert.equal(await page.getAttribute('.pver-root','data-mode'),'annotate');
  await action('batch').click();await page.waitForSelector('.pver-notice:has-text("5/5")');
  await waitForDiffDone();assert.deepEqual(await page.locator('.pver-version b').allTextContents(),['1','2','0','2','0']);
  await action('tile').click();await page.waitForSelector('.pver-tiles img');
  assert.equal(await page.locator('.pver-tiles img').count(),6);
  assert.equal(await page.locator('.pver-tile-mark').count(),3);
  const tileTops=await page.locator('.pver-tiles img').evaluateAll(imgs=>imgs.map(img=>img.getBoundingClientRect().top));
  assert.equal(new Set(tileTops).size,1);
  await screenshot('versions.png');await page.locator('.pver-tile-mark').last().click();
  await page.waitForSelector('.pver-version:nth-of-type(4)[data-current=true]');await page.waitForSelector('.pver-issue[data-selected=true]');
  await page.locator('[data-version]').nth(1).click();await page.waitForSelector('.pver-version:nth-of-type(2)[data-current=true]');await waitForDiffDone();
  await action('verify').click();assert.match(await page.locator('.pver-sheet').textContent(),/有变化 \(1\)/);await action('close-sheet').click();
  await page.check('.pver-directory input');await page.check('[data-field=includePending]');
  const batchReport=fs.readFileSync(await clickDownload('[data-action=export-pages]','pages.md'),'utf8');
  assert.match(batchReport,/左24 · 顶280 · 345×112 px → 左24 · 顶270 · 345×112 px/);
  assert.match(batchReport,/已核对的整卡位移/);assert.match(batchReport,/实现稿 03/);assert.match(batchReport,/辅助文字/);
  await page.click('button[data-mode=side]');await action('fit').click();await page.click('.pver-issue');
  await page.locator('#sidebar').screenshot({path:path.join(artifactDir,'board.png')});
  await page.click('[data-level=low]');assert.equal(await page.locator('.pver-issue').count(),0);
  await page.click('[data-level=high]');assert.equal(await page.locator('.pver-issue').count(),1);
  await page.click('[data-level=all]');
  await action('theme').click();await screenshot('dark.png');await action('theme').click();await action('theme').click();
  assert.deepEqual(await page.evaluate(()=>window.__VISION_CALLS__),[]);
  await action('vision').click();await page.waitForSelector('.pver-toast:has-text("AI 走查不可用")');
  await page.evaluate(()=>{window.__MODELS__=[{provider:'Stub',model:'Vision'}];});
  const choose=async()=>{await action('vision').click();await page.selectOption('[data-field=model]','0');};
  await choose();await action('cancel-vision').click();
  assert.equal(await page.evaluate(()=>window.__VISION_CALLS__.some(c=>c.endpoint.endsWith('/inspect'))),false);
  await page.evaluate(()=>{window.__STALL__=true;});await choose();await action('send-vision').click();await action('cancel-vision').click();
  await page.evaluate(()=>{window.__STALL__=false;window.__FINDINGS__=[{role:'other',kind:'clipping',ref:901}];});
  await choose();await action('send-vision').click();await page.waitForSelector('.pver-toast:has-text("AI 走查不可用")');
  assert.equal(await page.locator('.pver-issue').count(),1);
  await page.evaluate(()=>{window.__FINDINGS__=[{role:'subtitle',kind:'clipping',ref:1}];});
  await choose();await action('send-vision').click();await page.waitForSelector('.pver-issue:has-text("AI · 辅助文字")');
  const payload=await page.evaluate(()=>window.__VISION_CALLS__.at(-1).payload.args.review);
  assert.equal(payload.images.length,2);assert.deepEqual(Object.keys(payload.local[0]),['ref','category','design','actual']);
  assert.match(fs.readFileSync(await clickDownload('[data-action=export-md]','ai.md'),'utf8'),/AI \(Stub \/ Vision\)/);
  await page.reload();await waitForReady();await waitForDiffDone();
  assert.match(await page.locator('.pver-version[data-current=true]').textContent(),/实现稿 02/);
  await page.click('[data-version=first]');await page.waitForSelector('.pver-issue:has-text("已核对的整卡位移")');await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue[data-status=confirmed]').count(),1);
  await page.click('.pver-issue');await action('delete-issue').click();await action('recheck').click();await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(),0);
  await page.evaluate(()=>{document.getElementById('sidebar').style.width='1380px';});
  async function create(kind) {
    await action(kind).click();await page.fill('[name=reviewName]','Review QA');await page.click('.pver-naming button');
  }
  await create('add-page');await page.waitForSelector('.pver-page:has-text("Review QA")');
  await page.waitForSelector('.pver-root[data-view=setup]');assert.equal(await page.locator('.pver-version').count(),1);
  await create('add-project');await page.waitForSelector('.pver-directory strong:has-text("Review QA")');
  await page.locator('.pver-page').first().click();await page.waitForSelector('.pver-version:nth-of-type(4)');await waitForDiffDone();
  assert.equal(await page.locator('.pver-issue').count(),0);
  await action('clear').click();await page.locator('[data-version]').nth(1).click();await waitForDiffDone();
  assert.match(await page.locator('.pver-issue-copy').first().textContent(),/2 项差异/);
  await page.locator('.pver-root').focus();await page.keyboard.press('?');await page.waitForSelector('.pver-sheet');await page.keyboard.press('Escape');
  await page.waitForSelector('.pver-sheet',{state:'hidden'});
  await page.evaluate(()=>{document.getElementById('sidebar').style.width='355px';});
  await page.waitForSelector('.pver-drawer');await page.click('.pver-drawer');
  await page.waitForSelector('.pver-sheet .pver-page');await action('close-sheet').click();
  await screenshot('small-workspace.png');
  // Load a pre-board v1 task without introducing a new store or changing its version.
  await page.evaluate(async()=>{
    const db=await new Promise(resolve=>{const request=indexedDB.open('presence-ui-review');request.onsuccess=()=>resolve(request.result);});
    const tx=db.transaction('tasks','readwrite');
    tx.objectStore('tasks').put({sessionId:'legacy',taskName:'Legacy task',view:'setup',issues:[],designLogicalWidth:320});
    await new Promise(resolve=>{tx.oncomplete=resolve;});
    const registration=window.__MOCK__.slotRegs.find(r=>r.options.name==='sidebar.right.pane.tab');
    window.__REVIEW_ROOT__.render(window.__TEST_RUNTIME__.React.createElement(registration.component,{
      ...registration.options.inject('legacy'),t:window.__MOCK__.locale.bind('presenceUiReview')}));
    db.close();
  });
  await page.waitForFunction(()=>document.querySelector('[data-field=taskName]')?.value==='Legacy task');
  assert.equal(await page.locator('[data-version]').count(),1);
  assert.equal(await page.locator('img.pver-card-preview').count(),0);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('\n')}`);
  console.log(`E2E_OK: detected=${detectedCount}, artifacts=${artifactDir}`);
} catch (error) {
  try { await screenshot('failure.png'); } catch { /* ignore */ }
  console.error(error);
  console.error('pageErrors:', pageErrors);
  process.exitCode = 1;
} finally {
  await context.close();
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
