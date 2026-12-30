/** Run diff in a Blob Worker, falling back to the main thread when Workers are blocked. */

import WORKER_CODE from 'virtual:diff-worker';
import { computeDiff } from '../../core/diff/index.js';

function createWorker(url, pending) {
  const worker = new Worker(url);
  worker.onmessage = (event) => {
    const { id, ok, result, error } = event.data || {};
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (ok) entry.resolve(result);
    else entry.reject(new Error(error || 'diff worker failed'));
  };
  return worker;
}
export function createDiffRunner() {
  let worker = null;
  let workerUrl = null;
  let workerBroken = false;
  let sequence = 0;
  const pending = new Map();

  function failPending(error) {
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  }

  function ensureWorker() {
    if (worker || workerBroken) return worker;
    if (
      typeof Worker === 'undefined' ||
      typeof Blob === 'undefined' ||
      typeof URL?.createObjectURL !== 'function'
    ) {
      workerBroken = true;
      return null;
    }
    try {
      workerUrl = URL.createObjectURL(new Blob([WORKER_CODE], { type: 'text/javascript' }));
      worker = createWorker(workerUrl, pending);
      worker.onerror = () => {
        workerBroken = true;
        const failed = worker;
        worker = null;
        failed?.terminate?.();
        failPending(new Error('diff worker crashed'));
      };
    } catch {
      workerBroken = true;
      worker = null;
    }
    return worker;
  }

  return {
    run(design, actual, width, height, options) {
      const activeWorker = ensureWorker();
      if (!activeWorker) {
        return Promise.resolve().then(() => computeDiff(design, actual, width, height, options));
      }
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        try {
          // Copy buffers to the worker (no transfer) so a failed postMessage can fall back cleanly.
          activeWorker.postMessage({ id, design, actual, width, height, options });
        } catch {
          pending.delete(id);
          // Fallback with fresh copies; original buffers may have been transferred only on success.
          Promise.resolve()
            .then(() => computeDiff(design, actual, width, height, options))
            .then(resolve, reject);
        }
      });
    },
    dispose() {
      failPending(new Error('diff runner disposed'));
      try {
        worker?.terminate?.();
      } catch {
        /* ignore */
      }
      worker = null;
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
        workerUrl = null;
      }
    },
  };
}
