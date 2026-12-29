window.__ModuleLoader__.load({ id: "@local/presence-ui-review", factory(require) { var module = { exports: {} }; var exports = module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client-entry.jsx
var client_entry_exports = {};
__export(client_entry_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_entry_exports);

// src/panel.jsx
var import_react = require("react");

// src/geometry.js
var LOGICAL_WIDTH_MAP = {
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
  1500: 375
};
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function roundTo(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
function formatNumber(value, digits = 1) {
  if (!Number.isFinite(value)) return "\u2014";
  const rounded = roundTo(value, digits);
  return String(rounded);
}
function suggestLogicalWidth(pixelWidth) {
  const width = Number(pixelWidth);
  if (!Number.isFinite(width) || width <= 0) return 375;
  if (LOGICAL_WIDTH_MAP[width] !== void 0) return LOGICAL_WIDTH_MAP[width];
  if (width <= 600) return Math.round(width);
  return Math.max(1, Math.round(width / 3));
}
function normalizeLogicalWidth(value, fallback = 375) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return Math.round(number * 100) / 100;
}
function getLogicalSize(image, logicalWidth) {
  const width = normalizeLogicalWidth(logicalWidth, suggestLogicalWidth(image.width));
  const scale = image.width / width;
  return {
    width,
    height: image.height / scale,
    scale
  };
}
function getCompareLayout(designLogical, actualLogical, alignByWidth = false) {
  const cmpWidth = Math.max(designLogical.width, actualLogical.width);
  if (!alignByWidth) {
    const cmpHeight = Math.max(designLogical.height, actualLogical.height);
    return {
      width: cmpWidth,
      height: cmpHeight,
      designRect: { x: 0, y: 0, width: designLogical.width, height: designLogical.height },
      actualRect: { x: 0, y: 0, width: actualLogical.width, height: actualLogical.height }
    };
  }
  const designK = cmpWidth / designLogical.width;
  const actualK = cmpWidth / actualLogical.width;
  const designRect = {
    x: 0,
    y: 0,
    width: cmpWidth,
    height: designLogical.height * designK
  };
  const actualRect = {
    x: 0,
    y: 0,
    width: cmpWidth,
    height: actualLogical.height * actualK
  };
  return {
    width: cmpWidth,
    height: Math.max(designRect.height, actualRect.height),
    designRect,
    actualRect
  };
}
function getFitZoom(mode, viewportWidth, viewportHeight, layout, pad = 24, gap = 16) {
  const w = Math.max(1, viewportWidth);
  const h = Math.max(1, viewportHeight);
  if (mode === "side") {
    const paneWidth = Math.max(1, (w - gap) / 2);
    const candidates = [
      (paneWidth - pad * 2) / Math.max(1, layout.designRect.width),
      (paneWidth - pad * 2) / Math.max(1, layout.actualRect.width),
      (h - pad * 2) / Math.max(1, layout.designRect.height),
      (h - pad * 2) / Math.max(1, layout.actualRect.height)
    ];
    return clamp(Math.min(...candidates), 0.02, 8);
  }
  const fit = Math.min(
    (w - pad * 2) / Math.max(1, layout.width),
    (h - pad * 2) / Math.max(1, layout.height)
  );
  return clamp(fit, 0.02, 8);
}
function getDiffGridSize(layout, maxDimension = 1200) {
  const scale = Math.min(1, maxDimension / Math.max(1, layout.width), maxDimension / Math.max(1, layout.height));
  return {
    width: Math.max(1, Math.round(layout.width * scale)),
    height: Math.max(1, Math.round(layout.height * scale)),
    scale
  };
}
function placeBadge(box, width, height, bounds, placed, preferRight = false) {
  const left = box.x, right = box.x + box.width - width;
  const xs = preferRight ? [right, left] : [left, right];
  const ys = [box.y - height - 2, box.y + box.height + 2, box.y + 2];
  for (const y of ys) for (const x of xs) {
    const rect = { x: clamp(x, bounds.left, bounds.right - width), y: clamp(y, bounds.top, bounds.bottom - height), width, height };
    if (placed.some((p) => p.x < rect.x + width + 1 && p.x + p.width + 1 > rect.x && p.y < rect.y + height + 1 && p.y + p.height + 1 > rect.y)) continue;
    placed.push(rect);
    return rect;
  }
  return null;
}
function measureTwoPoints(a, b, scale) {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const dist = Math.hypot(dx, dy);
  return {
    dx,
    dy,
    dist,
    nativeDx: dx * scale,
    nativeDy: dy * scale,
    nativeDist: dist * scale
  };
}
function cmpRegionToImageRegion(region, layout, imageRect) {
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
    height: clamp(v1 - v0, 0, 1)
  };
}
function imageRegionToCmpRect(region, imageRect) {
  const rx = region.x * imageRect.width;
  const ry = region.y * imageRect.height;
  const rw = region.width * imageRect.width;
  const rh = region.height * imageRect.height;
  return { x: imageRect.x + rx, y: imageRect.y + ry, width: rw, height: rh };
}
function rgbToHex(r, g, b) {
  const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
function sampleRgba(data, width, height, x, y, radius = 1) {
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
  const rgb2 = [r / count, g / count, b / count];
  return {
    r: rgb2[0],
    g: rgb2[1],
    b: rgb2[2],
    a: a / count,
    hex: rgbToHex(rgb2[0], rgb2[1], rgb2[2]),
    rgb: rgb2.map((v) => Math.round(v))
  };
}

// virtual-diff-worker:virtual:diff-worker
var virtual_diff_worker_default = '(() => {\n  // src/geometry.js\n  function clamp(value, min, max) {\n    return Math.min(max, Math.max(min, value));\n  }\n\n  // src/elements.js\n  var rgb = (data, i) => data[i * 4] << 16 | data[i * 4 + 1] << 8 | data[i * 4 + 2];\n  function contrast(a, b) {\n    return Math.max(Math.abs((a >> 16) - (b >> 16)), Math.abs((a >> 8 & 255) - (b >> 8 & 255)), Math.abs((a & 255) - (b & 255)));\n  }\n  function extract(data, w, h, clip) {\n    const { right, top, bottom } = clip;\n    const owner = new Int32Array(w * h), queue = new Int32Array(w * h);\n    const elements = [], glyphs = [];\n    const cols = Math.ceil(w / 32), density = new Uint16Array(cols * Math.ceil(h / 32));\n    const tile = (x, y) => Math.floor(y / 32) * cols + Math.floor(x / 32);\n    let label = 0;\n    for (let y = top; y < bottom; y++) for (let x = 0; x < right; x++) {\n      let add = function(i) {\n        if (!owner[i] && contrast(color, rgb(data, i)) <= 8) {\n          queue[n++] = i;\n          owner[i] = label;\n        }\n      };\n      const start = y * w + x;\n      if (owner[start]) continue;\n      const color = rgb(data, start);\n      owner[start] = ++label;\n      let n = 1, left = x, end = x, last = y;\n      queue[0] = start;\n      for (let k = 0; k < n; k++) {\n        const i = queue[k], col = i % w, row = Math.floor(i / w);\n        left = Math.min(left, col);\n        end = Math.max(end, col);\n        last = Math.max(last, row);\n        if (col > 0) add(i - 1);\n        if (col + 1 < right) add(i + 1);\n        if (row > top) add(i - w);\n        if (row + 1 < bottom) add(i + w);\n      }\n      const width = end - left + 1, height = last - y + 1;\n      if (n < 2 || width >= right * 0.96 && height >= (bottom - top) * 0.96) continue;\n      const fill = n / (width * height);\n      const part = { x: left, y, width, height, color, labels: [label], n };\n      if (width >= 5 && height >= 5 && fill < 0.5 && n >= 1.6 * (width + height)) {\n        let sides = 0;\n        for (let xx = left; xx <= end; xx++) sides += Number(owner[y * w + xx] === label) + Number(owner[last * w + xx] === label);\n        for (let yy = y; yy <= last; yy++) sides += Number(owner[yy * w + left] === label) + Number(owner[yy * w + end] === label);\n        if (sides > 1.35 * (width + height)) {\n          elements.push({ ...part, kind: "border" });\n          continue;\n        }\n      }\n      if (fill >= 0.64 && (width >= 24 || height >= 36 || width >= 14 && height >= 14)) {\n        elements.push({ ...part, kind: "fill" });\n      } else if (height <= 40 && width <= 38 && ++density[tile(left, y)] <= 140) glyphs.push(part);\n    }\n    const lines = [];\n    for (const part of glyphs.sort((a, b) => a.x - b.x || a.y - b.y)) {\n      if (density[tile(part.x, part.y)] > 140) continue;\n      let line;\n      for (let k = lines.length - 1; k >= 0 && k >= lines.length - 80; k--) {\n        const l = lines[k];\n        const overlap = Math.min(l.y + l.height, part.y + part.height) - Math.max(l.y, part.y);\n        const gap = Math.max(l.x - part.x - part.width, part.x - l.x - l.width);\n        if (Math.max(l.y + l.height, part.y + part.height) - Math.min(l.y, part.y) > 40) continue;\n        if (overlap >= 0.45 * Math.min(l.height, part.height) && gap <= Math.max(9, l.height * 0.7)) {\n          line = l;\n          break;\n        }\n      }\n      if (!line) {\n        lines.push({ ...part, kind: "detail" });\n        continue;\n      }\n      const x = Math.min(line.x, part.x);\n      line.width = Math.max(line.x + line.width, part.x + part.width) - x;\n      line.x = x;\n      const top2 = Math.min(line.y, part.y);\n      line.height = Math.max(line.y + line.height, part.y + part.height) - top2;\n      line.y = top2;\n      line.n += part.n;\n      line.labels.push(...part.labels);\n      if (line.labels.length >= 3) line.kind = "line";\n    }\n    for (let i = 0; i < lines.length; i++) {\n      const a = lines[i];\n      for (let j = i + 1; j < lines.length && lines[j].x <= a.x + a.width + 9; ) {\n        const b = lines[j];\n        const gap = Math.max(a.y - b.y - b.height, b.y - a.y - a.height);\n        if (Math.max(a.y + a.height, b.y + b.height) - Math.min(a.y, b.y) > 40 || gap >= 0 && !(gap <= 3 && Math.min(a.height, b.height) <= 3 && b.x < a.x + a.width)) {\n          j++;\n          continue;\n        }\n        const top2 = Math.min(a.y, b.y);\n        a.height = Math.max(a.y + a.height, b.y + b.height) - top2;\n        a.y = top2;\n        a.width = Math.max(a.width, b.x + b.width - a.x);\n        a.labels.push(...b.labels);\n        a.n += b.n;\n        if (a.labels.length >= 3) a.kind = "line";\n        lines.splice(j, 1);\n      }\n    }\n    for (const line of lines) {\n      if (line.n < 12 || line.width < 3 || line.height < 3) continue;\n      const labels = new Set(line.labels), counts = /* @__PURE__ */ new Map();\n      const bg = rgb(data, line.y * w + Math.max(0, line.x - 2));\n      let best = 0, inkLeft = right, inkRight = -1, inkTop = bottom, inkBottom = -1;\n      for (let y = line.y; y < line.y + line.height; y++) for (let x = line.x; x < line.x + line.width; x++) {\n        const i = y * w + x;\n        if (!labels.has(owner[i])) continue;\n        const color = rgb(data, i), count = (counts.get(color) || 0) + 1;\n        const delta = contrast(color, bg);\n        if (delta < 36) continue;\n        inkLeft = Math.min(inkLeft, x);\n        inkRight = Math.max(inkRight, x);\n        inkTop = Math.min(inkTop, y);\n        inkBottom = Math.max(inkBottom, y);\n        counts.set(color, count);\n        const weight = delta * delta * Math.sqrt(count);\n        if (weight > best) {\n          line.color = color;\n          best = weight;\n        }\n      }\n      if (line.kind === "line" && inkRight >= inkLeft) Object.assign(line, { x: inkLeft, y: inkTop, width: inkRight - inkLeft + 1, height: inkBottom - inkTop + 1 });\n      elements.push(line);\n    }\n    return { owner, elements };\n  }\n  function score(a, b) {\n    if (a.kind !== b.kind) return Infinity;\n    const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);\n    const dw = Math.abs(a.width - b.width) / Math.max(a.width, b.width);\n    const dh = Math.abs(a.height - b.height) / Math.max(a.height, b.height);\n    if (dx > Math.max(40, a.width / 2) || dy > Math.max(40, a.height / 2) || dw > 0.6 || dh > 0.6) return Infinity;\n    return (dx + dy) / 40 + dw + dh + contrast(a.color, b.color) / 360;\n  }\n  function matchElements(design, actual, w, h, clip, heat, threshold) {\n    const a = extract(design, w, h, clip), b = extract(actual, w, h, clip);\n    if (a.elements.length + b.elements.length > 1800) return { regions: [], residual: heat };\n    const pairs = [];\n    for (const left of a.elements) for (const right of b.elements) {\n      const cost = score(left, right);\n      if (cost < 1.6) pairs.push({ left, right, cost });\n    }\n    pairs.sort((p, q) => p.cost - q.cost);\n    const used = /* @__PURE__ */ new Set(), groups = [];\n    for (const { left, right } of pairs) {\n      if (used.has(left) || used.has(right)) continue;\n      used.add(left);\n      used.add(right);\n      groups.push([left, right]);\n    }\n    for (const left of a.elements) if (!used.has(left)) groups.push([left, null]);\n    for (const right of b.elements) if (!used.has(right)) groups.push([null, right]);\n    const residual = heat.slice(), regions = [];\n    const seen = new Uint8Array(w * h), indices = new Int32Array(w * h);\n    let count = 0;\n    const norm = (r) => r && { x: r.x / w, y: r.y / h, width: r.width / w, height: r.height / h };\n    function measure(el, side) {\n      if (!el) return;\n      const labels = new Set(el.labels);\n      for (let y = el.y; y < el.y + el.height; y++) for (let x = el.x; x < el.x + el.width; x++) {\n        const i = y * w + x;\n        if (!seen[i] && residual[4 * i + 3] && labels.has(side.owner[i])) {\n          seen[i] = 1;\n          indices[count++] = i;\n        }\n      }\n    }\n    for (const [left, right] of groups) {\n      const el = right || left;\n      const changed = [];\n      if (!left || !right) changed.push(left ? "missing" : "added");\n      else {\n        if (left.x !== right.x || left.y !== right.y) changed.push("position");\n        if (left.width !== right.width || left.height !== right.height) changed.push("size");\n        const colorTolerance = clip.resampled && el.kind === "line" ? Math.max(32, threshold) : threshold;\n        if (contrast(left.color, right.color) > colorTolerance) changed.push("color");\n      }\n      if (!changed.length) continue;\n      count = 0;\n      measure(left, a);\n      measure(right, b);\n      for (let k = 0; k < count; k++) seen[indices[k]] = 0;\n      if (count < Math.min(12, Math.ceil(el.n * 0.4))) continue;\n      for (let k = 0; k < count; k++) residual[4 * indices[k] + 3] = 0;\n      if (el.kind === "line") for (const box of [left, right]) {\n        if (!box) continue;\n        for (let y = box.y; y < box.y + box.height; y++) {\n          for (let x = box.x; x < box.x + box.width; x++) residual[4 * (y * w + x) + 3] = 0;\n        }\n      }\n      const region = {\n        ...norm(el),\n        kind: el.kind,\n        design: norm(left),\n        actual: norm(right),\n        colors: [left?.color, right?.color],\n        changed,\n        pixels: count\n      };\n      regions.push(region);\n    }\n    return { regions, residual };\n  }\n\n  // src/diff.js\n  function readOptions(options) {\n    return {\n      threshold: clamp(Number(options.threshold ?? 28), 1, 254),\n      ignoreTop: Math.max(0, Math.round(Number(options.ignoreTop ?? 0))),\n      ignoreBottom: Math.max(0, Math.round(Number(options.ignoreBottom ?? 0))),\n      blockSize: Math.max(2, Math.round(Number(options.blockSize ?? 8))),\n      minBlockPixels: Math.max(1, Math.round(Number(options.minBlockPixels ?? 5))),\n      minRegionPixels: Math.max(1, Math.round(Number(options.minRegionPixels ?? 12))),\n      maxRegions: Math.max(1, Math.round(Number(options.maxRegions ?? 12)))\n    };\n  }\n  function computeDiff(designData, actualData, width, height, options = {}) {\n    const opts = readOptions(options);\n    const w = Math.max(1, Math.round(width));\n    const h = Math.max(1, Math.round(height));\n    const expected = w * h * 4;\n    if (designData.length !== expected || actualData.length !== expected) {\n      throw new Error("computeDiff: image buffers do not match width*height*4");\n    }\n    const heat = new Uint8ClampedArray(expected);\n    const topRow = clamp(opts.ignoreTop, 0, h);\n    const bottomRow = Math.max(topRow, Math.min(h, options.overlapHeight ?? h) - clamp(opts.ignoreBottom, 0, h));\n    const right = clamp(options.overlapWidth ?? w, 0, w);\n    const bs = opts.blockSize;\n    const bw = Math.ceil(w / bs);\n    const bh = Math.ceil(h / bs);\n    const blockCounts = new Uint32Array(bw * bh);\n    let changedPixels = 0;\n    let comparedPixels = 0;\n    const { threshold } = opts;\n    function similarNeighbour(data, other, x, y) {\n      const j = 4 * (y * w + x);\n      for (let row = Math.max(y - 1, topRow); row <= Math.min(y + 1, bottomRow - 1); row++) {\n        for (let col = Math.max(x - 1, 0); col <= Math.min(x + 1, right - 1); col++) {\n          const k = 4 * (row * w + col);\n          if (Math.max(Math.abs(data[j] - other[k]), Math.abs(data[j + 1] - other[k + 1]), Math.abs(data[j + 2] - other[k + 2])) <= threshold) return true;\n        }\n      }\n      return false;\n    }\n    for (let y = topRow; y < bottomRow; y++) {\n      for (let x = 0; x < right; x++) {\n        const i = (y * w + x) * 4;\n        const dr = Math.abs(designData[i] - actualData[i]);\n        const dg = Math.abs(designData[i + 1] - actualData[i + 1]);\n        const db = Math.abs(designData[i + 2] - actualData[i + 2]);\n        const da = Math.abs((designData[i + 3] ?? 255) - (actualData[i + 3] ?? 255));\n        let d = Math.max(dr, dg, db);\n        if (da > 0) d = Math.max(d, da);\n        comparedPixels++;\n        if (d <= threshold) continue;\n        if (options.resampled && (d < 32 || similarNeighbour(designData, actualData, x, y) && similarNeighbour(actualData, designData, x, y))) continue;\n        changedPixels++;\n        const t = clamp((d - threshold) / (255 - threshold), 0, 1);\n        heat[i] = 255;\n        heat[i + 1] = Math.round(196 - 151 * t);\n        heat[i + 2] = Math.round(0 + 60 * t);\n        heat[i + 3] = Math.round(150 + 85 * t);\n      }\n    }\n    const clip = { top: topRow, bottom: bottomRow, right, resampled: options.resampled };\n    const { regions, residual } = changedPixels ? matchElements(designData, actualData, w, h, clip, heat, threshold) : { regions: [], residual: heat };\n    for (let y = topRow; y < bottomRow; y++) {\n      for (let x = 0; x < right; x++) {\n        if (!residual[4 * (y * w + x) + 3]) continue;\n        const bx = Math.floor(x / bs);\n        const by = Math.floor(y / bs);\n        blockCounts[by * bw + bx]++;\n      }\n    }\n    const marked = new Uint8Array(bw * bh);\n    for (let i = 0; i < blockCounts.length; i++) {\n      if (blockCounts[i] >= opts.minBlockPixels) marked[i] = 1;\n    }\n    const visited = new Uint8Array(bw * bh);\n    const stack = [];\n    for (let by = 0; by < bh; by++) {\n      for (let bx = 0; bx < bw; bx++) {\n        const start = by * bw + bx;\n        if (!marked[start] || visited[start]) continue;\n        let minBx = bx;\n        let maxBx = bx;\n        let minBy = by;\n        let maxBy = by;\n        let pixels = 0;\n        let blocks = 0;\n        stack.length = 0;\n        stack.push(start);\n        visited[start] = 1;\n        while (stack.length > 0) {\n          const idx = stack.pop();\n          const cx = idx % bw;\n          const cy = Math.floor(idx / bw);\n          blocks++;\n          pixels += blockCounts[idx];\n          if (cx < minBx) minBx = cx;\n          if (cx > maxBx) maxBx = cx;\n          if (cy < minBy) minBy = cy;\n          if (cy > maxBy) maxBy = cy;\n          const neighbors = [\n            cx > 0 ? idx - 1 : -1,\n            cx < bw - 1 ? idx + 1 : -1,\n            cy > 0 ? idx - bw : -1,\n            cy < bh - 1 ? idx + bw : -1\n          ];\n          for (const n of neighbors) {\n            if (n < 0 || visited[n] || !marked[n]) continue;\n            visited[n] = 1;\n            stack.push(n);\n          }\n        }\n        if (pixels < opts.minRegionPixels) continue;\n        let x0 = w, y0 = h, x1 = 0, y1 = 0;\n        for (let y = minBy * bs; y < Math.min((maxBy + 1) * bs, bottomRow); y++) {\n          for (let x = minBx * bs; x < Math.min((maxBx + 1) * bs, right); x++) {\n            if (!residual[4 * (y * w + x) + 3]) continue;\n            x0 = Math.min(x0, x);\n            x1 = Math.max(x1, x + 1);\n            y0 = Math.min(y0, y);\n            y1 = Math.max(y1, y + 1);\n          }\n        }\n        if (x1 - x0 < 1 || y1 - y0 < 1) continue;\n        regions.push({\n          x: x0 / w,\n          y: y0 / h,\n          width: (x1 - x0) / w,\n          height: (y1 - y0) / h,\n          pixels,\n          blocks\n        });\n      }\n    }\n    regions.sort((a, b) => Number(!!b.kind) - Number(!!a.kind) || b.pixels - a.pixels);\n    return {\n      width: w,\n      height: h,\n      changedPixels,\n      comparedPixels,\n      regions: regions.slice(0, opts.maxRegions),\n      heat\n    };\n  }\n\n  // src/diff-worker.js\n  self.onmessage = (event) => {\n    const { id, design, actual, width, height, options } = event.data;\n    try {\n      const result = computeDiff(design, actual, width, height, options);\n      self.postMessage({ id, ok: true, result }, [result.heat.buffer]);\n    } catch (error) {\n      self.postMessage({ id, ok: false, error: String(error?.message || error) });\n    }\n  };\n})();\n';

// src/elements.js
var rgb = (data, i) => data[i * 4] << 16 | data[i * 4 + 1] << 8 | data[i * 4 + 2];
function contrast(a, b) {
  return Math.max(Math.abs((a >> 16) - (b >> 16)), Math.abs((a >> 8 & 255) - (b >> 8 & 255)), Math.abs((a & 255) - (b & 255)));
}
function extract(data, w, h, clip) {
  const { right, top, bottom } = clip;
  const owner = new Int32Array(w * h), queue = new Int32Array(w * h);
  const elements = [], glyphs = [];
  const cols = Math.ceil(w / 32), density = new Uint16Array(cols * Math.ceil(h / 32));
  const tile = (x, y) => Math.floor(y / 32) * cols + Math.floor(x / 32);
  let label = 0;
  for (let y = top; y < bottom; y++) for (let x = 0; x < right; x++) {
    let add = function(i) {
      if (!owner[i] && contrast(color, rgb(data, i)) <= 8) {
        queue[n++] = i;
        owner[i] = label;
      }
    };
    const start = y * w + x;
    if (owner[start]) continue;
    const color = rgb(data, start);
    owner[start] = ++label;
    let n = 1, left = x, end = x, last = y;
    queue[0] = start;
    for (let k = 0; k < n; k++) {
      const i = queue[k], col = i % w, row = Math.floor(i / w);
      left = Math.min(left, col);
      end = Math.max(end, col);
      last = Math.max(last, row);
      if (col > 0) add(i - 1);
      if (col + 1 < right) add(i + 1);
      if (row > top) add(i - w);
      if (row + 1 < bottom) add(i + w);
    }
    const width = end - left + 1, height = last - y + 1;
    if (n < 2 || width >= right * 0.96 && height >= (bottom - top) * 0.96) continue;
    const fill = n / (width * height);
    const part = { x: left, y, width, height, color, labels: [label], n };
    if (width >= 5 && height >= 5 && fill < 0.5 && n >= 1.6 * (width + height)) {
      let sides = 0;
      for (let xx = left; xx <= end; xx++) sides += Number(owner[y * w + xx] === label) + Number(owner[last * w + xx] === label);
      for (let yy = y; yy <= last; yy++) sides += Number(owner[yy * w + left] === label) + Number(owner[yy * w + end] === label);
      if (sides > 1.35 * (width + height)) {
        elements.push({ ...part, kind: "border" });
        continue;
      }
    }
    if (fill >= 0.64 && (width >= 24 || height >= 36 || width >= 14 && height >= 14)) {
      elements.push({ ...part, kind: "fill" });
    } else if (height <= 40 && width <= 38 && ++density[tile(left, y)] <= 140) glyphs.push(part);
  }
  const lines = [];
  for (const part of glyphs.sort((a, b) => a.x - b.x || a.y - b.y)) {
    if (density[tile(part.x, part.y)] > 140) continue;
    let line;
    for (let k = lines.length - 1; k >= 0 && k >= lines.length - 80; k--) {
      const l = lines[k];
      const overlap = Math.min(l.y + l.height, part.y + part.height) - Math.max(l.y, part.y);
      const gap = Math.max(l.x - part.x - part.width, part.x - l.x - l.width);
      if (Math.max(l.y + l.height, part.y + part.height) - Math.min(l.y, part.y) > 40) continue;
      if (overlap >= 0.45 * Math.min(l.height, part.height) && gap <= Math.max(9, l.height * 0.7)) {
        line = l;
        break;
      }
    }
    if (!line) {
      lines.push({ ...part, kind: "detail" });
      continue;
    }
    const x = Math.min(line.x, part.x);
    line.width = Math.max(line.x + line.width, part.x + part.width) - x;
    line.x = x;
    const top2 = Math.min(line.y, part.y);
    line.height = Math.max(line.y + line.height, part.y + part.height) - top2;
    line.y = top2;
    line.n += part.n;
    line.labels.push(...part.labels);
    if (line.labels.length >= 3) line.kind = "line";
  }
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i];
    for (let j = i + 1; j < lines.length && lines[j].x <= a.x + a.width + 9; ) {
      const b = lines[j];
      const gap = Math.max(a.y - b.y - b.height, b.y - a.y - a.height);
      if (Math.max(a.y + a.height, b.y + b.height) - Math.min(a.y, b.y) > 40 || gap >= 0 && !(gap <= 3 && Math.min(a.height, b.height) <= 3 && b.x < a.x + a.width)) {
        j++;
        continue;
      }
      const top2 = Math.min(a.y, b.y);
      a.height = Math.max(a.y + a.height, b.y + b.height) - top2;
      a.y = top2;
      a.width = Math.max(a.width, b.x + b.width - a.x);
      a.labels.push(...b.labels);
      a.n += b.n;
      if (a.labels.length >= 3) a.kind = "line";
      lines.splice(j, 1);
    }
  }
  for (const line of lines) {
    if (line.n < 12 || line.width < 3 || line.height < 3) continue;
    const labels = new Set(line.labels), counts = /* @__PURE__ */ new Map();
    const bg = rgb(data, line.y * w + Math.max(0, line.x - 2));
    let best = 0, inkLeft = right, inkRight = -1, inkTop = bottom, inkBottom = -1;
    for (let y = line.y; y < line.y + line.height; y++) for (let x = line.x; x < line.x + line.width; x++) {
      const i = y * w + x;
      if (!labels.has(owner[i])) continue;
      const color = rgb(data, i), count = (counts.get(color) || 0) + 1;
      const delta = contrast(color, bg);
      if (delta < 36) continue;
      inkLeft = Math.min(inkLeft, x);
      inkRight = Math.max(inkRight, x);
      inkTop = Math.min(inkTop, y);
      inkBottom = Math.max(inkBottom, y);
      counts.set(color, count);
      const weight = delta * delta * Math.sqrt(count);
      if (weight > best) {
        line.color = color;
        best = weight;
      }
    }
    if (line.kind === "line" && inkRight >= inkLeft) Object.assign(line, { x: inkLeft, y: inkTop, width: inkRight - inkLeft + 1, height: inkBottom - inkTop + 1 });
    elements.push(line);
  }
  return { owner, elements };
}
function score(a, b) {
  if (a.kind !== b.kind) return Infinity;
  const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
  const dw = Math.abs(a.width - b.width) / Math.max(a.width, b.width);
  const dh = Math.abs(a.height - b.height) / Math.max(a.height, b.height);
  if (dx > Math.max(40, a.width / 2) || dy > Math.max(40, a.height / 2) || dw > 0.6 || dh > 0.6) return Infinity;
  return (dx + dy) / 40 + dw + dh + contrast(a.color, b.color) / 360;
}
function matchElements(design, actual, w, h, clip, heat, threshold) {
  const a = extract(design, w, h, clip), b = extract(actual, w, h, clip);
  if (a.elements.length + b.elements.length > 1800) return { regions: [], residual: heat };
  const pairs = [];
  for (const left of a.elements) for (const right of b.elements) {
    const cost = score(left, right);
    if (cost < 1.6) pairs.push({ left, right, cost });
  }
  pairs.sort((p, q) => p.cost - q.cost);
  const used = /* @__PURE__ */ new Set(), groups = [];
  for (const { left, right } of pairs) {
    if (used.has(left) || used.has(right)) continue;
    used.add(left);
    used.add(right);
    groups.push([left, right]);
  }
  for (const left of a.elements) if (!used.has(left)) groups.push([left, null]);
  for (const right of b.elements) if (!used.has(right)) groups.push([null, right]);
  const residual = heat.slice(), regions = [];
  const seen = new Uint8Array(w * h), indices = new Int32Array(w * h);
  let count = 0;
  const norm = (r) => r && { x: r.x / w, y: r.y / h, width: r.width / w, height: r.height / h };
  function measure(el, side) {
    if (!el) return;
    const labels = new Set(el.labels);
    for (let y = el.y; y < el.y + el.height; y++) for (let x = el.x; x < el.x + el.width; x++) {
      const i = y * w + x;
      if (!seen[i] && residual[4 * i + 3] && labels.has(side.owner[i])) {
        seen[i] = 1;
        indices[count++] = i;
      }
    }
  }
  for (const [left, right] of groups) {
    const el = right || left;
    const changed = [];
    if (!left || !right) changed.push(left ? "missing" : "added");
    else {
      if (left.x !== right.x || left.y !== right.y) changed.push("position");
      if (left.width !== right.width || left.height !== right.height) changed.push("size");
      const colorTolerance = clip.resampled && el.kind === "line" ? Math.max(32, threshold) : threshold;
      if (contrast(left.color, right.color) > colorTolerance) changed.push("color");
    }
    if (!changed.length) continue;
    count = 0;
    measure(left, a);
    measure(right, b);
    for (let k = 0; k < count; k++) seen[indices[k]] = 0;
    if (count < Math.min(12, Math.ceil(el.n * 0.4))) continue;
    for (let k = 0; k < count; k++) residual[4 * indices[k] + 3] = 0;
    if (el.kind === "line") for (const box of [left, right]) {
      if (!box) continue;
      for (let y = box.y; y < box.y + box.height; y++) {
        for (let x = box.x; x < box.x + box.width; x++) residual[4 * (y * w + x) + 3] = 0;
      }
    }
    const region = {
      ...norm(el),
      kind: el.kind,
      design: norm(left),
      actual: norm(right),
      colors: [left?.color, right?.color],
      changed,
      pixels: count
    };
    regions.push(region);
  }
  return { regions, residual };
}

// src/diff.js
function readOptions(options) {
  return {
    threshold: clamp(Number(options.threshold ?? 28), 1, 254),
    ignoreTop: Math.max(0, Math.round(Number(options.ignoreTop ?? 0))),
    ignoreBottom: Math.max(0, Math.round(Number(options.ignoreBottom ?? 0))),
    blockSize: Math.max(2, Math.round(Number(options.blockSize ?? 8))),
    minBlockPixels: Math.max(1, Math.round(Number(options.minBlockPixels ?? 5))),
    minRegionPixels: Math.max(1, Math.round(Number(options.minRegionPixels ?? 12))),
    maxRegions: Math.max(1, Math.round(Number(options.maxRegions ?? 12)))
  };
}
function computeDiff(designData, actualData, width, height, options = {}) {
  const opts = readOptions(options);
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const expected = w * h * 4;
  if (designData.length !== expected || actualData.length !== expected) {
    throw new Error("computeDiff: image buffers do not match width*height*4");
  }
  const heat = new Uint8ClampedArray(expected);
  const topRow = clamp(opts.ignoreTop, 0, h);
  const bottomRow = Math.max(topRow, Math.min(h, options.overlapHeight ?? h) - clamp(opts.ignoreBottom, 0, h));
  const right = clamp(options.overlapWidth ?? w, 0, w);
  const bs = opts.blockSize;
  const bw = Math.ceil(w / bs);
  const bh = Math.ceil(h / bs);
  const blockCounts = new Uint32Array(bw * bh);
  let changedPixels = 0;
  let comparedPixels = 0;
  const { threshold } = opts;
  function similarNeighbour(data, other, x, y) {
    const j = 4 * (y * w + x);
    for (let row = Math.max(y - 1, topRow); row <= Math.min(y + 1, bottomRow - 1); row++) {
      for (let col = Math.max(x - 1, 0); col <= Math.min(x + 1, right - 1); col++) {
        const k = 4 * (row * w + col);
        if (Math.max(Math.abs(data[j] - other[k]), Math.abs(data[j + 1] - other[k + 1]), Math.abs(data[j + 2] - other[k + 2])) <= threshold) return true;
      }
    }
    return false;
  }
  for (let y = topRow; y < bottomRow; y++) {
    for (let x = 0; x < right; x++) {
      const i = (y * w + x) * 4;
      const dr = Math.abs(designData[i] - actualData[i]);
      const dg = Math.abs(designData[i + 1] - actualData[i + 1]);
      const db = Math.abs(designData[i + 2] - actualData[i + 2]);
      const da = Math.abs((designData[i + 3] ?? 255) - (actualData[i + 3] ?? 255));
      let d = Math.max(dr, dg, db);
      if (da > 0) d = Math.max(d, da);
      comparedPixels++;
      if (d <= threshold) continue;
      if (options.resampled && (d < 32 || similarNeighbour(designData, actualData, x, y) && similarNeighbour(actualData, designData, x, y))) continue;
      changedPixels++;
      const t = clamp((d - threshold) / (255 - threshold), 0, 1);
      heat[i] = 255;
      heat[i + 1] = Math.round(196 - 151 * t);
      heat[i + 2] = Math.round(0 + 60 * t);
      heat[i + 3] = Math.round(150 + 85 * t);
    }
  }
  const clip = { top: topRow, bottom: bottomRow, right, resampled: options.resampled };
  const { regions, residual } = changedPixels ? matchElements(designData, actualData, w, h, clip, heat, threshold) : { regions: [], residual: heat };
  for (let y = topRow; y < bottomRow; y++) {
    for (let x = 0; x < right; x++) {
      if (!residual[4 * (y * w + x) + 3]) continue;
      const bx = Math.floor(x / bs);
      const by = Math.floor(y / bs);
      blockCounts[by * bw + bx]++;
    }
  }
  const marked = new Uint8Array(bw * bh);
  for (let i = 0; i < blockCounts.length; i++) {
    if (blockCounts[i] >= opts.minBlockPixels) marked[i] = 1;
  }
  const visited = new Uint8Array(bw * bh);
  const stack = [];
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const start = by * bw + bx;
      if (!marked[start] || visited[start]) continue;
      let minBx = bx;
      let maxBx = bx;
      let minBy = by;
      let maxBy = by;
      let pixels = 0;
      let blocks = 0;
      stack.length = 0;
      stack.push(start);
      visited[start] = 1;
      while (stack.length > 0) {
        const idx = stack.pop();
        const cx = idx % bw;
        const cy = Math.floor(idx / bw);
        blocks++;
        pixels += blockCounts[idx];
        if (cx < minBx) minBx = cx;
        if (cx > maxBx) maxBx = cx;
        if (cy < minBy) minBy = cy;
        if (cy > maxBy) maxBy = cy;
        const neighbors = [
          cx > 0 ? idx - 1 : -1,
          cx < bw - 1 ? idx + 1 : -1,
          cy > 0 ? idx - bw : -1,
          cy < bh - 1 ? idx + bw : -1
        ];
        for (const n of neighbors) {
          if (n < 0 || visited[n] || !marked[n]) continue;
          visited[n] = 1;
          stack.push(n);
        }
      }
      if (pixels < opts.minRegionPixels) continue;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = minBy * bs; y < Math.min((maxBy + 1) * bs, bottomRow); y++) {
        for (let x = minBx * bs; x < Math.min((maxBx + 1) * bs, right); x++) {
          if (!residual[4 * (y * w + x) + 3]) continue;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x + 1);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y + 1);
        }
      }
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      regions.push({
        x: x0 / w,
        y: y0 / h,
        width: (x1 - x0) / w,
        height: (y1 - y0) / h,
        pixels,
        blocks
      });
    }
  }
  regions.sort((a, b) => Number(!!b.kind) - Number(!!a.kind) || b.pixels - a.pixels);
  return {
    width: w,
    height: h,
    changedPixels,
    comparedPixels,
    regions: regions.slice(0, opts.maxRegions),
    heat
  };
}

