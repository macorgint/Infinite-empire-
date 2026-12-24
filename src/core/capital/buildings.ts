import type { BuildingCategory, BuildingDefinition, BuildingType, Requirement, ResourceAmounts, ResourceId } from "@/core/types";

const COST_GROWTH = 1.55;
const DAYS_GROWTH = 0.5;

/** Valeurs provisoires : l'équilibrage viendra avec l'économie complète. */
const DEFINITIONS: readonly BuildingDefinition[] = [
  {
    type: "estate", category: "economic", unique: false, maxLevel: 5,
    cost: { gold: 180, stone: 60 }, days: 25, upkeep: 8,
    effects: { food: 220 }, requires: [],
  },
  {
    type: "granary", category: "economic", unique: false, maxLevel: 5,
    cost: { gold: 150, stone: 120 }, days: 25, upkeep: 4,
    effects: { foodStorage: 2_000 }, requires: [],
  },
  {
    type: "market", category: "economic", unique: true, maxLevel: 5,
    cost: { gold: 320, stone: 140 }, days: 40, upkeep: 0,
    effects: { gold: 120, trade: 5, prosperity: 4 }, requires: [],
  },
  {
    type: "workshop", category: "economic", unique: false, maxLevel: 4,
    cost: { gold: 260, stone: 80 }, days: 35, upkeep: 12,
    effects: { stone: 130, refining: 10 }, requires: [],
  },
  {
    type: "irrigation", category: "infrastructure", unique: true, maxLevel: 4,
    cost: { gold: 260, stone: 160 }, days: 40, upkeep: 10,
    effects: { farming: 15, waterEfficiency: 15 }, requires: [{ kind: "building", type: "estate", level: 1 }],
  },
  {
    type: "roads", category: "infrastructure", unique: true, maxLevel: 4,
    cost: { gold: 220, stone: 220 }, days: 35, upkeep: 8,
    effects: { connectivity: 15, trade: 5, prosperity: 2 }, requires: [],
  },
  {
    type: "reservoir", category: "infrastructure", unique: false, maxLevel: 4,
    cost: { gold: 200, stone: 240 }, days: 35, upkeep: 6,
    effects: { waterStorage: 600, prosperity: 1 }, requires: [],
  },
  {
    type: "palace", category: "royal", unique: true, maxLevel: 5,
    cost: { gold: 500, stone: 400, influence: 30 }, days: 45, upkeep: 30,
    effects: { influence: 12, stability: 3, administration: 10 }, requires: [],
  },
  {
    type: "administration", category: "royal", unique: true, maxLevel: 4,
    cost: { gold: 380, stone: 220, influence: 40 }, days: 45, upkeep: 20,
    effects: { administration: 20, stability: 4, influence: 4 }, requires: [{ kind: "building", type: "palace", level: 2 }],
  },
  {
    type: "temple", category: "royal", unique: true, maxLevel: 5,
    cost: { gold: 420, stone: 300, influence: 20, crystals: 8 }, days: 55, upkeep: 18,
    effects: { culture: 20, influence: 10, stability: 3 }, requires: [{ kind: "capitalLevel", level: 2 }],
  },
  {
    type: "training", category: "military", unique: true, maxLevel: 4,
    cost: { gold: 300, stone: 160, food: 300 }, days: 40, upkeep: 25,
    effects: { readiness: 20, security: 5 }, requires: [{ kind: "capitalLevel", level: 2 }],
  },
  {
    type: "walls", category: "military", unique: true, maxLevel: 5,
    cost: { gold: 280, stone: 420 }, days: 50, upkeep: 10,
    effects: { security: 15, stability: 2 }, requires: [],
  },
];

export const BUILDING_TYPES: readonly BuildingType[] = DEFINITIONS.map(({ type }) => type);
export const BUILDING_CATEGORIES: readonly BuildingCategory[] = ["economic", "infrastructure", "royal", "military"];

const byType = new Map(DEFINITIONS.map((definition) => [definition.type, definition]));

export const buildingDefinition = (type: BuildingType): BuildingDefinition => byType.get(type)!;

/** Prix pour atteindre un niveau depuis le précédent, arrondi à un nombre lisible. */
export function costOfLevel(type: BuildingType, level: number): ResourceAmounts {
  const { cost } = buildingDefinition(type);
  const factor = COST_GROWTH ** (level - 1);
  return Object.fromEntries(
    (Object.entries(cost) as [ResourceId, number][]).map(([id, amount]) => {
      const step = amount * factor >= 100 ? 10 : 1;
      return [id, Math.round((amount * factor) / step) * step];
    }),
  );
}

export const daysOfLevel = (type: BuildingType, level: number): number =>
  Math.round(buildingDefinition(type).days * (1 + DAYS_GROWTH * (level - 1)));

/** Un bâtiment peut dépasser la capitale d'un seul niveau. */
export function requirementsOfLevel(type: BuildingType, level: number): readonly Requirement[] {
  if (level === 1) return buildingDefinition(type).requires;
  return level > 2 ? [{ kind: "capitalLevel", level: (level - 1) as 2 | 3 | 4 }] : [];
}
