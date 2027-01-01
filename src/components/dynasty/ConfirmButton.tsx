"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";

interface ConfirmButtonProps {
  label: string;
  /** Ce que l'ordre va changer, dit avant de le donner. */
  warning: string;
  confirm: string;
  keep: string;
  onConfirm: () => void;
}

/** Ordre difficile à défaire : le premier appui explique, le second décide. */
export function ConfirmButton({ label, warning, confirm, keep, onConfirm }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="text-button" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label={label}>
      <p><Rich text={warning} /></p>
      <button type="button" className="action" onClick={onConfirm}>{confirm}</button>
      <button type="button" className="text-button" onClick={() => setAsking(false)}>{keep}</button>
    </div>
  );
}
