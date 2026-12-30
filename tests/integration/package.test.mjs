import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import semver from 'semver';
import { VisionService } from '../../index.js';

test('DSH manifest preserves legacy boundaries and admits future runtimes without a ceiling', () => {
  const { engines } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const options = { includePrerelease: true };
  for (const version of [
    '0.3.0-rc.4',
    '0.3.0',
    '0.4.0-rc.1',
    '0.4.0-rc.2',
    '0.4.1-alpha.1',
    '0.5.0-rc.1',
    '1.0.0',
  ]) {
    assert.ok(semver.satisfies(version, engines.dsh, options), `DSH ${version} rejected by ${engines.dsh}`);
  }
  for (const version of ['0.3.0-rc.3', '0.4.0-alpha.1']) {
    assert.equal(semver.satisfies(version, engines.dsh, options), false, version);
  }
  assert.ok(semver.subset('^0.3.0-rc.4', engines.dsh, options));
  assert.ok(semver.subset('>=0.4.0-rc.1', engines.dsh, options));
});

test('packed plugin contains the complete Host graph and DSH client assets', async () => {
  const [manifest] = JSON.parse(
    execFileSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], { encoding: 'utf8' }),
  );
  const packed = new Set(manifest.files.map((f) => f.path));
  const readme = fs.readFileSync('README.md', 'utf8');
  for (const [, target] of readme.matchAll(/\]\(([^)]+)\)/g)) {
    if (target.startsWith('#') || target.includes('://')) continue;
    const file = target.split('#')[0].replace(/^\.\//, '');
    assert(packed.has(file), `Missing README target in plugin package: ${file}`);
  }
  const { metafile } = await build({
    entryPoints: ['index.js'],
    platform: 'node',
    bundle: true,
    write: false,
    metafile: true,
  });
  for (const file of [
    ...Object.keys(metafile.inputs),
    'lib/client.js',
    'cordis.patch.yml',
    'locale/en.json',
    'locale/zh.json',
    'icon.svg',
  ])
    assert(packed.has(file), file);
  for (const file of packed) assert(!/^(tests|node_modules|src\/(features|services|client))\//.test(file), file);
  const bundle = fs.readFileSync('lib/client.js', 'utf8');
  assert.deepEqual(
    [...new Set([...bundle.matchAll(/\brequire\(["']([^"']+)["']\)/g)].map((match) => match[1]))].sort(),
    ['react', 'react/jsx-runtime'],
  );
});

test('DSH Gateway can infer the exact RPC parameter names from the shipped methods', () => {
  assert.match(VisionService.prototype.inspect.toString(), /^async inspect\(review,\s*signal\)/);
  assert.match(VisionService.prototype.models.toString(), /^async models\(signal\)/);
  const protocol = VisionService.prototype['@deepseek-ai/dsh-typert-protocol/remote-methods'];
  assert.deepEqual(
    protocol.methods.map(({ method }) => method),
    ['models', 'inspect'],
  );
});
