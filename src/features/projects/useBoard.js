import { useState, useRef, useEffect } from 'react';
import { loadBoard, loadVersions, saveBoard } from '../../services/versions/index.js';
function initialBoard(tr) {
  return {
    active: 'first',
    projects: [
      {
        id: crypto.randomUUID(),
        name: tr('board.myProject'),
        pages: [
          {
            id: crypto.randomUUID(),
            name: tr('board.page01'),
            versions: [{ id: 'first', name: tr('board.version01') }],
          },
        ],
      },
    ],
  };
}
function useDirectory({ sessionId, tr, failure, alive, setBoard, setPicked, setNotice }) {
  useEffect(() => {
    alive.current = true;
    let stopped = false;
    const initial = initialBoard(tr);
    loadBoard(sessionId)
      .then((stored) => {
        if (stopped) return;
        const next = stored || initial;
        setBoard(next);
        setPicked([next.active]);
      })
      .catch(() => {
        if (!stopped) {
          setBoard(initial);
          setNotice(failure);
        }
      });
    return () => {
      stopped = true;
      alive.current = false;
    };
  }, []);
}
function usePageRecords({ page, active, sessionId, setRecords, failure, setNotice, board, reload, uploads }) {
  useEffect(() => {
    if (!page) return;
    let stopped = false;
    loadVersions(sessionId, page, active)
      .then((entries) => {
        if (!stopped) setRecords((old) => ({ ...Object.fromEntries(entries), [active]: old[active] }));
      })
      .catch(() => {
        if (!stopped) setNotice(failure);
      });
    return () => {
      stopped = true;
    };
  }, [board, reload]);
  useEffect(() => {
    const button = uploads.current?.parentElement?.querySelector('.pver-version[data-current=true]');
    if (button) button.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [active]);
}
function useNavigation({ sessionId, board, page, picked, setPicked, setBoard, setOverlay, setReady, perform }) {
  const [jump, setJump] = useState(null);
  const active = board?.active;
  const versions = page?.versions ?? [];
  async function persist(next, entries = []) {
    await saveBoard(sessionId, next, entries);
    if (next.active !== active) {
      setReady(false);
      setPicked(
        versions.some((v) => v.id === next.active) ? [...new Set([...picked, next.active])] : [next.active],
      );
    }
    setBoard(next);
    setOverlay('');
  }
  function go(id, issueId) {
    setJump(issueId ? { id, issueId } : null);
    if (id === active) {
      setOverlay('');
      return;
    }
    perform(() => persist({ ...board, active: id }));
  }
  return { persist, go, jump, setJump };
}
function useOperation({ alive, setNotice, failure }) {
  const controller = useRef(null);
  const [busy, setBusy] = useState(false);
  async function perform(action) {
    if (busy || !controller.current) return;
    setBusy(true);
    setNotice('');
    try {
      const { snapshot, flush } = controller.current;
      await flush();
      if (alive.current) await action(snapshot);
    } catch {
      setNotice(failure);
    } finally {
      setBusy(false);
    }
  }
  return { controller, busy, perform };
}
export function useBoard({ tr, sessionId }) {
  const [board, setBoard] = useState(null);
  const [records, setRecords] = useState({});
  const [picked, setPicked] = useState([]);
  const [pages, setPages] = useState([]);
  const [theme, setTheme] = useState('host');
  const [overlay, setOverlay] = useState('');
  const [notice, setNotice] = useState('');
  const [ready, setReady] = useState(false);
  const [reload, setReload] = useState(0);
  const uploads = useRef(null),
    alive = useRef(true);
  const failure = tr('board.checkLocalStorageSpace');
  useDirectory({ sessionId, tr, failure, alive, setBoard, setPicked, setNotice });
  const project = board?.projects.find((p) =>
    p.pages.some((pg) => pg.versions.some((v) => v.id === board.active)),
  );
  const page = project?.pages.find((pg) => pg.versions.some((v) => v.id === board.active));
  const active = board?.active;
  usePageRecords({ page, active, sessionId, setRecords, failure, setNotice, board, reload, uploads });
  const { controller, busy, perform } = useOperation({ alive, setNotice, failure });
  const { persist, go, jump, setJump } = useNavigation({
    sessionId,
    board,
    page,
    picked,
    setPicked,
    setBoard,
    setOverlay,
    setReady,
    perform,
  });
  function onSnapshot(snapshot) {
    setReady(true);
    setRecords((old) => ({ ...old, [active]: snapshot }));
  }
  function refresh() {
    setReady(false);
    setReload((n) => n + 1);
  }
  return {
    board,
    project,
    page,
    active,
    records,
    picked,
    pages,
    jump,
    theme,
    overlay,
    notice,
    busy,
    ready,
    reload,
    controller,
    uploads,
    perform,
    persist,
    go,
    onSnapshot,
    refresh,
    isActive: () => alive.current,
    setPicked,
    setNotice,
    setOverlay,
    setJump,
    setTheme,
    setPages,
  };
}
