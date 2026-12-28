"use client";

import { Rich } from "@/components/text/Rich";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { ageAt } from "@/core/dynasty";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";

/** Identité impériale : ouvre le panneau du trône. */
export function RulerBadge() {
  const { showThrone } = useGameUi();
  const { dynasty, week, ruler, reign } = useDynasty();
  const name = nameOf(dynasty, ruler);
  return (
    <button type="button" className="ruler-badge" onClick={showThrone} title={`${stageTexts.top.throne(name)} ${t.dynasty.gender(ruler.gender)}`}>
      <span className="naos">
        <CharacterPortrait dynasty={dynasty} person={ruler} week={week} />
      </span>
      <span className="ruler-badge-text">
        <strong><Rich text={name} plain /></strong>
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
