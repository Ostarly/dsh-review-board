import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { chromium } from 'playwright';
import { checkGateway } from './dsh-gateway.mjs';
const manifest = createRequire(import.meta.url)(path.resolve('package.json'));
import { welcome } from './fixtures/welcome.mjs';
import { buildFixtures } from './fixtures/png.mjs';

const [runtime] = process.argv.slice(2);
assert.ok(runtime, 'Usage: pnpm test:dsh <npm install prefix>');
const cli = realpathSync(path.resolve(runtime, 'node_modules/.bin/dsh'));
const boot = createRequire(cli).resolve('@deepseek-ai/dsh-app-boot');
const { evaluatePluginCompatibility, getDshRuntimeVersion } = await import(pathToFileURL(boot));
const version = getDshRuntimeVersion();
assert.equal(evaluatePluginCompatibility(manifest), undefined, `DSH ${version} rejected the plugin`);

const home = mkdtempSync(path.join(tmpdir(), 'review-web-'));
const env = {
  PATH: process.env.PATH,
  HOME: home,
  DSH_HOME: path.join(home, '.dsh'),
  LANG: 'en_US.UTF-8',
  TERM: 'dumb',
};
const options = { cwd: home, env, stdio: ['ignore', 'pipe', 'pipe'] };
const { designBuffer } = buildFixtures(home);
await checkGateway(cli, designBuffer.toString('base64'));
execFileSync(process.execPath, [cli, 'plugin', '--profile', 'web', 'add', process.cwd()], {
  ...options,
  timeout: 90000,
});

function serverUrl(server) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('DSH Web startup timed out')), 30000);
    let log = '';
    function onData(chunk) {
      log += chunk;
      const url = stripVTControlCharacters(log).match(/http:\/\/127\.0\.0\.1:\d+\S*(?=\s)/u)?.[0];
      if (!url) return;
      clearTimeout(timer);
      for (const stream of [server.stdout, server.stderr]) stream.off('data', onData);
      resolve(url);
    }
    for (const stream of [server.stdout, server.stderr]) stream.on('data', onData);
    server.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`DSH Web exited with code ${code}`));
    });
  });
}

async function checkSidebar(page) {
  page.setDefaultTimeout(15000);
  // Onboarding can appear after the sidebar opens. Never dismiss the review tab's close button.
  const next = page.getByText('继续', { exact: true });
  const close = page
    .locator('[role="presentation"], [role="dialog"]')
    .getByRole('button', { name: '关闭', exact: true });
  await page.addLocatorHandler(next, () => next.click(), { times: 1 });
  await page.addLocatorHandler(close, () => close.click(), { times: 1 });
  await page.getByRole('button', { name: '打开右侧边栏' }).click();
  await page.getByText('UI 走查', { exact: true }).first().click();
  for (const name of ['design', 'actual']) {
    await page.getByTestId(`pver-input-${name}`).setInputFiles(path.join(home, `${name}.png`));
    await page.getByTestId(`pver-card-${name}`).locator('img.pver-card-preview').waitFor();
  }
  await page.locator('[data-action=enter]').click();
  await page.getByTestId('pver-canvas').waitFor();
  await page.getByTestId('pver-diff-msg').filter({ hasText: '已识别 4 组' }).waitFor();
  await page.getByTestId('pver-issues').getByText('4 组 · 6 项', { exact: true }).waitFor();
  const issues = page.getByTestId('pver-issue-list');
  await issues
    .getByText(/335×48 → 335×40 px/)
    .first()
    .waitFor();
  console.log(`DSH ${version} · plugin ${manifest.version} · 4 groups / 6 findings · button 335×48 → 335×40 px`);
}

async function checkArtwork(page) {
  await page.locator('[data-action=back]').click();
  for (const [slot, opts] of Object.entries({ design: {}, actual: { houses: true, shorter: true } })) {
    const data = await page.evaluate(welcome, opts);
    page.once('dialog', (dialog) => {
      assert.equal(dialog.type(), 'confirm');
      assert.match(dialog.message(), /替换图片/);
      return dialog.accept();
    });
    await page
      .getByTestId(`pver-input-${slot}`)
      .setInputFiles({ name: slot + '.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
    await page.waitForFunction((side) => {
      const img = document.querySelector(`[data-testid="pver-card-${side}"] img.pver-card-preview`);
      return img?.naturalHeight === 812;
    }, slot);
  }
  await page.locator('[data-action=enter]').click();
  await page.getByTestId('pver-issues').getByText('2 组 · 2 项', { exact: true }).waitFor();
  const issues = page.getByTestId('pver-issue-list');
  await issues
    .getByText(/图片区域/)
    .first()
    .waitFor();
  await issues
    .getByText(/327×52 → 327×44 px/)
    .first()
    .waitFor();
  await issues.getByText('将高度从 44 px 调整为 52 px', { exact: true }).waitFor();
  const expand = page.locator('[data-action=expand-list]');
  if (await expand.isVisible()) await expand.click();
  const board = await page.locator('.pver-board').boundingBox();
  const rail = await page.getByTestId('pver-issues').boundingBox();
  assert.ok(Math.abs(board.y - rail.y) < 1 && Math.abs(board.height - rail.height) < 1);
  assert.ok(Math.abs(board.x + board.width - rail.x - rail.width) < 1);
  if (await expand.isVisible()) await expand.click();
  console.log(`DSH ${version} · artwork, height correction and full-height issue list verified`);
}

const server = spawn(process.execPath, [cli, 'web', '--no-open', '--host', '127.0.0.1', '--port', '0'], options);
let browser;
try {
  const url = await serverUrl(server);
  browser = await chromium.launch();
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 960 } });
  // The local launch URL can contain a session credential.
  await page.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {
    throw new Error('Could not open DSH Web');
  });
  await checkSidebar(page);
  await checkArtwork(page);
} finally {
  if (server.exitCode === null) server.kill('SIGTERM');
  await browser?.close();
}
