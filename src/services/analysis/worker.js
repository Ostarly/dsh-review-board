/** Dedicated Worker entry for pixel diff and candidate clustering. */

import { computeDiff } from '../../core/diff/index.js';

self.onmessage = (event) => {
  const { id, design, actual, width, height, options } = event.data;
  try {
    const result = computeDiff(design, actual, width, height, options);
    self.postMessage({ id, ok: true, result }, [result.heat.buffer]);
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error?.message || error) });
  }
};
