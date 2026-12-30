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
  return String(rounded);
}
