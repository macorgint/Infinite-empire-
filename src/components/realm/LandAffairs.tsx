"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { StandingTag } from "@/components/diplomacy/StandingTag";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Icon } from "@/components/ui/Icon";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import {
  APPROACHES, GOVERNOR_SALARY, POLICIES, POST_COST, RELIEF, annexTerms, armiesIn, canMuster, checkAnnex, checkWork, costOf, defencesOf, efficiencyOf, eligibleOfficers,
  governorEffect, governorLoyalty, governorOfLand, integrationPace, isPlayerSeat, landOf, menIn, policyWait, reliefWait, reportsOn, stabilityFactors, stabilityTarget,
  workTerms, yieldOf,
} from "@/core/realm";
import { missingFor } from "@/core/economy";
import type { Character, IntegrationApproach, Land, LandWorkId, ProvinceId, ProvincePolicy } from "@/core/types";
import { formatNumber, formatPace, formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { armyName, describeMen, kingdomNames, weeksText } from "@/i18n/describeRealm";
import { describeStateRefusal, describeWorkRefusal } from "@/i18n/describeStateActs";
import { useGameUi } from "@/state/GameUiProvider";
import { Choices, Order, Price, Why } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.land;
const APPROACH_IDS = Object.keys(APPROACHES) as IntegrationApproach[];
const POLICY_IDS = Object.keys(POLICIES) as ProvincePolicy[];
const WORK_IDS: readonly LandWorkId[] = ["develop", "roads", "fortify"];

const toneOf = (value: number) => (value < 30 ? "carnelian" : value < 55 ? "gold" : "turquoise");

/** État politique et militaire d'une province, tel que le joueur le connaît. */
export function LandState({ landId }: { landId: ProvinceId }) {
  const { campaign, realm, playerId } = useRealm();
  const land = landOf(realm, landId);
  const { ownerId, claims } = land;
  const isOwn = ownerId === playerId;
  const { fort, garrison } = defencesOf(campaign, land);
  const isKnown = ownerId === null || reportsOn(campaign, ownerId);
  const armies = armiesIn(realm, landId).filter(({ kingdomId }) => isOwn || reportsOn(campaign, kingdomId) || isNear(land));
  const target = stabilityTarget(campaign, land);
  const income = yieldOf(campaign, land);

  function isNear({ links }: Land): boolean {
    return links.some(({ id }) => landOf(realm, id).ownerId === playerId);
  }

  return (
    <section className="panel-section">
      <h3>{text.title}</h3>
      {ownerId !== null && (
        <div className="land-meters">
          <Meter label={text.stability} value={land.stability} max={100} display={isOwn && target !== land.stability ? `${land.stability}, ${text.towards(String(target))}` : String(land.stability)} tone={toneOf(land.stability)} />
          {isOwn && land.integration < 100 && <Meter label={text.integration} value={Math.round(land.integration)} max={100} display={`${Math.round(land.integration)}${t.percent} (${formatPace(integrationPace(campaign, land))})`} tone="gold" />}
          <Meter label={text.infrastructure} value={Math.round(land.infrastructure)} max={100} tone="gold" />
          {land.damage > 0 && <Meter label={text.damage} value={Math.round(land.damage)} max={100} tone="carnelian" />}
        </div>
      )}
      <Facts
        items={[
          ...(ownerId !== null && !isOwn ? [{ label: text.relationship, value: <StandingTag id={ownerId} /> }] : []),
          { label: text.walls, value: `${fort} ${t.resourceBar.of} 5` },
          { label: text.garrison, value: isKnown ? t.realm.men(formatNumber(garrison)) : t.realm.men(describeMen(campaign, ownerId, garrison)) },
          { label: text.armies, value: armies.length === 0 ? t.realm.none : <>{armies.map((army) => <span key={army.id} className="stacked">{armyName(realm, army)}{t.colon}{describeMen(campaign, army.kingdomId, menIn(army.troops))}</span>)}</> },
          ...(isOwn && !isPlayerSeat(campaign, landId) ? [{ label: text.income, value: <>{describeAmounts(income) || t.realm.none}<small>{text.cost}{t.colon}{describeAmounts({ gold: costOf(campaign, land) })} {t.realm.perWeek}</small></> }] : []),
        ]}
      />
      {claims.includes(playerId) && !isOwn && <p className="note"><Rich text={text.claimed} /></p>}
      {isOwn && claims.some((id) => id !== playerId) && <p className="note"><Rich text={text.claimedBy(kingdomNames(realm, claims.filter((id) => id !== playerId)))} /></p>}
      {isOwn && <Why label={`${t.realm.why}${t.colon}${text.stability.toLowerCase()} ${target}`} items={stabilityFactors(campaign, land).map(({ id, points }) => ({ id, label: t.realm.stability[id], points }))} />}
    </section>
  );
}

/** Alertes d'une province du joueur : agitation, révolte ou occupation. */
function LandWarning({ land }: { land: Land }) {
  const { realm, playerId, week } = useRealm();
  if (land.ownerId !== playerId) return null;
  const warning = land.occupierId ? text.occupied(kingdomNames(realm, [land.occupierId])) : land.revoltSince !== null ? text.revolt : land.unrestSince !== null ? text.unrest(t.economy.weeks(Math.max(1, week - land.unrestSince))) : null;
  return warning && <p className="warning" role="status"><Icon name="alert" size={20} />{warning}</p>;
}

/** Tout ce que le joueur peut ordonner dans une province. */
export function LandOrders({ landId }: { landId: ProvinceId }) {
  const { campaign, realm, playerId } = useRealm();
  const { openKingdom, prepareWar } = useGameUi();
  const land = landOf(realm, landId);
  const { ownerId } = land;
  if (ownerId === null) return <FreeLand land={land} />;
  if (ownerId !== playerId) {
    return (
      <section className="tablet-inset">
        <h3>{text.orders}</h3>
        <div className="actions">
          <button type="button" className="action" onClick={() => openKingdom(ownerId)}><Icon name="diplomacy" size={20} />{text.kingdom}</button>
          <button type="button" className="action" data-tone="danger" onClick={() => prepareWar(ownerId)}><Icon name="war" size={20} />{t.realm.kingdom.war}</button>
        </div>
      </section>
    );
  }
  if (isPlayerSeat(campaign, landId)) return <section className="tablet-inset"><p><Rich text={text.capital} /></p><Muster land={land} /></section>;
  return (
    <>
      <LandWarning land={land} />
      <Governor key={`governor-${landId}`} land={land} />
      <section className="tablet-inset">
        <h3>{text.policy}</h3>
        <Policy land={land} />
        {land.integration < 100 && (
          <>
            <h3>{text.approach}</h3>
            <p className="note"><Rich text={text.approachNote} /></p>
            <Approach land={land} />
          </>
        )}
      </section>
      <Works land={land} />
      <Relief land={land} />
      <section className="tablet-inset"><Muster land={land} /></section>
    </>
  );
}

function FreeLand({ land }: { land: Land }) {
  const { campaign, realm, playerId, week, order } = useRealm();
  const mission = realm.missions.find(({ kingdomId, landId }) => kingdomId === playerId && landId === land.id);
  const { cost, weeks } = annexTerms(campaign, playerId, land.id);
  const refusal = checkAnnex(campaign, playerId, land.id);
  return (
    <section className="tablet-inset">
      <h3>{text.mission}</h3>
      {mission ? (
        <Meter label={text.missionWay(weeksText(mission.until - week))} value={week - mission.start} max={mission.until - mission.start} display="" />
      ) : (
        <>
          <p><Rich text={text.missionText(weeksText(weeks))} /></p>
          <Price cost={cost} weeks={weeks} />
          <Order label={text.mission} refusal={refusal && describeStateRefusal(campaign, { about: "annex", refusal })} onOrder={() => order({ kind: "annex", landId: land.id })} />
          <p className="note"><Rich text={text.seize} /></p>
        </>
      )}
    </section>
  );
}

/** Effets chiffrés d'une consigne ou d'un gouverneur sur la province. */
const describeEffect = ({ income, stability, integration, cost = 0 }: { income: number; stability: number; integration: number; cost?: number }): string =>
  [
    ...(income ? [`${formatSigned(income)}${t.percent} ${text.income.toLowerCase()}`] : []),
    ...(stability ? [`${formatSigned(stability)} ${text.stability.toLowerCase()}`] : []),
    ...(integration ? [`${formatPace(integration)} ${text.integration.toLowerCase()} ${t.realm.perWeek}`] : []),
    ...(cost ? [text.upkeep(formatSigned(cost))] : []),
  ].join(", ");

const optionsOf = <Id extends string>(ids: readonly Id[], texts: Readonly<Record<Id, { name: string; text: string }>>, effects: Readonly<Record<Id, Parameters<typeof describeEffect>[0]>>) =>
  ids.map((id) => ({ id, name: texts[id].name, text: <>{texts[id].text}<small><Rich text={describeEffect(effects[id])} plain /></small></> }));

function Governor({ land }: { land: Land }) {
  const { campaign, order } = useRealm();
  const [choosing, setChoosing] = useState(false);
  const person = governorOfLand(campaign, land);
  const loyalty = governorLoyalty(campaign, land);
  const effect = governorEffect(campaign, land);
  const missing = missingFor(campaign.stocks, POST_COST);
  return (
    <section className="tablet-inset">
      <h3>{text.governor}</h3>
      {person && loyalty !== null ? (
        <>
          <PersonButton person={person}><OfficerSkills person={person} post="governor" /></PersonButton>
          <Meter label={text.loyalty} value={loyalty} max={100} tone={toneOf(loyalty)} />
          {effect && <p><Rich text={describeEffect(effect) || t.dynasty.court.noEffect} /></p>}
          <ConfirmButton label={text.recall} warning={text.noGovernor} confirm={text.recall} keep={t.realm.cancel} onConfirm={() => order({ kind: "recallGovernor", landId: land.id })} />
        </>
      ) : choosing ? (
        <Officers post="governor" onChoose={(id) => { setChoosing(false); order({ kind: "governor", landId: land.id, id }); }} refusal={missing && t.realm.missing(describeAmounts(missing))} />
      ) : (
        <>
          <p>{text.noGovernor}. {text.salary(formatNumber(GOVERNOR_SALARY))}</p>
          <button type="button" className="action" onClick={() => setChoosing(true)}>{text.chooseGovernor}</button>
        </>
      )}
    </section>
  );
}

function OfficerSkills({ person: { attributes, traits }, post }: { person: Character; post: "governor" | "commander" }) {
  const shown = post === "governor" ? (["administration", "charisma"] as const) : (["military", "administration"] as const);
  return (
    <>
      <span><Rich text={shown.map((id) => `${t.dynasty.attributes[id].name} ${attributes[id]}`).join(", ")} plain /></span>
      <span className="person-traits"><Rich text={traits.map((id) => t.dynasty.traits[id].name).join(", ")} plain /></span>
    </>
  );
}

/** Personnes de la cour qui peuvent partir gouverner ou commander. */
export function Officers({ post, refusal, onChoose }: { post: "governor" | "commander"; refusal: string | null; onChoose: (id: string) => void }) {
  const { campaign } = useRealm();
  const skill = post === "governor" ? "administration" : "military";
  const people = eligibleOfficers(campaign, post).toSorted((a, b) => b.attributes[skill] - a.attributes[skill]);
  if (people.length === 0) return <p className="note"><Rich text={text.noCandidate} /></p>;
  return (
    <>
      <Price cost={POST_COST} />
      <ul className="officers">
        {people.map((person) => (
          <li key={person.id}>
            <PersonButton person={person}><OfficerSkills person={person} post={post} /></PersonButton>
            <Order label={t.dynasty.court.appoint} fullLabel={`${t.dynasty.court.appoint}${t.colon}${person.name}`} refusal={refusal} onOrder={() => onChoose(person.id)} />
          </li>
        ))}
      </ul>
    </>
  );
}

export function Policy({ land }: { land: Land }) {
  const { campaign, order } = useRealm();
  const wait = policyWait(campaign, land.id);
  return (
    <>
      <Choices label={text.policy} options={optionsOf(POLICY_IDS, t.realm.policies, POLICIES)} current={land.policy} disabled={wait > 0} onChoose={(policy) => order({ kind: "policy", landId: land.id, policy })} />
      {wait > 0 && <p className="note"><Rich text={text.policyWait(weeksText(wait))} /></p>}
    </>
  );
}

function Approach({ land }: { land: Land }) {
  const { order } = useRealm();
  return <Choices label={text.approach} options={optionsOf(APPROACH_IDS, t.realm.approaches, APPROACHES)} current={land.approach} onChoose={(approach) => order({ kind: "approach", landId: land.id, approach })} />;
}

function Works({ land }: { land: Land }) {
  const { campaign, playerId, week, order } = useRealm();
  const { parts, total } = efficiencyOf(campaign, land);
  return (
    <section className="tablet-inset">
      <h3>{text.works}</h3>
      {land.work ? (
        <Meter label={text.workLeft(t.realm.works[land.work.id].name, weeksText(land.work.until - week))} value={week - land.work.start} max={land.work.until - land.work.start} display="" tone="gold" />
      ) : (
        <ul className="work-list">
          {WORK_IDS.map((id) => {
            const { name, text: about } = t.realm.works[id];
            const refusal = checkWork(campaign, playerId, land.id, id);
            const { cost, weeks } = workTerms(campaign, land, id);
            return (
              <li key={id}>
                <div><strong><Rich text={name} plain /></strong><p><Rich text={about} /></p></div>
                {refusal?.reason !== "max" && <Price cost={cost} weeks={weeks} />}
                <Order label={name} refusal={refusal && describeWorkRefusal(refusal)} onOrder={() => order({ kind: "work", landId: land.id, work: id })} />
              </li>
            );
          })}
        </ul>
      )}
      <Why label={`${text.efficiency}${t.colon}${Math.round(total * 100)}${t.percent}`} unit={t.percent} items={parts.map(({ id, percent }) => ({ id, label: t.realm.efficiency[id], points: percent }))} />
    </section>
  );
}

function Relief({ land }: { land: Land }) {
  const { campaign, order } = useRealm();
  const weeks = reliefWait(campaign, land.id);
  const missing = missingFor(campaign.stocks, RELIEF);
  // Une province paisible n'a pas besoin de secours.
  if (land.stability >= 60 && land.revoltSince === null) return null;
  return (
    <section className="tablet-inset">
      <h3>{text.relief}</h3>
      <p><Rich text={text.reliefText} /></p>
      <Price cost={RELIEF} />
      <Order label={text.relief} refusal={weeks > 0 ? t.realm.wait(weeksText(weeks)) : missing && t.realm.missing(describeAmounts(missing))} onOrder={() => order({ kind: "relief", landId: land.id })} />
    </section>
  );
}

function Muster({ land }: { land: Land }) {
  const { campaign, playerId } = useRealm();
  const { openMilitary } = useGameUi();
  if (!canMuster(campaign, playerId, land.id)) return <p className="note"><Rich text={t.realm.military.refusals.land} /></p>;
  return <button type="button" className="action" onClick={() => openMilitary("recruit", { landId: land.id })}><Icon name="military" size={20} />{text.recruits}</button>;
}
