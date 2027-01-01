"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Dialog } from "@/components/dynasty/Dialog";
import { DEFAULT_DIFFICULTY } from "@/core/difficulty";
import type { DifficultyId } from "@/core/types";
import { difficultyTexts as text } from "@/i18n/difficultyTexts";
import { DifficultyChoice } from "./DifficultyChoice";

/** Choix du destin, avant qu'une partie ne commence. */
export function NewGameDialog({ onBegin, onBack, back }: { onBegin: (id: DifficultyId) => void; onBack: () => void; back: string }) {
  const [level, setLevel] = useState<DifficultyId>(DEFAULT_DIFFICULTY);
  return (
    <Dialog className="destiny-dialog" labelledBy="destiny-title" onClose={onBack}>
      <div className="event-body">
        <h2 id="destiny-title">{text.title}</h2>
        <p><Rich text={text.lead} /></p>
        <DifficultyChoice value={level} onPick={setLevel} />
        <div className="destiny-actions">
          <button type="button" className="text-button" onClick={onBack}>{back}</button>
          <button type="button" className="action" onClick={() => onBegin(level)}>{text.begin(text.levels[level].name)}</button>
        </div>
      </div>
    </Dialog>
  );
}

/** Changement en cours de partie : ce qu'il touche, et ce qu'il ne touchera jamais. */
export function ChangeDifficultyDialog({ current, onChange, onClose }: { current: DifficultyId; onChange: (id: DifficultyId) => void; onClose: () => void }) {
  const [level, setLevel] = useState(current);
  return (
    <Dialog className="destiny-dialog" labelledBy="destiny-title" onClose={onClose}>
      <div className="event-body">
        <h2 id="destiny-title">{text.change}</h2>
        <p><Rich text={text.note} /></p>
        <DifficultyChoice value={level} onPick={setLevel} />
        <div className="destiny-actions">
          <button type="button" className="text-button" onClick={onClose}>{text.keep}</button>
          <button type="button" className="action" disabled={level === current} onClick={() => onChange(level)}>{text.confirm(text.levels[level].name)}</button>
        </div>
      </div>
    </Dialog>
  );
}
