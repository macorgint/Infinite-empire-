"use client";

import { Rich } from "@/components/text/Rich";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { StandingMeters } from "@/components/dynasty/StandingMeters";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { Facts } from "@/components/ui/Facts";
import { ageAt, healthStateOf, heirOf, seasonsBetween } from "@/core/dynasty";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";

/** Le souverain en quelques lignes, dans le panneau du trône. La vue Dynastie dit le reste. */
export function RulerDetails() {
  const { dynasty, week, ruler, reign } = useDynasty();
  const { openDynasty } = useGameUi();
  const heir = heirOf(dynasty);
  const { ruler: text } = t.dynasty;
  return (
    <div className="ruler">
      <div className="ruler-identity">
        <span className="naos"><CharacterPortrait dynasty={dynasty} person={ruler} week={week} /></span>
        <div>
          <h3 className="cartouche"><Rich text={nameOf(dynasty, ruler)} plain /></h3>
          <p><Rich text={t.dynasty.fullTitle} /></p>
        </div>
      </div>
      <Facts
        items={[
          { label: t.dynasty.genderLabel, value: t.dynasty.genders[ruler.gender] },
          { label: t.dynasty.aged, value: t.dynasty.years(ageAt(ruler, week)) },
          { label: text.healthLabel, value: t.dynasty.health[healthStateOf(ruler.health)].name },
          { label: text.reign, value: text.reigning(seasonsBetween(reign.startWeek, week)) },
          { label: t.dynasty.heir, value: heir ? nameOf(dynasty, heir) : t.dynasty.person.none },
        ]}
      />
      <StandingMeters />
      <p><Rich text={ruler.traits.map((id) => t.dynasty.traits[id].name).join(", ")} /></p>
      <button type="button" className="action" onClick={() => openDynasty("ruler")}>{t.dynasty.house(dynasty.house)}</button>
    </div>
  );
}
