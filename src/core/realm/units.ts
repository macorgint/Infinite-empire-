import type { BuildingType, ResourceAmounts, TerrainType, Troops, UnitId } from "@/core/types";
import { menIn, sum, unitsOf } from "./query";

export type UnitRole = "line" | "guard" | "ranged" | "shock" | "swift" | "scouting" | "siege" | "elite" | "support";
/** Troupes ordinaires, régiments de métier, garde royale et formations spéciales. */
export type UnitCategory = "standard" | "professional" | "royal" | "specialised";
export const UNIT_CATEGORIES: readonly UnitCategory[] = ["standard", "professional", "royal", "specialised"];

/** Installations militaires d'un royaume, de 0 à 4. Memphis les doit à ses bâtiments ; les autres, à leur capitale. */
export interface Facilities {
  training: number;
  workshop: number;
  palace: number;
}

export interface UnitDefinition {
  id: UnitId;
  category: UnitCategory;
  role: UnitRole;
  /** Prix et solde de cent hommes. */
  cost: ResourceAmounts;
  upkeep: number;
  /** Semaines d'instruction. */
  weeks: number;
  attack: number;
  defence: number;
  /** Portée, de 0 (au contact) à 4 : elle pèse à l'ouverture du combat. */
  range: number;
  /** Ordre dans les rangs, de 1 à 5 : il retient le moral après un revers. */
  discipline: number;
  /** Vivres par rapport à une troupe ordinaire. */
  hunger: number;
  /** Provinces parcourues par semaine en terrain facile. */
  speed: number;
  /** Apport à un siège, par cent hommes. */
  siege: number;
  /** Effectif maximal dans une même armée. */
  capacity: number;
  requires: readonly { type: Extract<BuildingType, "training" | "workshop" | "palace">; level: number }[];
  /** Avantage contre une arme précise, en pour cent. */
  beats?: { unit: UnitId; percent: number };
  /** Avantage ou gêne selon le terrain, en pour cent. */
  terrain?: Readonly<Partial<Record<TerrainType, number>>>;
}

/** Cent hommes : l'unité de compte des levées. */
export const COMPANY = 100;

/** Chaque arme a un rôle, un prix et une faiblesse : aucune n'est la meilleure partout. */
export const UNITS: readonly UnitDefinition[] = [
  {
    id: "infantry", category: "standard", role: "line", cost: { gold: 26, food: 20 }, upkeep: 1.2, weeks: 2,
    attack: 10, defence: 12, range: 1, discipline: 2, hunger: 1, speed: 1, siege: 1, capacity: 3000, requires: [],
  },
  {
    id: "desertGuard", category: "professional", role: "guard", cost: { gold: 40, food: 20 }, upkeep: 1.7, weeks: 3,
    attack: 11, defence: 16, range: 1, discipline: 3, hunger: 0.7, speed: 1, siege: 1, capacity: 2000, requires: [{ type: "training", level: 1 }], beats: { unit: "cavalry", percent: 30 }, terrain: { dunes: 20, goldenSand: 10, volcanic: 10 },
  },
  {
    id: "archers", category: "professional", role: "ranged", cost: { gold: 38, food: 15, stone: 5 }, upkeep: 1.6, weeks: 3,
    attack: 15, defence: 10, range: 4, discipline: 3, hunger: 1, speed: 1, siege: 1.5, capacity: 1500, requires: [{ type: "training", level: 1 }], beats: { unit: "heavy", percent: 25 }, terrain: { plateau: 15, rockyDesert: 10 },
  },
  {
    id: "heavy", category: "professional", role: "shock", cost: { gold: 62, food: 25, stone: 15 }, upkeep: 2.5, weeks: 4,
    attack: 18, defence: 18, range: 1, discipline: 4, hunger: 1.2, speed: 0.75, siege: 1.5, capacity: 1500, requires: [{ type: "training", level: 2 }], beats: { unit: "infantry", percent: 20 }, terrain: { dunes: -20, goldenSand: -5 },
  },
  {
    id: "cavalry", category: "professional", role: "swift", cost: { gold: 66, food: 35, water: 10 }, upkeep: 2.6, weeks: 4,
    attack: 20, defence: 11, range: 2, discipline: 3, hunger: 1.4, speed: 1.6, siege: 0.2, capacity: 1500, requires: [{ type: "training", level: 2 }], beats: { unit: "archers", percent: 35 }, terrain: { rockyDesert: -10, plateau: -15, volcanic: -20, fertile: 10 },
  },
  {
    id: "scouts", category: "specialised", role: "scouting", cost: { gold: 30, food: 15 }, upkeep: 1.3, weeks: 2,
    attack: 8, defence: 7, range: 1, discipline: 3, hunger: 0.8, speed: 1.8, siege: 0.2, capacity: 500, requires: [],
  },
  {
    id: "engineers", category: "specialised", role: "siege", cost: { gold: 58, food: 15, stone: 30 }, upkeep: 2.2, weeks: 4,
    attack: 4, defence: 5, range: 3, discipline: 2, hunger: 1.3, speed: 0.8, siege: 9, capacity: 600, requires: [{ type: "training", level: 1 }, { type: "workshop", level: 1 }],
  },
  {
    id: "royalGuard", category: "royal", role: "elite", cost: { gold: 120, food: 30, crystals: 2 }, upkeep: 4.5, weeks: 6,
    attack: 25, defence: 26, range: 1, discipline: 5, hunger: 1.2, speed: 1, siege: 1.5, capacity: 500, requires: [{ type: "training", level: 3 }, { type: "palace", level: 3 }],
  },
  {
    id: "sentinels", category: "specialised", role: "scouting", cost: { gold: 58, stone: 10, crystals: 1 }, upkeep: 1.9, weeks: 3,
    attack: 13, defence: 9, range: 2, discipline: 4, hunger: 0.3, speed: 2, siege: 0.8, capacity: 800, requires: [{ type: "workshop", level: 1 }], beats: { unit: "cavalry", percent: 25 }, terrain: { dunes: 15, volcanic: 10 },
  },
  {
    id: "lancers", category: "royal", role: "elite", cost: { gold: 135, food: 25, crystals: 3 }, upkeep: 4.8, weeks: 6,
    attack: 30, defence: 17, range: 3, discipline: 4, hunger: 1.3, speed: 0.9, siege: 5, capacity: 800, requires: [{ type: "training", level: 3 }], beats: { unit: "heavy", percent: 30 }, terrain: { plateau: 10, dunes: -10 },
  },
  {
    id: "pulseArtillery", category: "specialised", role: "ranged", cost: { gold: 84, stone: 20, crystals: 1 }, upkeep: 3.1, weeks: 4,
    attack: 24, defence: 5, range: 4, discipline: 2, hunger: 1.5, speed: 0.7, siege: 6, capacity: 600, requires: [{ type: "training", level: 2 }, { type: "workshop", level: 1 }], beats: { unit: "aegisWalkers", percent: 35 }, terrain: { plateau: 20, dunes: -15, volcanic: -10 },
  },
  {
    id: "aegisWalkers", category: "specialised", role: "support", cost: { gold: 140, stone: 40, crystals: 2 }, upkeep: 4.6, weeks: 6,
    attack: 17, defence: 30, range: 1, discipline: 4, hunger: 1.6, speed: 0.7, siege: 3, capacity: 500, requires: [{ type: "training", level: 2 }, { type: "workshop", level: 2 }], beats: { unit: "cavalry", percent: 30 }, terrain: { dunes: -20, rockyDesert: 10, plateau: 10 },
  },
  {
    id: "solarBastions", category: "specialised", role: "guard", cost: { gold: 165, stone: 60, crystals: 3 }, upkeep: 4.4, weeks: 7,
    attack: 12, defence: 38, range: 3, discipline: 4, hunger: 0.9, speed: 0.5, siege: 2, capacity: 400, requires: [{ type: "training", level: 3 }, { type: "workshop", level: 2 }], beats: { unit: "archers", percent: 25 }, terrain: { goldenSand: 10, dunes: -10 },
  },
  {
    id: "resonanceDrones", category: "specialised", role: "support", cost: { gold: 78, crystals: 2 }, upkeep: 2.4, weeks: 3,
    attack: 12, defence: 6, range: 3, discipline: 3, hunger: 0.2, speed: 2, siege: 1, capacity: 500, requires: [{ type: "workshop", level: 2 }], beats: { unit: "solarBastions", percent: 40 }, terrain: { plateau: 10, dunes: 10 },
  },
];

