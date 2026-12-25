"use client";

import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { GenderTag } from "@/components/dynasty/GenderTag";
import { RelationTag } from "@/components/realm/LandAffairs";
import { Banner, Balance } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { ageAt } from "@/core/dynasty";
import { activeTreaties, involves, kingdomOf, opinionsOf, relationStatus, rulerOfKingdom, scoreBetween } from "@/core/realm";
import type { KingdomId } from "@/core/types";

import { describeTreaty, kingdomName, sovereignTitle } from "@/i18n/describeRealm";
import { stageTexts } from "@/i18n/stageTexts";

const { land: text } = stageTexts;

/** Le royaume qui tient une province étrangère : son souverain et ce qu'il pense du joueur. */
export function CountryCard({ id }: { id: KingdomId }) {
  const { campaign, realm, playerId, week } = useRealm();
  const kingdom = kingdomOf(realm, id);
  const ruler = rulerOfKingdom(campaign, id);
  const { ruler: ofRuler, state } = opinionsOf(campaign, id, playerId);
  const treaties = activeTreaties(realm, playerId).filter((treaty) => involves(treaty, id));
  return (
    <section className="country-card">
      <div className="country-head">
        <span className="person-portrait"><CharacterPortrait dynasty={campaign.dynasty} person={ruler} week={week} station="sovereign" culture={kingdom.culture} /></span>
        <div>
          <strong><Banner id={id} />{kingdomName(realm, id)}</strong>
          <span>{sovereignTitle(kingdom, ruler)}, {ageAt(ruler, week)}</span>
          <GenderTag person={ruler} />
          <RelationTag status={relationStatus(campaign, playerId, id)} score={scoreBetween(campaign, playerId, id)} />
        </div>
      </div>
      <Balance label={text.opinionRuler} value={Math.round(ofRuler)} />
      <Balance label={text.opinionState} value={Math.round(state)} />
      <p className="note">{text.treaties}: {treaties.length === 0 ? text.noTreaty : treaties.map((treaty) => describeTreaty(realm, treaty, playerId).name).join(", ")}</p>
    </section>
  );
}