// src/diff-runner.js
function createDiffRunner() {
  let worker = null;
  let workerUrl = null;
  let workerBroken = false;
  let sequence = 0;
  const pending = /* @__PURE__ */ new Map();
  function failPending(error) {
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  }
  function ensureWorker() {
    if (worker || workerBroken) return worker;
    if (typeof Worker === "undefined" || typeof Blob === "undefined" || typeof URL?.createObjectURL !== "function") {
      workerBroken = true;
      return null;
    }
    try {
      workerUrl = URL.createObjectURL(new Blob([virtual_diff_worker_default], { type: "text/javascript" }));
      worker = new Worker(workerUrl);
      worker.onmessage = (event) => {
        const { id, ok, result, error } = event.data || {};
        const entry = pending.get(id);
        if (!entry) return;
        pending.delete(id);
        if (ok) entry.resolve(result);
        else entry.reject(new Error(error || "diff worker failed"));
      };
      worker.onerror = () => {
        workerBroken = true;
        const failed = worker;
        worker = null;
        failed?.terminate?.();
        failPending(new Error("diff worker crashed"));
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
          activeWorker.postMessage({ id, design, actual, width, height, options });
        } catch {
          pending.delete(id);
          Promise.resolve().then(() => computeDiff(design, actual, width, height, options)).then(resolve, reject);
        }
      });
    },
    dispose() {
      failPending(new Error("diff runner disposed"));
      try {
        worker?.terminate?.();
      } catch {
      }
      worker = null;
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
        workerUrl = null;
      }
    }
  };
}

// src/annotations.js
var hex = (value) => `#${value.toString(16).padStart(6, "0").toUpperCase()}`;
function annotate(region, layout, lang = "zh") {
  const text = (zh2, en2) => lang === "zh" ? zh2 : en2;
  const { kind, changed = [], colors = [] } = region;
  const map = (box, rect) => box && cmpRegionToImageRegion(box, layout, rect);
  const designRegion = map(kind ? region.design : region, layout.designRect);
  const actualRegion = map(kind ? region.actual : region, layout.actualRect);
  const size = (r) => `${formatNumber(r.width * layout.width)}\xD7${formatNumber(r.height * layout.height)}`;
  const type = {
    line: text("\u7591\u4F3C\u6587\u5B57\u884C", "Text-like row"),
    border: text("\u8FB9\u6846", "Outline"),
    fill: text("\u8272\u5757", "Fill"),
    detail: text("\u5C40\u90E8\u56FE\u5F62", "Graphic")
  }[kind] || text("\u5C40\u90E8\u5185\u5BB9", "Local detail");
  const notes = [], fixes = [], tags = [];
  const { design: d, actual: a } = region;
  const horizontal = region.x + region.width / 2, vertical = region.y + region.height / 2;
  const place = (vertical < 1 / 3 ? text("\u4E0A", "Top ") : vertical < 2 / 3 ? text("\u4E2D", "Middle ") : text("\u4E0B", "Bottom ")) + (horizontal < 1 / 3 ? text("\u5DE6", "left") : horizontal < 2 / 3 ? text("\u90E8", "center") : text("\u53F3", "right"));
  let category = "visual";
  if (!kind) {
    notes.push(text(
      `\u5DE6 ${formatNumber(region.x * layout.width)}\u3001\u9876 ${formatNumber(region.y * layout.height)}\uFF0C\u53D8\u5316\u8303\u56F4 ${size(region)}\uFF0C${region.pixels} \u4E2A\u91C7\u6837\u70B9\u4E0D\u540C`,
      `Left ${formatNumber(region.x * layout.width)}, top ${formatNumber(region.y * layout.height)} \xB7 ${size(region)} \xB7 ${region.pixels} differing samples`
    ));
    fixes.push(text("\u8F6E\u5ED3\u672A\u53EF\u9760\u914D\u5BF9\uFF0C\u8BF7\u6838\u5BF9\u56FE\u6848\u3001\u6587\u6848\u6216\u6E32\u67D3\u5DEE\u5F02", "Unmatched edges: check imagery, copy and rendering"));
  } else if (!d || !a) {
    category = "content";
    tags.push(d ? text("\u7591\u4F3C\u7F3A\u5931", "Possibly missing") : text("\u7591\u4F3C\u65B0\u589E", "Possibly added"));
    notes.push(`${d ? text("\u4EC5\u8BBE\u8BA1\u7A3F", "Design only") : text("\u4EC5\u5B9E\u73B0\u7A3F", "Implementation only")} \xB7 ${size(d || a)} \xB7 ${hex(colors[d ? 0 : 1])}`);
    fixes.push(text("\u6838\u5BF9\u53EF\u89C1\u6761\u4EF6\u53CA\u9875\u9762\u72B6\u6001", "Check visibility and page state"));
  } else {
    if (changed.includes("position")) {
      category = "layout";
      tags.push(text("\u4F4D\u7F6E", "Position"));
      const dx = (a.x - d.x) * layout.width, dy = (a.y - d.y) * layout.height;
      const direction = (x, y) => [
        Math.abs(x) > 0.01 && `${x > 0 ? text("\u5411\u53F3", "right ") : text("\u5411\u5DE6", "left ")}${formatNumber(Math.abs(x))}`,
        Math.abs(y) > 0.01 && `${y > 0 ? text("\u5411\u4E0B", "down ") : text("\u5411\u4E0A", "up ")}${formatNumber(Math.abs(y))}`
      ].filter(Boolean).join(" \xB7 ");
      notes.push(text("\u5DE6\u4E0A\u89D2\u504F\u79FB\uFF1A", "Origin shift: ") + direction(dx, dy));
      fixes.push(text("\u5DE6\u4E0A\u89D2\u8C03\u56DE\uFF1A", "Move origin ") + direction(-dx, -dy));
    }
    if (changed.includes("size")) {
      category = "size";
      tags.push(text("\u5C3A\u5BF8", "Size"));
      notes.push(text("\u53EF\u89C1\u5BBD\u9AD8 ", "Visible size ") + `${size(d)} \u2192 ${size(a)}`);
      fixes.push(text("\u5BF9\u9F50\u81F3 ", "Match ") + size(d));
    }
    if (changed.includes("color")) {
      if (category === "visual") category = "color";
      tags.push(text("\u989C\u8272", "Color"));
      notes.push(`${hex(colors[0])} \u2192 ${hex(colors[1])}`);
      fixes.push(text("\u6838\u5BF9\u8BBE\u8BA1\u91C7\u6837\u8272 ", "Check design sample ") + hex(colors[0]));
    }
  }
  return {
    designRegion,
    actualRegion,
    category,
    title: [place, type, ...tags].join(" \xB7 "),
    description: notes.join("\uFF1B"),
    suggestion: fixes.join("\uFF1B"),
    severity: !kind ? "P3" : "P2",
    confidence: kind && a && d ? "medium" : "low"
  };
}

