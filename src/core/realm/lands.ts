import { rulesOf } from "@/core/difficulty";
import { effectSum, ownerOfCity } from "@/core/cities/state";
import { devotionOf } from "@/core/dynasty/effects";
import { loyaltyOf } from "@/core/dynasty/relationships";
import { reportCapital } from "@/core/capital/effects";
import type { Campaign, IntegrationApproach, KingdomId, Land, ProvincePolicy, ResourceAmounts, ResourceId } from "@/core/types";
import { GOVERNMENTS } from "./governments";
import { clamp, distanceToSeat, governorOfLand, isPlayerSeat, kingdomOf, landsOf, populationOfLand, sum } from "./query";
import type { Facilities } from "./units";

/* ---------- Politiques et approches ---------- */

export interface LandEffects {
  /** Revenus de la province, en pour cent. */
  income: number;
  /** Stabilité vers laquelle tend la province, en points. */
  stability: number;
  /** Intégration, en points par semaine. */
  integration: number;
  /** Coût hebdomadaire en monnaie. */
  cost: number;
  /** Réparations et peuplement, en pour cent. */
  recovery: number;
  /** Hommes disponibles, en pour cent. */
  manpower: number;
  /** Influence, par semaine. */
  influence: number;
}

const NO_EFFECT: LandEffects = { income: 0, stability: 0, integration: 0, cost: 0, recovery: 0, manpower: 0, influence: 0 };

export const POLICIES: Readonly<Record<ProvincePolicy, LandEffects>> = {
  balanced: NO_EFFECT,
  economic: { ...NO_EFFECT, income: 20, stability: -4, cost: 2, recovery: 25 },
  security: { ...NO_EFFECT, income: -10, stability: 14, cost: 3, manpower: 20, integration: -0.1 },
  autonomy: { ...NO_EFFECT, income: -30, stability: 16, cost: -2, integration: -0.4 },
  taxation: { ...NO_EFFECT, income: 40, stability: -18, integration: -0.3 },
  culture: { ...NO_EFFECT, income: -10, stability: -2, cost: 2, integration: 0.8 },
};

/** Façon de tenir une terre conquise, tant qu'elle n'est pas intégrée. */
export const APPROACHES: Readonly<Record<IntegrationApproach, LandEffects>> = {
  military: { ...NO_EFFECT, income: -20, stability: 12, cost: 4, integration: 0.3, manpower: -30 },
  autonomy: { ...NO_EFFECT, income: -45, stability: 26, cost: -2, integration: 0.2, manpower: -20 },
  administration: { ...NO_EFFECT, stability: -4, cost: 3, integration: 1.3 },
  reconstruction: { ...NO_EFFECT, income: -15, stability: 8, cost: 7, integration: 0.8, recovery: 150 },
};

/** Une terre intégrée ne dépend plus de l'approche choisie à la conquête. */
export const approachOf = ({ approach, integration }: Land): LandEffects => (integration >= 100 ? NO_EFFECT : APPROACHES[approach]);

/* ---------- Gouverneurs ---------- */

export interface GovernorEffect {
  income: number;
  stability: number;
  integration: number;
  works: number;
  loyalty: number;
}

/** Un gouverneur fidèle donne tout son talent ; un gouverneur déloyal garde l'impôt et le pouvoir pour lui. */
export function governorEffect(campaign: Campaign, land: Land): GovernorEffect | null {
  const person = governorOfLand(campaign, land);
  if (!person) return null;
  const { administration, charisma, military } = person.attributes;
  const loyalty = loyaltyOf(campaign.dynasty, person);
  const devotion = devotionOf(loyalty);
  return {
    income: Math.round((administration - 3) * 4 * devotion - (loyalty < 35 ? 12 : 0)),
    stability: Math.round((charisma * 0.9 + military * 0.5) * devotion),
    integration: Math.round((administration + charisma) * 5 * devotion) / 100,
    works: Math.round((administration - 3) * 3 * devotion),
    loyalty,
  };
}

export const GOVERNOR_SALARY = 3;

/* ---------- Production ---------- */

/** Production d'une terre intégrée et calme, avant toute correction. */
export function richesOf(land: Land): ResourceAmounts {
  const { development: level, population, fertility, water, mainResource } = land;
  const isMain = (id: ResourceId) => mainResource === id;
  return {
    gold: 2 + level * 4 + population / 22_000 + (isMain("gold") ? 3 + level * 1.5 : 0),
    food: (fertility / 100) * (3 + level * 4) + (isMain("food") ? 4 + level * 3 : 0),
    water: (water / 100) * (1 + level * 2),
    stone: 1 + level + (isMain("stone") ? 5 + level * 4 : 0),
    influence: isMain("influence") ? 0.4 + level * 0.2 : 0,
    crystals: isMain("crystals") ? 0.12 + level * 0.12 : 0,
  };
}

