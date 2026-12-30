import { useState, useRef, useEffect } from 'react';

export function useShell() {
  const [rootWidth, setRootWidth] = useState(0);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const rootRef = useRef(null);
  const toastTimerRef = useRef(null);
  const userActionSeqRef = useRef(0);
  const isNarrow = rootWidth > 0 && rootWidth <= 820;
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
  // Track the panel width so narrow layouts get the drawer defaults even before
  // the workspace canvas exists.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const update = () => {
      const width = Math.round(root.getBoundingClientRect().width);
      setRootWidth((prev) => (prev === width ? prev : width));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(root);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  function handleRootMouseDown(event) {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, label'))
      return;
    focusRoot();
  }
  useEffect(
    () => () => {
      userActionSeqRef.current++;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );
  return {
    isNarrow,
    error,
    setError,
    toast,
    rootRef,
    userActionSeqRef,
    showToast,
    focusRoot,
    markUserAction,
    handleRootMouseDown,
  };
}