// src/image-utils.js
var MAX_FILE_BYTES = 30 * 1024 * 1024;
var MAX_PIXELS = 24e6;
var ALLOWED_TYPES = /* @__PURE__ */ new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
function validateImageFile(file) {
  if (!file) return "errorLoad";
  const type = String(file.type || "").toLowerCase();
  const nameOk = /\.(png|jpe?g|webp)$/i.test(file.name || "");
  if (!ALLOWED_TYPES.has(type) && !(type === "" && nameOk)) return "errorType";
  if (file.size > MAX_FILE_BYTES) return "errorSize";
  return null;
}
function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}
async function loadImageFile(file) {
  const invalid = validateImageFile(file);
  if (invalid) throw codedError(invalid);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw codedError("errorLoad");
  }
  if (!bitmap || bitmap.width * bitmap.height > MAX_PIXELS) {
    bitmap?.close?.();
    throw codedError("errorSize");
  }
  const url = URL.createObjectURL(file);
  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name || `pasted-${Date.now()}.png`,
    mime: file.type || "image/png",
    width: bitmap.width,
    height: bitmap.height,
    bitmap,
    blob: file,
    url
  };
}
async function loadImageBlob(blob, name, mime) {
  const file = new File([blob], name || "saved-image.png", { type: mime || blob.type || "image/png" });
  return loadImageFile(file);
}
function disposeAsset(asset) {
  if (!asset) return;
  try {
    asset.bitmap?.close?.();
  } catch {
  }
  if (asset.url) {
    try {
      URL.revokeObjectURL(asset.url);
    } catch {
    }
  }
}
function sampleImageAtLogical(asset, logicalWidth, point) {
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
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(asset.bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;
  const sample = sampleRgba(data, sw, sh, x - sx, y - sy, 1);
  if (!sample) return null;
  return { ...sample, nativeX: x, nativeY: y };
}
function rasteriseForDiff(asset, imageRect, layout, gridSize) {
  const canvas = document.createElement("canvas");
  canvas.width = gridSize.width;
  canvas.height = gridSize.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, gridSize.width, gridSize.height);
  const sx = gridSize.width / layout.width;
  const sy = gridSize.height / layout.height;
  const dx = imageRect.x * sx;
  const dy = imageRect.y * sy;
  const dw = imageRect.width * sx;
  const dh = imageRect.height * sy;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(asset.bitmap, dx, dy, dw, dh);
  return ctx.getImageData(0, 0, gridSize.width, gridSize.height).data;
}
function createHeatCanvas(heat, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const bytes = heat instanceof Uint8ClampedArray ? heat : new Uint8ClampedArray(heat);
  const imageData = new ImageData(bytes, width, height);
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5e3);
}
async function readClipboardImage() {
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
function isEditableTarget(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return true;
  return Boolean(target.closest(".dsw-composer, .ds-composer, [data-composer-editor]"));
}

// src/report.js
var LABELS = {
  zh: {
    defaultTitle: "\u672A\u547D\u540D\u9875\u9762",
    titlePrefix: "UI \u8D70\u67E5\u62A5\u544A",
    platform: "\u5E73\u53F0",
    time: "\u8D70\u67E5\u65F6\u95F4",
    summary: "\u95EE\u9898\u7EDF\u8BA1",
    confirmed: "\u5DF2\u786E\u8BA4",
    pending: "\u5F85\u786E\u8BA4",
    ignored: "\u5DF2\u5FFD\u7565",
    calibration: "\u6821\u51C6\u4FE1\u606F",
    designWidth: "\u8BBE\u8BA1\u7A3F\u903B\u8F91\u5BBD\u5EA6",
    actualWidth: "\u5B9E\u73B0\u7A3F\u903B\u8F91\u5BBD\u5EA6",
    align: "\u6309\u5BBD\u5EA6\u5BF9\u9F50",
    on: "\u5F00\u542F",
    off: "\u5173\u95ED",
    issues: "\u95EE\u9898\u6E05\u5355",
    noIssues: "\u6682\u65E0\u5DF2\u786E\u8BA4\u95EE\u9898\u3002",
    priority: "\u4F18\u5148\u7EA7",
    status: "\u72B6\u6001",
    evidence: "\u8BC1\u636E\u7B49\u7EA7",
    category: "\u5206\u7C7B",
    designRegion: "\u8BBE\u8BA1\u533A\u57DF\uFF08\u5F52\u4E00\u5316\uFF09",
    actualRegion: "\u5B9E\u73B0\u533A\u57DF\uFF08\u5F52\u4E00\u5316\uFF09",
    description: "\u8BF4\u660E",
    suggestion: "\u5EFA\u8BAE",
    unverified: "\u672A\u9A8C\u8BC1\u8303\u56F4",
    unverifiedBody: "\u672C\u62A5\u544A\u6765\u81EA\u672C\u5730\u56FE\u50CF\u5BF9\u6BD4\u4E0E\u4EBA\u5DE5\u786E\u8BA4\uFF0C\u4E0D\u542B AI \u8BED\u4E49\u5224\u65AD\uFF1B\u771F\u5B9E\u5B57\u53F7\u3001\u5B57\u91CD\u3001\u4EE3\u7801\u5C5E\u6027\u3001\u4EA4\u4E92\u72B6\u6001\u4E0E\u52A8\u6548\u672A\u81EA\u52A8\u9A8C\u8BC1\u3002",
    statusConfirmed: "\u5DF2\u786E\u8BA4",
    statusPending: "\u5F85\u786E\u8BA4",
    evidenceVisual: "C \xB7 \u89C6\u89C9 / \u50CF\u7D20\u5DEE\u5F02\u5019\u9009",
    evidenceManual: "C \xB7 \u4EBA\u5DE5\u6807\u6CE8",
    platformNames: { ios: "iOS", android: "Android", web: "Web", unknown: "\u672A\u77E5" }
  },
  en: {
    defaultTitle: "Untitled page",
    titlePrefix: "UI Review Report",
    platform: "Platform",
    time: "Reviewed at",
    summary: "Summary",
    confirmed: "Confirmed",
    pending: "Pending",
    ignored: "Ignored",
    calibration: "Calibration",
    designWidth: "Design logical width",
    actualWidth: "Implementation logical width",
    align: "Align by width",
    on: "on",
    off: "off",
    issues: "Issues",
    noIssues: "No confirmed issues.",
    priority: "Priority",
    status: "Status",
    evidence: "Evidence",
    category: "Category",
    designRegion: "Design region (normalized)",
    actualRegion: "Actual region (normalized)",
    description: "Description",
    suggestion: "Suggestion",
    unverified: "Unverified scope",
    unverifiedBody: "This report comes from local image comparison and manual confirmation, without AI semantic judgement; actual font size/weight, code properties, interaction states and motion are not automatically verified.",
    statusConfirmed: "Confirmed",
    statusPending: "Pending",
    evidenceVisual: "C \xB7 visual / pixel-diff candidate",
    evidenceManual: "C \xB7 manual annotation",
    platformNames: { ios: "iOS", android: "Android", web: "Web", unknown: "Unknown" }
  }
};
function getReportLabels(lang = "zh") {
  return LABELS[lang] || LABELS.zh;
}
function formatIssueNumber(index) {
  return String(index + 1).padStart(2, "0");
}
function buildIssueNumberMap(issues = []) {
  const map = /* @__PURE__ */ new Map();
  (issues || []).forEach((issue, index) => {
    if (!map.has(issue)) map.set(issue, formatIssueNumber(index));
  });
  return map;
}
function countIssuesByStatus(issues = []) {
  const counts = { confirmed: 0, pending: 0, ignored: 0 };
  for (const issue of issues || []) {
    if (issue?.status === "confirmed") counts.confirmed++;
    else if (issue?.status === "pending") counts.pending++;
    else if (issue?.status === "ignored") counts.ignored++;
  }
  return counts;
}
function formatReportDate(value, fallback = "\u2014") {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function formatRegion(region) {
  if (!region) return "\u2014";
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  return `x ${pct(region.x)}, y ${pct(region.y)}, w ${pct(region.width)}, h ${pct(region.height)}`;
}
function selectExportIssues(issues, includePending = false) {
  return (issues || []).filter((issue) => issue.status === "confirmed" || includePending && issue.status === "pending");
}
function buildMarkdownReport({
  taskName,
  platform = "unknown",
  createdAt,
  designLogicalWidth,
  actualLogicalWidth,
  alignByWidth = false,
  issues = [],
  includePending = false,
  lang = "zh"
} = {}) {
  const L = getReportLabels(lang);
  const exported = selectExportIssues(issues, includePending);
  const { confirmed, pending, ignored } = countIssuesByStatus(issues);
  const issueNumbers = buildIssueNumberMap(issues);
  const title = taskName?.trim() || L.defaultTitle;
  const lines = [];
  lines.push(`# ${L.titlePrefix} \u2014 ${title}`);
  lines.push("");
  lines.push(`- ${L.platform}: ${L.platformNames[platform] || L.platformNames.unknown}`);
  lines.push(`- ${L.time}: ${formatReportDate(createdAt)}`);
  lines.push(`- ${L.summary}: ${L.confirmed} ${confirmed} \xB7 ${L.pending} ${pending} \xB7 ${L.ignored} ${ignored}`);
  lines.push(`- ${L.designWidth}: ${designLogicalWidth ?? "\u2014"}`);
  lines.push(`- ${L.actualWidth}: ${actualLogicalWidth ?? "\u2014"}`);
  lines.push(`- ${L.align}: ${alignByWidth ? L.on : L.off}`);
  lines.push("");
  lines.push(`## ${L.issues}`);
  lines.push("");
  if (exported.length === 0) {
    lines.push(L.noIssues);
    lines.push("");
  } else {
    exported.forEach((issue) => {
      lines.push(`### UI-${issueNumbers.get(issue)} ${issue.title || "\u2014"}`);
      lines.push("");
      lines.push(`- ${L.priority}: ${issue.severity || "P2"}`);
      lines.push(`- ${L.status}: ${issue.status === "confirmed" ? L.statusConfirmed : L.statusPending}`);
      lines.push(`- ${L.evidence}: ${issue.source === "manual" ? L.evidenceManual : L.evidenceVisual}`);
      lines.push(`- ${L.category}: ${issue.category || "visual"}`);
      lines.push(`- ${L.designRegion}: ${formatRegion(issue.designRegion)}`);
      lines.push(`- ${L.actualRegion}: ${formatRegion(issue.actualRegion)}`);
      if (issue.description) lines.push(`- ${L.description}: ${issue.description}`);
      if (issue.suggestion) lines.push(`- ${L.suggestion}: ${issue.suggestion}`);
      lines.push("");
    });
  }
  lines.push(`## ${L.unverified}`);
  lines.push("");
  lines.push(L.unverifiedBody);
  lines.push("");
  return lines.join("\n");
}
function buildExportFilename(taskName, extension, lang = "zh") {
  const base = (taskName?.trim() || (lang === "en" ? "ui-review" : "UI\u8D70\u67E5")).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\s+/g, "-").slice(0, 60) || "ui-review";
  return `${base}.${extension}`;
}

// src/export-image.js
var FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", Arial, sans-serif';
var INK = "#15181e";
var MUTED = "#5b6270";
var LINE = "#dfe3ea";
var ACCENT = "#e5484d";
function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text ?? "").split("\n")) {
    if (paragraph === "") {
      lines.push("");
      continue;
    }
    let current = "";
    for (const ch of paragraph) {
      const next = current + ch;
      if (current && ctx.measureText(next).width > maxWidth) {
        lines.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}
function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
function fitText(ctx, text, maxWidth) {
  const value = String(text ?? "");
  if (ctx.measureText(value).width <= maxWidth) return value;
  const ellipsis = "\u2026";
  let end = value.length;
  while (end > 0 && ctx.measureText(value.slice(0, end) + ellipsis).width > maxWidth) end--;
  return end > 0 ? `${value.slice(0, end)}${ellipsis}` : ellipsis;
}
async function renderReportPng({
  taskName,
  platform = "unknown",
  createdAt,
  design,
  actual,
  designLogical,
  actualLogical,
  layout,
  alignByWidth = false,
  issues = [],
  includePending = false,
  lang = "zh"
}) {
  const L = getReportLabels(lang);
  const exported = selectExportIssues(issues, includePending);
  const issueNumbers = buildIssueNumberMap(issues);
  const { confirmed, pending, ignored } = countIssuesByStatus(issues);
  const title = taskName?.trim() || L.defaultTitle;
  const width = 1240;
  const pad = 36;
  const colGap = 28;
  const colW = (width - pad * 2 - colGap) / 2;
  const maxImgHeight = 1e3;
  const scale = Math.min(colW / Math.max(1, layout.width), maxImgHeight / Math.max(1, layout.height));
  const imgAreaHeight = layout.height * scale;
  const imgTop = 160;
  const titleY = 56;
  const metaY = 86;
  const calY = 110;
  const listStartY = imgTop + imgAreaHeight + 72;
  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  mctx.font = `13px ${FONT}`;
  const descWidth = width - pad * 2 - 20;
  const issueBlocks = exported.map((issue) => {
    const number = issueNumbers.get(issue);
    mctx.font = `600 15px ${FONT}`;
    const heading = `${number} \xB7 ${issue.severity || "P2"} \xB7 ${issue.title || "\u2014"}`;
    const headingLines = wrapLines(mctx, heading, descWidth);
    mctx.font = `13px ${FONT}`;
    const detailParts = [];
    if (issue.description) detailParts.push(issue.description);
    if (issue.suggestion) detailParts.push(`${L.suggestion}: ${issue.suggestion}`);
    if (issue.status === "pending") detailParts.push(`(${L.statusPending})`);
    const detailLines = detailParts.length > 0 ? wrapLines(mctx, detailParts.join("  "), descWidth) : [];
    return { number, headingLines, detailLines };
  });
  mctx.font = `12px ${FONT}`;
  const noteLines = wrapLines(mctx, L.unverifiedBody, width - pad * 2);
  let cursorY = listStartY;
  for (const block of issueBlocks) {
    cursorY += block.headingLines.length * 22;
    cursorY += block.detailLines.length * 19;
    cursorY += 16;
  }
  cursorY += 6;
  const noteStartY = cursorY;
  cursorY += noteLines.length * 18 + pad;
  const height = Math.max(560, Math.ceil(cursorY));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = INK;
  ctx.font = `700 26px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(fitText(ctx, `${L.titlePrefix} \u2014 ${String(title).replace(/\s+/g, " ")}`, width - pad * 2), pad, titleY);
  ctx.fillStyle = MUTED;
  ctx.font = `13px ${FONT}`;
  const platformName = L.platformNames[platform] || L.platformNames.unknown;
  ctx.fillText(
    `${L.platform}: ${platformName} \xB7 ${L.time}: ${formatReportDate(createdAt)} \xB7 ${L.confirmed} ${confirmed} \xB7 ${L.pending} ${pending} \xB7 ${L.ignored} ${ignored}`,
    pad,
    metaY
  );
  ctx.fillText(
    `${L.designWidth}: ${designLogical.width} \xB7 ${L.actualWidth}: ${actualLogical.width} \xB7 ${L.align}: ${alignByWidth ? L.on : L.off}`,
    pad,
    calY
  );
  ctx.fillStyle = INK;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(lang === "en" ? "Design" : "\u8BBE\u8BA1\u7A3F", pad, imgTop - 12);
  ctx.fillText(lang === "en" ? "Implementation" : "\u5B9E\u73B0\u7A3F", pad + colW + colGap, imgTop - 12);
  const drawColumn = (asset, imageRect, columnX, regionKey) => {
    const imgW = imageRect.width * scale;
    const imgH = imageRect.height * scale;
    const offsetX = columnX + (colW - imgW) / 2;
    const offsetY = imgTop;
    ctx.save();
    ctx.fillStyle = "#f4f5f7";
    ctx.fillRect(columnX, imgTop, colW, imgAreaHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(asset.bitmap, offsetX, offsetY, imgW, imgH);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(offsetX + 0.5, offsetY + 0.5, imgW - 1, imgH - 1);
    ctx.restore();
    const badges = [];
    exported.forEach((issue) => {
      const region = issue[regionKey];
      if (!region) return;
      const bx = offsetX + region.x * imgW;
      const by = offsetY + region.y * imgH;
      const bw = Math.max(2, region.width * imgW);
      const bh = Math.max(2, region.height * imgH);
      ctx.save();
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);
      const number = issueNumbers.get(issue);
      ctx.font = `700 12px ${FONT}`;
      const badgeW = ctx.measureText(number).width + 10;
      const badgeH = 18;
      const pos = placeBadge(
        { x: bx, y: by, width: bw, height: bh },
        badgeW,
        badgeH,
        { left: columnX, right: columnX + colW, top: imgTop, bottom: imgTop + imgAreaHeight },
        badges
      );
      if (!pos) {
        ctx.restore();
        return;
      }
      const { x: badgeX, y: badgeY } = pos;
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(number, badgeX + 5, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    });
  };
  drawColumn(design, layout.designRect, pad, "designRegion");
  drawColumn(actual, layout.actualRect, pad + colW + colGap, "actualRegion");
  ctx.fillStyle = LINE;
  ctx.fillRect(pad, imgTop + imgAreaHeight + 20, width - pad * 2, 1);
  ctx.fillStyle = INK;
  ctx.font = `700 18px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(L.issues, pad, imgTop + imgAreaHeight + 44);
  let y = listStartY;
  if (exported.length === 0) {
    ctx.fillStyle = MUTED;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(L.noIssues, pad, y);
    y += 24;
  } else {
    for (const block of issueBlocks) {
      ctx.fillStyle = INK;
      ctx.font = `600 15px ${FONT}`;
      for (const line of block.headingLines) {
        ctx.fillText(line, pad, y);
        y += 22;
      }
      ctx.fillStyle = "#4a515d";
      ctx.font = `13px ${FONT}`;
      for (const line of block.detailLines) {
        ctx.fillText(line, pad, y);
        y += 19;
      }
      y += 16;
    }
  }
  ctx.fillStyle = LINE;
  ctx.fillRect(pad, noteStartY - 10, width - pad * 2, 1);
  ctx.fillStyle = MUTED;
  ctx.font = `12px ${FONT}`;
  let noteY = noteStartY + 10;
  for (const line of noteLines) {
    ctx.fillText(line, pad, noteY);
    noteY += 18;
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG export failed");
  return blob;
}

// src/storage.js
var DB_NAME = "presence-ui-review";
var DB_VERSION = 1;
var TASKS = "tasks";
var IMAGES = "images";
var dbPromise;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TASKS)) db.createObjectStore(TASKS, { keyPath: "sessionId" });
      if (!db.objectStoreNames.contains(IMAGES)) db.createObjectStore(IMAGES, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Failed to open IndexedDB"));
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
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    try {
      const value = action(store);
      if (value && typeof value.then === "function") {
        value.then((res) => {
          result = res;
        }).catch(reject);
      } else {
        result = value;
      }
    } catch (error) {
      reject(error);
    }
  });
}
async function saveTask(sessionId, task) {
  if (!sessionId) return;
  await withStore(TASKS, "readwrite", (store) => store.put({
    ...task,
    sessionId,
    updatedAt: Date.now()
  }));
}
async function saveImageRecord(sessionId, slot, asset) {
  if (!sessionId || !asset?.blob) return;
  const key = `${sessionId}:${slot}`;
  await withStore(IMAGES, "readwrite", (store) => store.put({
    key,
    sessionId,
    slot,
    name: asset.name,
    mime: asset.mime,
    blob: asset.blob,
    width: asset.width,
    height: asset.height,
    updatedAt: Date.now()
  }));
}
async function removeImageRecord(sessionId, slot) {
  if (!sessionId) return;
  await withStore(IMAGES, "readwrite", (store) => store.delete(`${sessionId}:${slot}`));
}
async function loadTaskState(sessionId) {
  if (!sessionId) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([TASKS, IMAGES], "readonly");
    const taskReq = tx.objectStore(TASKS).get(sessionId);
    const designReq = tx.objectStore(IMAGES).get(`${sessionId}:design`);
    const actualReq = tx.objectStore(IMAGES).get(`${sessionId}:actual`);
    tx.oncomplete = () => resolve({
      task: taskReq.result || null,
      design: designReq.result || null,
      actual: actualReq.result || null
    });
    tx.onerror = () => reject(tx.error);
  });
}
async function clearTaskState(sessionId) {
  if (!sessionId) return;
  await withStore(TASKS, "readwrite", (store) => {
    store.delete(sessionId);
  });
  await withStore(IMAGES, "readwrite", (store) => {
    store.delete(`${sessionId}:design`);
    store.delete(`${sessionId}:actual`);
  });
}