/** Part de la richesse qui arrive vraiment au trésor, de 0 à 1,4 environ, avec chaque raison. */
export function efficiencyOf(campaign: Campaign, land: Land): { total: number; parts: readonly { id: "integration" | "stability" | "roads" | "damage" | "policy" | "governor" | "government" | "science"; percent: number }[] } {
  if (land.occupierId || land.revoltSince !== null || !land.ownerId) return { total: 0, parts: [] };
  const { government } = kingdomOf(campaign.realm, land.ownerId);
  const parts = [
    { id: "integration" as const, percent: Math.round((land.integration - 100) * 0.5) },
    { id: "stability" as const, percent: Math.round((land.stability - 60) * 0.5) },
    { id: "roads" as const, percent: Math.round((land.infrastructure - 30) * 0.25) },
    { id: "damage" as const, percent: Math.round(land.damage * -0.6) },
    { id: "policy" as const, percent: POLICIES[land.policy].income + approachOf(land).income },
    { id: "governor" as const, percent: governorEffect(campaign, land)?.income ?? 0 },
    { id: "government" as const, percent: land.ownerId === campaign.realm.playerId ? 0 : GOVERNMENTS[government].revenue },
    { id: "science" as const, percent: land.ownerId === campaign.realm.playerId ? (campaign.capital.boons.provinceYield ?? 0) : 0 },
  ].filter(({ percent }) => percent !== 0);
  return { total: clamp(1 + sum(parts.map(({ percent }) => percent)) / 100, 0.1, 2), parts };
}

/** Ce qu'une province donne chaque semaine. Memphis n'y figure pas : sa ville a ses propres comptes. */
export function yieldOf(campaign: Campaign, land: Land): ResourceAmounts {
  if (isPlayerSeat(campaign, land.id)) return {};
  const { total } = efficiencyOf(campaign, land);
  if (total === 0) return {};
  return Object.fromEntries(Object.entries(richesOf(land)).map(([id, amount]) => [id, Math.round(amount * total * 100) / 100]));
}

/** Coût des scribes, des courriers et de la garde d'une province. Il grandit avec la distance. */
export function costOf(campaign: Campaign, land: Land): number {
  if (!land.ownerId || isPlayerSeat(campaign, land.id) || land.occupierId) return 0;
  const distance = distanceToSeat(campaign.realm, land, land.ownerId);
  const roads = 1 - land.infrastructure / 200;
  const base = 1 + land.development * 0.8 + distance * 0.7 * roads + land.fort * 0.8;
  return Math.max(0.5, Math.round((base + POLICIES[land.policy].cost + approachOf(land).cost + (land.governorId ? GOVERNOR_SALARY : 0)) * rulesOf(campaign).economy.provinces * 100) / 100);
}

/* ---------- Défenses et hommes ---------- */

/** Remparts et garnison. Ceux de Memphis viennent de ses bâtiments. */
export function defencesOf(campaign: Campaign, land: Land): { fort: number; garrison: number } {
  if (!isPlayerSeat(campaign, land.id)) return { fort: land.fort, garrison: land.garrison };
  const walls = campaign.capital.buildings.reduce((level, building) => (building.type === "walls" ? Math.max(level, building.level) : level), 0);
  return { fort: Math.min(5, 1 + walls), garrison: land.garrison };
}

/** Garnison qu'une province reconstitue avec le temps. */
export function garrisonTarget(campaign: Campaign, land: Land): number {
  if (!land.ownerId) return Math.round(50 + Math.sqrt(land.population) * 2);
  const isSeat = kingdomOf(campaign.realm, land.ownerId).capitalId === land.id;
  const security = isPlayerSeat(campaign, land.id) ? reportCapital(campaign.capital).security * 6 : 0;
  const policy = land.policy === "security" ? 1.4 : 1;
  return Math.round((80 + land.development * 90 + land.fort * 90 + (isSeat ? 260 : 0) + security + effectSum(campaign.cities.works.filter(({ landId }) => landId === land.id), "defence")) * policy);
}

/** Hommes que le royaume peut lever, au plus. */
export function manpowerCap(campaign: Campaign, id: KingdomId): number {
  const { realm, capital } = campaign;
  const kingdom = kingdomOf(realm, id);
  const men = sum(
    landsOf(realm, id).filter(({ occupierId, revoltSince }) => !occupierId && revoltSince === null).map((land) => {
      const share = 1 + (POLICIES[land.policy].manpower + approachOf(land).manpower) / 100;
      return 4 * Math.sqrt(populationOfLand(campaign, land)) * share * (0.4 + land.integration * 0.006);
    }),
  );
  const readiness = id === realm.playerId ? reportCapital(capital).readiness * 12 : 0;
  const drilled = effectSum(campaign.cities.works.filter((work) => ownerOfCity(campaign, work) === id), "manpower");
  return Math.round((500 + men + readiness + drilled) * (1 + (id === realm.playerId ? 0 : GOVERNMENTS[kingdom.government].manpower) / 100));
}

export const MANPOWER_GROWTH = 0.025;

/** Écoles et ateliers militaires : les bâtiments de Memphis, ou le développement d'une capitale étrangère. */
export function facilitiesOf({ realm, capital }: Campaign, id: KingdomId): Facilities {
  if (id === realm.playerId) {
    const level = (type: string) => capital.buildings.reduce((best, building) => (building.type === type ? Math.max(best, building.level) : best), 0);
    return { training: level("training"), workshop: level("workshop"), palace: level("palace") };
  }
  const seat = realm.lands[kingdomOf(realm, id).capitalId]!;
  const level = seat.ownerId === id && !seat.occupierId ? seat.development : 1;
  return { training: Math.min(4, level), workshop: Math.max(0, level - 1), palace: level };
}
