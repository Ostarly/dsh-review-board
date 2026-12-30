import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';
export async function serve(root) {
  // ---------- Test runtime & HTTP server ----------

  const runtimeBuild = await build({
    entryPoints: [path.join(root, 'tests/e2e/runtime-entry.js')],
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
  const harnessJs = fs.readFileSync(path.join(root, 'tests/e2e/harness.js'), 'utf8');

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
  return { baseUrl, server };
}
