"use client";

import { INSTITUTIONS, ageDefinition } from "@/core/ages";
import type { AgeId, InstitutionId } from "@/core/types";
import { ageTexts as text } from "@/i18n/ageTexts";
import { describeBoons } from "@/i18n/capitalTexts";

/** Les trois institutions d'un âge : une seule sera fondée. */
export function InstitutionChoice({ age, chosen, onChoose }: { age: AgeId; chosen: InstitutionId | null; onChoose: (id: InstitutionId) => void }) {
  return (
    <div className="choices" role="group" aria-label={text.institution}>
      {ageDefinition(age).institutions.map((id) => (
        <button key={id} type="button" aria-pressed={chosen === id} onClick={() => onChoose(id)}>
          <strong>{text.institutions[id].name}</strong>
          <span>{text.institutions[id].text}</span>
          <small className="effect">{describeBoons(INSTITUTIONS[id]).join(", ")}</small>
        </button>
      ))}
    </div>
  );
}
