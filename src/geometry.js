/**
 * Pure geometry / calibration helpers shared by the panel, the diff grid builder
 * and Node unit tests. No DOM access.
 */

/** Common device pixel widths mapped to their logical widths. */
const LOGICAL_WIDTH_MAP = {
  640: 320,
  720: 360,
  750: 375,
  828: 414,
  1080: 360,
  1125: 375,
  1170: 390,
  1179: 393,
  1242: 414,
  1284: 428,
  1290: 430,
  1320: 440,
  1500: 375,
};

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function formatNumber(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
  const rounded = roundTo(value, digits);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Best-effort logical width suggestion from an exported image's pixel width.
 * Always editable in the UI.
 */
export function suggestLogicalWidth(pixelWidth) {
  const width = Number(pixelWidth);
  if (!Number.isFinite(width) || width <= 0) return 375;
  if (LOGICAL_WIDTH_MAP[width] !== undefined) return LOGICAL_WIDTH_MAP[width];
  if (width <= 600) return Math.round(width);
  return Math.max(1, Math.round(width / 3));
}

/** Validate a user-entered logical width. */
export function normalizeLogicalWidth(value, fallback = 375) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return Math.round(number * 100) / 100;
}

/**
 * Convert a bitmapped image and its logical width into logical dimensions.
 * scale is native pixels per logical unit.
 */
export function getLogicalSize(image, logicalWidth) {
  const width = normalizeLogicalWidth(logicalWidth, suggestLogicalWidth(image.width));
  const scale = image.width / width;
  return {
    width,
    height: image.height / scale,
    scale,
  };
}

/**
 * Layout of both images inside a shared comparison coordinate space.
 * By default both images are placed at their own logical size, top-left aligned
 * (no forced same-width stretch). Optionally both are uniformly scaled to the
 * wider logical viewport.
 */
export function getCompareLayout(designLogical, actualLogical, alignByWidth = false) {
  const cmpWidth = Math.max(designLogical.width, actualLogical.width);
  if (!alignByWidth) {
    const cmpHeight = Math.max(designLogical.height, actualLogical.height);
    return {
      width: cmpWidth,
      height: cmpHeight,
      designRect: { x: 0, y: 0, width: designLogical.width, height: designLogical.height },
      actualRect: { x: 0, y: 0, width: actualLogical.width, height: actualLogical.height },
    };
  }
  const designK = cmpWidth / designLogical.width;
  const actualK = cmpWidth / actualLogical.width;
  const designRect = {
    x: 0,
    y: 0,
    width: cmpWidth,
    height: designLogical.height * designK,
  };
  const actualRect = {
    x: 0,
    y: 0,
    width: cmpWidth,
    height: actualLogical.height * actualK,
  };
  return {
    width: cmpWidth,
    height: Math.max(designRect.height, actualRect.height),
    designRect,
    actualRect,
  };
}

/** Fit zoom (CSS px per logical unit) for the current mode and canvas size. */
export function getFitZoom(mode, viewportWidth, viewportHeight, designLogical, actualLogical, layout, pad = 24, gap = 16) {
  const w = Math.max(1, viewportWidth);
  const h = Math.max(1, viewportHeight);
  if (mode === 'side') {
    const paneWidth = Math.max(1, (w - gap) / 2);
    const candidates = [
      (paneWidth - pad * 2) / Math.max(1, layout.designRect.width),
      (paneWidth - pad * 2) / Math.max(1, layout.actualRect.width),
      (h - pad * 2) / Math.max(1, layout.designRect.height),
      (h - pad * 2) / Math.max(1, layout.actualRect.height),
    ];
    return clamp(Math.min(...candidates), 0.02, 8);
  }
  const fit = Math.min(
    (w - pad * 2) / Math.max(1, layout.width),
    (h - pad * 2) / Math.max(1, layout.height),
  );
  return clamp(fit, 0.02, 8);
}

/**
 * Logical point currently at the viewport center (single-canvas modes) or at
 * each pane center (side-by-side). Pan is stored as a CSS px offset from that
 * center, so this is the point that must stay put when the viewport resizes.
 */
export function getViewCenterLogical(mode, viewportWidth, zoom, panX, panY, layout, gap = 16) {
  const z = zoom || 1;
  if (mode === 'side') {
    const paneWidth = Math.max(1, (viewportWidth - gap) / 2);
    const designCenterX = paneWidth / 2;
    const actualCenterX = paneWidth + gap + paneWidth / 2;
    const designRectX = designCenterX + panX - (layout.designRect.width * z) / 2;
    const actualRectX = actualCenterX + panX - (layout.actualRect.width * z) / 2;
    return {
      design: {
        x: (designCenterX - designRectX) / z,
        y: layout.designRect.height / 2 - panY / z,
      },
      actual: {
        x: (actualCenterX - actualRectX) / z,
        y: layout.actualRect.height / 2 - panY / z,
      },
    };
  }
  const rectX = viewportWidth / 2 + panX - (layout.width * z) / 2;
  return {
    x: (viewportWidth / 2 - rectX) / z,
    y: layout.height / 2 - panY / z,
  };
}

