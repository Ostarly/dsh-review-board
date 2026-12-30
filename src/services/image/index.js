/** Browser-only image helpers: loading, pixel sampling and diff grid rasterisation. */

export { preview } from './preview.js';
import { sampleRgba } from '../../core/geometry/index.js';

export const MAX_FILE_BYTES = 30 * 1024 * 1024;
export const MAX_PIXELS = 24_000_000;
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

export function validateImageFile(file) {
  if (!file) return 'errorLoad';
  const type = String(file.type || '').toLowerCase();
  const nameOk = /\.(png|jpe?g|webp)$/i.test(file.name || '');
  if (!ALLOWED_TYPES.has(type) && !(type === '' && nameOk)) return 'errorType';
  if (file.size > MAX_FILE_BYTES) return 'errorSize';
  return null;
}

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

export async function loadImageFile(file) {
  const invalid = validateImageFile(file);
  if (invalid) throw codedError(invalid);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw codedError('errorLoad');
  }
  if (!bitmap || bitmap.width * bitmap.height > MAX_PIXELS) {
    bitmap?.close?.();
    throw codedError('errorSize');
  }
  const url = URL.createObjectURL(file);
  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name || `pasted-${Date.now()}.png`,
    mime: file.type || 'image/png',
    width: bitmap.width,
    height: bitmap.height,
    bitmap,
    blob: file,
    url,
  };
}

export async function loadImageBlob(blob, name, mime) {
  const file = new File([blob], name || 'saved-image.png', { type: mime || blob.type || 'image/png' });
  return loadImageFile(file);
}

export function disposeAsset(asset) {
  if (!asset) return;
  try {
    asset.bitmap?.close?.();
  } catch {
    // already closed
  }
  if (asset.url) {
    try {
      URL.revokeObjectURL(asset.url);
    } catch {
      /* ignore */
    }
  }
}

/** Sample the 3×3 average color around a logical point. */
export function sampleImageAtLogical(asset, logicalWidth, point) {
  if (!asset || !point) return null;
  const scale = asset.width / logicalWidth;
  const nx = point.x * scale;
  const ny = point.y * scale;
  if (!(nx >= 0 && ny >= 0 && nx < asset.width && ny < asset.height)) return null;
  const x = Math.floor(nx);
  const y = Math.floor(ny);
  const sx = Math.max(0, x - 1);
  const sy = Math.max(0, y - 1);
  const sw = Math.min(asset.width, x + 2) - sx;
  const sh = Math.min(asset.height, y + 2) - sy;
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(asset.bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;
  const sample = sampleRgba(data, sw, sh, x - sx, y - sy, 1);
  if (!sample) return null;
  return { ...sample, nativeX: x, nativeY: y };
}

/**
 * Rasterise one image into the comparison diff grid (white background).
 * imageRect is expressed in the comparison coordinate space.
 */
export function rasteriseForDiff(asset, imageRect, layout, gridSize) {
  const canvas = document.createElement('canvas');
  canvas.width = gridSize.width;
  canvas.height = gridSize.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, gridSize.width, gridSize.height);
  const sx = gridSize.width / layout.width;
  const sy = gridSize.height / layout.height;
  const dx = imageRect.x * sx;
  const dy = imageRect.y * sy;
  const dw = imageRect.width * sx;
  const dh = imageRect.height * sy;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(asset.bitmap, dx, dy, dw, dh);
  return ctx.getImageData(0, 0, gridSize.width, gridSize.height).data;
}

export function createHeatCanvas(heat, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const bytes = heat instanceof Uint8ClampedArray ? heat : new Uint8ClampedArray(heat);
  const imageData = new ImageData(bytes, width, height);
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function readClipboardImage() {
  if (!navigator.clipboard?.read) return null;
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find((t) => /^image\/(png|jpeg|jpg|webp)$/i.test(t));
    if (!type) continue;
    const blob = await item.getType(type);
    return new File([blob], `pasted-${Date.now()}.png`, { type: blob.type || type });
  }
  return null;
}

export function isEditableTarget(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return true;
  return Boolean(target.closest('.dsw-composer, .ds-composer, [data-composer-editor]'));
}
export { measureRegion } from './region.js';
