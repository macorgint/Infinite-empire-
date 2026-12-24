"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Fenêtre du jeu : elle garde le clavier, et la touche Échap la referme par `onClose`. */
export function Dialog({ className, labelledBy, onClose, children }: { className: string; labelledBy: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // Le navigateur irait au premier bouton, parfois sous l'histoire : la lecture commence en haut.
    dialog.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }, []);
  return (
    <dialog
      ref={ref} tabIndex={-1} className={`event ${className}`} aria-labelledby={labelledBy}
      onCancel={(cancel) => {
        cancel.preventDefault();
        onClose();
      }}
      // Chrome peut fermer la fenêtre sans passer par `cancel` si le joueur n'a encore rien touché.
      onClose={onClose}
    >
      {children}
    </dialog>
  );
}
