"use client";

import { Rich } from "@/components/text/Rich";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { GenderTag } from "@/components/dynasty/GenderTag";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { KingdomLink, Order, Price, Reasons, Why } from "@/components/realm/parts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ageAt } from "@/core/dynasty";
import { missingFor } from "@/core/economy";
import { isKnownCourt, lifeStageOf } from "@/core/families";
import {
  BACK_COST, CARE_REST, CLAIM_COST, CONFEDERATION_COST, INTEGRATION_COST, UNION_CARES, UNION_CARE_IDS, acceptanceFactors, activeUnions, checkClaim, claimsOf, confederationNeeds, integrationNeeds, judgeClaim, prospectOf,
  type ClaimRefusal, type UnionNeed, type UnionRefusal,
} from "@/core/lineage";
import { foreignKingdoms } from "@/core/realm";
import type { KingdomId, RealmUnion, ResourceAmounts, ThroneOpening } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { describeSeason, nameOf } from "@/i18n/describeDynasty";
import { describeLineageRefusal } from "@/i18n/describeLineage";
import { kingdomName, sovereignName, weeksText } from "@/i18n/describeRealm";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useCampaign } from "@/state/CampaignProvider";

const say = (refusal: ClaimRefusal | UnionRefusal | null) => refusal && describeLineageRefusal({ reason: "lineage", area: "house", refusal });

/** Couronnes étrangères : trônes que l'on se dispute, droits du sang, unions, mariages et familles d'ailleurs. */
export function UnionsSection() {
  const { unions: text, profile, unionKinds, unionEnds } = lineageTexts;
  const { campaign, dynasty } = useDynasty();
  const { openings, unions, marriages } = campaign.lineage;
  const current = activeUnions(campaign);
  const past = unions.filter(({ ended }) => ended !== null);
  const claims = claimsOf(campaign);
  const kin = [...new Set([...claims.map(({ claim }) => claim.kingdomId), ...marriages.filter(({ isRoyal }) => isRoyal).map(({ kingdomId }) => kingdomId), ...current.filter(({ kind }) => kind === "kinThrone").map(({ kingdomId }) => kingdomId)])].filter((id) => campaign.realm.kingdoms[id]?.fallenWeek === null && !current.some(({ kingdomId, kind }) => kingdomId === id && kind !== "kinThrone"));
  return (
    <>
      <p className="lead"><Rich text={text.intro} /></p>
      <section>
        <h3>{text.openings}</h3>
        {openings.length === 0 ? <p className="note"><Rich text={text.noOpenings} /></p> : openings.map((opening) => <Opening key={opening.id} opening={opening} />)}
      </section>
      <section>
        <h3>{text.current}</h3>
        {current.length === 0 ? <p className="note"><Rich text={text.noUnions} /></p> : current.map((union) => <UnionCard key={union.id} union={union} />)}
        {kin.map((id) => <Confederation key={id} kingdomId={id} />)}
        {past.length > 0 && <><h4>{text.past}</h4><ul className="plain-list">{past.map(({ id, kingdomId, kind, since, ended }) => <li key={id}><strong><Rich text={kingdomName(campaign.realm, kingdomId)} plain /></strong>, {unionKinds[kind].name}, {describeSeason(since)}. {unionEnds[ended!.how]}, {describeSeason(ended!.week)}.</li>)}</ul></>}
      </section>
      <section>
        <h3>{text.claims}</h3>
        <p className="note"><Rich text={profile.why} /></p>
        {claims.length === 0 ? <p><Rich text={text.noClaims} /></p> : <div className="affair-people">{claims.map(({ person, claim }) => <PersonButton key={person.id} person={person}><span><Rich text={profile.claim(kingdomName(campaign.realm, claim.kingdomId), profile.degrees[claim.degree])} plain /></span></PersonButton>)}</div>}
      </section>
      <section>
        <h3>{text.marriages}</h3>
        {marriages.length === 0 ? <p className="note"><Rich text={text.noMarriages} /></p> : (
          <ul className="plain-list">
            {marriages.toReversed().map(({ id, kingdomId, personId, partnerId, week, isRoyal }) => {
              const [person, partner] = [dynasty.characters[personId], dynasty.characters[partnerId]];
              return person && partner && <li key={id}><strong><Rich text={text.marriage(nameOf(dynasty, person), nameOf(dynasty, partner), kingdomName(campaign.realm, kingdomId))} plain /></strong>. {describeSeason(week)}. {lineageTexts.suitors[isRoyal ? "foreignRoyal" : "foreignNoble"].name}.</li>;
            })}
          </ul>
        )}
      </section>
      <Families />
    </>
  );
}