// src/icons.jsx
var import_jsx_runtime = require("react/jsx-runtime");
function Svg({ size = 16, className, children, strokeWidth = 1.8, viewBox = "0 0 24 24", fill = "none" }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: size,
      height: size,
      viewBox,
      fill,
      stroke: fill === "none" ? "currentColor" : "none",
      strokeWidth,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className,
      children
    }
  );
}
function GuideIcon({ size = 18, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { xmlns: "http://www.w3.org/2000/svg", width: size, height: size, viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true", className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "4", y: "7", width: "13", height: "22", rx: "2.5", stroke: "#3B73E8", strokeWidth: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8.5 12.5h4M8.5 17h4M8.5 21.5h2.5", stroke: "#3B73E8", strokeWidth: "1.6", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "19", y: "7", width: "13", height: "22", rx: "2.5", stroke: "#E8733B", strokeWidth: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M23.5 12.5h4M23.5 17h4M23.5 21.5h2.5", stroke: "#E8733B", strokeWidth: "1.6", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m22.5 22.5 1.8 1.8 3.6-3.8", stroke: "#E8733B", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" })
  ] });
}
function ReviewIcon({ size = 14, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GuideIcon, { size, className });
}
function UploadIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 16V4" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m7 9 5-5 5 5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" })
  ] });
}
function PointerIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 3.5 11 20l2.4-6.2L19.5 11 5 3.5Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m13.4 13.8 4.9 4.9" })
  ] });
}
function RulerIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m3 16 13-13 5 5L8 21l-5-5Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m7 12 2 2M10 9l2 2M13 6l2 2" })
  ] });
}
function PipetteIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m15 3 6 6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m17 5-9.5 9.5c-.7.7-1 1.6-1.2 2.6L6 19l1.9-.3c1-.2 1.9-.5 2.6-1.2L20 8" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m3 21 3-1" })
  ] });
}
function MarkIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "4", y: "5", width: "16", height: "14", rx: "2", strokeDasharray: "3 2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 5v0M16 19v0" })
  ] });
}
function FitIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, className, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" }) });
}
function ExpandIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, className, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" }) });
}
function TrashIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, className, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" }) });
}
function CloseIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, className, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m6 6 12 12M18 6 6 18" }) });
}
function LocateIcon({ size, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, className, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 2v4M12 18v4M2 12h4M18 12h4" })
  ] });
}

