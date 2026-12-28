import { tellLineageNews } from "./describeLineage";
import {
  kingdomOf, landOf, otherParty, reportsOn, rulerOfKingdom, unitDefinition, unitsOf, type Advice, type DiplomaticRefusal, type RealmChoice, type RecruitRefusal, type SiegeOutcome,
} from "@/core/realm";
import type {
  Army, Campaign, Character, CouncilActId, FactionId, GoodId, Kingdom, KingdomId, LandWorkId, NewsItem, Offer, PeaceTerm, ProvinceId, Realm, RealmEvent, SummitTopic, Treaty, TreatyKind, Troops, UnitId,
} from "@/core/types";
import { techForUnit } from "@/core/research";
import { CAPITAL_NAME } from "@/core/world";
import { describeAmounts, list } from "./capitalTexts";
import { fill, nameById } from "./describeDynasty";
import { councilNews } from "./describeGrand";
import { goodName } from "./goodNames";
import { grandTexts } from "./grandTexts";
import { formatNumber, formatSigned, t } from "./index";
import { technologyTexts } from "./technologyTexts";
import { inText } from "./inText";

/* ---------- Noms ---------- */

export function kingdomName(realm: Realm, id: KingdomId): string {
  const { government, name, kind } = kingdomOf(realm, id);
  return kind === "empire" ? t.realm.empire(name) : t.realm.governments[government].realm(name);
}
export const kingdomNames = (realm: Realm, ids: readonly KingdomId[]): string => (ids.length > 0 ? list.format(ids.map((id) => kingdomName(realm, id))) : t.realm.none);
/** Nom d'un royaume, ou de la terre libre. */
export const holderName = (realm: Realm, id: KingdomId | null): string => (id ? kingdomName(realm, id) : t.realm.freeLand);
export const landName = (realm: Realm, id: ProvinceId): string => landOf(realm, id).name;

export const sovereignTitle = ({ government }: Pick<Kingdom, "government">, { gender, name }: Character): string => `${t.realm.governments[government][gender]} ${name}`;
export const sovereignName = (campaign: Campaign, id: KingdomId): string => sovereignTitle(kingdomOf(campaign.realm, id), rulerOfKingdom(campaign, id));

const ordinalOf = (ordinal: number) => t.realm.ordinals[ordinal - 1] ?? t.realm.farOrdinal(ordinal);
export const armyOrdinal = (ordinal: number): string => t.realm.army(ordinalOf(ordinal));
export const armyName = (realm: Realm, { kingdomId, ordinal, name }: Pick<Army, "kingdomId" | "ordinal"> & Partial<Pick<Army, "name">>): string =>
  name ? name : kingdomId === realm.playerId ? armyOrdinal(ordinal) : t.realm.foreignArmy(armyOrdinal(ordinal), kingdomOf(realm, kingdomId).name);

export const weeksText = (weeks: number): string => t.economy.weeks(Math.max(1, weeks));

export const describeTroops = (troops: Troops): string => list.format(unitsOf(troops).map(([id, men]) => `${formatNumber(men)} ${t.realm.units[id].name}`));

/** Un nombre d'hommes : exact pour qui est bien informé, arrondi sinon. */
export function describeMen(campaign: Campaign, kingdomId: KingdomId, men: number): string {
  if (reportsOn(campaign, kingdomId)) return formatNumber(men);
  const step = men >= 2000 ? 500 : 200;
  return men === 0 ? t.realm.none : t.realm.about(formatNumber(Math.max(step, Math.round(men / step) * step)));
}

/* ---------- Refus ---------- */

export function describeDiplomaticRefusal(refusal: DiplomaticRefusal): string {
  if (refusal.reason === "resources") return t.realm.missing(describeAmounts(refusal.missing));
  if (refusal.reason === "cooldown") return t.realm.wait(weeksText(refusal.weeks));
  return t.realm.diplomaticRefusals[refusal.reason];
}

export function describeRecruitRefusal(refusal: RecruitRefusal): string {
  switch (refusal.reason) {
    case "requirement":
      return t.realm.needs(t.requirements.building(t.buildings[refusal.type].name, refusal.level));
    case "resources":
      return t.realm.missing(describeAmounts(refusal.missing));
    case "technology":
      return t.realm.needs(t.living.technology.technologies[refusal.id].name);
    case "manpower":
      return t.realm.military.refusals.manpower(formatNumber(refusal.available));
    default:
      return t.realm.military.refusals[refusal.reason];
  }
}

