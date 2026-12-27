import { weekOf } from "@/core/calendar";
import { cityById, memsesId, ownWorks } from "@/core/cities/state";
import { record } from "@/core/dynasty/edit";
import { rulerOf } from "@/core/dynasty/query";
import { addDeeds, changeStanding } from "@/core/dynasty/standing";
import { missingFor, spend } from "@/core/economy/inventory";
import { refreshBoons } from "@/core/empire/boons";
import { changeStance, greatHouses } from "@/core/families/houses";
import { report, withRealm } from "@/core/realm/edit";
import { foreignKingdoms } from "@/core/realm/query";
import { haveContact, remember, scoreBetween } from "@/core/realm/relations";
import type { AgeId, BuildingType, Campaign, HistoricMonument, HistoricPath, HouseKind, InstitutionId, Kingdom, ResourceAmounts, WorkId } from "@/core/types";
import { CAPITAL_NAME } from "@/core/world/capital";
import { LANDMARKS, ageDefinition, rankOf } from "./definitions";
import { pathSince } from "./identity";
import { outlook } from "./needs";
import { ageRank, currentAge } from "./state";

export type ProclaimRefusal = { reason: "complete" } | { reason: "needs" } | { reason: "institution" } | { reason: "succession" } | { reason: "resources"; missing: ResourceAmounts };

export function checkProclaim(campaign: Campaign): ProclaimRefusal | null {
  const { next, ready } = outlook(campaign);
  if (!next) return { reason: "complete" };
  if (!ready) return { reason: "needs" };
  if (campaign.dynasty.succession) return { reason: "succession" };
  const missing = missingFor(campaign.stocks, ageDefinition(next).cost);
  return missing && { reason: "resources", missing };
}

/** Ouvrages anciens qui changent de sens : les plus vieux deviennent des symboles que l'on ne remplace plus. */
export function nextMonument(campaign: Campaign, week: number): HistoricMonument | null {
  const known = new Set(campaign.ages.monuments.map(({ ref }) => ref));
  const works = ownWorks(campaign).filter(({ id, type, level }) => level > 0 && LANDMARKS.includes(type) && !known.has(id));
  const place = (cityId: string) => (cityId === memsesId(campaign) ? CAPITAL_NAME : cityById(campaign, cityId)?.name ?? CAPITAL_NAME);
  const numberOf = (id: string) => Number(id.replace(/\D+/g, ""));
  const [oldest] = works.toSorted((a, b) => numberOf(a.id) - numberOf(b.id));
  if (oldest) return { ref: oldest.id, type: oldest.type as WorkId, place: place(oldest.cityId), week };
  const building = campaign.capital.buildings.find(({ id, type, level }) => level > 0 && (type === "palace" || type === "temple") && !known.has(id));
  return building ? { ref: building.id, type: building.type as BuildingType, place: CAPITAL_NAME, week } : null;
}

/** Ce que chaque sorte de maison pense du changement. */
const HOUSE_MOOD: Readonly<Record<Exclude<HouseKind, "royal">, (rank: number) => number>> = {
  noble: (rank) => (rank <= 3 ? 6 : -6), religious: (rank) => (rank <= 4 ? 5 : -8), military: (rank) => (rank === 4 ? 6 : 1), merchant: (rank) => (rank >= 5 ? 6 : 2), political: (rank) => (rank >= 4 ? 5 : 2),
  provincial: (rank) => (rank === 4 ? -6 : 3), scholarly: (rank) => (rank >= 5 ? 9 : 2), rising: () => 5,
};
export type CourtReaction = "admiration" | "envy" | "alarm" | "indifference";
const REACTION: Readonly<Record<Kingdom["behaviour"], CourtReaction>> = { diplomatic: "admiration", cautious: "admiration", ambitious: "envy", opportunistic: "envy", aggressive: "alarm", isolationist: "indifference" };
const REACTION_POINTS: Readonly<Record<CourtReaction, number>> = { admiration: 7, envy: -5, alarm: -9, indifference: 0 };

