"use client";

import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { ageAt } from "@/core/dynasty";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";

/** Identité impériale : ouvre l'écran de la dynastie. */
export function RulerBadge() {
  const { openDynasty } = useGameUi();
  const { dynasty, week, ruler, reign } = useDynasty();
  const name = nameOf(dynasty, ruler);
  return (
    <button type="button" className="ruler-badge" onClick={() => openDynasty("ruler")} title={`${t.dynasty.open(name)} ${t.dynasty.gender(ruler.gender)}`}>
      <span className="naos">
        <CharacterPortrait dynasty={dynasty} person={ruler} week={week} />
      </span>
      <span className="ruler-badge-text">
        <strong>{name}</strong>
        <span>
          {t.dynasty.title}, {ageAt(ruler, week)}
        </span>
        <span>
          {t.dynasty.ruler.legitimacy} {Math.round(reign.legitimacy)}
        </span>
      </span>
    </button>
  );
}
