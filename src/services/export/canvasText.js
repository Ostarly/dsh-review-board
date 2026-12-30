export function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text ?? '').split('\n')) {
    if (paragraph === '') {
      lines.push('');
      continue;
    }
    let current = '';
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

export function fitText(ctx, text, maxWidth) {
  const value = String(text ?? '');
  if (ctx.measureText(value).width <= maxWidth) return value;
  const ellipsis = '…';
  let end = value.length;
  while (end > 0 && ctx.measureText(value.slice(0, end) + ellipsis).width > maxWidth) end--;
  return end > 0 ? `${value.slice(0, end)}${ellipsis}` : ellipsis;
}
