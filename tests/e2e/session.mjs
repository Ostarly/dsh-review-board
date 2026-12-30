import path from 'node:path';
export async function session(browser, artifactDir) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  const pageErrors = [];

  let dialogResolvers = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push(message.text());
  });
  page.on('dialog', async (dialog) => {
    const resolvers = dialogResolvers;
    dialogResolvers = [];
    for (const resolve of resolvers) resolve(dialog.message());
    await dialog.accept();
  });

  function waitForNextDialog() {
    return new Promise((resolve) => {
      dialogResolvers.push(resolve);
    });
  }

  async function waitForReady() {
    await page.waitForFunction(() => window.__HARNESS_READY__ === true, null, { timeout: 15000 });
    await page.waitForSelector('[data-testid="pver-root"]', { timeout: 10000 });
  }

  async function waitForDiffDone() {
    await page.waitForFunction(
      () => {
        const node = document.querySelector('[data-testid="pver-diff-msg"]');
        if (node?.textContent.includes('失败')) throw new Error(node.textContent);
        return node && /已识别|未发现|没有剩余候选/.test(node.textContent || '');
      },
      null,
      { timeout: 20000 },
    );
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

  return {
    context,
    page,
    pageErrors,
    waitForNextDialog,
    waitForReady,
    waitForDiffDone,
    screenshot,
    clickDownload,
    artifactDir,
  };
}
