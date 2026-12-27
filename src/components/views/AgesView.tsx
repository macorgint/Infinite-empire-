"use client";

import { AgeEmblem } from "@/components/ages/AgeEmblem";
import { AgeHistory, AgeTimeline, CourtAges } from "@/components/ages/AgeHistory";
import { AgeProgress, Traits } from "@/components/ages/AgeProgress";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { ageDefinition, currentAge } from "@/core/ages";
import { ageTexts as text } from "@/i18n/ageTexts";
import { describeBoons } from "@/i18n/capitalTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { useCampaign } from "@/state/CampaignProvider";

/** L'histoire longue de l'empire : l'âge présent, le prochain, ceux d'hier et ceux des voisins. */
export function AgesView() {
  const { campaign } = useCampaign();
  const { id, week } = currentAge(campaign);
  const { boons, strain } = ageDefinition(id);
  return (
    <ViewSheet view="ages">
      <p className="lead">{text.intro}</p>
      <AgeTimeline />
      <section className="this-age">
        <AgeEmblem age={id} size={92} />
        <div>
          <small>{text.current}. {text.since(describeSeason(week))}</small>
          <h3>{text.ages[id].name}</h3>
          <p>{text.ages[id].motto}</p>
          {Object.keys(boons).length > 0 && <p><span className="effect">{describeBoons(boons).join(", ")}</span>. <span className="drawback">{describeBoons(strain).join(", ")}</span></p>}
          <Traits age={id} />
        </div>
      </section>
      <AgeProgress />
      <AgeHistory />
      <CourtAges />
    </ViewSheet>
  );
}
