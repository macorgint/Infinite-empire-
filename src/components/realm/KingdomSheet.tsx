"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { StandingTag } from "@/components/diplomacy/StandingTag";
import { SummatTerms } from "@/components/diplomacy/SummatDiplomacy";
import { AttributeList } from "@/components/dynasty/AttributeList";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { GenderTag } from "@/components/dynasty/GenderTag";
import { TraitList } from "@/components/dynasty/TraitList";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { LandTag } from "@/components/ui/Tags";
import { WEEKS_PER_SEASON } from "@/core/calendar";
import { ageAt } from "@/core/dynasty";
import {
  ACTION_IDS, DIPLOMATIC_ACTIONS, activeTreaties, alliesOf, areAtWar, breakable, chanceFrom, checkAction, enemiesOf, involves, landsOf, larderOf, menOf, overlordOf, populationOfLand, relationFactors, reportsOn,
  rulerOfKingdom, scoreBetween, strengthOf, sum, vassalsOf, verdictFor,
  type DiplomaticRefusal,
} from "@/core/realm";
import { blocsOf, standingOf } from "@/core/statecraft";
import { claimantsTo, unionWith } from "@/core/lineage";
import type { DiplomaticActionId, Kingdom, KingdomId, ProvinceId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeSeason } from "@/i18n/describeDynasty";
import { compareStrength, describeDiplomaticRefusal, describeMen, describeNews, describeTreaty, kingdomName, landName, sovereignTitle, weeksText } from "@/i18n/describeRealm";
import { ageTexts } from "@/i18n/ageTexts";
import { lineageTexts } from "@/i18n/lineageTexts";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { worldTexts } from "@/i18n/worldTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { CourtDecisions, CourtMood } from "./CourtMood";
import { Balance, Banner, KingdomLinks, Order, Pick, Price, Reasons, Why } from "./parts";
import { TreatyList } from "./Treaties";
import { useRealm } from "./useRealm";

const text = t.realm.kingdom;
const TABS = ["overview", "relations", "actions", "summat"] as const;
type KingdomTab = (typeof TABS)[number];

/** Fiche d'un royaume étranger : son souverain, ce qu'il pense, et ce que l'on peut lui proposer. */
export function KingdomSheet({ kingdom }: { kingdom: Kingdom }) {
  const { realm } = useRealm();
  const { openKingdom, showOnMap } = useGameUi();
  const [tab, setTab] = useState<KingdomTab>("overview");
  const { id } = kingdom;
  const Section = { overview: Overview, relations: Relations, actions: Dealings, summat: SummatRelations }[tab];
  return (
    <article className="kingdom-sheet">
      <div className="province-actions">
        <button type="button" className="action" onClick={() => openKingdom(null)}><Icon name="back" size={20} />{t.realm.diplomacy.kingdoms}</button>
        <button type="button" className="action" onClick={() => showOnMap({ kind: "province", id: kingdom.capitalId })}><Icon name="locate" size={20} />{t.info.showOnMap}</button>
      </div>
      <header className="kingdom-head">
        <h3><Banner id={id} /><Rich text={kingdomName(realm, id)} plain /></h3>
        <StandingTag id={id} />
      </header>
      {kingdom.fallenWeek !== null ? <p className="note"><Rich text={t.realm.diplomaticRefusals.fallen} /></p> : (
        <Tabs name="kingdom" label={text.sections} tabs={TABS} labels={text.tabs} current={tab} onChange={setTab}>
          <Section key={tab} kingdom={kingdom} />
        </Tabs>
      )}
    </article>
  );
}

