import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'espree';
import { KEYS } from 'eslint-visitor-keys';
import { en, zh, reportLabels } from '../src/i18n/index.js';

const allowed = {
  client: ['features', 'shared', 'styles', 'i18n'],
  host: ['core'],
  features: ['services', 'core', 'shared', 'i18n'],
  services: ['core', 'i18n'],
  core: ['i18n'],
  shared: ['i18n'],
  styles: [],
  i18n: [],
};
const graph = new Map();
const warnings = [];
const sourceFiles = [
  'index.js',
  ...fs
    .readdirSync('src', { recursive: true })
    .filter((f) => /\.(jsx?|css)$/.test(f))
    .map((f) => `src/${f}`),
];
const layer = (file) => (file === 'index.js' ? 'host' : file.split('/')[1]);
const domain = (file) => file.split('/').slice(0, 3).join('/');
function dependency(file, spec) {
  const from = layer(file);
  if (!spec?.startsWith('.')) {
    const react = spec === 'react' && ['client', 'features', 'shared'].includes(from);
    const worker = spec === 'virtual:diff-worker' && file === 'src/services/analysis/runner.js';
    const zip = spec === 'fflate' && file === 'src/services/export/archive.js';
    assert(react || worker || zip, `${file} cannot load ${spec}`);
    return;
  }
  const target = path.posix.join(path.posix.dirname(file), spec);
  const to = layer(target);
  assert(sourceFiles.includes(target), `${file} missing ${target}`);
  assert(from === to || allowed[from].includes(to), `${file} cannot depend on ${target}`);
  if (from === 'host' && to === 'core') assert.equal(domain(target), 'src/core/vision');
  if (['core', 'features', 'services'].includes(to) && domain(file) !== domain(target)) {
    assert(/^src\/[^/]+\/[^/]+\/index\.jsx?$/.test(target), `${file} must use public entry for ${target}`);
  }
  graph.get(file).push(target);
}
function inspect(file, node) {
  if (!node) return;
  if (
    node.source &&
    ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type)
  )
    dependency(file, node.source.value);
  if (node.type === 'CallExpression' && node.callee.name === 'require') throw Error(`${file} must use ESM`);
  if (node.type === 'CallExpression' && ['t', 'tr', 'text'].includes(node.callee.name)) {
    const key = node.arguments[0]?.value;
    if (typeof key === 'string') assert(Object.hasOwn(zh, key), `${file} missing translation ${key}`);
  }
  if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)) {
    const size = node.loc.end.line - node.loc.start.line + 1;
    const component = file.endsWith('.jsx') && /^[A-Z]/.test(node.id?.name || '');
    if (size > (component ? 250 : 80))
      warnings.push(`${file}:${node.loc.start.line} ${node.id?.name || 'callback'} (${size})`);
  }
  for (const key of KEYS[node.type] || []) {
    const child = node[key];
    if (Array.isArray(child)) child.forEach((item) => inspect(file, item));
    else inspect(file, child);
  }
}
for (const file of sourceFiles) {
  graph.set(file, []);
  assert(Object.hasOwn(allowed, layer(file)), `Unknown layer ${file}`);
  const code = fs.readFileSync(file, 'utf8');
  const size = code.trimEnd().split('\n').length;
  if (size > 300) warnings.push(`${file} (${size} lines)`);
  if (size > 500) console.warn(`Split review required for ${file}`);
  if (!file.endsWith('.css'))
    inspect(
      file,
      parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, ecmaFeatures: { jsx: true } }),
    );
}
const done = new Set();
function visit(file, stack = []) {
  if (done.has(file)) return;
  assert(!stack.includes(file), `Cycle ${[...stack, file].join(' -> ')}`);
  for (const target of graph.get(file)) visit(target, [...stack, file]);
  done.add(file);
}
for (const file of graph.keys()) visit(file);
function compare(a, b, prefix = '') {
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), prefix);
  const params = (value) => value.match(/\{\w+\}/g)?.sort() || [];
  for (const key of Object.keys(a)) {
    if (typeof a[key] === 'object') compare(a[key], b[key], prefix + key + '.');
    else {
      assert(a[key].trim() && b[key].trim(), prefix + key);
      assert.deepEqual(params(a[key]), params(b[key]), prefix + key);
    }
  }
}
compare(zh, en);
compare(reportLabels.zh, reportLabels.en);
for (const file of ['zh', 'en']) assert(fs.existsSync(`locale/${file}.json`));
compare(...['zh', 'en'].map((lang) => JSON.parse(fs.readFileSync(`locale/${lang}.json`, 'utf8'))));
if (warnings.length) console.warn('Review size targets (lines)\n' + warnings.join('\n'));
console.log(`Checked ${graph.size} modules and both languages.`);