/* ---------- Traités, offres et paix ---------- */

export function describeTreaty(realm: Realm, treaty: Treaty, viewer: KingdomId): { name: string; other: string; text: string } {
  const other = otherParty(treaty, viewer);
  const { name, text } = t.realm.treaties[treaty.kind];
  const role = treaty.kind === "vassalage" ? (treaty.parties[0] === viewer ? t.realm.yourVassal : t.realm.yourOverlord) : treaty.kind === "reparations" ? (treaty.parties[0] === viewer ? t.realm.youPay : t.realm.theyPay) : null;
  return { name: role ? `${name} (${role})` : name, other: kingdomName(realm, other), text };
}

export function describeTerm(realm: Realm, term: PeaceTerm): string {
  const { term: say, white } = t.realm.war;
  switch (term.kind) {
    case "white":
      return white;
    case "land":
      return say.land(landName(realm, term.landId));
    case "reparations":
      return say.reparations(formatNumber(term.weekly), t.economy.weeks(term.weeks));
    case "vassalage":
      return say.vassalage(kingdomName(realm, term.vassalId), kingdomName(realm, term.overlordId));
    case "independence":
      return say.independence(kingdomName(realm, term.vassalId));
    case "breakAlliance":
      return say.breakAlliance(kingdomName(realm, term.fromId), kingdomName(realm, term.withId));
  }
}

/** Clause avec son bénéficiaire, pour une paix que l'on n'a pas écrite soi-même. */
export function describeTermFor(realm: Realm, term: PeaceTerm, viewer: KingdomId): string {
  const text = describeTerm(realm, term);
  const gains = term.kind === "land" ? term.to === viewer : term.kind === "reparations" ? term.from !== viewer : null;
  return gains === null ? text : `${gains ? t.realm.war.demand : t.realm.war.concede}${t.colon}${text}`;
}

export function describeOffer({ realm }: Campaign, { from, content }: Offer): { title: string; lines: readonly string[] } {
  const name = kingdomName(realm, from);
  const text = t.realm.diplomacy;
  switch (content.kind) {
    case "treaty": {
      const { name: treaty, text: about } = t.realm.treaties[content.treaty];
      return { title: text.offerTreaty(name, treaty), lines: [about] };
    }
    case "peace":
      return { title: text.offerPeace(name), lines: content.terms.length > 0 ? content.terms.map((term) => describeTermFor(realm, term, realm.playerId)) : [t.realm.war.whiteText] };
    case "demand":
      return { title: text.offerDemand(name, landName(realm, content.landId)), lines: [content.ultimatum ? text.ultimatum : text.demandNote] };
    case "callToArms": {
      const war = realm.wars.find(({ id }) => id === content.warId)!;
      const foe = war.attackers.includes(from) ? war.defenderId : war.attackerId;
      return { title: text.offerCall(name), lines: [t.realm.kingdom.wars(kingdomName(realm, foe)), text.callNote] };
    }
  }
}

/* ---------- Nouvelles et conseils ---------- */

const factionName = (id: string) => t.realm.factions[id as FactionId].name;

export function describeNews({ realm }: Campaign, { kind, kingdoms, landId, detail }: NewsItem): string {
  const nameOf = (id: KingdomId | undefined) => (id ? kingdomName(realm, id) : "");
  const [first, second] = kingdoms;
  const values: Record<string, string> = {
    k: nameOf(first), o: nameOf(second), other: nameOf(kingdoms.find((id) => id !== realm.playerId)), l: landId ? landName(realm, landId) : "", d: detail ?? "",
  };
  if (kind === "treatySigned" || kind === "treatyAbroad" || kind === "treatyEnded") values.treaty = t.realm.treaties[detail as TreatyKind].name;
  if (kind === "newAge" || kind === "ageReaction" || kind === "throneContested" || kind === "crownsUnited" || kind === "unionEnded") values.told = tellLineageNews(kind, detail!, values);
  if (kind.startsWith("faction")) values.f = factionName(detail!);
  if (kind === "troopsReady") {
    const [unit, men] = detail!.split("|") as [UnitId, string];
    Object.assign(values, { unit: t.realm.units[unit].name, men: formatNumber(Number(men)) });
  }
  if (kind === "armyArrived" || kind === "armyStarving") values.army = armyOrdinal(Number(detail));
  if (kind === "workDone") values.work = t.realm.works[detail as LandWorkId].name;
  if (kind === "councilCase" || kind === "councilVerdict") Object.assign(values, councilNews(detail!));
  if (kind === "embassyOpened") values.post = t.realm.posts[detail === "embassy" ? "embassy" : "ambassador"];
  if (kind === "laneOpened") values.good = inText(goodName(detail as GoodId));
  if (kind === "royalUnionAbroad") [values.one, values.two] = detail!.split("|") as [string, string];
  if (kind === "summit") values.topic = grandTexts.council.topics[detail as SummitTopic].name;
  if (kind === "siegeEnded") values.ending = grandTexts.army.endings[detail as SiegeOutcome];
  if (kind === "reform") values.act = t.realm.acts[detail as CouncilActId].name;
  return fill(t.realm.news[kind], values);
}

