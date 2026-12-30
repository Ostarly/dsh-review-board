import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

const common = {
  bundle: true,
  platform: 'browser',
  target: ['chrome110'],
  write: false,
  minify: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
};

// Build the diff worker first so its source can be embedded as a Blob worker string.
const workerBuild = await build({
  ...common,
  entryPoints: [path.join(root, 'src/services/analysis/worker.js')],
  format: 'iife',
});
const workerCode = workerBuild.outputFiles[0].text;

const virtualWorker = {
  name: 'virtual-diff-worker',
  setup(builder) {
    builder.onResolve({ filter: /^virtual:diff-worker$/ }, () => ({
      path: 'virtual:diff-worker',
      namespace: 'virtual-diff-worker',
    }));
    builder.onLoad({ filter: /.*/, namespace: 'virtual-diff-worker' }, () => ({
      contents: `export default ${JSON.stringify(workerCode)};`,
      loader: 'js',
    }));
  },
};

const clientBuild = await build({
  ...common,
  entryPoints: [path.join(root, 'src/client/index.jsx')],
  format: 'cjs',
  jsx: 'automatic',
  loader: { '.css': 'text' },
  external: ['react', 'react/jsx-runtime'],
  plugins: [virtualWorker],
});
const bundled = clientBuild.outputFiles[0].text;
const id = pkg.name;
const output = `window.__ModuleLoader__.load({ id: ${JSON.stringify(id)}, factory(require) { var module = { exports: {} }; var exports = module.exports;\n${bundled}\nreturn module.exports; } });\n`;

const target = path.join(root, 'lib/client.js');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output)
    throw new Error('Stale lib/client.js. Run pnpm build.');
  console.log('Client bundle matches source.');
} else {
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(root, 'lib/client.js'), output);
  console.log(`Built lib/client.js (${Buffer.byteLength(output)} bytes)`);
}
