import type { BuildingCategory, BuildingDefinition, BuildingType, Requirement, ResourceAmounts, ResourceId } from "@/core/types";

const COST_GROWTH = 1.55;
const DAYS_GROWTH = 0.5;

/** Production, eau et entretien sont comptés par niveau et par semaine. */
const DEFINITIONS: readonly BuildingDefinition[] = [
  {
    type: "estate", category: "economic", unique: false, maxLevel: 5,
    cost: { gold: 180, stone: 60 }, days: 25, upkeep: 3, waterUse: 12,
    effects: { food: 48 }, requires: [],
  },
  {
    type: "granary", category: "economic", unique: false, maxLevel: 5,
    cost: { gold: 150, stone: 120 }, days: 25, upkeep: 2, waterUse: 0,
    effects: { foodStorage: 2_000, preservation: 12 }, requires: [],
  },
  {
    type: "quarry", category: "economic", unique: false, maxLevel: 5,
    cost: { gold: 220, stone: 40 }, days: 30, upkeep: 5, waterUse: 4,
    effects: { stone: 28 }, requires: [],
  },
  {
    type: "market", category: "economic", unique: true, maxLevel: 5,
    cost: { gold: 320, stone: 140 }, days: 40, upkeep: 4, waterUse: 0,
    effects: { gold: 32, trade: 5, prosperity: 4 }, requires: [],
  },
  {
    type: "workshop", category: "economic", unique: false, maxLevel: 4,
    cost: { gold: 260, stone: 80 }, days: 35, upkeep: 4, waterUse: 5,
    effects: { stone: 8, refining: 12 }, requires: [],
  },
  {
    type: "warehouse", category: "economic", unique: false, maxLevel: 4,
    cost: { gold: 180, stone: 140 }, days: 25, upkeep: 2, waterUse: 0,
    effects: { goldStorage: 1_000, stoneStorage: 1_200, crystalStorage: 30 }, requires: [],
  },
  {
    type: "wells", category: "infrastructure", unique: false, maxLevel: 5,
    cost: { gold: 200, stone: 120 }, days: 30, upkeep: 4, waterUse: 0,
    effects: { water: 40 }, requires: [],
  },
  {
    type: "irrigation", category: "infrastructure", unique: true, maxLevel: 4,
    cost: { gold: 260, stone: 160 }, days: 40, upkeep: 4, waterUse: 0,
    effects: { farming: 15, waterEfficiency: 15 }, requires: [{ kind: "building", type: "estate", level: 1 }],
  },
  {
    type: "roads", category: "infrastructure", unique: true, maxLevel: 4,
    cost: { gold: 220, stone: 220 }, days: 35, upkeep: 4, waterUse: 0,
    effects: { connectivity: 15, trade: 5, prosperity: 2, housing: 600 }, requires: [],
  },
  {
    type: "reservoir", category: "infrastructure", unique: false, maxLevel: 4,
    cost: { gold: 200, stone: 240 }, days: 35, upkeep: 3, waterUse: 0,
    effects: { water: 8, waterStorage: 600, prosperity: 1 }, requires: [],
  },
  {
    type: "palace", category: "royal", unique: true, maxLevel: 5,
    cost: { gold: 500, stone: 400, influence: 30 }, days: 45, upkeep: 14, waterUse: 0,
    effects: { influence: 2, stability: 3, administration: 10 }, requires: [],
  },
  {
    type: "administration", category: "royal", unique: true, maxLevel: 4,
    cost: { gold: 380, stone: 220, influence: 40 }, days: 45, upkeep: 8, waterUse: 0,
    effects: { administration: 20, stability: 4, influence: 2 }, requires: [{ kind: "building", type: "palace", level: 2 }],
  },
  {
    type: "temple", category: "royal", unique: true, maxLevel: 5,
    cost: { gold: 420, stone: 300, influence: 20, crystals: 8 }, days: 55, upkeep: 8, waterUse: 0,
    effects: { culture: 20, influence: 2, stability: 3 }, requires: [{ kind: "capitalLevel", level: 2 }],
  },
  {
    type: "training", category: "military", unique: true, maxLevel: 4,
    cost: { gold: 300, stone: 160, food: 300 }, days: 40, upkeep: 10, waterUse: 4,
    effects: { readiness: 20, security: 5 }, requires: [{ kind: "capitalLevel", level: 2 }],
  },
  {
    type: "walls", category: "military", unique: true, maxLevel: 5,
    cost: { gold: 280, stone: 420 }, days: 50, upkeep: 4, waterUse: 0,
    effects: { security: 15, stability: 2 }, requires: [],
  },
  {
    type: "observatory", category: "infrastructure", unique: true, maxLevel: 4,
    cost: { gold: 300, stone: 160 }, days: 40, upkeep: 7, waterUse: 0,
    effects: { research: 12, culture: 4 }, requires: [],
  },
  {
    type: "sunwell", category: "economic", unique: false, maxLevel: 3,
    cost: { gold: 380, stone: 220, crystals: 10 }, days: 45, upkeep: 5, waterUse: 0,
    effects: { refining: 10, gold: 12, prosperity: 2 }, requires: [{ kind: "technology", id: "solarCollection" }],
  },
  {
    type: "foundry", category: "economic", unique: true, maxLevel: 4,
    cost: { gold: 420, stone: 260, crystals: 8 }, days: 50, upkeep: 8, waterUse: 6,
    effects: { stone: 12, refining: 6 }, requires: [{ kind: "technology", id: "ceramicAlloys" }],
  },
  {
    type: "infirmary", category: "infrastructure", unique: true, maxLevel: 3,
    cost: { gold: 320, stone: 180 }, days: 40, upkeep: 7, waterUse: 5,
    effects: { health: 6, prosperity: 3, housing: 600 }, requires: [{ kind: "technology", id: "diagnostics" }],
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
  return level > 2 ? [{ kind: "capitalLevel", level: Math.min(5, level - 1) as 2 | 3 | 4 | 5 }] : [];
}