export function describeAdvice({ realm }: Campaign, { id, kingdomId, landId, factionId, armyId }: Advice): { title: string; text: string } {
  const values = {
    k: kingdomId ? kingdomName(realm, kingdomId) : "", l: landId ? landName(realm, landId) : "", f: factionId ? factionName(factionId) : "",
    army: armyId && realm.armies[armyId] ? armyOrdinal(realm.armies[armyId].ordinal) : "",
  };
  const { title, text } = t.realm.advice[id];
  return { title: fill(title, values), text: fill(text, values) };
}

/* ---------- Événements ---------- */

export function describeRealmEvent({ realm, dynasty }: Campaign, { id, kingdomId, landId, characterId }: RealmEvent) {
  const values = {
    k: kingdomId ? kingdomName(realm, kingdomId) : "", l: landId ? landName(realm, landId) : "", p: characterId && dynasty.characters[characterId] ? nameById(dynasty, characterId) : "",
    capital: CAPITAL_NAME,
  };
  const { title, text, choices } = t.realm.events[id];
  return { title: fill(title, values), text: fill(text, values), labelOf: (choice: string) => fill(choices[choice]!, values), values };
}

type Effects = Pick<RealmChoice, "cost" | "gain" | "relation" | "factions" | "stability" | "integration" | "garrison" | "opinion" | "legitimacy" | "prestige" | "reputation" | "morale" | "manpower" | "residents" | "act">;

export const describeFactionChanges = (factions: Effects["factions"]): readonly string[] =>
  (Object.entries(factions ?? {}) as [FactionId, number][]).map(([id, change]) => t.realm.government.effects.faction(formatSigned(change), factionName(id).toLowerCase()));

/** Conséquences d'une réponse, une par ligne, écrites à partir des règles. */
export function describeRealmChoice(choice: Effects, { k, p }: { k: string; p: string }): readonly string[] {
  const { effects, actsEffects, costs, gains, nothing } = t.realm.government;
  const { cost, gain, relation, factions, stability, integration, garrison, opinion, legitimacy, prestige, reputation, morale, manpower, residents, act } = choice;
  const line = (value: number | undefined, say: (text: string) => string) => (value ? [say(formatSigned(value))] : []);
  const lines = [
    ...(cost ? [costs(describeAmounts(cost))] : []),
    ...(gain ? [gains(describeAmounts(gain))] : []),
    ...(act ? [actsEffects[act]] : []),
    ...line(relation, (value) => effects.relation(value, k)),
    ...describeFactionChanges(factions),
    ...line(stability, effects.stability), ...line(integration, effects.integration), ...line(garrison, effects.garrison),
    ...line(opinion, (value) => effects.opinion(value, p)),
    ...line(legitimacy, effects.legitimacy), ...line(prestige, effects.prestige), ...line(reputation, effects.reputation),
    ...line(morale, effects.morale), ...line(manpower, effects.manpower), ...line(residents, effects.residents),
  ];
  return lines.length > 0 ? lines : [nothing];
}

/* ---------- Divers ---------- */

/** Comparaison des forces, en mots : un rapport exact ferait croire à une certitude. */
export function compareStrength(own: number, theirs: number): string {
  const { compared } = t.realm.kingdom;
  const ratio = theirs / Math.max(1, own);
  return ratio >= 2 ? compared.much : ratio >= 1.25 ? compared.more : ratio >= 0.8 ? compared.same : ratio >= 0.5 ? compared.less : compared.far;
}

export const unitRequirements = (id: UnitId): string => {
  const { requires } = unitDefinition(id);
  const tech = techForUnit(id);
  const needs = [...requires.map(({ type, level }) => t.requirements.building(t.buildings[type].name, level)), ...(tech ? [technologyTexts.technologies[tech].name] : [])];
  return needs.length > 0 ? list.format(needs) : t.realm.none;
};