/** Réaction d'une cour : son caractère, l'amitié qu'elle porte déjà au trône et son propre retard. */
export function reactionOf(campaign: Campaign, kingdom: Kingdom, rank: number): CourtReaction {
  const relation = scoreBetween(campaign, campaign.realm.playerId, kingdom.id);
  const reaction = REACTION[kingdom.behaviour];
  if (relation >= 30) return "admiration";
  if (ageRank(campaign, kingdom.id) >= rank) return "indifference";
  return reaction === "admiration" && relation <= -20 ? "envy" : reaction;
}

/** Le trône proclame un nouvel âge et fonde l'institution qui le portera. */
export function proclaimAge(campaign: Campaign, institution: InstitutionId): { ok: true; campaign: Campaign } | { ok: false; refusal: ProclaimRefusal } {
  const refusal = checkProclaim(campaign);
  if (refusal) return { ok: false, refusal };
  const id = outlook(campaign).next!;
  const { cost, institutions } = ageDefinition(id);
  if (!institutions.includes(institution)) return { ok: false, refusal: { reason: "institution" } };
  const week = weekOf(campaign.day);
  const rank = rankOf(id);
  const ruler = rulerOf(campaign.dynasty);
  const path = pathSince(campaign, currentAge(campaign).week);
  let next = spend(campaign, cost, "fortune");
  const monument = nextMonument(next, week);
  next = { ...next, ages: { ...next.ages, log: [...next.ages.log, { id, week, institution, path, inferred: false, ruler: ruler.name }], monuments: monument ? [...next.ages.monuments, monument] : next.ages.monuments, heralded: id } };
  // Une nouvelle époque grandit le trône qui l'ouvre, et dérange ceux qui vivaient bien de l'ancienne.
  let { families } = next;
  for (const { id: house, kind } of greatHouses(families)) families = changeStance(families, house, HOUSE_MOOD[kind as Exclude<HouseKind, "royal">](rank));
  let dynasty = addDeeds(changeStanding(next.dynasty, { prestige: 14 + rank * 4, legitimacy: 5, reputation: 3 }), { reform: 2 });
  dynasty = record(dynasty, week, "age", 3, [ruler.id], `proclaimed|${id}|${institution}|${path}`);
  if (monument) dynasty = record(dynasty, week, "age", 2, [], `monument|${monument.type}|${monument.place}`);
  next = { ...next, families, dynasty };
  next = reactAbroad(next, id, rank, week);
  return { ok: true, campaign: refreshBoons(next) };
}

/** Les autres cours apprennent la nouvelle : seules celles qui connaissent l'empire réagissent, les plus proches d'abord. */
function reactAbroad(campaign: Campaign, id: AgeId, rank: number, week: number): Campaign {
  let { realm } = campaign;
  const known = foreignKingdoms(realm).filter(({ id: other, fallenWeek }) => fallenWeek === null && haveContact(realm, realm.playerId, other));
  let told = 0;
  for (const kingdom of known.toSorted((a, b) => Math.abs(scoreBetween(campaign, realm.playerId, b.id)) - Math.abs(scoreBetween(campaign, realm.playerId, a.id)) || a.id.localeCompare(b.id))) {
    const reaction = reactionOf(campaign, kingdom, rank);
    if (reaction === "indifference") continue;
    realm = remember(realm, realm.playerId, kingdom.id, "event", REACTION_POINTS[reaction]);
    if (told++ < 3) realm = report(realm, week, "ageReaction", "diplomacy", { weight: 2, tone: reaction === "admiration" ? "good" : "bad", kingdoms: [kingdom.id], detail: `${id}|${reaction}` });
  }
  return withRealm(campaign, realm);
}

/** Un âge reconnu d'une ancienne partie attend encore son institution : elle se fonde sans nouvelle cérémonie. */
export function adoptInstitution(campaign: Campaign, age: AgeId, institution: InstitutionId): Campaign {
  const entry = campaign.ages.log.find(({ id }) => id === age);
  if (!entry || entry.institution !== null || !ageDefinition(age).institutions.includes(institution)) return campaign;
  const dynasty = record(campaign.dynasty, weekOf(campaign.day), "age", 2, [rulerOf(campaign.dynasty).id], `institution|${age}|${institution}`);
  return refreshBoons({ ...campaign, dynasty, ages: { ...campaign.ages, log: campaign.ages.log.map((other) => (other === entry ? { ...other, institution } : other)) } });
}

export const pathNow = (campaign: Campaign): HistoricPath => pathSince(campaign, currentAge(campaign).week);
