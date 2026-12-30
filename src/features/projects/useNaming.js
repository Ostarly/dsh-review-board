import { useState } from 'react';

export function useNaming({ tr, setOverlay, board, project, perform, persist }) {
  const [naming, setNaming] = useState(null);
  function manage(kind, target) {
    const label =
      kind === 'project' ? tr('board.project') : kind === 'page' ? tr('board.page') : tr('board.version');
    setNaming({ kind, target, label });
    setOverlay('name');
  }
  function saveName(event) {
    event.preventDefault();
    const { kind, target } = naming;
    const name = event.currentTarget.elements.reviewName.value.trim();
    if (!name) return;
    const next = structuredClone(board);
    if (target) {
      const all = next.projects.flatMap((p) => [p, ...p.pages.flatMap((pg) => [pg, ...pg.versions])]);
      all.find((item) => item.id === target.id).name = name.slice(0, 80);
    } else {
      const id = crypto.randomUUID();
      const pg = {
        id: crypto.randomUUID(),
        name: kind === 'page' ? name : tr('board.page01'),
        versions: [{ id, name: tr('board.version01') }],
      };
      if (kind === 'page') next.projects.find((p) => p.id === project.id).pages.push(pg);
      else next.projects.push({ id: crypto.randomUUID(), name, pages: [pg] });
      next.active = id;
    }
    perform(() => persist(next));
  }

  return { naming, manage, saveName };
}
