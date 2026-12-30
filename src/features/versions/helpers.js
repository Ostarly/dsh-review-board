export const count = (task) =>
  task?.checked ? task.issues.filter((i) => i.status !== 'ignored').reduce((n, i) => n + (i.count || 1), 0) : null;
export const toggle = (list, id) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id]);