// src/panel.jsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var GAP = 16;
var CATEGORIES = ["visual", "layout", "spacing", "size", "typography", "color", "radius", "icon", "content", "i18n", "manual"];
var SEVERITIES = ["P0", "P1", "P2", "P3"];
var defaultUseTabInfo = () => ({
  sidebar: { expanded: true, fullscreen: false },
  panel: { id: "local", isFloating: false },
  tab: { id: "local-tab", visible: true }
});
function computePanels(width, height, gap = GAP) {
  const paneWidth = (width - gap) / 2;
  return {
    paneWidth,
    design: { x: 0, y: 0, width: paneWidth, height },
    actual: { x: paneWidth + gap, y: 0, width: paneWidth, height },
    dividerX: paneWidth + gap / 2,
    gap
  };
}
function getSidePaneGeometry(width, height, layout, zoom, panX, panY) {
  const panels = computePanels(width, height, GAP);
  const make = (side, rect) => {
    const pane = panels[side];
    const w = rect.width * zoom;
    const h = rect.height * zoom;
    return {
      side,
      pane,
      logical: rect,
      screen: {
        x: pane.x + pane.width / 2 + panX - w / 2,
        y: pane.y + pane.height / 2 + panY - h / 2,
        width: w,
        height: h
      }
    };
  };
  return {
    panels,
    design: make("design", layout.designRect),
    actual: make("actual", layout.actualRect)
  };
}
function getSingleCmpRect(width, height, layout, zoom, panX, panY) {
  return {
    x: width / 2 + panX - layout.width * zoom / 2,
    y: height / 2 + panY - layout.height * zoom / 2,
    width: layout.width * zoom,
    height: layout.height * zoom
  };
}
function getSingleSideRects(width, height, layout, zoom, panX, panY) {
  const cmp = getSingleCmpRect(width, height, layout, zoom, panX, panY);
  const mapSide = (rect) => ({
    x: cmp.x + rect.x * zoom,
    y: cmp.y + rect.y * zoom,
    width: rect.width * zoom,
    height: rect.height * zoom
  });
  return {
    cmp,
    design: mapSide(layout.designRect),
    actual: mapSide(layout.actualRect)
  };
}
function screenPointToImage(cx, cy, screenRect, logicalSize) {
  const u = (cx - screenRect.x) / Math.max(1, screenRect.width);
  const v = (cy - screenRect.y) / Math.max(1, screenRect.height);
  return {
    u,
    v,
    inside: u >= 0 && u <= 1 && v >= 0 && v <= 1,
    logical: { x: u * logicalSize.width, y: v * logicalSize.height }
  };
}
function logicalPointToScreen(point, screenRect, logicalSize) {
  return {
    x: screenRect.x + point.x / logicalSize.width * screenRect.width,
    y: screenRect.y + point.y / logicalSize.height * screenRect.height
  };
}
function normalizedRegionToScreen(region, screenRect) {
  return {
    x: screenRect.x + region.x * screenRect.width,
    y: screenRect.y + region.y * screenRect.height,
    width: region.width * screenRect.width,
    height: region.height * screenRect.height
  };
}
function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
function mergeResults(previous, fresh) {
  const ids = new Set(fresh.map((item) => item.id));
  const kept = previous.filter((item) => item.source !== "diff" || ids.has(item.id) || item.status !== "pending");
  const existing = new Set(kept.map((item) => item.id));
  return kept.concat(fresh.filter((item) => !existing.has(item.id)));
}
function ReviewPanel({ t: tProp, useTabInfo = defaultUseTabInfo, toggleFullscreen, getLang, sessionId }) {
  const t = typeof tProp === "function" ? tProp : (key) => key;
  const tabInfo = useTabInfo();
  const currentLang = () => {
    try {
      const value = typeof getLang === "function" ? getLang() : "zh";
      return String(value || "zh").toLowerCase().startsWith("zh") ? "zh" : "en";
    } catch {
      return "zh";
    }
  };
  const [designImage, setDesignImage] = (0, import_react.useState)(null);
  const [actualImage, setActualImage] = (0, import_react.useState)(null);
  const [view, setView] = (0, import_react.useState)("setup");
  const [taskName, setTaskName] = (0, import_react.useState)("");
  const [platform, setPlatform] = (0, import_react.useState)("ios");
  const [designLogicalWidth, setDesignLogicalWidth] = (0, import_react.useState)(375);
  const [actualLogicalWidth, setActualLogicalWidth] = (0, import_react.useState)(393);
  const [alignByWidth, setAlignByWidth] = (0, import_react.useState)(false);
  const [ignoreTop, setIgnoreTop] = (0, import_react.useState)(0);
  const [ignoreBottom, setIgnoreBottom] = (0, import_react.useState)(0);
  const [mode, setMode] = (0, import_react.useState)("side");
  const [tool, setTool] = (0, import_react.useState)("pan");
  const [toolTarget, setToolTarget] = (0, import_react.useState)("actual");
  const [opacity, setOpacity] = (0, import_react.useState)(50);
  const [swipeX, setSwipeX] = (0, import_react.useState)(0.5);
  const [issues, setIssues] = (0, import_react.useState)([]);
  const [selectedIssueId, setSelectedIssueId] = (0, import_react.useState)(null);
  const [measure, setMeasure] = (0, import_react.useState)(null);
  const [rulerStart, setRulerStart] = (0, import_react.useState)(null);
  const [rulerHover, setRulerHover] = (0, import_react.useState)(null);
  const [pick, setPick] = (0, import_react.useState)(null);
  const [dragRect, setDragRect] = (0, import_react.useState)(null);
  const [dragKind, setDragKind] = (0, import_react.useState)(null);
  const [zoom, setZoom] = (0, import_react.useState)(1);
  const [panX, setPanX] = (0, import_react.useState)(0);
  const [panY, setPanY] = (0, import_react.useState)(0);
  const [viewport, setViewport] = (0, import_react.useState)({ width: 0, height: 0, dpr: 1 });
  const [rootWidth, setRootWidth] = (0, import_react.useState)(0);
  const [issuesCollapsed, setIssuesCollapsed] = (0, import_react.useState)(false);
  const [heat, setHeat] = (0, import_react.useState)(null);
  const [diffState, setDiffState] = (0, import_react.useState)({ status: "idle", count: 0, changed: 0, message: null });
  const [flashOn, setFlashOn] = (0, import_react.useState)(false);
  const [flashSide, setFlashSide] = (0, import_react.useState)("design");
  const [includePending, setIncludePending] = (0, import_react.useState)(false);
  const [busy, setBusy] = (0, import_react.useState)(false);
  const [error, setError] = (0, import_react.useState)(null);
  const [toast, setToast] = (0, import_react.useState)(null);
  const [saveState, setSaveState] = (0, import_react.useState)("idle");
  const [restored, setRestored] = (0, import_react.useState)(false);
  const [activeSlot, setActiveSlot] = (0, import_react.useState)("design");
  const [dragOverSlot, setDragOverSlot] = (0, import_react.useState)(null);
  const [createdAt, setCreatedAt] = (0, import_react.useState)(() => Date.now());
  const [themeTick, setThemeTick] = (0, import_react.useState)(0);
  const rootRef = (0, import_react.useRef)(null);
  const wrapRef = (0, import_react.useRef)(null);
  const canvasRef = (0, import_react.useRef)(null);
  const hitBoxes = (0, import_react.useRef)([]);
  const designInputRef = (0, import_react.useRef)(null);
  const actualInputRef = (0, import_react.useRef)(null);
  const designRef = (0, import_react.useRef)(null);
  const actualRef = (0, import_react.useRef)(null);
  const toastTimerRef = (0, import_react.useRef)(null);
  const diffRunnerRef = (0, import_react.useRef)(null);
  const diffSeqRef = (0, import_react.useRef)(0);
  const dragStateRef = (0, import_react.useRef)(null);
  const userAdjustedRef = (0, import_react.useRef)(false);
  const loadedSessionRef = (0, import_react.useRef)(null);
  const pasteHandlerRef = (0, import_react.useRef)(null);
  const persistedImagesRef = (0, import_react.useRef)({ sessionId: null, design: null, actual: null });
  const fileReqRef = (0, import_react.useRef)({ design: 0, actual: 0 });
  const userActionSeqRef = (0, import_react.useRef)(0);
  const designLogical = (0, import_react.useMemo)(
    () => designImage ? getLogicalSize(designImage, designLogicalWidth) : null,
    [designImage, designLogicalWidth]
  );
  const actualLogical = (0, import_react.useMemo)(
    () => actualImage ? getLogicalSize(actualImage, actualLogicalWidth) : null,
    [actualImage, actualLogicalWidth]
  );
  const layout = (0, import_react.useMemo)(
    () => designLogical && actualLogical ? getCompareLayout(designLogical, actualLogical, alignByWidth) : null,
    [designLogical, actualLogical, alignByWidth]
  );
  const selectedIssue = issues.find((issue) => issue.id === selectedIssueId) || null;
  const counts = (0, import_react.useMemo)(() => countIssuesByStatus(issues), [issues]);
  const isNarrow = rootWidth > 0 && rootWidth <= 820;
  (0, import_react.useEffect)(() => {
    designRef.current = designImage;
  }, [designImage]);
  (0, import_react.useEffect)(() => {
    actualRef.current = actualImage;
  }, [actualImage]);
  function showToast(message) {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }
  function focusRoot() {
    rootRef.current?.focus?.({ preventScroll: true });
  }
  function markUserAction() {
    userActionSeqRef.current++;
  }
  function invalidateDiff(removeIssues = true) {
    diffSeqRef.current++;
    setHeat(null);
    setDiffState({ status: "idle", count: 0, changed: 0, message: null });
    if (removeIssues) {
      setIssues((prev) => {
        if (!prev.some((issue) => issue.source === "diff")) return prev;
        return prev.filter((issue) => issue.source !== "diff");
      });
      const selected = issues.find((issue) => issue.id === selectedIssueId);
      if (selected && selected.source === "diff") setSelectedIssueId(null);
    }
  }
  function invalidateResults() {
    diffSeqRef.current++;
    setHeat(null);
    setDiffState({ status: "idle", count: 0, changed: 0, message: null });
    setIssues([]);
    setSelectedIssueId(null);
  }
  (0, import_react.useEffect)(() => {
    let cancelled = false;
    if (loadedSessionRef.current !== sessionId) {
      loadedSessionRef.current = sessionId;
      diffSeqRef.current++;
      fileReqRef.current.design++;
      fileReqRef.current.actual++;
      persistedImagesRef.current = { sessionId, design: null, actual: null };
      disposeAsset(designRef.current);
      disposeAsset(actualRef.current);
      designRef.current = null;
      actualRef.current = null;
      setDesignImage(null);
      setActualImage(null);
      setView("setup");
      setIssues([]);
      setSelectedIssueId(null);
      setHeat(null);
      setDiffState({ status: "idle", count: 0, changed: 0, message: null });
      setMeasure(null);
      setRulerStart(null);
      setRulerHover(null);
      setPick(null);
      setTaskName("");
      setPlatform("ios");
      setDesignLogicalWidth(375);
      setActualLogicalWidth(393);
      setAlignByWidth(false);
      setIgnoreTop(0);
      setIgnoreBottom(0);
      setMode("side");
      setTool("pan");
      setToolTarget("actual");
      setOpacity(50);
      setSwipeX(0.5);
      setIncludePending(false);
      setFlashOn(false);
      setError(null);
      setActiveSlot("design");
      setRestored(false);
      setZoom(1);
      setPanX(0);
      setPanY(0);
      setIssuesCollapsed(false);
    }
    if (!sessionId) {
      setRestored(true);
      return void 0;
    }
    setRestored(false);
    const actionSeq = userActionSeqRef.current;
    (async () => {
      try {
        const saved = await loadTaskState(sessionId);
        if (cancelled || !saved) return;
        if (userActionSeqRef.current !== actionSeq) return;
        const task = saved.task;
        if (task) {
          if (typeof task.taskName === "string") setTaskName(task.taskName);
          if (typeof task.platform === "string") setPlatform(task.platform);
          if (Number.isFinite(Number(task.designLogicalWidth))) setDesignLogicalWidth(Number(task.designLogicalWidth));
          if (Number.isFinite(Number(task.actualLogicalWidth))) setActualLogicalWidth(Number(task.actualLogicalWidth));
          if (typeof task.alignByWidth === "boolean") setAlignByWidth(task.alignByWidth);
          if (Number.isFinite(Number(task.ignoreTop))) setIgnoreTop(Math.max(0, Number(task.ignoreTop)));
          if (Number.isFinite(Number(task.ignoreBottom))) setIgnoreBottom(Math.max(0, Number(task.ignoreBottom)));
          if (typeof task.mode === "string") setMode(task.mode);
          if (typeof task.toolTarget === "string") setToolTarget(task.toolTarget);
          if (Number.isFinite(Number(task.opacity))) setOpacity(clamp(Number(task.opacity), 0, 100));
          if (Number.isFinite(Number(task.swipeX))) setSwipeX(clamp(Number(task.swipeX), 0.02, 0.98));
          if (typeof task.includePending === "boolean") setIncludePending(task.includePending);
          if (Array.isArray(task.issues)) setIssues(task.issues);
          if (Number.isFinite(Number(task.createdAt))) setCreatedAt(Number(task.createdAt));
        }
        let restoredDesign = null;
        let restoredActual = null;
        if (saved.design?.blob) {
          try {
            restoredDesign = await loadImageBlob(saved.design.blob, saved.design.name, saved.design.mime);
          } catch {
          }
        }
        if (cancelled || userActionSeqRef.current !== actionSeq) {
          disposeAsset(restoredDesign);
          return;
        }
        if (restoredDesign) {
          persistedImagesRef.current.design = restoredDesign;
          designRef.current = restoredDesign;
          setDesignImage(restoredDesign);
        }
        if (saved.actual?.blob) {
          try {
            restoredActual = await loadImageBlob(saved.actual.blob, saved.actual.name, saved.actual.mime);
          } catch {
          }
        }
        if (cancelled || userActionSeqRef.current !== actionSeq) {
          disposeAsset(restoredActual);
          return;
        }
        if (restoredActual) {
          persistedImagesRef.current.actual = restoredActual;
          actualRef.current = restoredActual;
          setActualImage(restoredActual);
        }
        if (restoredDesign && restoredActual && task?.view === "workspace") {
          setView("workspace");
          userAdjustedRef.current = false;
        }
      } catch {
      } finally {
        if (!cancelled) setRestored(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);
  (0, import_react.useEffect)(() => () => {
    diffSeqRef.current++;
    fileReqRef.current.design++;
    fileReqRef.current.actual++;
    userActionSeqRef.current++;
    diffRunnerRef.current?.dispose?.();
    diffRunnerRef.current = null;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    disposeAsset(designRef.current);
    disposeAsset(actualRef.current);
  }, []);
  (0, import_react.useEffect)(() => {
    if (typeof MutationObserver === "undefined" || !document.body) return void 0;
    const observer = new MutationObserver(() => setThemeTick((value) => value + 1));
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-ds-dark-theme", "data-theme", "class"] });
    return () => observer.disconnect();
  }, []);
  (0, import_react.useEffect)(() => {
    if (!restored || !sessionId) return void 0;
    const baseline = persistedImagesRef.current;
    if (baseline.sessionId !== sessionId) return void 0;
    if (designImage === baseline.design && actualImage === baseline.actual) return void 0;
    const handle = setTimeout(() => {
      const current = persistedImagesRef.current;
      if (current.sessionId !== sessionId) return;
      const pending = [];
      if (designImage !== current.design) {
        current.design = designImage;
        pending.push(designImage ? saveImageRecord(sessionId, "design", designImage) : removeImageRecord(sessionId, "design"));
      }
      if (actualImage !== current.actual) {
        current.actual = actualImage;
        pending.push(actualImage ? saveImageRecord(sessionId, "actual", actualImage) : removeImageRecord(sessionId, "actual"));
      }
      if (pending.length === 0) return;
      setSaveState("saving");
      Promise.all(pending).then(() => setSaveState("saved")).catch(() => setSaveState("failed"));
    }, 300);
    return () => clearTimeout(handle);
  }, [restored, sessionId, designImage, actualImage]);
  (0, import_react.useEffect)(() => {
    if (!restored || !sessionId) return void 0;
    const handle = setTimeout(() => {
      saveTask(sessionId, {
        taskName,
        platform,
        designLogicalWidth,
        actualLogicalWidth,
        alignByWidth,
        ignoreTop,
        ignoreBottom,
        mode,
        view,
        toolTarget,
        opacity,
        swipeX,
        includePending,
        issues,
        createdAt
      }).then(() => setSaveState("saved")).catch(() => setSaveState("failed"));
    }, 500);
    return () => clearTimeout(handle);
  }, [
    restored,
    sessionId,
    taskName,
    platform,
    designLogicalWidth,
    actualLogicalWidth,
    alignByWidth,
    ignoreTop,
    ignoreBottom,
    mode,
    view,
    toolTarget,
    opacity,
    swipeX,
    includePending,
    issues,
    createdAt
  ]);
  (0, import_react.useEffect)(() => {
    if (view !== "workspace") return void 0;
    const wrap = wrapRef.current;
    if (!wrap) return void 0;
    const update = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(0, Math.round(rect.width));
      const height = Math.max(0, Math.round(rect.height));
      const dpr = window.devicePixelRatio || 1;
      setViewport((prev) => prev.width === width && prev.height === height && prev.dpr === dpr ? prev : { width, height, dpr });
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(wrap);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [view]);
  (0, import_react.useEffect)(() => {
    const root = rootRef.current;
    if (!root) return void 0;
    const update = () => {
      const width = Math.round(root.getBoundingClientRect().width);
      setRootWidth((prev) => prev === width ? prev : width);
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(root);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  (0, import_react.useEffect)(() => {
    if (!flashOn) {
      setFlashSide("design");
      return void 0;
    }
    const timer = setInterval(() => {
      setFlashSide((side) => side === "design" ? "actual" : "design");
    }, 380);
    return () => clearInterval(timer);
  }, [flashOn]);
  (0, import_react.useEffect)(() => {
    if (view !== "workspace" || !layout || !viewport.width || !viewport.height) return;
    if (userAdjustedRef.current) return;
    const fit = getFitZoom(mode, viewport.width, viewport.height, layout, 24, 16);
    setZoom(fit);
    setPanX(0);
    setPanY(0);
  }, [view, viewport.width, viewport.height, mode, layout]);
  function fitView() {
    if (!layout || !viewport.width || !viewport.height) return;
    const fit = getFitZoom(mode, viewport.width, viewport.height, layout, 24, 16);
    setZoom(fit);
    setPanX(0);
    setPanY(0);
    userAdjustedRef.current = false;
  }
  function zoomBy(factor) {
    if (!layout) return;
    const next = clamp(zoom * factor, 0.03, 12);
    if (next === zoom) return;
    setPanX(panX * (next / zoom));
    setPanY(panY * (next / zoom));
    setZoom(next);
    userAdjustedRef.current = true;
  }
  function resetZoom() {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    userAdjustedRef.current = true;
  }
  (0, import_react.useEffect)(() => {
    if (view !== "workspace") return void 0;
    const canvas = canvasRef.current;
    if (!canvas) return void 0;
    const onWheel = (event) => {
      if (!layout) return;
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      const factor = Math.exp(-event.deltaY * 15e-4);
      const nextZoom = clamp(zoom * factor, 0.03, 12);
      if (!Number.isFinite(nextZoom) || nextZoom === zoom) return;
      if (mode === "side") {
        const geo = getSidePaneGeometry(viewport.width, viewport.height, layout, zoom, panX, panY);
        const side = cx < geo.panels.dividerX ? "design" : "actual";
        const g = geo[side];
        const logicalX = (cx - (g.pane.x + g.pane.width / 2 + panX)) / zoom + g.logical.width / 2;
        const logicalY = (cy - (g.pane.y + g.pane.height / 2 + panY)) / zoom + g.logical.height / 2;
        setPanX(cx - (g.pane.x + g.pane.width / 2) - (logicalX - g.logical.width / 2) * nextZoom);
        setPanY(cy - (g.pane.y + g.pane.height / 2) - (logicalY - g.logical.height / 2) * nextZoom);
      } else {
        const centerX = viewport.width / 2;
        const centerY = viewport.height / 2;
        const logicalX = (cx - (centerX + panX)) / zoom + layout.width / 2;
        const logicalY = (cy - (centerY + panY)) / zoom + layout.height / 2;
        setPanX(cx - centerX - (logicalX - layout.width / 2) * nextZoom);
        setPanY(cy - centerY - (logicalY - layout.height / 2) * nextZoom);
      }
      setZoom(nextZoom);
      userAdjustedRef.current = true;
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [view, mode, zoom, panX, panY, viewport.width, viewport.height, layout]);
  function updateSettings(patch) {
    markUserAction();
    if ("platform" in patch) {
      setPlatform(patch.platform);
    }
    let changed = false;
    if ("designLogicalWidth" in patch) {
      setDesignLogicalWidth(patch.designLogicalWidth);
      changed = true;
    }
    if ("actualLogicalWidth" in patch) {
      setActualLogicalWidth(patch.actualLogicalWidth);
      changed = true;
    }
    if ("alignByWidth" in patch) {
      setAlignByWidth(patch.alignByWidth);
      changed = true;
    }
    if ("ignoreTop" in patch) {
      setIgnoreTop(Math.max(0, Math.round(patch.ignoreTop)));
      changed = true;
    }
    if ("ignoreBottom" in patch) {
      setIgnoreBottom(Math.max(0, Math.round(patch.ignoreBottom)));
      changed = true;
    }
    if (!changed) return;
    invalidateDiff(true);
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    if (view === "workspace") userAdjustedRef.current = false;
  }
  function applyAsset(slot, asset, replacing = false) {
    markUserAction();
    if (slot === "design") {
      const prev = designRef.current;
      designRef.current = asset;
      setDesignImage(asset);
      setDesignLogicalWidth(suggestLogicalWidth(asset.width));
      if (prev && prev !== asset) disposeAsset(prev);
      if (!actualRef.current) setActiveSlot("actual");
    } else {
      const prev = actualRef.current;
      actualRef.current = asset;
      setActualImage(asset);
      setActualLogicalWidth(suggestLogicalWidth(asset.width));
      if (prev && prev !== asset) disposeAsset(prev);
      if (!designRef.current) setActiveSlot("design");
    }
    invalidateResults();
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    if (view === "workspace") setView("setup");
    userAdjustedRef.current = false;
    if (replacing) showToast(t("upload.calibrationReset"));
  }
  async function acceptFile(file, slot) {
    markUserAction();
    const targetSession = sessionId;
    const requestId = ++fileReqRef.current[slot];
    setError(null);
    const invalid = validateImageFile(file);
    if (invalid) {
      setError(t(`upload.${invalid}`));
      return;
    }
    const existing = slot === "design" ? designRef.current : actualRef.current;
    if ((existing || issues.length > 0) && !window.confirm(t("confirm.replaceImage"))) return;
    try {
      const asset = await loadImageFile(file);
      if (requestId !== fileReqRef.current[slot] || loadedSessionRef.current !== targetSession) {
        disposeAsset(asset);
        return;
      }
      applyAsset(slot, asset, Boolean(existing));
    } catch (err) {
      if (requestId !== fileReqRef.current[slot] || loadedSessionRef.current !== targetSession) return;
      const code = err?.code && ["errorType", "errorSize", "errorLoad"].includes(err.code) ? err.code : "errorLoad";
      setError(t(`upload.${code}`));
    }
  }
  function removeImage(slot) {
    markUserAction();
    const prev = slot === "design" ? designRef.current : actualRef.current;
    if (!prev) return;
    if (!window.confirm(t("confirm.removeImage"))) return;
    fileReqRef.current[slot]++;
    if (slot === "design") {
      designRef.current = null;
      setDesignImage(null);
      disposeAsset(prev);
    } else {
      actualRef.current = null;
      setActualImage(null);
      disposeAsset(prev);
    }
    invalidateResults();
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    setView("setup");
    setActiveSlot(slot);
    userAdjustedRef.current = false;
    if (persistedImagesRef.current.sessionId === sessionId) persistedImagesRef.current[slot] = null;
    if (sessionId) removeImageRecord(sessionId, slot).catch(() => {
    });
  }
  async function pasteFromClipboard(slot) {
    setActiveSlot(slot);
    focusRoot();
    setError(null);
    try {
      const file = await readClipboardImage();
      if (file) await acceptFile(file, slot);
      else showToast(t("upload.pasteUnavailable"));
    } catch {
      showToast(t("upload.pasteUnavailable"));
    }
  }
  function handlePaste(event) {
    if (!tabInfo?.tab?.visible) return;
    let file = null;
    const items = event.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file" && item.type && item.type.startsWith("image/")) {
          file = item.getAsFile();
          if (file) break;
        }
      }
    }
    if (!file && event.clipboardData?.files?.length) {
      for (const candidate of event.clipboardData.files) {
        if (/^image\//i.test(candidate.type)) {
          file = candidate;
          break;
        }
      }
    }
    if (!file) return;
    event.preventDefault();
    const target = activeSlot === "actual" ? "actual" : "design";
    acceptFile(file, target);
  }
  (0, import_react.useEffect)(() => {
    pasteHandlerRef.current = handlePaste;
  });
  (0, import_react.useEffect)(() => {
    if (tabInfo?.tab?.visible) {
      requestAnimationFrame(() => rootRef.current?.focus?.({ preventScroll: true }));
    }
  }, [tabInfo?.tab?.visible]);
  (0, import_react.useEffect)(() => {
    const onPaste = (event) => {
      if (event.defaultPrevented) return;
      if (!tabInfo?.tab?.visible) return;
      const root = rootRef.current;
      const active = document.activeElement;
      if (!root || !(active === root || root.contains(active))) return;
      if (isEditableTarget(event.target) || isEditableTarget(active)) return;
      pasteHandlerRef.current?.(event);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [tabInfo?.tab?.visible]);
  function handleClear() {
    markUserAction();
    if (!window.confirm(t("confirm.clear"))) return;
    diffSeqRef.current++;
    fileReqRef.current.design++;
    fileReqRef.current.actual++;
    if (persistedImagesRef.current.sessionId === sessionId) {
      persistedImagesRef.current = { sessionId, design: null, actual: null };
    }
    disposeAsset(designRef.current);
    disposeAsset(actualRef.current);
    designRef.current = null;
    actualRef.current = null;
    setDesignImage(null);
    setActualImage(null);
    setTaskName("");
    setPlatform("ios");
    setDesignLogicalWidth(375);
    setActualLogicalWidth(393);
    setAlignByWidth(false);
    setIgnoreTop(0);
    setIgnoreBottom(0);
    setMode("side");
    setTool("pan");
    setToolTarget("actual");
    setOpacity(50);
    setSwipeX(0.5);
    setIssues([]);
    setSelectedIssueId(null);
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
    setHeat(null);
    setDiffState({ status: "idle", count: 0, changed: 0, message: null });
    setView("setup");
    setError(null);
    setFlashOn(false);
    setActiveSlot("design");
    setIncludePending(false);
    setCreatedAt(Date.now());
    userAdjustedRef.current = false;
    if (sessionId) clearTaskState(sessionId).catch(() => {
    });
    showToast(t("storage.cleared"));
  }
  function enterWorkspace() {
    if (!designImage || !actualImage) return;
    if (isNarrow && mode === "side") setMode("overlay");
    setView("workspace");
    setCreatedAt(Date.now());
    setSwipeX(0.5);
    setError(null);
    userAdjustedRef.current = false;
  }
  function changeMode(next) {
    setMode(next);
    if (next !== "overlay" && next !== "swipe") setFlashOn(false);
    setRulerStart(null);
    setRulerHover(null);
  }
  function changeTool(next) {
    setTool(next);
    setRulerStart(null);
    setRulerHover(null);
  }
  async function runDiff() {
    if (!designImage || !actualImage || !layout || !designLogical || !actualLogical) return;
    if (!diffRunnerRef.current) diffRunnerRef.current = createDiffRunner();
    const sequence = ++diffSeqRef.current;
    setDiffState({ status: "computing", count: 0, changed: 0, message: null });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (sequence !== diffSeqRef.current) return;
      const grid = getDiffGridSize(layout, 2048);
      const gridScale = grid.width / layout.width;
      const scaleY = grid.height / layout.height;
      const designData = rasteriseForDiff(designImage, layout.designRect, layout, grid);
      const actualData = rasteriseForDiff(actualImage, layout.actualRect, layout, grid);
      const options = {
        threshold: 12,
        resampled: Math.abs(designImage.width / layout.designRect.width - actualImage.width / layout.actualRect.width) > 0.01,
        overlapWidth: Math.floor(Math.min(layout.designRect.width, layout.actualRect.width) * gridScale + 1e-6),
        overlapHeight: Math.floor(Math.min(layout.designRect.height, layout.actualRect.height) * scaleY + 1e-6),
        ignoreTop: Math.round(ignoreTop * scaleY),
        ignoreBottom: Math.round(ignoreBottom * scaleY),
        blockSize: Math.max(4, Math.round(8 * gridScale)),
        minBlockPixels: 5,
        minRegionPixels: 12,
        maxRegions: 80
      };
      const result = await diffRunnerRef.current.run(designData, actualData, grid.width, grid.height, options);
      if (sequence !== diffSeqRef.current) return;
      const heatCanvas = createHeatCanvas(result.heat, result.width, result.height);
      const fresh = result.regions.map((region) => {
        const note = annotate(region, layout, currentLang());
        return {
          id: `diff-${region.kind || "residual"}-${JSON.stringify([note.designRegion, note.actualRegion])}`,
          source: "diff",
          ...note,
          evidenceLevel: "C",
          status: "pending",
          pixels: region.pixels
        };
      }).filter((issue) => issue.designRegion || issue.actualRegion);
      setHeat({ canvas: heatCanvas, width: result.width, height: result.height, scale: gridScale });
      setIssues((prev) => mergeResults(prev, fresh));
      setDiffState({ status: "done", count: result.regions.length, changed: result.changedPixels, message: null });
    } catch (err) {
      if (sequence !== diffSeqRef.current) return;
      setHeat(null);
      setDiffState({ status: "error", count: 0, changed: 0, message: String(err?.message || err) });
    }
  }
  (0, import_react.useEffect)(() => {
    if (view !== "workspace" || !designImage || !actualImage || !layout) return;
    if (diffState.status !== "idle") return;
    runDiff();
  }, [view, designImage, actualImage, layout, diffState.status]);
  function updateIssue(id, patch) {
    markUserAction();
    setIssues((prev) => prev.map((issue) => issue.id === id ? { ...issue, ...patch } : issue));
  }
  function focusIssue(issue) {
    if (!issue || !layout || !viewport.width || !viewport.height) return;
    const rects = [];
    for (const side of ["design", "actual"]) {
      const region = issue[`${side}Region`], display = layout[`${side}Rect`];
      if (!region) continue;
      const rect = imageRegionToCmpRect(region, display);
      if (mode === "side") {
        rect.x += (layout.width - display.width) / 2;
        rect.y += (layout.height - display.height) / 2;
      }
      rects.push(rect);
    }
    if (rects.length === 0) return;
    const padX = 48;
    const padY = 80;
    const availableWidth = mode === "side" ? (viewport.width - GAP) / 2 - padX : viewport.width - padX * 2;
    const x0 = Math.min(...rects.map((r) => r.x));
    const y0 = Math.min(...rects.map((r) => r.y));
    const x1 = Math.max(...rects.map((r) => r.x + r.width));
    const y1 = Math.max(...rects.map((r) => r.y + r.height));
    const bw = Math.max(1, x1 - x0);
    const bh = Math.max(1, y1 - y0);
    const z = clamp(Math.min(availableWidth / bw, (viewport.height - padY) / bh), 0.02, 6);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    setZoom(z);
    setPanX(-(cx - layout.width / 2) * z);
    setPanY(-(cy - layout.height / 2) * z);
    userAdjustedRef.current = true;
  }
  async function handleExportMarkdown() {
    if (selectExportIssues(issues, includePending).length === 0) {
      showToast(t("export.needIssues"));
      return;
    }
    try {
      const lang = currentLang();
      const markdown = buildMarkdownReport({
        taskName,
        platform,
        createdAt,
        designLogicalWidth,
        actualLogicalWidth,
        alignByWidth,
        issues,
        includePending,
        lang
      });
      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
      downloadBlob(blob, buildExportFilename(taskName, "md", lang));
      showToast(t("export.mdDone"));
    } catch (err) {
      showToast(t("export.failed", { message: String(err?.message || err) }));
    }
  }
  async function handleExportPng() {
    if (selectExportIssues(issues, includePending).length === 0) {
      showToast(t("export.needIssues"));
      return;
    }
    if (!designImage || !actualImage || !layout) return;
    setBusy(true);
    try {
      const lang = currentLang();
      const blob = await renderReportPng({
        taskName,
        platform,
        createdAt,
        design: designImage,
        actual: actualImage,
        designLogical,
        actualLogical,
        layout,
        alignByWidth,
        issues,
        includePending,
        lang
      });
      downloadBlob(blob, buildExportFilename(taskName, "png", lang));
      showToast(t("export.pngDone"));
    } catch (err) {
      showToast(t("export.failed", { message: String(err?.message || err) }));
    } finally {
      setBusy(false);
    }
  }
  function resolveTargetSide(cx) {
    if (mode === "side") {
      const panels = computePanels(viewport.width, viewport.height, GAP);
      return cx < panels.dividerX ? "design" : "actual";
    }
    if (mode === "swipe") {
      return cx < swipeX * viewport.width ? "design" : "actual";
    }
    return toolTarget;
  }
  function getSideScreenInfo(side) {
    if (!layout || !viewport.width || !viewport.height || !designLogical || !actualLogical) return null;
    if (mode === "side") {
      const geo2 = getSidePaneGeometry(viewport.width, viewport.height, layout, zoom, panX, panY);
      return { rect: geo2[side].screen, logical: side === "design" ? designLogical : actualLogical };
    }
    const geo = getSingleSideRects(viewport.width, viewport.height, layout, zoom, panX, panY);
    return { rect: geo[side], logical: side === "design" ? designLogical : actualLogical };
  }
  function handlePointerDown(event) {
    if (event.button !== 0 && event.button !== 1) return;
    const canvas = canvasRef.current;
    if (!canvas || !designImage || !actualImage) return;
    focusRoot();
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = event.clientY - rect.top;
    dragStateRef.current = null;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
    }
    if (mode === "swipe" && event.button === 0 && Math.abs(cx - swipeX * viewport.width) <= 16) {
      dragStateRef.current = { type: "swipe", pointerId: event.pointerId };
      setDragKind("swipe");
      return;
    }
    if (tool === "pan" || event.button === 1) {
      dragStateRef.current = {
        type: "pan",
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        panStartX: panX,
        panStartY: panY
      };
      setDragKind("pan");
      return;
    }
    if (event.button !== 0) return;
    const side = resolveTargetSide(cx);
    const info = getSideScreenInfo(side);
    if (!info) return;
    const mapped = screenPointToImage(cx, cy, info.rect, info.logical);
    if (tool === "ruler") {
      if (!mapped.inside) return;
      if (!rulerStart || rulerStart.side !== side) {
        setRulerStart({ side, point: mapped.logical });
        setRulerHover({ side, point: mapped.logical });
        setMeasure(null);
      } else {
        const scale = side === "design" ? designLogical.scale : actualLogical.scale;
        const m = measureTwoPoints(rulerStart.point, mapped.logical, scale);
        setMeasure({ side, start: rulerStart.point, end: mapped.logical, m });
        setRulerStart(null);
        setRulerHover(null);
      }
      return;
    }
    if (tool === "pick") {
      if (!mapped.inside) return;
      const asset = side === "design" ? designImage : actualImage;
      const sample = sampleImageAtLogical(asset, info.logical.width, mapped.logical);
      if (sample) setPick({ side, logical: mapped.logical, ...sample });
      return;
    }
    if (tool === "mark") {
      if (!mapped.inside) return;
      dragStateRef.current = {
        type: "mark",
        pointerId: event.pointerId,
        side,
        startX: cx,
        startY: cy,
        screenRect: info.rect
      };
      setDragKind("mark");
      setDragRect({ x: cx, y: cy, width: 0, height: 0, side });
    }
  }
  function handlePointerMove(event) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = event.clientY - rect.top;
    const drag = dragStateRef.current;
    if (!drag) {
      if (tool === "ruler" && rulerStart) {
        const info = getSideScreenInfo(rulerStart.side);
        if (info) {
          const mapped = screenPointToImage(cx, cy, info.rect, info.logical);
          setRulerHover(mapped.inside ? { side: rulerStart.side, point: mapped.logical } : null);
        }
      }
      return;
    }
    if (drag.type === "pan") {
      setPanX(drag.panStartX + (event.clientX - drag.startClientX));
      setPanY(drag.panStartY + (event.clientY - drag.startClientY));
      userAdjustedRef.current = true;
    } else if (drag.type === "swipe") {
      setSwipeX(clamp(cx / Math.max(1, viewport.width), 0.02, 0.98));
    } else if (drag.type === "mark") {
      setDragRect({
        x: Math.min(drag.startX, cx),
        y: Math.min(drag.startY, cy),
        width: Math.abs(cx - drag.startX),
        height: Math.abs(cy - drag.startY),
        side: drag.side
      });
    }
  }
  function handlePointerUp(event) {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    setDragKind(null);
    try {
      canvasRef.current?.releasePointerCapture?.(event.pointerId);
    } catch {
    }
    if (!drag) return;
    if (drag.type === "pan" && event.button === 0 && Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY) < 4) {
      const rect2 = canvasRef.current.getBoundingClientRect();
      const x2 = event.clientX - rect2.left, y2 = event.clientY - rect2.top;
      const hit = hitBoxes.current.filter((b) => x2 >= b.x && x2 <= b.x + b.width && y2 >= b.y && y2 <= b.y + b.height && x2 >= b.min && x2 <= b.max).sort((a, b) => a.width * a.height - b.width * b.height)[0];
      setSelectedIssueId(hit?.id ?? null);
      if (hit) {
        setIssuesCollapsed(false);
        requestAnimationFrame(() => rootRef.current?.querySelector('.pver-issue[data-selected="true"]')?.scrollIntoView({ block: "nearest" }));
      }
      return;
    }
    if (drag.type !== "mark") return;
    const canvas = canvasRef.current;
    setDragRect(null);
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const upX = event.clientX - rect.left;
    const upY = event.clientY - rect.top;
    const x = Math.min(drag.startX, upX);
    const y = Math.min(drag.startY, upY);
    const width = Math.abs(upX - drag.startX);
    const height = Math.abs(upY - drag.startY);
    if (width < 5 || height < 5) return;
    const sr = drag.screenRect;
    const u0 = clamp((x - sr.x) / Math.max(1, sr.width), 0, 1);
    const v0 = clamp((y - sr.y) / Math.max(1, sr.height), 0, 1);
    const u1 = clamp((x + width - sr.x) / Math.max(1, sr.width), 0, 1);
    const v1 = clamp((y + height - sr.y) / Math.max(1, sr.height), 0, 1);
    const region = { x: u0, y: v0, width: u1 - u0, height: v1 - v0 };
    if (region.width <= 1e-3 || region.height <= 1e-3) return;
    const issue = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: "manual",
      category: "manual",
      severity: "P2",
      title: t("issues.defaultManualTitle"),
      description: t("issues.manualDescription"),
      suggestion: "",
      designRegion: drag.side === "design" ? region : null,
      actualRegion: drag.side === "actual" ? region : null,
      evidenceLevel: "C",
      confidence: "medium",
      status: "pending"
    };
    setIssues((prev) => [...prev, issue]);
    setSelectedIssueId(issue.id);
  }
  function handlePointerCancel() {
    dragStateRef.current = null;
    setDragKind(null);
    setDragRect(null);
  }
  function handlePointerLeave() {
    if (!dragStateRef.current && rulerStart) setRulerHover(null);
  }
  function handleRootMouseDown(event) {
    if (event.target instanceof Element && event.target.closest("input, textarea, select, button, a, label")) return;
    focusRoot();
  }
  (0, import_react.useEffect)(() => {
    const canvas = canvasRef.current;
    if (!canvas || view !== "workspace") return;
    const width = viewport.width;
    const height = viewport.height;
    if (!width || !height) return;
    const dpr = viewport.dpr || 1;
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!designImage || !actualImage || !layout || !designLogical || !actualLogical) return;
    const root = rootRef.current;
    const readVar = (name, fallback) => {
      if (!root) return fallback;
      const value = getComputedStyle(root).getPropertyValue(name).trim();
      return value || fallback;
    };
    const borderColor = readVar("--dsw-alias-border-l2", "rgba(127,127,127,0.28)");
    const paneBg = readVar("--dsw-alias-bg-layer-1", "rgba(127,127,127,0.06)");
    const z = zoom || 1;
    const designColor = "#3b73e8";
    const actualColor = "#e5484d";
    const font = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", Arial, sans-serif';
    const sideLogical = (side) => side === "design" ? designLogical : actualLogical;
    const issueNumbers = buildIssueNumberMap(issues);
    hitBoxes.current = [];
    const badges = [];
    const drawImage = (asset, rect) => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(asset.bitmap, rect.x, rect.y, rect.width, rect.height);
    };
    const drawIssueBoxes = (side, screenRect, options = {}) => {
      const color = side === "design" ? designColor : actualColor;
      for (const issue of issues) {
        if (issue.status === "ignored") continue;
        const region = side === "design" ? issue.designRegion : issue.actualRegion;
        if (!region) continue;
        const box = normalizedRegionToScreen(region, screenRect);
        const split = mode === "side" ? width / 2 : mode === "swipe" ? swipeX * width : null;
        const hit = { id: issue.id, min: split !== null && side === "actual" ? split : 0, max: split !== null && side === "design" ? split : width };
        if (box.x > hit.max || box.x + box.width < hit.min || box.y > height || box.y + box.height < 0) continue;
        hitBoxes.current.push({ ...hit, ...box });
        const selected = issue.id === selectedIssueId;
        const number = issueNumbers.get(issue);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = selected ? 3 : 1.5;
        ctx.globalAlpha = selected ? 1 : 0.86;
        if ((options.dashed || issue.status === "pending") && !selected) ctx.setLineDash([5, 3]);
        ctx.strokeRect(box.x, box.y, box.width, box.height);
        if (selected) {
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = color;
          ctx.fillRect(box.x, box.y, box.width, box.height);
          ctx.globalAlpha = 1;
          ctx.setLineDash([]);
        }
        ctx.font = `700 ${selected ? 12 : 10}px ${font}`;
        const badgeW = ctx.measureText(number).width + 8;
        const badgeH = selected ? 18 : 15;
        if (side === "design" && issue.actualRegion && (mode === "overlay" || mode === "heat")) {
          ctx.restore();
          continue;
        }
        const pos = placeBadge(box, badgeW, badgeH, { left: hit.min, right: hit.max, top: 0, bottom: height }, badges, side === "actual");
        if (!pos) {
          ctx.restore();
          continue;
        }
        const { x: badgeX, y: badgeY } = pos;
        hitBoxes.current.push({ ...hit, x: badgeX, y: badgeY, width: badgeW, height: badgeH });
        roundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillText(number, badgeX + 4, badgeY + badgeH / 2 + 0.5);
        ctx.restore();
      }
    };
    const drawOverlays = (geo, sideScreenRect) => {
      if (rulerStart && rulerHover && rulerStart.side === rulerHover.side) {
        const rect = sideScreenRect(rulerStart.side);
        const lg = sideLogical(rulerStart.side);
        const p1 = logicalPointToScreen(rulerStart.point, rect, lg);
        const p2 = logicalPointToScreen(rulerHover.point, rect, lg);
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = "#0ea5e9";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.restore();
      }
      if (measure) {
        const rect = sideScreenRect(measure.side);
        const lg = sideLogical(measure.side);
        const p1 = logicalPointToScreen(measure.start, rect, lg);
        const p2 = logicalPointToScreen(measure.end, rect, lg);
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = "#0ea5e9";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        for (const point of [p1, p2]) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = "#0ea5e9";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        const label = `${formatNumber(measure.m.dist, 1)}u \xB7 ${formatNumber(measure.m.nativeDist, 0)}px`;
        ctx.font = `700 11px ${font}`;
        const tw = ctx.measureText(label).width;
        const bw = tw + 10;
        const bh = 20;
        let lx = (p1.x + p2.x) / 2 - bw / 2;
        let ly = (p1.y + p2.y) / 2 - bh - 8;
        lx = clamp(lx, 4, Math.max(4, width - bw - 4));
        ly = clamp(ly, 4, Math.max(4, height - bh - 4));
        roundedRect(ctx, lx, ly, bw, bh, 5);
        ctx.fillStyle = "#0ea5e9";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillText(label, lx + 5, ly + bh / 2 + 0.5);
        ctx.restore();
      }
      if (pick) {
        const rect = sideScreenRect(pick.side);
        const lg = sideLogical(pick.side);
        const p = logicalPointToScreen(pick.logical, rect, lg);
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = pick.hex;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(20,24,32,0.8)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };
    if (mode === "side") {
      const geo = getSidePaneGeometry(width, height, layout, z, panX, panY);
      ctx.fillStyle = paneBg;
      ctx.fillRect(geo.design.pane.x, geo.design.pane.y, geo.design.pane.width, geo.design.pane.height);
      ctx.fillRect(geo.actual.pane.x, geo.actual.pane.y, geo.actual.pane.width, geo.actual.pane.height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(geo.design.pane.x, geo.design.pane.y, geo.design.pane.width, geo.design.pane.height);
      ctx.clip();
      drawImage(designImage, geo.design.screen);
      drawIssueBoxes("design", geo.design.screen);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(geo.actual.pane.x, geo.actual.pane.y, geo.actual.pane.width, geo.actual.pane.height);
      ctx.clip();
      drawImage(actualImage, geo.actual.screen);
      drawIssueBoxes("actual", geo.actual.screen);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(geo.panels.dividerX + 0.5, 0);
      ctx.lineTo(geo.panels.dividerX + 0.5, height);
      ctx.stroke();
      ctx.restore();
      drawOverlays(geo, (side) => geo[side].screen);
    } else {
      const geo = getSingleSideRects(width, height, layout, z, panX, panY);
      ctx.fillStyle = paneBg;
      ctx.fillRect(geo.cmp.x, geo.cmp.y, geo.cmp.width, geo.cmp.height);
      const sideScreenRect = (side) => geo[side];
      const flash = flashOn && (mode === "overlay" || mode === "swipe");
      if (flash) {
        drawImage(flashSide === "design" ? designImage : actualImage, geo[flashSide]);
      } else if (mode === "overlay") {
        drawImage(actualImage, geo.actual);
        ctx.save();
        ctx.globalAlpha = clamp(opacity, 0, 100) / 100;
        drawImage(designImage, geo.design);
        ctx.restore();
        drawIssueBoxes("design", geo.design, { dashed: true });
        drawIssueBoxes("actual", geo.actual);
      } else if (mode === "swipe") {
        drawImage(actualImage, geo.actual);
        const divider = swipeX * width;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, divider, height);
        ctx.clip();
        drawImage(designImage, geo.design);
        drawIssueBoxes("design", geo.design, { dashed: true });
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.rect(divider, 0, width - divider, height);
        ctx.clip();
        drawIssueBoxes("actual", geo.actual);
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(divider, 0);
        ctx.lineTo(divider, height);
        ctx.stroke();
        ctx.strokeStyle = "rgba(30,34,42,0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(divider, 0);
        ctx.lineTo(divider, height);
        ctx.stroke();
        const hy = height / 2;
        ctx.beginPath();
        ctx.arc(divider, hy, 14, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "rgba(30,34,42,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = "#3a4150";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(divider - 5, hy - 4);
        ctx.lineTo(divider - 9, hy);
        ctx.lineTo(divider - 5, hy + 4);
        ctx.moveTo(divider + 5, hy - 4);
        ctx.lineTo(divider + 9, hy);
        ctx.lineTo(divider + 5, hy + 4);
        ctx.stroke();
        ctx.restore();
      } else if (mode === "heat") {
        drawImage(actualImage, geo.actual);
        if (heat?.canvas) {
          ctx.save();
          ctx.globalAlpha = 0.82;
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(heat.canvas, geo.cmp.x, geo.cmp.y, geo.cmp.width, geo.cmp.height);
          ctx.restore();
        }
        drawIssueBoxes("design", geo.design, { dashed: true });
        drawIssueBoxes("actual", geo.actual);
      }
      if (!flash) drawOverlays(geo, sideScreenRect);
      else if (pick && pick.side === flashSide) drawOverlays(geo, sideScreenRect);
    }
    if (dragRect) {
      ctx.save();
      ctx.fillStyle = "rgba(59,115,232,0.14)";
      ctx.fillRect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = "#3b73e8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(dragRect.x, dragRect.y, dragRect.width, dragRect.height);
      ctx.restore();
    }
  }, [
    view,
    viewport,
    designImage,
    actualImage,
    layout,
    designLogical,
    actualLogical,
    mode,
    zoom,
    panX,
    panY,
    opacity,
    swipeX,
    issues,
    selectedIssueId,
    heat,
    measure,
    rulerStart,
    rulerHover,
    pick,
    dragRect,
    flashOn,
    flashSide,
    themeTick
  ]);
  const designPreviewUrl = designImage?.url;
  const actualPreviewUrl = actualImage?.url;
  const diffMessage = diffState.status === "computing" ? t("heat.computing") : diffState.status === "error" ? t("issues.detectFailed", { message: diffState.message }) : diffState.status === "done" ? diffState.count > 0 ? t("issues.analyzed", { count: diffState.count, changed: diffState.changed }) : t("issues.none") : null;
  const toolHint = t(`tool.hint${tool === "pan" ? "Pan" : tool === "ruler" ? "Ruler" : tool === "pick" ? "Pick" : "Mark"}`);
  const modeLabelKey = mode === "side" ? "mode.side" : mode === "overlay" ? "mode.overlay" : mode === "swipe" ? "mode.swipe" : "mode.heat";
  const showTargetToggle = tool !== "pan" && mode !== "side" && mode !== "swipe";
  function renderCard(slot) {
    const asset = slot === "design" ? designImage : actualImage;
    const logical = slot === "design" ? designLogical : actualLogical;
    const url = slot === "design" ? designPreviewUrl : actualPreviewUrl;
    const inputRef = slot === "design" ? designInputRef : actualInputRef;
    const titleKey = slot === "design" ? "upload.design" : "upload.actual";
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "div",
      {
        className: "pver-card",
        "data-slot": slot,
        "data-testid": `pver-card-${slot}`,
        "data-active": activeSlot === slot,
        "data-drag": dragOverSlot === slot,
        onClick: (event) => {
          if (event.target instanceof Element && event.target.closest("button")) return;
          setActiveSlot(slot);
          focusRoot();
        },
        onDragOver: (event) => {
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
          if (dragOverSlot !== slot) setDragOverSlot(slot);
        },
        onDragLeave: (event) => {
          if (!(event.currentTarget instanceof Element) || !event.currentTarget.contains(event.relatedTarget)) {
            setDragOverSlot(null);
          }
        },
        onDrop: (event) => {
          event.preventDefault();
          event.stopPropagation();
          setDragOverSlot(null);
          setActiveSlot(slot);
          const file = event.dataTransfer?.files?.[0];
          if (file) acceptFile(file, slot);
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-card-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t(titleKey) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-card-tag", children: asset ? t("upload.ready") : activeSlot === slot ? t("upload.pasteTarget") : "" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-card-body", children: asset ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { className: "pver-card-preview", src: url, alt: asset.name }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(UploadIcon, { size: 24, className: "pver-card-empty-icon" }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-card-empty-title", children: t("upload.dropTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-card-empty-sub", children: t("upload.dropHint") })
          ] }) }),
          asset && logical && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-card-info", children: [
            asset.name ? `${asset.name} \xB7 ` : "",
            t("upload.imageInfo", {
              width: asset.width,
              height: asset.height,
              lw: formatNumber(logical.width, 1),
              lh: formatNumber(logical.height, 1),
              scale: formatNumber(logical.scale, 1)
            })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-card-foot", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "input",
              {
                ref: inputRef,
                type: "file",
                accept: "image/png,image/jpeg,image/webp",
                style: { display: "none" },
                "data-testid": `pver-input-${slot}`,
                onChange: (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) {
                    setActiveSlot(slot);
                    acceptFile(file, slot);
                  }
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "button",
              {
                type: "button",
                className: "pver-btn",
                "data-action": "choose",
                "data-slot": slot,
                onClick: (event) => {
                  event.stopPropagation();
                  setActiveSlot(slot);
                  inputRef.current?.click();
                },
                children: asset ? t("upload.replace") : t("upload.choose")
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "button",
              {
                type: "button",
                className: "pver-btn",
                "data-action": "paste",
                "data-slot": slot,
                onClick: (event) => {
                  event.stopPropagation();
                  pasteFromClipboard(slot);
                },
                children: t("upload.pasteButton")
              }
            ),
            asset && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "button",
              {
                type: "button",
                className: "pver-btn pver-btn-danger",
                "data-action": "remove",
                "data-slot": slot,
                onClick: (event) => {
                  event.stopPropagation();
                  removeImage(slot);
                },
                children: t("upload.remove")
              }
            )
          ] })
        ]
      },
      slot
    );
  }
  function renderSetup() {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-setup", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-setup-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-setup-title", children: t("upload.title") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-hint", children: t("upload.pasteHint", { target: t(activeSlot === "design" ? "upload.design" : "upload.actual") }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-hint", children: t("upload.hint") }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-cards", children: [
        renderCard("design"),
        renderCard("actual")
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-calib", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-calib-title", children: t("upload.calibration") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
          t("upload.designLogical"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              className: "pver-input",
              type: "number",
              min: "1",
              step: "1",
              "data-field": "designWidth",
              value: designLogicalWidth,
              onChange: (event) => updateSettings({ designLogicalWidth: normalizeLogicalWidth(event.target.value, designLogicalWidth) })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
          t("upload.actualLogical"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              className: "pver-input",
              type: "number",
              min: "1",
              step: "1",
              "data-field": "actualWidth",
              value: actualLogicalWidth,
              onChange: (event) => updateSettings({ actualLogicalWidth: normalizeLogicalWidth(event.target.value, actualLogicalWidth) })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
          t("upload.platform"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
            "select",
            {
              className: "pver-input",
              "data-field": "platform",
              value: platform,
              onChange: (event) => updateSettings({ platform: event.target.value }),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "ios", children: t("upload.platform.ios") }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "android", children: t("upload.platform.android") }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "web", children: t("upload.platform.web") }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "unknown", children: t("upload.platform.unknown") })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
          t("upload.ignoreTop"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              className: "pver-input",
              type: "number",
              min: "0",
              step: "1",
              "data-field": "ignoreTop",
              value: ignoreTop,
              onChange: (event) => updateSettings({ ignoreTop: Number(event.target.value) || 0 })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
          t("upload.ignoreBottom"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              className: "pver-input",
              type: "number",
              min: "0",
              step: "1",
              "data-field": "ignoreBottom",
              value: ignoreBottom,
              onChange: (event) => updateSettings({ ignoreBottom: Number(event.target.value) || 0 })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              type: "checkbox",
              "data-field": "align",
              checked: alignByWidth,
              onChange: (event) => updateSettings({ alignByWidth: event.target.checked })
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("upload.alignByWidth") })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-setup-actions", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "button",
        {
          type: "button",
          className: "pver-btn",
          "data-action": "enter",
          "data-primary": "true",
          disabled: !designImage || !actualImage,
          title: !designImage || !actualImage ? t("upload.needBoth") : void 0,
          onClick: enterWorkspace,
          children: t("upload.enter")
        }
      ) })
    ] });
  }
  function renderIssueDetail(issue) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-issue-detail", "data-testid": "pver-issue-detail", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
        t("issue.title"),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "input",
          {
            className: "pver-input",
            "data-field": "issueTitle",
            value: issue.title || "",
            onChange: (event) => updateIssue(issue.id, { title: event.target.value })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-detail-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", style: { flex: "0 0 76px" }, children: [
          t("issue.priority"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "select",
            {
              className: "pver-input",
              "data-field": "issueSeverity",
              value: issue.severity || "P2",
              onChange: (event) => updateIssue(issue.id, { severity: event.target.value }),
              children: SEVERITIES.map((severity) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: severity, children: severity }, severity))
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", style: { flex: "1 1 110px" }, children: [
          t("issue.category"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "select",
            {
              className: "pver-input",
              "data-field": "issueCategory",
              value: issue.category || "visual",
              onChange: (event) => updateIssue(issue.id, { category: event.target.value }),
              children: CATEGORIES.map((category) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: category, children: t(`category.${category}`) }, category))
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
          "button",
          {
            type: "button",
            className: "pver-btn pver-btn-sm",
            "data-action": "locate",
            onClick: () => focusIssue(issue),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(LocateIcon, { size: 12 }),
              t("issue.locate")
            ]
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
        t("issue.description"),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "textarea",
          {
            className: "pver-input",
            rows: 2,
            "data-field": "issueDescription",
            value: issue.description || "",
            onChange: (event) => updateIssue(issue.id, { description: event.target.value })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-field", children: [
        t("issue.suggestion"),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "textarea",
          {
            className: "pver-input",
            rows: 2,
            "data-field": "issueSuggestion",
            value: issue.suggestion || "",
            onChange: (event) => updateIssue(issue.id, { suggestion: event.target.value })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-evidence", children: t("issue.evidence") }),
      !issue.designRegion && issue.actualRegion && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-region-note", children: t("issues.regionActualOnly") }),
      issue.designRegion && !issue.actualRegion && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-region-note", children: t("issues.regionDesignOnly") }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-detail-row", children: [
        issue.status === "pending" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "pver-btn pver-btn-sm",
            "data-action": "confirm",
            "data-primary": "true",
            onClick: () => updateIssue(issue.id, { status: "confirmed" }),
            children: t("issue.confirm")
          }
        ),
        issue.status !== "ignored" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "pver-btn pver-btn-sm",
            "data-action": "ignore",
            onClick: () => updateIssue(issue.id, { status: "ignored" }),
            children: t("issue.ignore")
          }
        ),
        issue.status !== "pending" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "pver-btn pver-btn-sm",
            "data-action": "reopen",
            onClick: () => updateIssue(issue.id, { status: "pending" }),
            children: t("issue.reopen")
          }
        )
      ] })
    ] });
  }
  function renderWorkspace() {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-workspace", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-toolbar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-group", role: "group", "aria-label": t("upload.title"), children: ["side", "overlay", "swipe", "heat"].map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "pver-seg",
            "data-mode": item,
            "data-active": mode === item,
            onClick: () => changeMode(item),
            children: t(`mode.${item}`)
          },
          item
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-group", role: "group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "pver-seg", "data-tool": "pan", "data-active": tool === "pan", onClick: () => changeTool("pan"), title: t("tool.pan"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PointerIcon, { size: 13 }),
            t("tool.pan")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "pver-seg", "data-tool": "ruler", "data-active": tool === "ruler", onClick: () => changeTool("ruler"), title: t("tool.ruler"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RulerIcon, { size: 13 }),
            t("tool.ruler")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "pver-seg", "data-tool": "pick", "data-active": tool === "pick", onClick: () => changeTool("pick"), title: t("tool.pick"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PipetteIcon, { size: 13 }),
            t("tool.pick")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "pver-seg", "data-tool": "mark", "data-active": tool === "mark", onClick: () => changeTool("mark"), title: t("tool.mark"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(MarkIcon, { size: 13 }),
            t("tool.mark")
          ] })
        ] }),
        showTargetToggle && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-group", role: "group", "aria-label": t("tool.target"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-seg", "data-target": "design", "data-active": toolTarget === "design", onClick: () => setToolTarget("design"), children: t("tool.targetDesign") }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-seg", "data-target": "actual", "data-active": toolTarget === "actual", onClick: () => setToolTarget("actual"), children: t("tool.targetActual") })
        ] }),
        mode === "overlay" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-opacity", children: [
          t("overlay.opacity"),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              type: "range",
              min: "0",
              max: "100",
              step: "1",
              "data-field": "opacity",
              value: opacity,
              onChange: (event) => setOpacity(Number(event.target.value))
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { children: [
            opacity,
            "%"
          ] })
        ] }),
        mode === "overlay" || mode === "swipe" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "pver-btn pver-btn-sm",
            "data-action": "flash",
            "data-active": flashOn,
            onClick: () => setFlashOn((value) => !value),
            title: t("flash.toggle"),
            children: t("flash.toggle")
          }
        ) : null,
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-toolbar-spacer" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-group", role: "group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-seg", "data-action": "zoom-out", onClick: () => zoomBy(1 / 1.25), title: t("zoom.out"), children: "\u2212" }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "pver-seg", "data-action": "zoom-reset", onClick: resetZoom, title: t("zoom.reset"), children: [
            Math.round(zoom * 100),
            "%"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-seg", "data-action": "zoom-in", onClick: () => zoomBy(1.25), title: t("zoom.in"), children: "+" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "pver-btn pver-btn-sm", "data-action": "fit", onClick: fitView, title: t("common.fit"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FitIcon, { size: 12 }),
          t("common.fit")
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-main", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-canvas-wrap", ref: wrapRef, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "canvas",
            {
              ref: canvasRef,
              className: "pver-canvas",
              "data-testid": "pver-canvas",
              "data-tool": tool,
              "data-dragging": dragKind || void 0,
              "aria-label": t("tab.title"),
              onPointerDown: handlePointerDown,
              onPointerMove: handlePointerMove,
              onPointerUp: handlePointerUp,
              onPointerCancel: handlePointerCancel,
              onPointerLeave: handlePointerLeave,
              onContextMenu: (event) => event.preventDefault()
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-canvas-hud", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-chip", children: t(modeLabelKey) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-chip", children: toolHint }),
            flashOn && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-chip", "data-testid": "pver-flash-side", children: t(flashSide === "design" ? "canvas.designLabel" : "canvas.actualLabel") }),
            mode === "heat" && diffState.status === "computing" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-chip", children: t("heat.computing") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-canvas-bottom", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start", minWidth: 0 }, children: [
              measure && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-readout", "data-testid": "pver-ruler-readout", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-chip", style: { padding: "0 5px" }, children: t("ruler.title") }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("ruler.readout", {
                  dx: formatNumber(measure.m.dx, 1),
                  dy: formatNumber(measure.m.dy, 1),
                  dist: formatNumber(measure.m.dist, 1),
                  native: formatNumber(measure.m.nativeDist, 0)
                }) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "pver-btn pver-btn-sm",
                    "data-action": "clear-measure",
                    onClick: () => {
                      setMeasure(null);
                      setRulerStart(null);
                      setRulerHover(null);
                    },
                    children: t("ruler.clear")
                  }
                )
              ] }),
              pick && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-readout", "data-testid": "pver-pick-readout", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-swatch", style: { background: pick.hex } }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("picker.readout", { hex: pick.hex, r: pick.rgb[0], g: pick.rgb[1], b: pick.rgb[2] }) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-region-note", children: t("picker.image", { target: t(pick.side === "design" ? "tool.targetDesign" : "tool.targetActual") }) })
              ] })
            ] }),
            mode === "heat" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-heat-note", children: t("heat.note") })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
          "aside",
          {
            className: "pver-issues",
            "data-testid": "pver-issues",
            "data-collapsed": issuesCollapsed || void 0,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-issues-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { children: [
                  t("issues.title"),
                  issues.length > 0 ? ` (${issues.length})` : ""
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-issues-actions", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "pver-btn pver-btn-sm",
                      "data-action": "toggle-issues",
                      "aria-expanded": !issuesCollapsed,
                      onClick: () => setIssuesCollapsed((value) => !value),
                      children: issuesCollapsed ? t("issues.expand") : t("issues.collapse")
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "pver-btn pver-btn-sm",
                      "data-action": "recheck",
                      disabled: diffState.status === "computing",
                      onClick: () => runDiff(),
                      children: diffState.status === "computing" ? t("issues.checking") : t("issues.recheck")
                    }
                  )
                ] })
              ] }),
              !issuesCollapsed && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-issues-counts", children: t("issues.counts", { pending: counts.pending, confirmed: counts.confirmed, ignored: counts.ignored }) }),
                diffMessage && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-issue-msg", "data-testid": "pver-diff-msg", role: "status", children: diffMessage }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-issue-list", "data-testid": "pver-issue-list", children: issues.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-issue-empty", children: t("issues.empty") }) : issues.map((issue, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "pver-issue",
                    "data-issue-id": issue.id,
                    "data-selected": selectedIssueId === issue.id,
                    "data-status": issue.status,
                    title: issue.title,
                    onClick: () => {
                      setSelectedIssueId(issue.id);
                      focusIssue(issue);
                    },
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-issue-num", "data-status": issue.status, children: formatIssueNumber(index) }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "pver-issue-copy", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-issue-title", children: issue.title }),
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-note", children: issue.description }),
                        issue.suggestion && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-fix", children: issue.suggestion })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "pver-sev", children: issue.severity })
                    ]
                  },
                  issue.id
                )) }),
                selectedIssue && renderIssueDetail(selectedIssue),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-issues-foot", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "pver-check-inline", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                      "input",
                      {
                        type: "checkbox",
                        "data-field": "includePending",
                        checked: includePending,
                        onChange: (event) => setIncludePending(event.target.checked)
                      }
                    ),
                    t("export.includePending")
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-export-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-btn pver-btn-sm", "data-action": "export-md", disabled: busy, onClick: handleExportMarkdown, children: t("common.exportMd") }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-btn pver-btn-sm", "data-action": "export-png", disabled: busy, onClick: handleExportPng, children: busy ? "\u2026" : t("common.exportPng") })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { children: saveState === "saved" ? t("storage.saved") : saveState === "failed" ? t("storage.failed") : "" })
                ] })
              ] })
            ]
          }
        )
      ] })
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "div",
    {
      ref: rootRef,
      className: "pver-root",
      tabIndex: 0,
      "data-testid": "pver-root",
      "data-view": view,
      "data-mode": mode,
      onMouseDown: handleRootMouseDown,
      onPointerDownCapture: markUserAction,
      onKeyDownCapture: markUserAction,
      onInputCapture: markUserAction,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { className: "pver-header", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "input",
            {
              className: "pver-title-input",
              "data-field": "taskName",
              value: taskName,
              placeholder: t("upload.taskNamePlaceholder"),
              "aria-label": t("upload.taskName"),
              onChange: (event) => setTaskName(event.target.value)
            }
          ),
          view === "workspace" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "pver-btn pver-btn-sm", "data-action": "back", onClick: () => setView("setup"), children: t("common.back") }),
          typeof toggleFullscreen === "function" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "button",
            {
              type: "button",
              className: "pver-btn pver-btn-icon",
              "data-action": "fullscreen",
              title: t("common.fullscreen"),
              "aria-label": t("common.fullscreen"),
              onClick: toggleFullscreen,
              children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ExpandIcon, { size: 14 })
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "button",
            {
              type: "button",
              className: "pver-btn pver-btn-icon pver-btn-danger",
              "data-action": "clear",
              title: t("common.clear"),
              "aria-label": t("common.clear"),
              onClick: handleClear,
              children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(TrashIcon, { size: 14 })
            }
          )
        ] }),
        error && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "pver-error", role: "alert", style: { margin: "8px 10px 0" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: error }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "button",
            {
              type: "button",
              className: "pver-btn pver-btn-icon pver-btn-sm",
              "aria-label": t("common.close"),
              onClick: () => setError(null),
              children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CloseIcon, { size: 12 })
            }
          )
        ] }),
        view === "setup" ? renderSetup() : renderWorkspace(),
        toast && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "pver-toast", role: "status", children: toast })
      ]
    }
  );
}

