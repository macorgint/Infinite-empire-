import { ownWorks } from "@/core/cities/state";
import type { AgeId, AgeRecord, Ages, Boons, Campaign, EmpireEffectId, KingdomId, ProvinceId, WorkId } from "@/core/types";
import { AGES, AGE_ARMS, INSTITUTIONS, OUTDATED, OUTDATED_SHARE, ageDefinition, isAgeId, isInstitutionId, rankOf } from "./definitions";

const opening = (week: number): AgeRecord => ({ id: "firstCrowns", week, institution: null, path: null, inferred: false, ruler: null });
export const FIRST_AGE: Ages = { log: [opening(0)], monuments: [], courts: {}, heralded: null };

type Aged = Pick<Campaign, "ages">;
export const currentAge = ({ ages }: Aged): AgeRecord => ages.log.at(-1)!;
/** Âge d'un royaume, joueur ou non. */
export const ageOf = ({ ages, realm }: Pick<Campaign, "ages" | "realm">, id: KingdomId): AgeId => (id === realm.playerId ? ages.log.at(-1)!.id : ages.courts[id]?.id ?? "firstCrowns");
export const ageRank = (campaign: Pick<Campaign, "ages" | "realm">, id: KingdomId): number => rankOf(ageOf(campaign, id));
export const hasReachedAge = ({ ages }: Aged, id: AgeId): boolean => ages.log.some((entry) => entry.id === id);

/** Vieux ouvrages devenus symboles que l'empire tient encore. */
export function heldMonuments(campaign: Pick<Campaign, "ages" | "cities" | "realm" | "capital">): Ages["monuments"] {
  if (campaign.ages.monuments.length === 0) return campaign.ages.monuments;
  const standing = new Set([...ownWorks(campaign).map(({ id }) => id), ...campaign.capital.buildings.map(({ id }) => id)]);
  return campaign.ages.monuments.filter(({ ref }) => standing.has(ref));
}

/** Provinces où se dresse un monument historique, pour la carte. */
export function monumentLands(campaign: Pick<Campaign, "ages" | "cities" | "realm" | "capital">): ReadonlyMap<ProvinceId, number> {
  const found = new Map<ProvinceId, number>();
  const works = new Map(ownWorks(campaign).map(({ id, cityId }) => [id, cityId]));
  for (const { ref } of heldMonuments(campaign)) {
    const land = campaign.cities.list.find(({ id }) => id === works.get(ref))?.landId ?? campaign.capital.provinceId;
    found.set(land, (found.get(land) ?? 0) + 1);
  }
  return found;
}

/** Tout ce que les âges et leurs institutions donnent à l'empire. */
export function ageBoons(campaign: Pick<Campaign, "ages" | "cities" | "realm" | "capital">): readonly Boons[] {
  const { id } = currentAge(campaign);
  const { boons, strain } = ageDefinition(id);
  const monuments = heldMonuments(campaign).length;
  return [
    boons, strain, ...campaign.ages.log.flatMap(({ institution }) => (institution ? [INSTITUTIONS[institution]] : [])),
    ...(rankOf(id) > 1 ? [{ armyPower: (rankOf(id) - 1) * AGE_ARMS }] : []), ...(monuments > 0 ? [{ prosperity: Math.min(6, monuments), influence: Math.min(3, monuments * 0.5) }] : []),
  ];
}
export const courtBoon = ({ ages }: Partial<Aged>, id: KingdomId, effect: EmpireEffectId): number => (effect === "armyPower" && ages?.courts[id] ? (rankOf(ages.courts[id].id) - 1) * AGE_ARMS : 0);

/** Part de sa production qu'un ouvrage garde quand son temps est passé. */
export const shareOf = (campaign: Pick<Campaign, "ages">, type: WorkId): number => (OUTDATED[type] && hasReachedAge(campaign, OUTDATED[type].from) ? OUTDATED_SHARE : 1);

const isWeek = (value: unknown) => typeof value === "number" && Number.isFinite(value);
export const isSoundAges = (ages: Ages | undefined, { realm }: Pick<Campaign, "realm">): boolean =>
  !!ages && Array.isArray(ages.log) && ages.log.length > 0 && ages.log.length <= AGES.length && ages.log.every((entry, index) => entry?.id === AGES[index]!.id && isWeek(entry.week) && (entry.institution === null || isInstitutionId(entry.institution))) &&
  Array.isArray(ages.monuments) && ages.monuments.every((entry) => typeof entry?.ref === "string" && typeof entry.type === "string") && typeof ages.courts === "object" && ages.courts !== null &&
  Object.entries(ages.courts).every(([id, court]) => id in realm.kingdoms && isAgeId(court?.id) && isWeek(court.since)) && (ages.heralded === null || isAgeId(ages.heralded));
