"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Dialog } from "@/components/dynasty/Dialog";
import { ageDefinition, currentAge } from "@/core/ages";
import { ageTexts as text } from "@/i18n/ageTexts";
import { describeBoons } from "@/i18n/capitalTexts";
import { cityTexts } from "@/i18n/cityTexts";
import { nameOfWork } from "@/i18n/describeLineage";
import { useCampaign } from "@/state/CampaignProvider";
import { AgeEmblem } from "./AgeEmblem";
import { NewTechs } from "./AgeProgress";

/** L'annonce d'un âge, une seule fois, au moment où le trône le proclame. */
export function AgeAnnouncement() {
  const { campaign } = useCampaign();
  const count = campaign.ages.log.length;
  const [seen, setSeen] = useState({ seed: campaign.worldSeed, count });
  // Une nouvelle partie, ou un retour en arrière, repart de là où elle est.
  if (seen.seed !== campaign.worldSeed || count < seen.count) setSeen({ seed: campaign.worldSeed, count });
  const { id, institution, path, week } = currentAge(campaign);
  if (count <= seen.count) return null;
  const { boons, works } = ageDefinition(id);
  const monument = campaign.ages.monuments.find((entry) => entry.week === week);
  const close = () => setSeen({ seed: campaign.worldSeed, count });
  return (
    <Dialog className="age-dialog" labelledBy="age-title" onClose={close}>
      <div className="event-body">
        <AgeEmblem age={id} size={120} />
        <p className="age-kicker"><Rich text={text.announced} /></p>
        <h2 id="age-title">{text.ages[id].name}</h2>
        <p className="age-motto"><Rich text={text.ages[id].motto} /></p>
        <p><Rich text={text.ages[id].text} /></p>
        {path && <p><b>{text.paths[path].name}.</b> {text.paths[path].text}</p>}
        <dl className="age-traits">
          {institution && <div><dt>{text.institution}</dt><dd><Rich text={text.institutions[institution].name} /></dd></div>}
          <div><dt>{text.gives}</dt><dd><Rich text={describeBoons(boons).join(", ")} /></dd></div>
          <div><dt>{text.works}</dt><dd><Rich text={works.map((work) => cityTexts.works[work].name).join(", ")} /></dd></div>
          <div><dt>{text.techs}</dt><dd><NewTechs age={id} /></dd></div>
          {monument && <div><dt>{text.historic}</dt><dd><Rich text={text.monumentEntry(nameOfWork(monument.type), monument.place)} /></dd></div>}
          <div><dt>{text.traits.opportunity}</dt><dd><Rich text={text.ages[id].opportunity} /></dd></div>
          <div><dt>{text.traits.challenge}</dt><dd><Rich text={text.ages[id].challenge} /></dd></div>
        </dl>
        <button type="button" className="action centered" onClick={close}>{text.dismiss}</button>
      </div>
    </Dialog>
  );
}