export const UNIT_IDS: readonly UnitId[] = UNITS.map(({ id }) => id);
const byId = new Map(UNITS.map((unit) => [unit.id, unit]));
export const unitDefinition = (id: UnitId): UnitDefinition => byId.get(id)!;

export const RATION = 0.8;
/** Solde et vivres d'une troupe, par semaine. */
export const payOf = (troops: Troops): number => sum(unitsOf(troops).map(([id, men]) => (men / COMPANY) * unitDefinition(id).upkeep));
/** Bouches à nourrir, en compagnies : une machine mange peu, un attelage beaucoup. */
export const hungerOf = (troops: Troops): number => sum(unitsOf(troops).map(([id, men]) => (men / COMPANY) * unitDefinition(id).hunger));
export const rationsOf = (troops: Troops): number => hungerOf(troops) * RATION;
/** Moyenne d'une qualité, pondérée par les hommes. */
export const averageOf = (troops: Troops, key: "range" | "discipline"): number => { const men = menIn(troops); return men === 0 ? 0 : sum(unitsOf(troops).map(([id, count]) => count * unitDefinition(id)[key])) / men; };
/** Part d'une armée, de 0 à 1, tenue par certains rôles. */
export const shareOf = (troops: Troops, ...roles: readonly UnitRole[]): number => { const men = menIn(troops); return men === 0 ? 0 : sum(unitsOf(troops).filter(([id]) => roles.includes(unitDefinition(id).role)).map(([, count]) => count)) / men; };
/** Une armée marche au pas de sa troupe la plus lente. */
export const speedOf = (troops: Troops): number => Math.min(...unitsOf(troops).map(([id]) => unitDefinition(id).speed), 1.8);
export const siegePowerOf = (troops: Troops): number => sum(unitsOf(troops).map(([id, men]) => (men / COMPANY) * unitDefinition(id).siege));

export const addTroops = (a: Troops, b: Troops): Troops =>
  Object.fromEntries(UNIT_IDS.map((id) => [id, (a[id] ?? 0) + (b[id] ?? 0)] as const).filter(([, men]) => men > 0));
export const takeTroops = (a: Troops, b: Troops): Troops =>
  Object.fromEntries(UNIT_IDS.map((id) => [id, (a[id] ?? 0) - (b[id] ?? 0)] as const).filter(([, men]) => men > 0));
export const scaleTroops = (troops: Troops, factor: number): Troops =>
  Object.fromEntries(unitsOf(troops).map(([id, men]) => [id, Math.round(men * factor)] as const).filter(([, men]) => men > 0));
