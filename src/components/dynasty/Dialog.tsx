"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Fenêtre du jeu : elle garde le clavier, et la touche Échap la referme par `onClose`. */
export function Dialog({ className, labelledBy, onClose, children }: { className: string; labelledBy: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref} className={`event ${className}`} aria-labelledby={labelledBy}
      onCancel={(cancel) => {
        cancel.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
