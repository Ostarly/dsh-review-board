import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveSnapshot, saveSnapshots, loadTaskState } from '../../src/services/storage/index.js';
import { getCompareLayout } from '../../src/core/geometry/index.js';
import { groupIssues, mergeResults } from '../../src/core/review/index.js';
import { frame, moving } from '../fixtures/regions.mjs';

const design = {
  blob: new Blob(['test']),
  name: 'design.png',
  mime: 'image/png',
  width: 400,
  height: 800,
  bitmap: { close() {} },
  url: 'blob:ephemeral',
};

test('v1 snapshot stores only portable image data and retains it on a task-only write', async () => {
  const snapshot = { design, actual: design, task: { issues: [], checked: false } };
  await saveSnapshot('first', snapshot);
  await saveSnapshot('first', { ...snapshot, task: { checked: true } }, snapshot);
  const record = await loadTaskState('first');
  assert.equal(record.task.checked, true);
  assert.equal(await record.design.blob.text(), 'test');
  assert(!('bitmap' in record.design));
  assert(!('url' in record.actual));
  await saveSnapshot('first', { task: {}, design: null, actual: null }, snapshot);
  assert.equal((await loadTaskState('first')).design, null);
  assert.deepEqual(await indexedDB.databases(), [{ name: 'presence-ui-review', version: 1 }]);
});

test('an invalid version rolls back directory and image writes in the same transaction', async () => {
  await assert.rejects(
    saveSnapshots([
      { sessionId: 'catalog', task: { board: { active: 'new' } } },
      { sessionId: 'new', design, task: {} },
      { sessionId: 'bad', task: { invalid: () => {} } },
    ]),
  );
  assert.equal((await loadTaskState('catalog')).task, null);
  assert.equal((await loadTaskState('new')).design, null);
});

test('recheck after reload preserves edits, protects legacy reviews and filters dismissed IDs last', async () => {
  const region = moving('line', 10, 10, 80, 20);
  const [issue] = groupIssues([region], frame);
  const edited = { ...issue, status: 'confirmed', title: 'edited' };
  const legacy = { id: 'legacy', status: 'confirmed', source: 'diff' };
  await saveSnapshot('edited', { task: { issues: [edited, legacy] } });
  const { task } = await loadTaskState('edited');
  const current = groupIssues([region], getCompareLayout(design, design), 'en');
  const [kept, note] = mergeResults(task.issues, current);
  assert.deepEqual(kept, edited);
  assert.equal(note.source, 'manual');
  assert.deepEqual(mergeResults(task.issues, current, [legacy.id, issue.id]), []);
  const changed = groupIssues([{ ...region, changed: ['position', 'color'] }], frame);
  assert.equal(mergeResults(task.issues, changed)[0].status, 'pending');
});
