import assert from 'node:assert/strict';
export async function legacy({ page }) {
  // Load a pre-board v1 task without introducing a new store or changing its version.
  await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const request = indexedDB.open('presence-ui-review');
      request.onsuccess = () => resolve(request.result);
    });
    const tx = db.transaction('tasks', 'readwrite');
    tx.objectStore('tasks').put({
      sessionId: 'legacy',
      taskName: 'Legacy task',
      view: 'setup',
      issues: [],
      designLogicalWidth: 320,
    });
    await new Promise((resolve) => {
      tx.oncomplete = resolve;
    });
    const registration = window.__MOCK__.slotRegs.find((r) => r.options.name === 'sidebar.right.pane.tab');
    window.__REVIEW_ROOT__.render(
      window.__TEST_RUNTIME__.React.createElement(registration.component, {
        ...registration.options.inject('legacy'),
        t: window.__MOCK__.locale.bind('presenceUiReview'),
      }),
    );
    db.close();
  });
  await page.waitForFunction(() => document.querySelector('[data-field=taskName]')?.value === 'Legacy task');
  assert.equal(await page.locator('[data-version]').count(), 1);
  assert.equal(await page.locator('img.pver-card-preview').count(), 0);
}
