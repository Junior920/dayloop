"use client";

import { useLayoutEffect, useId, useRef, type ReactNode } from "react";
import "./visits-v95.css";

export default function Decision95({ title, children, action, onConfirm, onDismiss, disabled = false, destructive = false }: {
  title: string;
  children: ReactNode;
  action: string;
  onConfirm: () => void;
  onDismiss: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="d95Decision" ref={ref} aria-labelledby={id} aria-describedby={id + "-body"}
      onCancel={event => { event.preventDefault(); onDismiss(); }}>
      <h2 id={id}>{title}</h2>
      <div id={id + "-body"}>{children}</div>
      <div className="d95Actions">
        <button type="button" onClick={onDismiss}>Go back</button>
        <button type="button" disabled={disabled} data-danger={destructive}
          onClick={() => { if (!disabled) onConfirm(); }}>{action}</button>
      </div>
    </dialog>
  );
}
