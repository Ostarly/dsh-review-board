import assert from 'node:assert/strict';
import path from 'node:path';
import { buildFixtures } from '../fixtures/png.mjs';
export async function openWorkspace({ artifactDir, page, screenshot, waitForDiffDone }) {
  const { actualBuffer } = buildFixtures(artifactDir); // Module contract: factory returns inject/apply; tab + guide + slots registered.
  const contract = await page.evaluate(() => {
    const mock = window.__MOCK__;
    return {
      inject: window.__PLUGIN__.inject,
      hasApply: typeof window.__PLUGIN__.apply === 'function',
      tabs: mock.tabDefs.map((def) => ({
        id: def.id,
        kind: def.kind,
        multiple: def.multiple,
        keepMounted: def.keepMounted,
        priority: def.priority,
        title: def.title(),
        guide: def.guide.map((g) => ({ id: g.id, title: g.title(), description: g.description() })),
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
  await page.waitForFunction(() =>
    (document.querySelector('[data-testid="pver-pick-readout"]')?.textContent || '').includes('对象：设计稿'),
  );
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

  return detectedCount;
}
