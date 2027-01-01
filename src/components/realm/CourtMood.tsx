"use client";

import { Rich } from "@/components/text/Rich";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { GRIEVANCE_WEEKS, embassyFrom, foreignKingdoms, grievancesAgainst, haveContact, interestsOf, isRival, opinionsOf, trustBetween } from "@/core/realm";
import type { KingdomId } from "@/core/types";
import { courtTexts } from "@/i18n/courtTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { describeDecision } from "@/i18n/describeGrand";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { ComplaintForm } from "./CouncilSection";
import { Balance, KingdomLinks } from "./parts";
import { useRealm } from "./useRealm";

const { mood: text } = courtTexts;

function Grievances({ victim, by }: { victim: KingdomId; by: KingdomId }) {
  const { realm, week } = useRealm();
  const items = grievancesAgainst(realm, victim, by);
  if (items.length === 0) return <>{text.none}</>;
  return <ul className="plain-list">{items.map((item, rank) => <li key={rank}>{grandTexts.courts.grievances[item.cause]} <small>{describeSeason(item.week)}, {text.fades(Math.max(1, GRIEVANCE_WEEKS - (week - item.week)))}</small></li>)}</ul>;
}

/** Ce qu'une cour pense, ce qu'elle veut et ce qu'elle garde en mémoire. */
export function CourtMood({ id }: { id: KingdomId }) {
  const { campaign, realm, playerId } = useRealm();
  const { ruler, state } = opinionsOf(campaign, id, playerId);
  const trust = Math.round(trustBetween(realm, playerId, id));
  const mission = (embassy: ReturnType<typeof embassyFrom>, there: string) => embassy && there;
  const missions = [mission(embassyFrom(realm, playerId, id), text.ourEmbassy), mission(embassyFrom(realm, id, playerId), text.theirEmbassy)].filter((line) => line !== undefined);
  return (
    <section className="stack">
      <h4>{text.title}</h4>
      <Balance label={stageTexts.land.opinionRuler} value={Math.round(ruler)} />
      <Balance label={stageTexts.land.opinionState} value={Math.round(state)} />
      <Meter label={text.trust} value={trust} max={100} display={`${text.trustOf(trust)}, ${trust}`} />
      <Facts
        items={[
          { label: text.interests, value: interestsOf(campaign, id).map((interest) => grandTexts.courts.interests[interest]).join(", ") || text.none },
          { label: text.embassies, value: <>{missions.length > 0 ? missions.join(", ") : text.noEmbassy}<small><Rich text={haveContact(realm, playerId, id) ? text.contact : text.noContact} plain /></small></> },
          { label: text.rivals, value: <KingdomLinks ids={[playerId, ...foreignKingdoms(realm).map((kingdom) => kingdom.id)].filter((other) => other !== id && isRival(realm, id, other))} /> },
          { label: text.grievances, value: <Grievances victim={id} by={playerId} /> },
          { label: text.ours, value: <Grievances victim={playerId} by={id} /> },
        ]}
      />
      <details className="disclosure"><summary>{text.complain}</summary><p className="note"><Rich text={text.complainText} /></p><ComplaintForm accused={id} /></details>
    </section>
  );
}

/** Dernières décisions d'une cour, avec leur raison. */
export function CourtDecisions({ id }: { id: KingdomId }) {
  const { campaign, realm } = useRealm();
  const decisions = realm.kingdoms[id]!.decisions.toReversed();
  return (
    <section>
      <h4>{text.decisions}</h4>
      {decisions.length === 0 ? <p className="note"><Rich text={courtTexts.world.empty} /></p> : <ul className="moments">{decisions.map((decision, rank) => <li key={rank}><small><Rich text={describeSeason(decision.week)} plain /></small><span><Rich text={describeDecision(campaign, id, decision)} plain /></span></li>)}</ul>}
    </section>
  );
}