// src/locales.js
var zh = {
  "tab.title": "UI \u8D70\u67E5",
  "guide.title": "UI \u8D70\u67E5",
  "guide.description": "\u7C98\u8D34\u8BBE\u8BA1\u7A3F\u4E0E\u5F00\u53D1\u622A\u56FE\uFF0C\u5BF9\u6BD4\u5DEE\u5F02\u5E76\u5BFC\u51FA\u8D70\u67E5\u62A5\u544A",
  "header.button": "UI \u8D70\u67E5",
  "header.open": "\u6253\u5F00 UI \u8D70\u67E5\u9762\u677F",
  "common.back": "\u91CD\u65B0\u4E0A\u4F20",
  "common.clear": "\u6E05\u7A7A",
  "common.fullscreen": "\u5207\u6362\u5168\u5C4F",
  "common.fit": "\u9002\u5E94\u7A97\u53E3",
  "common.exportPng": "\u5BFC\u51FA\u6807\u6CE8\u56FE",
  "common.exportMd": "\u5BFC\u51FA\u62A5\u544A",
  "common.close": "\u5173\u95ED",
  "upload.title": "\u65B0\u5EFA\u8D70\u67E5",
  "upload.hint": "\u7C98\u8D34\u6216\u62D6\u5165\u8BBE\u8BA1\u7A3F\u4E0E\u5B9E\u73B0\u622A\u56FE\uFF1B\u53EA\u9700\u80FD\u590D\u5236/\u5BFC\u51FA\u8BBE\u8BA1\u56FE\uFF0C\u65E0\u9700 Figma \u4F1A\u5458\u6216 MCP\u3002",
  "upload.design": "\u8BBE\u8BA1\u7A3F",
  "upload.actual": "\u5B9E\u73B0\u7A3F",
  "upload.dropTitle": "\u70B9\u51FB\u3001\u62D6\u5165\u6216\u7C98\u8D34\u56FE\u7247",
  "upload.dropHint": "\u652F\u6301 PNG / JPEG / WebP\uFF0C\u5355\u5F20 \u2264 30MB",
  "upload.pasteHint": "\u5F53\u524D\u7C98\u8D34\u76EE\u6807\uFF1A{target}\uFF08\u2318/Ctrl + V\uFF09",
  "upload.pasteTarget": "\u7C98\u8D34\u76EE\u6807",
  "upload.pasteButton": "\u4ECE\u526A\u8D34\u677F\u7C98\u8D34",
  "upload.choose": "\u9009\u62E9\u56FE\u7247",
  "upload.replace": "\u66FF\u6362\u56FE\u7247",
  "upload.remove": "\u79FB\u9664",
  "upload.calibration": "\u5C3A\u5BF8\u6821\u51C6\u4E0E\u5BF9\u6BD4\u8BBE\u7F6E",
  "upload.taskName": "\u9875\u9762\u540D\u79F0\uFF08\u7528\u4E8E\u62A5\u544A\uFF09",
  "upload.taskNamePlaceholder": "\u4F8B\u5982\uFF1A\u9080\u8BF7\u597D\u53CB\u9875",
  "upload.designLogical": "\u8BBE\u8BA1\u7A3F\u903B\u8F91\u5BBD\u5EA6",
  "upload.actualLogical": "\u5B9E\u73B0\u7A3F\u903B\u8F91\u5BBD\u5EA6",
  "upload.platform": "\u5E73\u53F0",
  "upload.platform.ios": "iOS",
  "upload.platform.android": "Android",
  "upload.platform.web": "Web",
  "upload.platform.unknown": "\u672A\u77E5",
  "upload.alignByWidth": "\u5BF9\u6BD4\u89C6\u56FE\u6309\u5BBD\u5EA6\u5BF9\u9F50\uFF08\u4E24\u4FA7\u7B49\u6BD4\u7F29\u653E\u5230\u76F8\u540C\u5BBD\u5EA6\uFF09",
  "upload.ignoreTop": "\u5FFD\u7565\u9876\u90E8\uFF08\u903B\u8F91 px\uFF09",
  "upload.ignoreBottom": "\u5FFD\u7565\u5E95\u90E8\uFF08\u903B\u8F91 px\uFF09",
  "upload.enter": "\u8FDB\u5165\u5BF9\u6BD4",
  "upload.needBoth": "\u8BF7\u5148\u4E0A\u4F20\u8BBE\u8BA1\u7A3F\u4E0E\u5B9E\u73B0\u7A3F",
  "upload.imageInfo": "{width} \xD7 {height} px \xB7 \u903B\u8F91 {lw} \xD7 {lh} \xB7 \u500D\u7387 {scale}x",
  "upload.ready": "\u5DF2\u5C31\u7EEA",
  "upload.errorSize": "\u56FE\u7247\u8D85\u8FC7 30MB \u6216\u8D85\u8FC7 2400 \u4E07\u50CF\u7D20",
  "upload.errorType": "\u4EC5\u652F\u6301 PNG / JPEG / WebP \u56FE\u7247",
  "upload.errorLoad": "\u56FE\u7247\u8BFB\u53D6\u5931\u8D25",
  "upload.pasteUnavailable": "\u65E0\u6CD5\u8BFB\u53D6\u526A\u8D34\u677F\uFF0C\u8BF7\u805A\u7126\u9762\u677F\u540E\u6309 \u2318/Ctrl + V\uFF0C\u6216\u70B9\u51FB\u9009\u62E9\u56FE\u7247",
  "upload.calibrationReset": "\u56FE\u7247\u5DF2\u66F4\u65B0\uFF0C\u6821\u51C6\u4E0E\u65E7\u95EE\u9898\u5DF2\u91CD\u7F6E",
  "mode.side": "\u5E76\u6392",
  "mode.overlay": "\u53E0\u52A0",
  "mode.swipe": "\u6ED1\u52A8",
  "mode.heat": "\u70ED\u56FE",
  "tool.pan": "\u62D6\u52A8",
  "tool.ruler": "\u6807\u5C3A",
  "tool.pick": "\u53D6\u8272",
  "tool.mark": "\u6846\u9009",
  "tool.target": "\u6D4B\u91CF/\u6807\u6CE8\u76EE\u6807",
  "tool.targetDesign": "\u8BBE\u8BA1\u7A3F",
  "tool.targetActual": "\u5B9E\u73B0\u7A3F",
  "tool.hintPan": "\u62D6\u52A8\u5E73\u79FB\uFF0C\u6EDA\u8F6E\u7F29\u653E",
  "tool.hintRuler": "\u4F9D\u6B21\u70B9\u51FB\u4E24\u70B9\u6D4B\u91CF\u8DDD\u79BB",
  "tool.hintPick": "\u70B9\u51FB\u56FE\u7247\u53D6\u8272\uFF083\xD73 \u5E73\u5747\uFF09",
  "tool.hintMark": "\u6309\u4F4F\u62D6\u52A8\u6846\u9009\u95EE\u9898\u533A\u57DF",
  "overlay.opacity": "\u8BBE\u8BA1\u7A3F\u900F\u660E\u5EA6",
  "flash.toggle": "\u95EA\u70C1\u5BF9\u6BD4",
  "heat.computing": "\u6B63\u5728\u8BA1\u7B97\u5DEE\u5F02\u2026",
  "heat.note": "\u70ED\u56FE\u7528\u4E8E\u5B9A\u4F4D\u50CF\u7D20\u5DEE\u5F02\uFF0C\u4E0D\u4EE3\u8868\u6700\u7EC8 Bug \u7ED3\u8BBA",
  "zoom.in": "\u653E\u5927",
  "zoom.out": "\u7F29\u5C0F",
  "zoom.reset": "100%",
  "ruler.title": "\u6807\u5C3A",
  "ruler.clear": "\u6E05\u9664\u6D4B\u91CF",
  "ruler.readout": "\u6A2A {dx} \xB7 \u7EB5 {dy} \xB7 \u8DDD\u79BB {dist} \u903B\u8F91\u5355\u4F4D\uFF08\u539F\u56FE {native} px\uFF09",
  "picker.readout": "{hex} \xB7 RGB({r}, {g}, {b})",
  "picker.image": "\u5BF9\u8C61\uFF1A{target}",
  "issues.title": "\u95EE\u9898\u5217\u8868",
  "issues.counts": "\u5F85\u786E\u8BA4 {pending} \xB7 \u5DF2\u786E\u8BA4 {confirmed} \xB7 \u5DF2\u5FFD\u7565 {ignored}",
  "issues.empty": "\u6682\u65E0\u95EE\u9898\u3002\u4F7F\u7528\u300C\u91CD\u65B0\u68C0\u6D4B\u5DEE\u5F02\u300D\u751F\u6210\u50CF\u7D20\u5DEE\u5F02\u5019\u9009\uFF0C\u6216\u7528\u300C\u6846\u9009\u300D\u624B\u52A8\u6807\u6CE8\u3002",
  "issues.recheck": "\u91CD\u65B0\u68C0\u6D4B\u5DEE\u5F02",
  "issues.checking": "\u68C0\u6D4B\u4E2D\u2026",
  "issues.collapse": "\u6536\u8D77",
  "issues.expand": "\u5C55\u5F00",
  "issues.analyzed": "\u5DF2\u8BC6\u522B {count} \u5904\u5019\u9009\u5DEE\u5F02 \xB7 \u8BBE\u8BA1 \u2192 \u5B9E\u73B0\uFF0C\u5355\u4F4D\u4E3A\u5BF9\u6BD4\u753B\u5E03\u903B\u8F91\u50CF\u7D20\u3002\u70B9\u51FB\u6846\u67E5\u770B\u3002",
  "issues.none": "\u672A\u53D1\u73B0\u8FBE\u5230\u9608\u503C\u7684\u50CF\u7D20\u5DEE\u5F02\u5019\u9009\u3002",
  "issues.detectFailed": "\u5DEE\u5F02\u68C0\u6D4B\u5931\u8D25\uFF1A{message}",
  "issues.defaultManualTitle": "\u624B\u52A8\u6807\u6CE8\u95EE\u9898",
  "issues.manualDescription": "\u4EBA\u5DE5\u6846\u9009\u6807\u6CE8\uFF0C\u8BF7\u8865\u5145\u95EE\u9898\u8BF4\u660E\u3002",
  "issues.regionDesignOnly": "\u4EC5\u8BBE\u8BA1\u7A3F\u6709\u5B9A\u4F4D",
  "issues.regionActualOnly": "\u4EC5\u5B9E\u73B0\u7A3F\u6709\u5B9A\u4F4D",
  "issue.priority": "\u4F18\u5148\u7EA7",
  "issue.title": "\u95EE\u9898\u6807\u9898",
  "issue.category": "\u5206\u7C7B",
  "issue.description": "\u95EE\u9898\u8BF4\u660E",
  "issue.suggestion": "\u4FEE\u6539\u5EFA\u8BAE",
  "issue.evidence": "\u8BC1\u636E\u7B49\u7EA7\uFF1AC \xB7 \u89C6\u89C9 / \u5DEE\u5F02\u5019\u9009\uFF08\u9700\u4EBA\u5DE5\u590D\u6838\uFF09",
  "issue.confirm": "\u786E\u8BA4\u95EE\u9898",
  "issue.ignore": "\u5FFD\u7565",
  "issue.reopen": "\u6062\u590D\u5F85\u786E\u8BA4",
  "issue.locate": "\u5B9A\u4F4D",
  "category.visual": "\u89C6\u89C9\u5DEE\u5F02",
  "category.layout": "\u5E03\u5C40",
  "category.spacing": "\u95F4\u8DDD",
  "category.size": "\u5C3A\u5BF8",
  "category.typography": "\u5B57\u4F53",
  "category.color": "\u989C\u8272",
  "category.radius": "\u5706\u89D2",
  "category.icon": "\u56FE\u6807",
  "category.content": "\u6587\u6848/\u5185\u5BB9",
  "category.i18n": "\u591A\u8BED\u8A00",
  "category.manual": "\u4EBA\u5DE5\u6807\u6CE8",
  "export.includePending": "\u5BFC\u51FA\u65F6\u5305\u542B\u5F85\u786E\u8BA4\u95EE\u9898",
  "export.needIssues": "\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u95EE\u9898\uFF1A\u8BF7\u5148\u786E\u8BA4\u6216\u6DFB\u52A0\u95EE\u9898",
  "export.pngDone": "\u6807\u6CE8\u56FE\u5DF2\u5BFC\u51FA",
  "export.mdDone": "\u62A5\u544A\u5DF2\u5BFC\u51FA",
  "export.failed": "\u5BFC\u51FA\u5931\u8D25\uFF1A{message}",
  "storage.saved": "\u5DF2\u81EA\u52A8\u4FDD\u5B58",
  "storage.failed": "\u81EA\u52A8\u4FDD\u5B58\u5931\u8D25",
  "storage.cleared": "\u5DF2\u6E05\u7A7A\u5F53\u524D\u4EFB\u52A1",
  "confirm.clear": "\u786E\u5B9A\u6E05\u7A7A\u5F53\u524D\u8D70\u67E5\u4EFB\u52A1\u5417\uFF1F\u56FE\u7247\u3001\u6807\u6CE8\u548C\u786E\u8BA4\u7684\u95EE\u9898\u4F1A\u4E00\u5E76\u6E05\u9664\u3002",
  "confirm.replaceImage": "\u66FF\u6362\u56FE\u7247\u4F1A\u4F7F\u5F53\u524D\u6821\u51C6\u548C\u5DF2\u6709\u95EE\u9898\uFF08\u542B\u5DF2\u786E\u8BA4/\u624B\u52A8\u6807\u6CE8\uFF09\u5931\u6548\uFF0C\u662F\u5426\u7EE7\u7EED\uFF1F",
  "confirm.removeImage": "\u79FB\u9664\u56FE\u7247\u4F1A\u4F7F\u5F53\u524D\u6821\u51C6\u548C\u5DF2\u6709\u95EE\u9898\uFF08\u542B\u5DF2\u786E\u8BA4/\u624B\u52A8\u6807\u6CE8\uFF09\u5931\u6548\uFF0C\u662F\u5426\u7EE7\u7EED\uFF1F",
  "canvas.designLabel": "\u8BBE\u8BA1\u7A3F",
  "canvas.actualLabel": "\u5B9E\u73B0\u7A3F"
};
var en = {
  "tab.title": "UI Review",
  "guide.title": "UI Review",
  "guide.description": "Paste design and implementation screenshots, compare and export a review report",
  "header.button": "UI Review",
  "header.open": "Open the UI Review panel",
  "common.back": "Upload images",
  "common.clear": "Clear",
  "common.fullscreen": "Toggle fullscreen",
  "common.fit": "Fit to window",
  "common.exportPng": "Export PNG",
  "common.exportMd": "Export report",
  "common.close": "Dismiss",
  "upload.title": "New review",
  "upload.hint": "Paste or drop a design and an implementation screenshot. No Figma membership or MCP needed.",
  "upload.design": "Design",
  "upload.actual": "Implementation",
  "upload.dropTitle": "Click, drop or paste an image",
  "upload.dropHint": "PNG / JPEG / WebP, up to 30 MB each",
  "upload.pasteHint": "Paste target: {target} (\u2318/Ctrl + V)",
  "upload.pasteTarget": "Paste target",
  "upload.pasteButton": "Paste from clipboard",
  "upload.choose": "Choose image",
  "upload.replace": "Replace image",
  "upload.remove": "Remove",
  "upload.calibration": "Calibration and comparison settings",
  "upload.taskName": "Page name (for reports)",
  "upload.taskNamePlaceholder": "e.g. Invite friends",
  "upload.designLogical": "Design logical width",
  "upload.actualLogical": "Implementation logical width",
  "upload.platform": "Platform",
  "upload.platform.ios": "iOS",
  "upload.platform.android": "Android",
  "upload.platform.web": "Web",
  "upload.platform.unknown": "Unknown",
  "upload.alignByWidth": "Align comparison by width (uniformly scale both sides to the same width)",
  "upload.ignoreTop": "Ignore top (logical px)",
  "upload.ignoreBottom": "Ignore bottom (logical px)",
  "upload.enter": "Start comparing",
  "upload.needBoth": "Upload both the design and the implementation screenshot first",
  "upload.imageInfo": "{width} \xD7 {height} px \xB7 logical {lw} \xD7 {lh} \xB7 {scale}x",
  "upload.ready": "Ready",
  "upload.errorSize": "Image exceeds 30 MB or 24 megapixels",
  "upload.errorType": "Only PNG / JPEG / WebP images are supported",
  "upload.errorLoad": "Failed to read the image",
  "upload.pasteUnavailable": "Clipboard unavailable. Focus the panel and press \u2318/Ctrl + V, or choose a file.",
  "upload.calibrationReset": "Image updated; calibration and previous issues were reset",
  "mode.side": "Side by side",
  "mode.overlay": "Overlay",
  "mode.swipe": "Swipe",
  "mode.heat": "Heatmap",
  "tool.pan": "Pan",
  "tool.ruler": "Ruler",
  "tool.pick": "Pick color",
  "tool.mark": "Mark region",
  "tool.target": "Measure / mark target",
  "tool.targetDesign": "Design",
  "tool.targetActual": "Implementation",
  "tool.hintPan": "Drag to pan, scroll to zoom",
  "tool.hintRuler": "Click two points to measure",
  "tool.hintPick": "Click the image to sample (3\xD73 average)",
  "tool.hintMark": "Drag to mark an issue region",
  "overlay.opacity": "Design opacity",
  "flash.toggle": "Flash compare",
  "heat.computing": "Computing diff\u2026",
  "heat.note": "The heatmap locates pixel differences; it is not a final bug verdict",
  "zoom.in": "Zoom in",
  "zoom.out": "Zoom out",
  "zoom.reset": "100%",
  "ruler.title": "Ruler",
  "ruler.clear": "Clear measurement",
  "ruler.readout": "\u0394x {dx} \xB7 \u0394y {dy} \xB7 distance {dist} logical units ({native} px native)",
  "picker.readout": "{hex} \xB7 RGB({r}, {g}, {b})",
  "picker.image": "Target: {target}",
  "issues.title": "Issues",
  "issues.counts": "Pending {pending} \xB7 Confirmed {confirmed} \xB7 Ignored {ignored}",
  "issues.empty": 'No issues yet. Use "Detect diff" to create pixel-difference candidates, or "Mark region" to add one manually.',
  "issues.recheck": "Detect diff",
  "issues.checking": "Analyzing\u2026",
  "issues.collapse": "Collapse",
  "issues.expand": "Expand",
  "issues.analyzed": "Found {count} candidates \xB7 Design \u2192 implementation in logical comparison pixels. Click a box to inspect.",
  "issues.none": "No pixel-difference candidate above the threshold.",
  "issues.detectFailed": "Diff failed: {message}",
  "issues.defaultManualTitle": "Manual issue",
  "issues.manualDescription": "Manually marked region; add a description.",
  "issues.regionDesignOnly": "Located on design only",
  "issues.regionActualOnly": "Located on implementation only",
  "issue.priority": "Priority",
  "issue.title": "Title",
  "issue.category": "Category",
  "issue.description": "Description",
  "issue.suggestion": "Suggestion",
  "issue.evidence": "Evidence: C \xB7 visual / diff candidate (needs human review)",
  "issue.confirm": "Confirm",
  "issue.ignore": "Ignore",
  "issue.reopen": "Reopen",
  "issue.locate": "Locate",
  "category.visual": "Visual diff",
  "category.layout": "Layout",
  "category.spacing": "Spacing",
  "category.size": "Size",
  "category.typography": "Typography",
  "category.color": "Color",
  "category.radius": "Radius",
  "category.icon": "Icon",
  "category.content": "Content",
  "category.i18n": "Localization",
  "category.manual": "Manual mark",
  "export.includePending": "Include pending issues in export",
  "export.needIssues": "Nothing to export: confirm or add an issue first",
  "export.pngDone": "PNG exported",
  "export.mdDone": "Report exported",
  "export.failed": "Export failed: {message}",
  "storage.saved": "Saved locally",
  "storage.failed": "Local save failed",
  "storage.cleared": "Task cleared",
  "confirm.clear": "Clear the current review task and all saved annotations?",
  "confirm.replaceImage": "Replacing the image invalidates the current calibration and all existing issues (including confirmed/manual ones). Continue?",
  "confirm.removeImage": "Removing the image invalidates the current calibration and all existing issues (including confirmed/manual ones). Continue?",
  "canvas.designLabel": "Design",
  "canvas.actualLabel": "Implementation"
};