/** Pan offset that keeps a center logical point at the new viewport center. */
export function getPanForViewCenter(mode, viewportWidth, center, zoom, layout, gap = 16) {
  const z = zoom || 1;
  if (mode === 'side') {
    const paneWidth = Math.max(1, (viewportWidth - gap) / 2);
    const designCenterX = paneWidth / 2;
    const actualCenterX = paneWidth + gap + paneWidth / 2;
    const designRectX = designCenterX - center.design.x * z;
    const actualRectX = actualCenterX - center.actual.x * z;
    const designPanX = designRectX - designCenterX + (layout.designRect.width * z) / 2;
    const actualPanX = actualRectX - actualCenterX + (layout.actualRect.width * z) / 2;
    return {
      panX: (designPanX + actualPanX) / 2,
      panY: layout.designRect.height / 2 * z - center.design.y * z,
    };
  }
  const rectX = viewportWidth / 2 - center.x * z;
  return {
    panX: rectX - viewportWidth / 2 + (layout.width * z) / 2,
    panY: layout.height / 2 * z - center.y * z,
  };
}

/**
 * Convert pan offsets when the canvas viewport changes (sidebar resize,
 * fullscreen toggle) so the same logical point stays centered with zoom intact.
 */
export function remapPanForViewport(mode, prevViewport, nextViewport, zoom, panX, panY, layout, gap = 16) {
  if (!prevViewport || !nextViewport || !layout) return { panX, panY };
  const center = getViewCenterLogical(mode, prevViewport.width, zoom, panX, panY, layout, gap);
  return getPanForViewCenter(mode, nextViewport.width, center, zoom, layout, gap);
}

/** Grid size used for pixel diff; caps the longest side. */
export function getDiffGridSize(layout, maxDimension = 1200) {
  const scale = Math.min(1, maxDimension / Math.max(1, layout.width), maxDimension / Math.max(1, layout.height));
  return {
    width: Math.max(1, Math.round(layout.width * scale)),
    height: Math.max(1, Math.round(layout.height * scale)),
    scale,
  };
}

/** Native pixel position from an image's logical coordinate. */
export function logicalToNative(point, image, logicalSize) {
  const scale = image.width / logicalSize.width;
  return {
    x: point.x * scale,
    y: point.y * scale,
  };
}

/** Two-point measurement in logical units and native pixels. */
export function measureTwoPoints(a, b, scale) {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const dist = Math.hypot(dx, dy);
  return {
    dx,
    dy,
    dist,
    nativeDx: dx * scale,
    nativeDy: dy * scale,
    nativeDist: dist * scale,
  };
}

/**
 * Convert a region normalized to the comparison space into a region normalized
 * to one image's own logical space.
 */
export function cmpRegionToImageRegion(region, layout, imageRect, imageLogical) {
  const x0 = Math.max(region.x * layout.width, imageRect.x);
  const y0 = Math.max(region.y * layout.height, imageRect.y);
  const x1 = Math.min((region.x + region.width) * layout.width, imageRect.x + imageRect.width);
  const y1 = Math.min((region.y + region.height) * layout.height, imageRect.y + imageRect.height);
  if (x1 - x0 < 0.5 || y1 - y0 < 0.5) return null;
  const u0 = (x0 - imageRect.x) / imageRect.width;
  const v0 = (y0 - imageRect.y) / imageRect.height;
  const u1 = (x1 - imageRect.x) / imageRect.width;
  const v1 = (y1 - imageRect.y) / imageRect.height;
  return {
    x: clamp(u0, 0, 1),
    y: clamp(v0, 0, 1),
    width: clamp(u1 - u0, 0, 1),
    height: clamp(v1 - v0, 0, 1),
  };
}

/**
 * Convert a region normalized to one image's logical space into a rectangle in
 * the shared comparison coordinate space.
 */
export function imageRegionToCmpRect(region, imageRect, imageLogical) {
  const rx = region.x * imageRect.width;
  const ry = region.y * imageRect.height;
  const rw = region.width * imageRect.width;
  const rh = region.height * imageRect.height;
  // imageRect may be uniformly scaled (alignByWidth), ratio is proportional.
  void imageLogical;
  return { x: imageRect.x + rx, y: imageRect.y + ry, width: rw, height: rh };
}

export function rgbToHex(r, g, b) {
  const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** 3x3 average sample from an RGBA Uint8ClampedArray. */
export function sampleRgba(data, width, height, x, y, radius = 1) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  if (cx < 0 || cy < 0 || cx >= width || cy >= height) return null;
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  let count = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    const py = cy + dy;
    if (py < 0 || py >= height) continue;
    for (let dx = -radius; dx <= radius; dx++) {
      const px = cx + dx;
      if (px < 0 || px >= width) continue;
      const i = (py * width + px) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      a += data[i + 3];
      count++;
    }
  }
  if (count === 0) return null;
  const rgb = [r / count, g / count, b / count];
  return {
    r: rgb[0],
    g: rgb[1],
    b: rgb[2],
    a: a / count,
    hex: rgbToHex(rgb[0], rgb[1], rgb[2]),
    rgb: rgb.map((v) => Math.round(v)),
  };
}