/** Un trône dont la succession vacille : qui pourrait plaider, et ce que la cour en penserait. */
function Opening({ opening }: { opening: ThroneOpening }) {
  const { unions: text, openings, prospects, claimJudges } = lineageTexts;
  const { campaign, dynasty, week, ruler } = useDynasty();
  const { act } = useCampaign();
  const { id, kingdomId, reason, until, claimants, rivalId } = opening;
  const missing = missingFor(campaign.stocks, BACK_COST);
  return (
    <article className="union" data-tone="open">
      <h4><Icon name="crown" size={22} /> {text.opening(kingdomName(campaign.realm, kingdomId), openings[reason])}</h4>
      <p>{text.until(weeksText(until - week))}. {rivalId && <><span>{claimJudges.rival}{t.colon}</span><KingdomLink id={rivalId} /></>}</p>
      <h5>{text.claimants}</h5>
      <ul className="claimants">
        {claimants.flatMap((who) => dynasty.characters[who] ?? []).map((person) => {
          const { score, factors } = judgeClaim(campaign, opening, person.id);
          const prospect = prospectOf(score);
          return (
            <li key={person.id}>
              <PersonButton person={person}><span><Rich text={person.id === ruler.id ? text.asRuler : text.asKin} plain /></span></PersonButton>
              <p data-prospect={prospect}><strong>{prospects[prospect].name}.</strong> {prospects[prospect].text}</p>
              <Why label={`${text.score}${t.colon}${formatSigned(score)}`} items={factors.map(({ id: judge, points }) => ({ id: judge, label: claimJudges[judge], points }))} />
              <Price cost={CLAIM_COST} />
              <Order label={text.press} fullLabel={`${text.press}${t.colon}${person.name}`} refusal={say(checkClaim(campaign, id, person.id))} onOrder={() => act({ kind: "pressClaim", openingId: id, id: person.id })} />
            </li>
          );
        })}
      </ul>
      <Price cost={BACK_COST} />
      <Order label={text.back} refusal={missing && say({ reason: "resources", missing })} onOrder={() => act({ kind: "backHeir", openingId: id })} />
      <p className="note"><Rich text={text.backHelp} /></p>
    </article>
  );
}

function Needs({ needs }: { needs: readonly UnionNeed[] }) {
  return <ul className="need-list">{needs.map(({ id, have, want, isMet }) => <li key={id} data-met={isMet}><Icon name={isMet ? "check" : "minus"} size={14} /><span>{lineageTexts.needs[id]}</span>{want > 1 && <b>{formatNumber(have)} / {formatNumber(want)}</b>}</li>)}</ul>;
}

