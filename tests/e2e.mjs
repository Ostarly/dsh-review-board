import { issueLayout } from './e2e/issueLayout.mjs';
import { illustrations } from './e2e/illustrations.mjs';
import { openWorkspace } from './e2e/openWorkspace.mjs';
import { reviewAndMeasure } from './e2e/reviewAndMeasure.mjs';
import { exportAndRestore } from './e2e/exportAndRestore.mjs';
import { typography } from './e2e/typography.mjs';
import { roundedOutlines } from './e2e/roundedOutlines.mjs';
import { resampling } from './e2e/resampling.mjs';
import { versions } from './e2e/versions.mjs';
import { vision } from './e2e/vision.mjs';
import { projects } from './e2e/projects.mjs';
import { regions } from './e2e/regions.mjs';
import { uploads } from './e2e/uploads.mjs';
import { legacy } from './e2e/legacy.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './e2e/server.mjs';
import { session } from './e2e/session.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifactDir = process.env.E2E_ARTIFACT_DIR || '/tmp/dsh-ui-review-e2e';
fs.mkdirSync(artifactDir, { recursive: true });
const { server, baseUrl } = await serve(root);
let browser;
async function run(scenario) {
  const tools = await session(browser, artifactDir);
  const { page, context, pageErrors, screenshot, waitForReady } = tools;
  try {
    await page.goto(baseUrl, { waitUntil: 'load' });
    await waitForReady();
    await page.waitForSelector('.pver-root:not([inert])');
    const result = await scenario(tools);
    assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('\n')}`);
    return result;
  } catch (error) {
    await screenshot('failure.png').catch(() => {});
    console.error(scenario.name, pageErrors);
    throw error;
  } finally {
    await context.close();
  }
}
try {
  browser = await chromium.launch({ headless: true });
  const detectedCount = await run(async function single(tools) {
    const count = await openWorkspace(tools);
    await issueLayout(tools);
    const titles = await reviewAndMeasure(tools, count);
    await exportAndRestore(tools, titles);
    return count;
  });
  await run(illustrations);
  await run(typography);
  await run(roundedOutlines);
  await run(resampling);
  await run(async function multi(tools) {
    await versions(tools);
    await vision(tools);
    await projects(tools);
  });
  await run(regions);
  await run(uploads);
  await run(legacy);
  console.log(`E2E_OK: detected=${detectedCount}, artifacts=${artifactDir}`);
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