// src/styles.css
var styles_default = '.pver-root {\n  --pver-red: #e5484d;\n  --pver-amber: #d9912b;\n  --pver-green: #3f9b6b;\n  --pver-blue: #3b73e8;\n  box-sizing: border-box;\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  height: 100%;\n  min-height: 0;\n  min-width: 0;\n  background: var(--dsw-alias-bg-base, #ffffff);\n  color: var(--dsw-alias-label-primary, #1f2328);\n  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", Arial, sans-serif);\n  font-size: 13px;\n  line-height: 20px;\n  outline: none;\n  container-type: inline-size;\n}\n\n.pver-root *,\n.pver-root *::before,\n.pver-root *::after {\n  box-sizing: border-box;\n}\n\n.pver-header {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n  padding: 8px 10px;\n  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  min-width: 0;\n}\n\n.pver-title-input {\n  flex: 1 1 auto;\n  min-width: 60px;\n  height: 28px;\n  padding: 0 8px;\n  border: 1px solid transparent;\n  border-radius: var(--dsw-radius-sm, 8px);\n  background: transparent;\n  color: var(--dsw-alias-label-primary, inherit);\n  font: inherit;\n  font-size: 14px;\n  font-weight: 600;\n  outline: none;\n}\n\n.pver-title-input:hover {\n  border-color: var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.25));\n}\n\n.pver-title-input:focus {\n  border-color: var(--dsw-alias-state-business-primary, #4176e6);\n  background: var(--dsw-alias-bg-layer-1, transparent);\n}\n\n.pver-title-input::placeholder {\n  color: var(--dsw-alias-label-caption, #8a919e);\n  font-weight: 400;\n}\n\n.pver-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 4px;\n  height: 28px;\n  padding: 0 9px;\n  flex: none;\n  border: 1px solid var(--dsw-alias-border-l3, rgba(127, 127, 127, 0.28));\n  border-radius: var(--dsw-radius-sm, 8px);\n  background: transparent;\n  color: var(--dsw-alias-label-primary, inherit);\n  font: inherit;\n  font-size: 12px;\n  line-height: 1;\n  white-space: nowrap;\n  cursor: pointer;\n  transition: background-color 0.12s ease, border-color 0.12s ease, opacity 0.12s ease;\n}\n\n.pver-btn:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12));\n}\n\n.pver-btn:disabled {\n  opacity: 0.42;\n  cursor: default;\n}\n\n.pver-btn[data-primary="true"] {\n  border-color: transparent;\n  background: var(--dsw-alias-state-business-primary, #4176e6);\n  color: var(--dsw-alias-label-on-color, #ffffff);\n}\n\n.pver-btn[data-primary="true"]:hover:not(:disabled) {\n  background: var(--dsw-alias-state-business-primary, #3566d6);\n  filter: brightness(1.05);\n}\n\n.pver-btn[data-active="true"] {\n  border-color: var(--dsw-alias-state-business-primary, #4176e6);\n  background: var(--dsw-alias-interactive-bg-hover-accent, rgba(65, 118, 230, 0.14));\n  color: var(--dsw-alias-label-primary, inherit);\n}\n\n.pver-btn-danger {\n  color: var(--dsw-alias-state-error-primary, #d64545);\n}\n\n.pver-btn-icon {\n  width: 28px;\n  padding: 0;\n}\n\n.pver-btn-sm {\n  height: 24px;\n  padding: 0 7px;\n  font-size: 11px;\n}\n\n.pver-input {\n  height: 30px;\n  width: 100%;\n  min-width: 0;\n  padding: 0 8px;\n  border: 1px solid var(--dsw-alias-border-l3, rgba(127, 127, 127, 0.28));\n  border-radius: var(--dsw-radius-sm, 8px);\n  background: var(--dsw-alias-bg-base, transparent);\n  color: var(--dsw-alias-label-primary, inherit);\n  font: inherit;\n  font-size: 12px;\n  outline: none;\n}\n\n.pver-input:focus {\n  border-color: var(--dsw-alias-state-business-primary, #4176e6);\n}\n\ntextarea.pver-input {\n  height: auto;\n  padding: 5px 8px;\n  line-height: 18px;\n  resize: vertical;\n  min-height: 48px;\n}\n\n.pver-hint {\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.pver-error {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 6px 9px;\n  border: 1px solid var(--dsw-alias-state-error-primary, #d64545);\n  border-radius: var(--dsw-radius-sm, 8px);\n  color: var(--dsw-alias-state-error-primary, #d64545);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* ---------- Setup view ---------- */\n\n.pver-setup {\n  flex: 1 1 auto;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 12px;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n\n.pver-setup-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  flex-wrap: wrap;\n}\n\n.pver-setup-title {\n  font-size: 14px;\n  font-weight: 600;\n}\n\n.pver-cards {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);\n  gap: 10px;\n}\n\n.pver-card {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 210px;\n  border: 1px dashed var(--dsw-alias-border-l3, rgba(127, 127, 127, 0.35));\n  border-radius: var(--dsw-radius-md, 12px);\n  background: var(--dsw-alias-bg-layer-1, transparent);\n  overflow: hidden;\n  cursor: pointer;\n  transition: border-color 0.12s ease, background-color 0.12s ease, box-shadow 0.12s ease;\n}\n\n.pver-card[data-active="true"] {\n  border-color: var(--dsw-alias-state-business-primary, #4176e6);\n  box-shadow: 0 0 0 1px var(--dsw-alias-state-business-primary, #4176e6);\n}\n\n.pver-card[data-drag="true"] {\n  border-color: var(--dsw-alias-state-business-primary, #4176e6);\n  background: var(--dsw-alias-interactive-bg-hover-accent, rgba(65, 118, 230, 0.12));\n}\n\n.pver-card-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  padding: 6px 9px;\n  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  font-size: 12px;\n  font-weight: 600;\n}\n\n.pver-card-tag {\n  font-size: 10px;\n  font-weight: 500;\n  padding: 1px 6px;\n  border-radius: 999px;\n  background: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.1));\n  color: var(--dsw-alias-label-secondary, #5b6270);\n}\n\n.pver-card-body {\n  flex: 1 1 auto;\n  min-height: 120px;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 4px;\n  padding: 10px;\n  text-align: center;\n}\n\n.pver-card-preview {\n  max-width: 100%;\n  max-height: 230px;\n  object-fit: contain;\n  border-radius: 6px;\n  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  background: var(--dsw-alias-bg-base, #ffffff);\n  display: block;\n}\n\n.pver-card-empty-icon {\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n  margin-bottom: 2px;\n}\n\n.pver-card-empty-title {\n  font-size: 12px;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n}\n\n.pver-card-empty-sub {\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n}\n\n.pver-card-info {\n  padding: 0 9px 6px;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n  overflow-wrap: anywhere;\n}\n\n.pver-card-foot {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  padding: 6px 8px;\n  border-top: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  flex-wrap: wrap;\n}\n\n.pver-card-foot .pver-btn {\n  height: 24px;\n  padding: 0 7px;\n  font-size: 11px;\n}\n\n.pver-calib {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n  gap: 8px 10px;\n  padding: 10px 12px;\n  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  border-radius: var(--dsw-radius-md, 12px);\n  background: var(--dsw-alias-bg-layer-1, transparent);\n}\n\n.pver-calib-title {\n  grid-column: 1 / -1;\n  font-size: 12px;\n  font-weight: 600;\n}\n\n.pver-field {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n  font-size: 11px;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n}\n\n.pver-check {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  grid-column: span 2;\n  min-width: 0;\n}\n\n.pver-check input {\n  margin: 0;\n  flex: none;\n  accent-color: var(--dsw-alias-state-business-primary, #4176e6);\n}\n\n.pver-setup-actions {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n  flex-wrap: wrap;\n  padding-top: 2px;\n}\n\n/* ---------- Workspace ---------- */\n\n.pver-workspace {\n  flex: 1 1 auto;\n  min-height: 0;\n  display: flex;\n  flex-direction: column;\n}\n\n.pver-toolbar {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 5px;\n  flex: none;\n  padding: 6px 9px;\n  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n}\n\n.pver-group {\n  display: inline-flex;\n  align-items: center;\n  gap: 1px;\n  padding: 2px;\n  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  border-radius: 9px;\n  background: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.08));\n}\n\n.pver-seg {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 3px;\n  height: 24px;\n  padding: 0 7px;\n  border: 1px solid transparent;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  font: inherit;\n  font-size: 11px;\n  line-height: 1;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\n.pver-seg:hover {\n  color: var(--dsw-alias-label-primary, inherit);\n}\n\n.pver-seg[data-active="true"] {\n  background: var(--dsw-alias-bg-base, #ffffff);\n  border-color: var(--dsw-alias-border-l3, rgba(127, 127, 127, 0.3));\n  color: var(--dsw-alias-label-primary, inherit);\n  font-weight: 600;\n}\n\n.pver-seg:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\n.pver-toolbar-spacer {\n  flex: 1 1 auto;\n  min-width: 2px;\n}\n\n.pver-opacity {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 11px;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  white-space: nowrap;\n}\n\n.pver-opacity input[type="range"] {\n  width: 84px;\n  accent-color: var(--dsw-alias-state-business-primary, #4176e6);\n}\n\n.pver-main {\n  flex: 1 1 auto;\n  min-height: 0;\n  display: flex;\n  position: relative;\n}\n\n.pver-canvas-wrap {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  min-height: 220px;\n  overflow: hidden;\n  background: var(--dsw-alias-bg-base, #ffffff);\n}\n\n.pver-canvas {\n  display: block;\n  width: 100%;\n  height: 100%;\n  outline: none;\n  touch-action: none;\n  user-select: none;\n}\n\n.pver-canvas[data-tool="pan"] {\n  cursor: grab;\n}\n\n.pver-canvas[data-dragging="pan"] {\n  cursor: grabbing;\n}\n\n.pver-canvas[data-tool="ruler"],\n.pver-canvas[data-tool="pick"],\n.pver-canvas[data-tool="mark"] {\n  cursor: crosshair;\n}\n\n.pver-canvas[data-dragging="swipe"] {\n  cursor: ew-resize;\n}\n\n.pver-canvas-hud {\n  position: absolute;\n  top: 8px;\n  left: 8px;\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  flex-wrap: wrap;\n  pointer-events: none;\n  max-width: calc(100% - 16px);\n}\n\n.pver-chip {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  padding: 2px 7px;\n  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  border-radius: 999px;\n  background: var(--dsw-alias-bg-layer-2, rgba(245, 246, 248, 0.86));\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  font-size: 11px;\n  line-height: 16px;\n  backdrop-filter: blur(6px);\n}\n\n.pver-canvas-bottom {\n  position: absolute;\n  left: 8px;\n  right: 8px;\n  bottom: 8px;\n  display: flex;\n  align-items: flex-end;\n  justify-content: space-between;\n  gap: 8px;\n  pointer-events: none;\n}\n\n.pver-readout {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  max-width: 100%;\n  padding: 4px 8px;\n  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  border-radius: 9px;\n  background: var(--dsw-alias-bg-layer-2, rgba(245, 246, 248, 0.9));\n  color: var(--dsw-alias-label-primary, inherit);\n  font-size: 11px;\n  line-height: 16px;\n  backdrop-filter: blur(8px);\n  pointer-events: auto;\n  min-width: 0;\n}\n\n.pver-readout span {\n  overflow-wrap: anywhere;\n}\n\n.pver-swatch {\n  flex: none;\n  width: 14px;\n  height: 14px;\n  border-radius: 4px;\n  border: 1px solid var(--dsw-alias-border-l3, rgba(127, 127, 127, 0.4));\n}\n\n.pver-heat-note {\n  margin-left: auto;\n  padding: 2px 7px;\n  border-radius: 999px;\n  background: var(--dsw-alias-bg-layer-2, rgba(245, 246, 248, 0.86));\n  border: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n  font-size: 10px;\n  line-height: 15px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  max-width: 60%;\n}\n\n/* ---------- Issues panel ---------- */\n\n.pver-issues {\n  width: 286px;\n  flex: none;\n  min-height: 0;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  border-left: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  background: var(--dsw-alias-bg-base, transparent);\n}\n\n.pver-issues-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  padding: 8px 10px 4px;\n  font-weight: 600;\n  font-size: 12px;\n  flex: none;\n}\n\n.pver-issues-actions {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  flex: none;\n}\n\n.pver-issues[data-collapsed="true"] .pver-issues-head {\n  padding-bottom: 8px;\n}\n\n.pver-issues-counts {\n  padding: 0 10px 7px;\n  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n  font-size: 11px;\n  flex: none;\n}\n\n.pver-issue-msg {\n  flex: none;\n  padding: 6px 10px;\n  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  background: var(--dsw-alias-bg-layer-1, transparent);\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  font-size: 11px;\n  line-height: 16px;\n  overflow-wrap: anywhere;\n}\n\n.pver-issue-list {\n  flex: 1 1 auto;\n  min-height: 48px;\n  overflow-y: auto;\n  padding: 6px;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n}\n\n.pver-issue-empty {\n  padding: 10px 8px;\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.pver-issue {\n  display: flex;\n  align-items: flex-start;\n  gap: 6px;\n  width: 100%;\n  padding: 6px 7px;\n  border: 1px solid transparent;\n  border-radius: 8px;\n  background: transparent;\n  color: var(--dsw-alias-label-primary, inherit);\n  font: inherit;\n  font-size: 12px;\n  line-height: 18px;\n  text-align: left;\n  cursor: pointer;\n}\n\n.pver-issue:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.1));\n}\n\n.pver-issue[data-selected="true"] {\n  background: var(--dsw-alias-interactive-bg-hover-accent, rgba(65, 118, 230, 0.12));\n  border-color: var(--dsw-alias-state-business-primary, #4176e6);\n}\n\n.pver-issue[data-status="ignored"] {\n  opacity: 0.52;\n}\n\n.pver-issue[data-status="ignored"] .pver-issue-title {\n  text-decoration: line-through;\n}\n\n.pver-issue-num {\n  flex: none;\n  min-width: 21px;\n  height: 18px;\n  padding: 0 4px;\n  border-radius: 5px;\n  background: var(--pver-amber);\n  color: #ffffff;\n  font-size: 10px;\n  font-weight: 700;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}\n\n.pver-issue-num[data-status="confirmed"] {\n  background: var(--pver-red);\n}\n\n.pver-issue-num[data-status="ignored"] {\n  background: var(--dsw-alias-label-tertiary, #8a919e);\n}\n\n.pver-issue-copy {\n  flex: 1 1 auto;\n  min-width: 0;\n  display: grid;\n  gap: 3px;\n  overflow-wrap: anywhere;\n  font-variant-numeric: tabular-nums;\n}\n.pver-issue-title {font-weight: 600;}\n.pver-note {color: var(--dsw-alias-label-secondary, #485164);}\n.pver-fix {color: var(--dsw-alias-state-business-primary, #375bb1);}\n.pver-issue-list .pver-issue {\n  flex-shrink: 0;\n  padding-block: 10px;\n  border-bottom-color: var(--dsw-alias-border-l2, #dde2e9);\n}\n\n.pver-sev {\n  flex: none;\n  padding: 1px 4px;\n  border-radius: 4px;\n  background: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.1));\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  font-size: 10px;\n  font-weight: 600;\n  line-height: 16px;\n}\n\n.pver-issue-detail {\n  flex: none;\n  max-height: 45%;\n  overflow-y: auto;\n  border-top: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  padding: 8px 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.pver-issue-detail .pver-field {\n  font-size: 11px;\n}\n\n.pver-detail-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n\n.pver-detail-row .pver-input {\n  height: 26px;\n  width: 100%;\n  flex: none;\n}\n\n.pver-evidence {\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n}\n\n.pver-region-note {\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n}\n\n.pver-issues-foot {\n  flex: none;\n  border-top: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  padding: 7px 10px 9px;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  color: var(--dsw-alias-label-tertiary, #8a919e);\n  font-size: 11px;\n  line-height: 16px;\n}\n\n.pver-export-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n\n.pver-check-inline {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n}\n\n.pver-check-inline input {\n  margin: 0;\n  accent-color: var(--dsw-alias-state-business-primary, #4176e6);\n}\n\n.pver-toast {\n  position: absolute;\n  left: 50%;\n  bottom: 16px;\n  transform: translateX(-50%);\n  max-width: calc(100% - 32px);\n  padding: 5px 10px;\n  border-radius: 8px;\n  background: var(--dsw-alias-toast-bg, rgba(24, 28, 36, 0.9));\n  color: var(--dsw-alias-toast-label, #ffffff);\n  font-size: 12px;\n  line-height: 18px;\n  z-index: 5;\n  pointer-events: none;\n  text-align: center;\n}\n\n/* Header action button rendered in the conversation header outside this root. */\n.pver-header-action {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  height: 26px;\n  padding: 0 8px;\n  border: none;\n  border-radius: var(--dsw-radius-sm, 8px);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary, #5b6270);\n  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif);\n  font-size: 12px;\n  line-height: 1;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\n.pver-header-action:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12));\n  color: var(--dsw-alias-label-primary, #1f2328);\n}\n\n@container (max-width: 820px) {\n  .pver-main {\n    flex-direction: column;\n  }\n\n  .pver-issues {\n    width: 100%;\n    max-height: 46%;\n    border-left: none;\n    border-top: 1px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.22));\n  }\n\n  .pver-canvas-wrap {\n    min-height: 240px;\n  }\n\n  .pver-issue-detail {\n    max-height: 36%;\n  }\n}\n\n@container (max-width: 560px) {\n  .pver-calib {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n\n  .pver-check {\n    grid-column: 1 / -1;\n  }\n\n  .pver-card-preview {\n    max-height: 190px;\n  }\n}\n\n@container (max-width: 430px) {\n  .pver-cards {\n    grid-template-columns: minmax(0, 1fr);\n  }\n\n  .pver-card-preview {\n    max-height: 170px;\n  }\n}\n';

