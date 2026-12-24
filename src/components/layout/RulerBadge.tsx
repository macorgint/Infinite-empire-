"use client";

import { RulerPortrait } from "@/components/ui/RulerPortrait";
import { RULER } from "@/data/mock/dynasty";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";

/** Identité impériale : ouvre la fiche complète dans le panneau d'information. */
export function RulerBadge() {
  const { showThrone } = useGameUi();
  return (
    <button type="button" className="ruler-badge" onClick={showThrone} title={t.ruler.open}>
      <span className="naos">
        <RulerPortrait name={RULER.name} />
      </span>
      <span className="ruler-badge-text">
        <strong>{RULER.name}</strong>
        <span>{RULER.dynasty}</span>
        <span>
          {t.ruler.legitimacy} {RULER.legitimacy}
        </span>
      </span>
    </button>
  );
}
