import type { Building, Capital, CapitalLevel, Requirement, ResourceAmounts } from "@/core/types";

export interface CapitalStage {
  level: CapitalLevel;
  /** Emplacements ouverts à ce niveau. */
  slots: number;
  /** Habitants que la ville peut loger. */
  housing: number;
  /** Ce qu'il faut pour atteindre ce niveau ; vide pour le premier. */
  cost: ResourceAmounts;
  days: number;
  requires: readonly Requirement[];
}

/** Étapes de croissance de la capitale : c'est ici que s'ouvrent les emplacements. */
export const CAPITAL_STAGES: readonly CapitalStage[] = [
  { level: 1, slots: 6, housing: 14_000, cost: {}, days: 0, requires: [] },
  {
    level: 2, slots: 8, housing: 26_000,
    cost: { gold: 900, stone: 600, influence: 60 }, days: 60,
    requires: [{ kind: "building", type: "palace", level: 2 }, { kind: "buildingCount", count: 5 }],
  },
  {
    level: 3, slots: 10, housing: 42_000,
    cost: { gold: 1_800, stone: 1_400, influence: 120, crystals: 30 }, days: 90,
    requires: [{ kind: "building", type: "palace", level: 3 }, { kind: "buildingCount", count: 7 }],
  },
  {
    level: 4, slots: 12, housing: 64_000,
    cost: { gold: 3_400, stone: 2_600, influence: 200, crystals: 60 }, days: 120,
    requires: [{ kind: "building", type: "palace", level: 4 }, { kind: "buildingCount", count: 9 }],
  },
  {
    level: 5, slots: 14, housing: 90_000,
    cost: { gold: 6_000, stone: 4_200, influence: 300, crystals: 100 }, days: 150,
    requires: [{ kind: "building", type: "palace", level: 5 }, { kind: "buildingCount", count: 11 }],
  },
];

export const MAX_SLOTS = CAPITAL_STAGES.at(-1)!.slots;

export const stageOf = (level: CapitalLevel): CapitalStage => CAPITAL_STAGES[level - 1]!;
export const nextStage = (level: CapitalLevel): CapitalStage | undefined => CAPITAL_STAGES[level];

export interface Slot {
  index: number;
  building: Building | null;
  /** Niveau de capitale qui l'ouvre, si l'emplacement est encore verrouillé. */
  unlocksAt: CapitalLevel | null;
}

/** Tous les emplacements de la ville, ouverts ou non. */
export function listSlots({ level, buildings }: Capital): Slot[] {
  return Array.from({ length: MAX_SLOTS }, (_, index) => ({
    index,
    building: buildings.find(({ slot }) => slot === index) ?? null,
    unlocksAt: index < stageOf(level).slots ? null : CAPITAL_STAGES.find(({ slots }) => index < slots)!.level,
  }));
}

export const freeSlots = (capital: Capital): Slot[] =>
  listSlots(capital).filter(({ building, unlocksAt }) => !building && unlocksAt === null);
