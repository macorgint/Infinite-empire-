"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { BlocsSection } from "@/components/diplomacy/BlocsSection";
import { SpiesSection } from "@/components/diplomacy/SpiesSection";
import { StandingTag } from "@/components/diplomacy/StandingTag";
import { SummatDiplomacy } from "@/components/diplomacy/SummatDiplomacy";
import { CouncilSection } from "@/components/realm/CouncilSection";
import { KingdomSheet } from "@/components/realm/KingdomSheet";
import { Banner } from "@/components/realm/parts";
import { OfferCard, TreatyList } from "@/components/realm/Treaties";
import { WorldDecisions } from "@/components/realm/WorldDecisions";
import { useRealm } from "@/components/realm/useRealm";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { activeTreaties, foreignKingdoms, hopsIn, landsOf, openWars, relationStatus, scoreBetween, strengthOf } from "@/core/realm";
import type { Kingdom } from "@/core/types";
import { t } from "@/i18n";
import { courtTexts } from "@/i18n/courtTexts";
import { compareStrength, kingdomName, sovereignName } from "@/i18n/describeRealm";
import { DIPLOMACY_TABS, useGameUi } from "@/state/GameUiProvider";

const text = t.realm.diplomacy;
const SORTS = ["nearest", "relation", "strength"] as const;
type Sort = (typeof SORTS)[number];

export function DiplomacyView() {
  const { realm } = useRealm();
  const { openKingdomId, diplomacyTab, openDiplomacy } = useGameUi();
  const Section = { courts: Courts, blocs: BlocsSection, summat: SummatDiplomacy, spies: SpiesSection, council: CouncilSection, world: WorldDecisions }[diplomacyTab];
  const opened = openKingdomId === null ? undefined : realm.kingdoms[openKingdomId];
  return (
    // La clé ramène le défilement en haut d'un royaume à l'autre.
    <ViewSheet key={opened?.id ?? "courts"} view="diplomacy">
      {opened && opened.id !== realm.playerId ? <KingdomSheet kingdom={opened} /> : (
        <Tabs name="diplomacy" label={courtTexts.sections} tabs={DIPLOMACY_TABS} labels={courtTexts.tabs} current={diplomacyTab} onChange={openDiplomacy}><Section key={diplomacyTab} /></Tabs>
      )}
    </ViewSheet>
  );
}

function Courts() {
  const { campaign, realm, playerId } = useRealm();
  const [sort, setSort] = useState<Sort>("nearest");
  const hops = hopsIn(realm, campaign.capital.provinceId);
  const rank: Record<Sort, (kingdom: Kingdom) => number> = {
    nearest: ({ capitalId }) => hops.get(capitalId) ?? 99,
    relation: ({ id }) => -scoreBetween(campaign, playerId, id),
    strength: ({ id }) => -strengthOf(campaign, id),
  };
  const kingdoms = foreignKingdoms(realm).map((kingdom) => ({ kingdom, value: rank[sort](kingdom) })).toSorted((a, b) => a.value - b.value);
  const treaties = activeTreaties(realm, playerId);
  const fallen = Object.values(realm.kingdoms).filter(({ fallenWeek }) => fallenWeek !== null);
  return (
    <>
      <p className="note"><Rich text={text.intro} /></p>
      {realm.offers.length > 0 && (
        <section>
          <h3>{text.offers}</h3>
          <ul className="offers">{realm.offers.map((offer) => <li key={offer.id}><OfferCard offer={offer} /></li>)}</ul>
        </section>
      )}
      <section>
        <h3>{text.yourTreaties}</h3>
        <TreatyList treaties={treaties} />
      </section>
      <section>
        <h3>{text.kingdoms}</h3>
        <div className="filters" role="group" aria-label={text.sort}>
          {SORTS.map((id) => <button key={id} type="button" aria-pressed={id === sort} onClick={() => setSort(id)}>{text[id]}</button>)}
        </div>
        <ul className="courts">{kingdoms.map(({ kingdom }) => <li key={kingdom.id}><Court kingdom={kingdom} distance={hops.get(kingdom.capitalId) ?? 0} /></li>)}</ul>
      </section>
      {fallen.length > 0 && <p className="note">{text.fallen}{t.colon}{fallen.map(({ id }) => kingdomName(realm, id)).join(", ")}</p>}
    </>
  );
}

function Court({ kingdom, distance }: { kingdom: Kingdom; distance: number }) {
  const { campaign, realm, playerId } = useRealm();
  const { openKingdom } = useGameUi();
  const { id } = kingdom;
  const foes = openWars(realm, id).length;
  return (
    <button type="button" className="court" data-relation={relationStatus(campaign, playerId, id)} onClick={() => openKingdom(id)}>
      <span className="court-title"><strong><Banner id={id} /><Rich text={kingdomName(realm, id)} plain /></strong><StandingTag id={id} /></span>
      <span className="court-ruler"><Rich text={sovereignName(campaign, id)} plain /></span>
      <span>{t.realm.behaviours[kingdom.behaviour].name}. {t.realm.briefing.provinces(landsOf(realm, id).length)}. {text.distance(distance)}.</span>
      <span>{compareStrength(strengthOf(campaign, playerId), strengthOf(campaign, id))}{foes > 0 && `. ${t.realm.briefing.wars(foes)}`}</span>
    </button>
  );
}
