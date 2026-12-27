import { weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { heirOf } from "@/core/dynasty/succession";
import { ageAt } from "@/core/dynasty/time";
import { affinity } from "@/core/dynasty/traits";
import { rulerOf } from "@/core/dynasty/query";
import { strengthOf } from "@/core/realm/combat";
import { bondBetween } from "@/core/families/bonds";
import { FAVOUR_STANCE, greatHouses } from "@/core/families/houses";
import { isLastOfLine, isRoyalMatch, matchScore, matchesFor, type Match } from "@/core/families/matches";
import { kingdomOf } from "@/core/realm/query";
import { scoreBetween } from "@/core/realm/relations";
import type { Campaign, Character, CharacterId, HouseKind } from "@/core/types";
import { lifeOf } from "./life";
import { rankOfHouse, scoreOfHouse } from "./nobility";

/*
 * Le registre des partis de la dynastie. Il ne crée personne : il lit les maisons et les cours telles qu'elles sont, et
 * dit pour chaque parti ce qu'il apporterait, ce qu'il coûterait et comment les deux promis s'entendraient.
 */

export type SuitorKind = "imperialBlood" | "greatHouse" | "provincial" | "military" | "administrative" | "scholarly" | "temple" | "merchant" | "rising" | "foreignRoyal" | "foreignNoble";
export const SUITOR_KINDS: readonly SuitorKind[] = ["imperialBlood", "greatHouse", "provincial", "military", "administrative", "scholarly", "temple", "merchant", "rising", "foreignRoyal", "foreignNoble"];
const BY_HOUSE: Readonly<Record<Exclude<HouseKind, "royal">, SuitorKind>> = {
  noble: "greatHouse", provincial: "provincial", military: "military", political: "administrative", scholarly: "scholarly", religious: "temple", merchant: "merchant", rising: "rising",
};

export type BenefitId = "heirs" | "houseSupport" | "wealth" | "lands" | "armies" | "learning" | "faith" | "trade" | "relation" | "claim" | "talent" | "calmRival" | "newBlood";
export type ComplicationId = "rivals" | "tooClose" | "clash" | "ageGap" | "poorName" | "hostileHouse" | "foreignCourt" | "lastOfLine" | "oldCustoms" | "natural" | "costly" | "jealousHouses";
export interface RegistryEntry extends Match {
  kind: SuitorKind;
  age: number;
  /** De 0 à 100 : comment les deux personnes s'entendraient. */
  compatibility: number;
  /** De 0 à 100 : ce que l'union pèserait dans l'empire et au-dehors. */
  value: number;
  /** De 0 à 100 : le prestige de la maison, ou celui de la couronne étrangère, fait de sa force et de sa durée. */
  prestige: number;
  /** Rang social, de 1 à 5. */
  rank: number;
  score: number;
  benefits: readonly BenefitId[];
  complications: readonly ComplicationId[];
}

/** Descendant de la maison régnante par une branche qui a quitté le palais. */
function hasImperialBlood({ dynasty }: Pick<Campaign, "dynasty">, person: Character, depth = 0): boolean {
  if (person.royal) return depth > 0;
  return depth < 3 && person.parents.some((id) => { const parent = dynasty.characters[id]; return parent !== undefined && hasImperialBlood({ dynasty }, parent, depth + 1); });
}
export function suitorKind(campaign: Campaign, match: Match): SuitorKind {
  if (match.kingdomId) return isRoyalMatch(match) ? "foreignRoyal" : "foreignNoble";
  if (hasImperialBlood(campaign, match.partner)) return "imperialBlood";
  const house = campaign.families.houses[match.houseId!]!;
  return house.kind === "royal" ? "imperialBlood" : BY_HOUSE[house.kind];
}

export function compatibilityOf(campaign: Campaign, a: Character, b: Character): number {
  const week = weekOf(campaign.day);
  const gap = Math.abs(ageAt(a, week) - ageAt(b, week));
  const isKnown = campaign.dynasty.characters[b.id] !== undefined;
  return clamp(Math.round(55 + affinity(a.traits, b.traits) * 0.9 + (isKnown ? bondBetween(campaign, a.id, b.id).value * 0.3 : 0) - Math.max(0, gap - 6) * 2), 0, 100);
}

function entryFor(campaign: Campaign, person: Character, match: Match): RegistryEntry {
  const { partner, houseId, kingdomId } = match;
  const { families, realm, dynasty } = campaign;
  const week = weekOf(campaign.day);
  const kind = suitorKind(campaign, match);
  const house = houseId ? families.houses[houseId]! : null;
  const isGreat = person.id === rulerOf(dynasty).id || heirOf(dynasty)?.id === person.id;
  const isRoyal = kind === "foreignRoyal";
  const gap = Math.abs(ageAt(person, week) - ageAt(partner, week));
  const compatibility = compatibilityOf(campaign, person, partner);
  const relation = kingdomId ? scoreBetween(campaign, realm.playerId, kingdomId) : 0;
  const benefits = ([
    ["claim", isRoyal && partner.life?.blood && !partner.life.blood.renounced], ["heirs", partner.gender !== person.gender], ["relation", kingdomId !== null], ["trade", kind === "merchant" || (kingdomId !== null && relation >= 0)],
    ["houseSupport", house !== null && house.stance + 16 >= FAVOUR_STANCE && house.stance < FAVOUR_STANCE], ["calmRival", house !== null && house.stance < -5], ["lands", (house?.holdings?.length ?? 0) > 0], ["armies", kind === "military"],
    ["learning", kind === "scholarly"], ["faith", kind === "temple"], ["wealth", (house?.wealth ?? 0) > 500], ["talent", Math.max(...Object.values(partner.attributes)) >= 7], ["newBlood", kind === "rising"],
  ] as const).filter(([, isTrue]) => isTrue).map(([id]) => id);
  const complications = ([
    ["lastOfLine", isLastOfLine(campaign, match)], ["foreignCourt", kingdomId !== null && isGreat], ["oldCustoms", kingdomId !== null && kingdomOf(realm, kingdomId).culture !== kingdomOf(realm, realm.playerId).culture],
    ["rivals", house !== null && greatHouses(families).some(({ id, relations }) => id !== houseId && (relations[houseId!] ?? 0) < -10)], ["hostileHouse", (house?.stance ?? 0) < -10], ["tooClose", isGreat && (house?.influence ?? 0) >= 45],
    ["clash", compatibility < 40], ["ageGap", gap > 10], ["poorName", kind === "rising" && isGreat], ["natural", lifeOf(campaign, partner).birth === "natural"], ["costly", kingdomId !== null],
  ] as const).filter(([, isTrue]) => isTrue).map(([id]) => id);
  const abroad = kingdomId ? strengthOf(campaign, kingdomId) / Math.max(1, strengthOf(campaign, realm.playerId)) : 0;
  const weight = kingdomId ? Math.min(60, abroad * 26) + (isRoyal ? 28 : 6) + relation * 0.15 : scoreOfHouse(house!) * 0.62;
  return {
    ...match, kind, prestige: clamp(Math.round(house ? house.prestige : (30 + Math.min(45, abroad * 25) + Math.min(20, kingdomOf(realm, kingdomId!).reigns * 3)) * (isRoyal ? 1 : 0.6)), 0, 100), age: ageAt(partner, week), compatibility, value: clamp(Math.round(weight), 1, 100), score: matchScore(campaign, person, match, "fair"), benefits, complications,
    rank: isRoyal ? 5 : kingdomId ? 3 : kind === "imperialBlood" ? 4 : ({ gentle: 1, titled: 2, great: 3, princely: 4 } as const)[rankOfHouse(house!)],
  };
}
/** Partis possibles pour un proche, les plus utiles d'abord. */
export const registryFor = (campaign: Campaign, id: CharacterId): readonly RegistryEntry[] => {
  const person = campaign.dynasty.characters[id];
  return person ? matchesFor(campaign, id).map((match) => entryFor(campaign, person, match)).toSorted((a, b) => b.value + b.compatibility * 0.4 - (a.value + a.compatibility * 0.4) || a.partner.id.localeCompare(b.partner.id)) : [];
};
export const registryEntry = (campaign: Campaign, person: Character, match: Match): RegistryEntry => entryFor(campaign, person, match);
