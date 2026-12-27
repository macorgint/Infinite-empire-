import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { record, withDynasty } from "@/core/dynasty/edit";
import { canHaveChild } from "@/core/dynasty/marriage";
import { childrenOf, isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { changeStanding } from "@/core/dynasty/standing";
import { ageAt } from "@/core/dynasty/time";
import { missingFor, spend } from "@/core/economy/inventory";
import { dutyOf } from "@/core/empire/duties";
import { bondBetween, rememberBond } from "@/core/families/bonds";
import { changeStance, greatHouses } from "@/core/families/houses";
import { openWars } from "@/core/realm/query";
import type { Campaign, Character, CharacterId, InheritanceId, MarriageWill, MeasureId, ResourceAmounts, TraditionId, TraitId } from "@/core/types";
import { changeRepute } from "./life";
import { withLineage } from "./state";

/*
 * Le foyer de la dynastie. Aucune mesure ne garantit une naissance : elles changent les chances, et chacune coûte
 * quelque chose d'autre que de la monnaie.
 */

export const MEASURES: Readonly<Record<MeasureId, { cost: ResourceAmounts; weeks: number | null; birth: number }>> = {
  residence: { cost: { gold: 600, stone: 420 }, weeks: null, birth: 10 },
  allowance: { cost: { gold: 220 }, weeks: 27, birth: 8 },
  timeTogether: { cost: { influence: 14 }, weeks: 12, birth: 25 },
  ceremony: { cost: { gold: 120, influence: 10 }, weeks: 18, birth: 10 },
  healers: { cost: { gold: 180, crystals: 1 }, weeks: 27, birth: 8 },
};
export const MEASURE_IDS = Object.keys(MEASURES) as MeasureId[];

export const TRADITIONS: Readonly<Record<TraditionId, { cost: ResourceAmounts; birth: number }>> = {
  openHearth: { cost: { influence: 25 }, birth: 20 }, chosenFew: { cost: { influence: 25 }, birth: -35 }, ancestorRites: { cost: { influence: 20, gold: 200 }, birth: 4 }, freeHearts: { cost: { influence: 25 }, birth: 8 },
};
export const TRADITION_IDS = Object.keys(TRADITIONS) as TraditionId[];
export const INHERITANCES: Readonly<Record<InheritanceId, { cost: ResourceAmounts; birth: number }>> = {
  undivided: { cost: { influence: 20 }, birth: -5 }, shares: { cost: { influence: 20, gold: 250 }, birth: 5 }, appanages: { cost: { influence: 30 }, birth: 8 },
};
export const INHERITANCE_IDS = Object.keys(INHERITANCES) as InheritanceId[];
/** Une coutume ne change pas à chaque saison. */
export const CUSTOM_REST = 6 * WEEKS_PER_SEASON;

export const hasMeasure = ({ lineage, day }: Pick<Campaign, "lineage" | "day">, id: MeasureId): boolean => {
  const until = lineage.household.measures[id];
  return until !== undefined && (until === null || until > weekOf(day));
};

export type HouseholdRefusal = { reason: "running" | "noCouple" | "sameCustom" } | { reason: "customRest"; weeks: number } | { reason: "resources"; missing: ResourceAmounts };
type Done = { ok: true; campaign: Campaign } | { ok: false; refusal: HouseholdRefusal };

const partnerOf = ({ dynasty }: Pick<Campaign, "dynasty">, person: Character): Character | null => { const partner = person.spouse ? dynasty.characters[person.spouse] : undefined; return partner && isAlive(partner) ? partner : null; };

export function checkMeasure(campaign: Campaign, id: MeasureId): HouseholdRefusal | null {
  if (hasMeasure(campaign, id)) return { reason: "running" };
  if (id === "timeTogether" && !partnerOf(campaign, rulerOf(campaign.dynasty))) return { reason: "noCouple" };
  const missing = missingFor(campaign.stocks, MEASURES[id].cost);
  return missing && { reason: "resources", missing };
}
export function takeMeasure(campaign: Campaign, id: MeasureId): Done {
  const refusal = checkMeasure(campaign, id);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  const { cost, weeks } = MEASURES[id];
  const ruler = rulerOf(campaign.dynasty);
  let next = spend(campaign, cost, "fortune");
  next = withLineage(next, { household: { ...next.lineage.household, measures: { ...next.lineage.household.measures, [id]: weeks === null ? null : week + weeks } } });
  // Chaque mesure a son prix hors du trésor : du temps pris au règne, un train de vie que le peuple voit.
  if (id === "timeTogether") next = withDynasty(rememberBond(next, ruler.id, ruler.spouse!, "romance", 12), changeStanding(rememberBond(next, ruler.id, ruler.spouse!, "romance", 12).dynasty, { prestige: -2 }));
  if (id === "residence") next = withDynasty(next, record(changeStanding(next.dynasty, { prestige: 6, reputation: -2 }), week, "lineage", 2, [ruler.id], "residence"));
  if (id === "allowance") next = withDynasty(next, changeStanding(next.dynasty, { reputation: -2 }));
  if (id === "ceremony") for (const house of greatHouses(next.families)) if (house.kind === "religious" || house.kind === "noble") next = { ...next, families: changeStance(next.families, house.id, 3) };
  return { ok: true, campaign: next };
}

const restOf = (week: number, since: number | undefined) => (since === undefined || since === 0 ? 0 : Math.max(0, since + CUSTOM_REST - week));

export function checkTradition({ lineage, stocks, day }: Campaign, id: TraditionId): HouseholdRefusal | null {
  if (lineage.household.tradition?.id === id) return { reason: "sameCustom" };
  const weeks = restOf(weekOf(day), lineage.household.tradition?.week);
  if (weeks > 0) return { reason: "customRest", weeks };
  const missing = missingFor(stocks, TRADITIONS[id].cost);
  return missing && { reason: "resources", missing };
}
export function adoptTradition(campaign: Campaign, id: TraditionId): Done {
  const refusal = checkTradition(campaign, id);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  let next = spend(campaign, TRADITIONS[id].cost, "fortune");
  next = withLineage(next, { household: { ...next.lineage.household, tradition: { id, week } } });
  let { families } = next;
  for (const { id: house, kind } of greatHouses(families)) families = changeStance(families, house, id === "ancestorRites" ? (kind === "religious" || kind === "noble" ? 8 : 0) : id === "freeHearts" ? (kind === "noble" || kind === "religious" ? -8 : 2) : id === "chosenFew" ? (kind === "scholarly" ? 5 : 0) : 2);
  return { ok: true, campaign: withDynasty({ ...next, families }, record(changeStanding(next.dynasty, id === "ancestorRites" ? { legitimacy: 4 } : { prestige: 1 }), week, "lineage", 2, [rulerOf(next.dynasty).id], `tradition|${id}`)) };
}

export function checkInheritance({ lineage, stocks, day }: Campaign, id: InheritanceId): HouseholdRefusal | null {
  if (lineage.household.inheritance.id === id) return { reason: "sameCustom" };
  const weeks = restOf(weekOf(day), lineage.household.inheritance.week);
  if (weeks > 0) return { reason: "customRest", weeks };
  const missing = missingFor(stocks, INHERITANCES[id].cost);
  return missing && { reason: "resources", missing };
}
export function setInheritance(campaign: Campaign, id: InheritanceId): Done {
  const refusal = checkInheritance(campaign, id);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  let next = spend(campaign, INHERITANCES[id].cost, "fortune");
  next = withLineage(next, { household: { ...next.lineage.household, inheritance: { id, week } } });
  let { dynasty } = next;
  const heir = childrenOf(dynasty, rulerOf(dynasty).id).filter(isAlive);
  // L'aîné gagne à l'indivision, les cadets au partage.
  heir.forEach((child, rank) => (dynasty = { ...dynasty, characters: { ...dynasty.characters, [child.id]: { ...child, opinion: Math.max(-100, Math.min(100, child.opinion + (id === "undivided" ? (rank === 0 ? 8 : -6) : rank === 0 ? -8 : 8))) } } }));
  return { ok: true, campaign: withDynasty(next, record(changeStanding(dynasty, { legitimacy: id === "undivided" ? 2 : -2 }), week, "lineage", 2, [rulerOf(dynasty).id], `inheritance|${id}`)) };
}

export const willOf = ({ lineage }: Pick<Campaign, "lineage">, id: CharacterId): MarriageWill => lineage.wills[id] ?? "court";
/** Dit ce que le trône veut pour le mariage d'un proche. Une vie qu'on retarde ou qu'on libère s'en souvient. */
export function setWill(campaign: Campaign, id: CharacterId, will: MarriageWill): Campaign {
  const person = campaign.dynasty.characters[id];
  if (!person || willOf(campaign, id) === will) return campaign;
  const points = will === "free" ? 14 : will === "delayed" ? -10 : will === "encouraged" ? 2 : 0;
  const others = Object.fromEntries(Object.entries(campaign.lineage.wills).filter(([one]) => one !== id));
  const next = withLineage(campaign, { wills: will === "court" ? others : { ...others, [id]: will } });
  return withDynasty(next, { ...next.dynasty, characters: { ...next.dynasty.characters, [id]: { ...person, opinion: Math.max(-100, Math.min(100, person.opinion + points)) } } });
}

/* ---------- Naissances ---------- */

export type BirthFactorId = "motherAge" | "fatherAge" | "bond" | "health" | "temper" | MeasureId | "tradition" | "inheritance" | "calm" | "war" | "absence" | "siblings" | "delay";
export interface BirthFactor { id: BirthFactorId; points: number }

const has = (person: Character, trait: TraitId) => person.traits.includes(trait);

/** Tout ce qui rend une naissance plus ou moins probable dans ce couple, en pour cent. */
export function birthFactors(campaign: Campaign, person: Character): readonly BirthFactor[] {
  const partner = partnerOf(campaign, person);
  if (!partner) return [];
  const { dynasty, economy, realm, lineage, day } = campaign;
  const week = weekOf(day);
  const mother = person.gender === "female" ? person : partner;
  const father = mother === person ? partner : person;
  const [age, fatherAge] = [ageAt(mother, week), ageAt(father, week)];
  const { rulerId } = reignOf(dynasty);
  const isReigning = person.id === rulerId || partner.id === rulerId;
  const feeling = isReigning ? (person.id === rulerId ? partner : person).opinion : bondBetween(campaign, person.id, partner.id).value;
  const count = childrenOf(dynasty, person.id).filter(isAlive).length;
  const { tradition, inheritance } = lineage.household;
  const away = [person, partner].some(({ id }) => { const duty = dutyOf(campaign, id); return duty === "commander" || duty === "expedition" || duty === "detained"; });
  return ([
    { id: "motherAge", points: age <= 30 ? 10 : age <= 35 ? 0 : age <= 39 ? -30 : -55 }, { id: "fatherAge", points: fatherAge > 50 ? -25 : 0 },
    { id: "bond", points: Math.max(-35, Math.min(30, Math.round(feeling * 0.6) - 6)) }, { id: "health", points: Math.min(mother.health, father.health) < 55 ? -25 : 0 },
    { id: "temper", points: [person, partner].reduce((sum, one) => sum + (has(one, "romantic") ? 8 : 0) + (has(one, "compassionate") ? 4 : 0) - (has(one, "reserved") ? 6 : 0), 0) },
    // La table du trône, son temps et ses guérisseurs servent toute la famille ; le temps passé ensemble, le seul couple régnant.
    ...(["residence", "allowance", "ceremony", "healers"] as const).map((id) => ({ id, points: hasMeasure(campaign, id) ? MEASURES[id].birth : 0 })), { id: "timeTogether", points: isReigning && hasMeasure(campaign, "timeTogether") ? MEASURES.timeTogether.birth : 0 },
    { id: "tradition", points: tradition ? TRADITIONS[tradition.id].birth : 0 }, { id: "inheritance", points: INHERITANCES[inheritance.id].birth },
    { id: "calm", points: economy.satisfaction < 35 ? -15 : economy.satisfaction >= 70 ? 6 : 0 }, { id: "war", points: openWars(realm, realm.playerId).length > 0 ? -10 : 0 },
    { id: "absence", points: away ? -40 : 0 }, { id: "siblings", points: count >= 2 ? -10 * (count - 1) : 0 },
  ] as BirthFactor[]).filter(({ points }) => points !== 0);
}
/** Coefficient des chances de naissance, borné : ni impossible, ni certain. */
export const birthShare = (campaign: Campaign, person: Character): number => Math.max(0.15, Math.min(2.2, 1 + birthFactors(campaign, person).reduce((sum, { points }) => sum + points, 0) / 100));

/** Chances d'une naissance dans la saison, pour l'écran : la même règle que celle qui tire au sort. */
export function birthOdds(campaign: Campaign, person: Character, weekly: number): number {
  if (!canHaveChild(campaign.dynasty, person, weekOf(campaign.day))) return 0;
  return Math.round((1 - (1 - Math.min(0.5, weekly * birthShare(campaign, person))) ** WEEKS_PER_SEASON) * 100);
}

/** Effets qui durent : les fratries, l'éducation et le prestige suivent les coutumes choisies. */
export function keepCustoms(campaign: Campaign, week: number): Campaign {
  const { tradition, inheritance } = campaign.lineage.household;
  let next = campaign;
  if (tradition?.id === "ancestorRites") next = withDynasty(next, changeStanding(next.dynasty, { legitimacy: 0.5 }));
  const children = childrenOf(next.dynasty, rulerOf(next.dynasty).id).filter((child) => isAlive(child) && ageAt(child, week) >= 10);
  if (children.length >= 2 && week % (4 * WEEKS_PER_SEASON) === 0) {
    const [first, second] = children as [Character, Character];
    next = rememberBond(next, first.id, second.id, inheritance.id === "undivided" ? "passedOver" : "childhood", inheritance.id === "undivided" ? -7 : 5);
  }
  if (inheritance.id === "appanages") for (const child of children) if (ageAt(child, week) >= 16 && child.life?.title) next = changeRepute(next, child.id, 0, 0.5);
  const measures = Object.fromEntries(Object.entries(next.lineage.household.measures).filter(([, until]) => until === null || until! > week));
  return Object.keys(measures).length === Object.keys(next.lineage.household.measures).length ? next : withLineage(next, { household: { ...next.lineage.household, measures } });
}