function Overview({ kingdom }: { kingdom: Kingdom }) {
  const { campaign, realm, playerId, week } = useRealm();
  const { openProvince } = useGameUi();
  const { id, government, behaviour, ambition, priority, culture, heir, knownUntil, reignStart, crisisUntil } = kingdom;
  const ruler = rulerOfKingdom(campaign, id);
  const lands = landsOf(realm, id);
  const isKnown = reportsOn(campaign, id);
  const years = Math.floor((week - reignStart) / WEEKS_PER_SEASON);
  const wealth = lands.map(({ mainResource }) => t.resources[mainResource].name);
  const overlord = overlordOf(realm, id);
  return (
    <div className="split">
      <div className="stack">
        <section className="sovereign">
          <span className="naos"><CharacterPortrait dynasty={campaign.dynasty} person={ruler} week={week} station="sovereign" culture={culture} /></span>
          <div>
            <h4><Rich text={sovereignTitle(kingdom, ruler)} plain /></h4>
            <p><GenderTag person={ruler} /></p>
            <p>{text.house(kingdom.house)}, {t.dynasty.years(ageAt(ruler, week))}</p>
            <p className="note"><Rich text={years > 0 ? text.rules(t.dynasty.years(years)) : text.justCrowned} /></p>
            {crisisUntil !== null && <p className="warning"><Icon name="alert" size={18} />{text.crisis}</p>}
          </div>
        </section>
        <AttributeList attributes={ruler.attributes} />
        <TraitList traits={ruler.traits} />
      </div>
      <div className="stack">
        <Facts
          items={[
            { label: text.government, value: <>{t.realm.governments[government].name}<small>{t.realm.governments[government].text}</small></> },
            { label: text.personality, value: <>{t.realm.behaviours[behaviour].name}<small>{t.realm.behaviours[behaviour].text}</small></> },
            { label: text.ambition, value: t.realm.ambitions[ambition] },
            { label: text.priority, value: t.realm.priorities[priority] },
            { label: text.heir, value: heir ? <><Rich text={heir.name} plain /><small>{t.dynasty.gender(heir.gender)}, {t.dynasty.years(ageAt(heir, week))}</small></> : text.noHeir },
            ...(campaign.ages.courts[id] ? [{ label: ageTexts.title, value: ageTexts.ages[campaign.ages.courts[id]!.id].name }] : []),
            { label: text.culture, value: t.cultures[culture].name },
            { label: text.population, value: formatNumber(sum(lands.map((land) => populationOfLand(campaign, land)))) },
            { label: text.profile, value: [...new Set(wealth)].join(", ") },
            { label: text.strength, value: <>{compareStrength(strengthOf(campaign, playerId), strengthOf(campaign, id))}<small><Rich text={t.realm.men(describeMen(campaign, id, menOf(realm, id)))} plain /></small></> },
            ...(isKnown ? [{ label: text.treasury, value: formatNumber(kingdom.stocks.gold) }] : []),
            { label: worldTexts.larder, value: <Larder id={id} /> },
            { label: text.allies, value: <KingdomLinks ids={alliesOf(realm, id)} /> },
            ...(overlord ? [{ label: t.realm.treaties.vassalage.name, value: text.vassalOf(kingdomName(realm, overlord)) }] : []),
            ...(vassalsOf(realm, id).length > 0 ? [{ label: text.vassals, value: <KingdomLinks ids={vassalsOf(realm, id)} /> }] : []),
            ...(enemiesOf(realm, id).length > 0 ? [{ label: t.realm.relations.atWar, value: <KingdomLinks ids={enemiesOf(realm, id)} /> }] : []),
          ]}
        />
        <p className="note"><Rich text={isKnown ? (knownUntil > week ? text.known(weeksText(knownUntil - week)) : null) : text.unknown} /></p>
        <RoyalFamily kingdom={kingdom} />
        <FamilyTies id={id} />
        <h4>{text.lands}</h4>
        <ul className="link-list">
          {lands.map((land) => (
            <li key={land.id}>
              <button type="button" onClick={() => openProvince(land.id)}><strong>{land.name}{land.id === kingdom.capitalId && <small>{text.capital}</small>}</strong><LandTag landId={land.id} /></button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Où en sont les greniers d'une cour : c'est de là que viennent ses achats, ses routes et ses colères. */
function Larder({ id }: { id: KingdomId }) {
  const { campaign } = useRealm();
  const { weeks, isShort, isHungry } = larderOf(campaign, id);
  return isHungry ? <span className="warning">{worldTexts.hungry}</span> : <>{weeks === null ? worldTexts.fed : (isShort ? worldTexts.short : worldTexts.steady)(weeksText(weeks))}</>;
}

/** Les proches du trône : ceux qui héritent, et ceux que l'on épouse. */
function RoyalFamily({ kingdom }: { kingdom: Kingdom }) {
  const { campaign, week } = useRealm();
  const royals = campaign.lineage.courts[kingdom.id]?.royals ?? [];
  return (
    <section>
      <h4>{worldTexts.family}</h4>
      <p className="note"><Rich text={worldTexts.familyHelp} /></p>
      {royals.length === 0 ? <p><Rich text={worldTexts.noFamily} /></p> : (
        <ul className="plain-list">
          {royals.map((person) => (
            <li key={person.id}><strong><Rich text={person.name} plain /></strong>{t.colon}{t.dynasty.years(ageAt(person, week))}{person.life?.blood && `, ${lineageTexts.profile.degrees[person.life.blood.degree]}`}{ageAt(person, week) >= 18 && `, ${(person.spouse ? worldTexts.wed : worldTexts.single).toLowerCase()}`}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ce qui lie la famille du joueur à cette cour : mariages, droits du sang et couronnes unies. */
function FamilyTies({ id }: { id: KingdomId }) {
  const { campaign, realm } = useRealm();
  const { openDynasty, openPerson } = useGameUi();
  const { unions: words, profile, unionKinds } = lineageTexts;
  const { characters } = campaign.dynasty;
  const claims = claimantsTo(campaign, id);
  const union = unionWith(campaign, id);
  const marriages = campaign.lineage.marriages.filter(({ kingdomId }) => kingdomId === id);
  if (claims.length === 0 && !union && marriages.length === 0) return null;
  return (
    <section>
      <h4>{words.title}</h4>
      {union && <p><strong>{unionKinds[union.kind].name}.</strong> {unionKinds[union.kind].text} {words.acceptance} {Math.round(union.acceptance)}{t.percent}.</p>}
      <ul className="plain-list">
        {marriages.map(({ id: marriage, personId, partnerId, week }) => characters[personId] && characters[partnerId] && <li key={marriage}>{words.marriage(characters[personId]!.name, characters[partnerId]!.name, kingdomName(realm, id))}, {describeSeason(week)}</li>)}
        {claims.map(({ person, claim }) => <li key={person.id}><button type="button" className="text-button" onClick={() => openPerson(person.id)}><Rich text={person.name} plain /></button>{t.colon}{profile.degrees[claim.degree]}</li>)}
      </ul>
      {claims.length > 0 && <p className="note"><Rich text={profile.why} /></p>}
      <button type="button" className="text-button" onClick={() => openDynasty("unions")}>{words.conditions}</button>
    </section>
  );
}

function Relations({ kingdom: { id } }: { kingdom: Kingdom }) {
  const { campaign, realm, playerId } = useRealm();
  const news = realm.news.filter(({ kingdoms }) => kingdoms.includes(id)).slice(-8).toReversed();
  return (
    <div className="split">
      <div className="stack">
        <StandingCard id={id} />
        <section>
          <Balance label={t.realm.diplomacy.relation} value={scoreBetween(campaign, playerId, id)} />
          <p className="note"><Rich text={text.relationHelp} /></p>
        </section>
        <CourtMood id={id} />
        <section>
          <h4>{text.reasons}</h4>
          <Reasons items={relationFactors(campaign, playerId, id).map((factor) => ({ id: factor.id, label: t.realm.relationCauses[factor.id], points: factor.points }))} />
        </section>
      </div>
      <div className="stack">
        <section>
          <h4>{t.realm.diplomacy.treatyHistory}</h4>
          <TreatyList treaties={activeTreaties(realm, playerId).filter((treaty) => involves(treaty, id))} />
        </section>
        <CourtDecisions id={id} />
        <section>
          <h4>{text.history}</h4>
          {news.length === 0 ? <p className="note"><Rich text={text.nothing} /></p> : <ul className="moments">{news.map((item) => <li key={item.id}><small><Rich text={describeSeason(item.week)} plain /></small><strong><Rich text={describeNews(campaign, item)} plain /></strong></li>)}</ul>}
        </section>
      </div>
    </div>
  );
}

/** Où en sont les deux couronnes, et ce que chacune y a mis. */
function StandingCard({ id }: { id: string }) {
  const { campaign, realm, playerId } = useRealm();
  const { openDiplomacy } = useGameUi();
  const standing = standingOf(campaign, playerId, id);
  const words = statecraftTexts.standings[standing.id];
  const shared = blocsOf(campaign, id);
  return (
    <section>
      <h4>{statecraftTexts.standing}{t.colon}{words.name}</h4>
      <p>{words.text} <strong>{statecraftTexts.reasons[standing.reason]}</strong></p>
      {shared.length > 0 && <ul className="link-list">{shared.map((bloc) => <li key={bloc.id}><button type="button" onClick={() => openDiplomacy("blocs")}><strong>{bloc.name}<small>{statecraftTexts.blocs.kinds[bloc.kind].name}</small></strong>{bloc.against && <span><Rich text={statecraftTexts.blocs.against(kingdomName(realm, bloc.against))} plain /></span>}</button></li>)}</ul>}
    </section>
  );
}

const SummatRelations = ({ kingdom: { id } }: { kingdom: Kingdom }) => <><p className="note"><Rich text={statecraftTexts.accord.intro} /></p><SummatTerms id={id} /></>;

const TONES = ["basic", "advanced", "hostile"] as const;

function Dealings({ kingdom }: { kingdom: Kingdom }) {
  const { realm, playerId } = useRealm();
  const { prepareWar } = useGameUi();
  const { id } = kingdom;
  const isWar = areAtWar(realm, playerId, id);
  const offers = realm.offers.filter(({ from }) => from === id);
  return (
    <>
      {isWar && <p className="warning"><Icon name="war" size={20} />{t.realm.diplomaticRefusals.atWar}</p>}
      {offers.length > 0 && <p className="note"><Rich text={t.realm.advice.offers.title} /></p>}
      {TONES.map((tone) => (
        <section key={tone}>
          <h4>{text[tone]}</h4>
          <ul className="dealings">
            {ACTION_IDS.filter((action) => DIPLOMATIC_ACTIONS[action].tone === tone && isRelevant(action)).map((action) => <li key={action}><Dealing id={id} action={action} /></li>)}
            {tone === "hostile" && !isWar && (
              <li className="dealing">
                <h5>{text.war}</h5>
                <p><Rich text={text.warText} /></p>
                <Order label={text.war} tone="danger" refusal={null} onOrder={() => prepareWar(id)} />
              </li>
            )}
          </ul>
        </section>
      ))}
    </>
  );

  /** Une démarche sans objet encombrerait l'écran sans rien apprendre. */
  function isRelevant(action: DiplomaticActionId): boolean {
    if (action === "breakTreaty") return breakable(realm, playerId, id).length > 0;
    if (action === "integrateVassal") return vassalsOf(realm, playerId).includes(id);
    return true;
  }
}

/** Démarche à faire d'abord quand une autre est refusée. */
const FIRST_STEP: Partial<Record<DiplomaticRefusal["reason"], DiplomaticActionId>> = { noContact: "establishRelations", noEmbassy: "sendAmbassador", unwelcome: "gift", relation: "gift" };
const dealingId = (action: DiplomaticActionId) => `dealing-${action}`;

/** Le chemin qui lève un refus : une autre démarche de cette page, ou l'écran où la chose manque. */
function useWayOut(): (refusal: DiplomaticRefusal | null) => { label: string; go: () => void } | null {
  const { navigate, openDynasty, openEconomy } = useGameUi();
  const { ways } = statecraftTexts;
  return (refusal) => {
    if (!refusal) return null;
    const first = FIRST_STEP[refusal.reason];
    if (first) return { label: ways.first(t.realm.actions[first].name), go: () => { const target = document.getElementById(dealingId(first)); target?.scrollIntoView({ block: "center", behavior: "smooth" }); target?.querySelector<HTMLElement>(".order button")?.focus({ preventScroll: true }); } };
    switch (refusal.reason) {
      case "atWar": return { label: ways.war, go: () => navigate("war") };
      case "noTechs": return { label: ways.technology, go: () => navigate("technology") };
      case "noHeir": return { label: ways.family, go: () => openDynasty("family") };
      case "resources": return { label: ways.resources, go: () => openEconomy("overview") };
      default: return null;
    }
  };
}

function Dealing({ id, action }: { id: string; action: DiplomaticActionId }) {
  const { campaign, realm, playerId, order } = useRealm();
  const needsLand = action === "demandLand" || action === "ultimatum";
  const lands = needsLand ? landsOf(realm, id) : [];
  const treaties = action === "breakTreaty" ? breakable(realm, playerId, id) : [];
  const [chosenLand, setLand] = useState<ProvinceId | null>(null);
  const [chosenTreaty, setTreaty] = useState<string | null>(null);
  const landId = lands.some((land) => land.id === chosenLand) ? chosenLand : (lands.find(({ claims }) => claims.includes(playerId)) ?? lands[0])?.id ?? null;
  const treaty = treaties.find((candidate) => candidate.id === chosenTreaty) ?? treaties[0];
  const refusal = checkAction(campaign, playerId, id, action, landId);
  const wayOut = useWayOut();
  const verdict = verdictFor(campaign, playerId, id, action, landId);
  const { name, text: about, effect } = t.realm.actions[action];
  return (
    <article className="dealing" id={dealingId(action)}>
      <h5><Rich text={name} plain /></h5>
      <p><Rich text={about} /></p>
      <p className="effect"><Rich text={effect} /></p>
      {lands.length > 1 && <Pick label={text.choose} value={landId!} options={lands.map((land) => [land.id, landName(realm, land.id)])} onPick={setLand} />}
      {treaties.length > 1 && <Pick label={text.chooseTreaty} value={treaty!.id} options={treaties.map((candidate) => [candidate.id, describeTreaty(realm, candidate, playerId).name])} onPick={setTreaty} />}
      {treaty && <p className="risk"><Rich text={t.realm.treaties[treaty.kind].breaking} /></p>}
      {verdict && refusal?.reason !== "already" && (
        <Why label={text.chance(chanceFrom(verdict))} items={verdict.factors.map((factor) => ({ id: factor.id, label: t.realm.verdicts[factor.id], points: factor.points }))} />
      )}
      <Price cost={DIPLOMATIC_ACTIONS[action].cost} />
      <Order label={text.send} fullLabel={`${text.send}${t.colon}${name}`} refusal={refusal && describeDiplomaticRefusal(refusal)} help={wayOut(refusal)} onOrder={() => order({ kind: "negotiate", to: id, action, landId, treatyId: treaty?.id ?? null })} />
    </article>
  );
}
