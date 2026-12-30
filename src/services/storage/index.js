/** IndexedDB persistence for the current task, scoped by DSH session id. */

const DB_NAME = 'presence-ui-review';
const DB_VERSION = 1;
const TASKS = 'tasks';
const IMAGES = 'images';

let dbPromise;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TASKS)) db.createObjectStore(TASKS, { keyPath: 'sessionId' });
      if (!db.objectStoreNames.contains(IMAGES)) db.createObjectStore(IMAGES, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

async function withStore(storeName, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    try {
      const value = action(store);
      if (value && typeof value.then === 'function') {
        value
          .then((res) => {
            result = res;
          })
          .catch(reject);
      } else {
        result = value;
      }
    } catch (error) {
      reject(error);
    }
  });
}

export async function saveTask(sessionId, task) {
  if (!sessionId) return;
  await withStore(TASKS, 'readwrite', (store) =>
    store.put({
      ...task,
      sessionId,
      updatedAt: Date.now(),
    }),
  );
}

// Store image changes and the matching findings in one v1 transaction.
export function saveSnapshot(sessionId, snapshot, baseline) {
  return saveSnapshots([{ sessionId, ...snapshot, baseline }]);
}

export async function saveSnapshots(entries) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([TASKS, IMAGES], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Snapshot aborted'));
    try {
      const updatedAt = Date.now();
      for (const { sessionId, task, design, actual, baseline = {} } of entries) {
        tx.objectStore(TASKS).put({ ...task, sessionId, updatedAt });
        const images = tx.objectStore(IMAGES);
        for (const [slot, image] of Object.entries({ design, actual })) {
          if (image === baseline[slot]) continue;
          const key = `${sessionId}:${slot}`;
          if (!image) images.delete(key);
          else {
            const { name, mime, blob, width, height } = image;
            images.put({ key, sessionId, slot, name, mime, blob, width, height, updatedAt });
          }
        }
      }
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

export async function loadTaskState(sessionId) {
  if (!sessionId) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([TASKS, IMAGES], 'readonly');
    const taskReq = tx.objectStore(TASKS).get(sessionId);
    const designReq = tx.objectStore(IMAGES).get(`${sessionId}:design`);
    const actualReq = tx.objectStore(IMAGES).get(`${sessionId}:actual`);
    tx.oncomplete = () =>
      resolve({
        task: taskReq.result || null,
        design: designReq.result || null,
        actual: actualReq.result || null,
      });
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Read only image keys when building the project directory.
export async function loadVersionStatus(sessionId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([TASKS, IMAGES], 'readonly');
    const task = tx.objectStore(TASKS).get(sessionId);
    const images = tx.objectStore(IMAGES);
    const design = images.getKey(`${sessionId}:design`);
    const actual = images.getKey(`${sessionId}:actual`);
    tx.oncomplete = () => resolve({ task: task.result, design: design.result, actual: actual.result });
    tx.onabort = () => reject(tx.error);
  });
}