// src/client-entry.jsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var NS = "presenceUiReview";
var ID = "@local/presence-ui-review";
var KIND = "ui-review";
var inject = ["slots", "locale", "sidebarRight", "sidebarRightTabs"];
function HeaderButton({ t, openReview }) {
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
    "button",
    {
      type: "button",
      className: "pver-header-action",
      "data-testid": "pver-header-button",
      title: t("header.open"),
      onClick: openReview,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ReviewIcon, { size: 14 }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t("header.button") })
      ]
    }
  );
}
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "presence-ui-review: copy");
  const t = ctx.locale.bind(NS);
  ctx.effect(() => {
    const style = document.createElement("style");
    style.setAttribute("data-presence-ui-review", "");
    style.textContent = styles_default;
    document.head.appendChild(style);
    return () => style.remove();
  }, "presence-ui-review: styles");
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: ID,
    kind: KIND,
    multiple: false,
    keepMounted: true,
    priority: "extension",
    title: () => t("tab.title"),
    guide: [{
      id: "open",
      order: 12,
      title: () => t("guide.title"),
      description: () => t("guide.description"),
      icon: GuideIcon
    }]
  }), "presence-ui-review: tab type");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({
    name: "sidebar.right.pane.tab",
    key: ID,
    locale: NS,
    inject: (sessionId) => ({
      sessionId,
      toggleFullscreen: () => {
        if (ctx.sidebarRight.isFullscreen()) ctx.sidebarRight.exitFullscreen();
        else ctx.sidebarRight.enterFullscreen();
      },
      getLang: () => ctx.locale.getSnapshot?.().active
    })
  }, ReviewPanel)), "presence-ui-review: tab body");
  ctx.effect(() => ctx.slots.inject("conversation.session.header.actions", () => ctx.slots.register({
    name: "conversation.session.header.actions",
    id: "presence-ui-review-open",
    order: 30,
    locale: NS,
    inject: () => ({
      openReview: () => ctx.sidebarRight.openTab(KIND)
    })
  }, HeaderButton)), "presence-ui-review: header action");
}

return module.exports; } });
