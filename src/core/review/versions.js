const area = (r) => r.width * r.height;
export function mergeResults(previous, fresh, dismissed = []) {
  const byId = new Map(fresh.map((item) => [item.id, item]));
  const kept = [];
  for (const item of previous) {
    if (item.source !== 'diff') {
      kept.push(item);
      continue;
    }
    const next = byId.get(item.id);
    if (next) {
      kept.push(item.signature === next.signature || (!item.signature && item.status !== 'pending') ? item : next);
      byId.delete(item.id);
    } else if (item.status !== 'pending' && !item.signature) {
      // A legacy child can now belong to a larger group. Keep its human review as a manual note.
      kept.push({ ...item, source: 'manual' });
    }
  }
  return [...kept, ...byId.values()].filter((issue) => !dismissed.includes(issue.id));
}

export function verifyVersion(previous, current) {
  const open = (items) => items.filter((i) => i.source === 'diff' && i.status !== 'ignored');
  const remaining = open(current);
  const result = { same: [], changed: [], absent: [], added: [] };
  for (const before of open(previous)) {
    const a = before.designRegion || before.actualRegion;
    let best = null,
      score = 0.55;
    for (const after of remaining) {
      const b = after.designRegion || after.actualRegion;
      if (!a || !b || !!before.designRegion !== !!after.designRegion) continue;
      const intersection =
        Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
        Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      const overlap = intersection / (area(a) + area(b) - intersection);
      if (
        overlap > score &&
        (before.category === after.category || before.tags?.some((t) => after.tags?.includes(t)))
      ) {
        best = after;
        score = overlap;
      }
    }
    if (!best) {
      result.absent.push(before);
      continue;
    }
    remaining.splice(remaining.indexOf(best), 1);
    result[before.signature && before.signature === best.signature ? 'same' : 'changed'].push(best);
  }
  result.added = [...remaining];
  return result;
}