/** Une union vivante : son accueil dans l'autre pays et ce qui le change. */
function UnionCard({ union }: { union: RealmUnion }) {
  const { unions: text, unionKinds, acceptance: reasons, cares } = lineageTexts;
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const { id, kingdomId, kind, since, holderId, acceptance, integration, tended } = union;
  const holder = dynasty.characters[holderId];
  const needs = integrationNeeds(campaign, union);
  const rested = tended === null || week - tended >= CARE_REST;
  const price = (cost: ResourceAmounts) => { const missing = missingFor(campaign.stocks, cost); return missing && say({ reason: "resources", missing }); };
  return (
    <article className="union">
      <h4><KingdomLink id={kingdomId} /> {unionKinds[kind].name}</h4>
      <p>{unionKinds[kind].text} {describeSeason(since)}.</p>
      {holder && <PersonButton person={holder}><span>{text.holder}</span></PersonButton>}
      <Meter label={text.acceptance} value={Math.round(acceptance)} max={100} />
      <h5>{text.seasonal}</h5>
      <Reasons items={acceptanceFactors(campaign, union).map(({ id: reason, points }) => ({ id: reason, label: reasons[reason], points }))} />
      <h5>{text.tend}</h5>
      <div className="house-orders">
        {UNION_CARE_IDS.map((care) => (
          <div key={care}><strong><Rich text={cares[care].name} plain /></strong><p>{cares[care].text} <span className="effect">{text.acceptance} {formatSigned(UNION_CARES[care].acceptance)}</span></p><Price cost={UNION_CARES[care].cost} /><Order label={cares[care].name} refusal={rested ? price(UNION_CARES[care].cost) : say({ reason: "tendedLately" })} onOrder={() => act({ kind: "tendUnion", id, care })} /></div>
        ))}
      </div>
      {integration ? <p><strong><Rich text={text.integrating(weeksText(integration.until - week))} plain /></strong></p> : kind === "personal" && (
        <details className="disclosure"><summary>{text.integrate}</summary><p className="note"><Rich text={text.integrateHelp} /></p><Needs needs={needs} /><Price cost={INTEGRATION_COST} /><Order label={text.integrate} refusal={needs.every(({ isMet }) => isMet) ? price(INTEGRATION_COST) : say({ reason: "needs" })} onOrder={() => act({ kind: "integration", id })} /></details>
      )}
      <ConfirmButton label={text.dissolve} warning={text.dissolveHelp} confirm={text.dissolve} keep={t.dynasty.close} onConfirm={() => act({ kind: "dissolveUnion", id })} />
    </article>
  );
}

/** Confédération possible avec une cour liée par le sang. */
function Confederation({ kingdomId }: { kingdomId: KingdomId }) {
  const { unions: text, unionKinds } = lineageTexts;
  const { campaign } = useDynasty();
  const { act } = useCampaign();
  const needs = confederationNeeds(campaign, kingdomId);
  const missing = missingFor(campaign.stocks, CONFEDERATION_COST);
  return (
    <details className="disclosure">
      <summary>{text.confederation}{t.colon}<Rich text={kingdomName(campaign.realm, kingdomId)} plain /></summary>
      <p><Rich text={unionKinds.confederation.text} /></p>
      <h5>{text.conditions}</h5>
      <Needs needs={needs} />
      <Price cost={CONFEDERATION_COST} />
      <Order label={text.confederation} refusal={say(needs.every(({ isMet }) => isMet) ? missing && { reason: "resources", missing } : { reason: "needs" })} onOrder={() => act({ kind: "confederation", kingdomId })} />
    </details>
  );
}

/** Familles royales des cours connues : peu de personnes, toutes réelles. */
function Families() {
  const { unions: text, profile } = lineageTexts;
  const { campaign, dynasty, week } = useDynasty();
  const known = foreignKingdoms(campaign.realm).filter(({ id, fallenWeek }) => fallenWeek === null && campaign.lineage.courts[id] && isKnownCourt(campaign, id));
  return (
    <section>
      <h3>{text.families}</h3>
      {known.length === 0 && <p className="note"><Rich text={text.unknownCourts} /></p>}
      {known.map(({ id, house }) => (
        <details key={id} className="disclosure">
          <summary>{text.familyOf(kingdomName(campaign.realm, id))}{t.colon}{t.living.family.house(house)}</summary>
          <p><KingdomLink id={id} /> {sovereignName(campaign, id)}</p>
          <ul className="royals">
            {campaign.lineage.courts[id]!.royals.map((person) => (
              <li key={person.id}>
                <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={person} week={week} /></span>
                <span className="person-text"><strong><Rich text={person.name} plain /></strong><GenderTag person={person} /><span>{t.dynasty.years(ageAt(person, week))}, {profile.degrees[person.life!.blood!.degree]}</span><small><Rich text={person.spouse ? text.taken : ageAt(person, week) >= 16 ? text.free : t.living.family.stages[lifeStageOf(person, week)]} plain /></small></span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
