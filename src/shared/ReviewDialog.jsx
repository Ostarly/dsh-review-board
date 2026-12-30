import { useRef, useLayoutEffect } from 'react';

export function ReviewDialog({ title, children, onCancel }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    node.showModal();
    node.querySelector('textarea')?.select();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="pver-dialog"
      aria-label={title}
      onCancel={onCancel}
      onKeyDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <h3>{title}</h3>
      {children}
    </dialog>
  );
}
