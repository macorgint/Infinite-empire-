import type { Boons, BuildingType, MysteryId, TechBranch, TechId, TechTier, TechUnlock, Technology } from "@/core/types";

export const TECH_BRANCHES: readonly TechBranch[] = [
  "energy", "materials", "transport", "agriculture", "military", "medicine", "computing", "archaeology", "architecture", "space",
];

const building = (type: BuildingType): TechUnlock => ({ kind: "building", type });
const level = (type: BuildingType): TechUnlock => ({ kind: "level", type });

interface Extra { unlocks?: readonly TechUnlock[]; mystery?: MysteryId; lane?: 0 | 1 }
const tech = (branch: TechBranch, tier: TechTier, id: TechId, requires: readonly TechId[], boons: Boons, { unlocks = [], mystery, lane = 0 }: Extra = {}): Technology =>
  ({ id, branch, tier, lane, requires, mystery: mystery ?? null, boons, unlocks });

/**
 * L'arbre entier. Les prérequis ne reviennent jamais en arrière d'un âge, et aucune branche n'est
 * obligatoire : chacune mène seule à son quatrième âge, à une ou deux passerelles près.
 */
export const TECHNOLOGIES: readonly Technology[] = [
  tech("energy", 1, "solarCollection", [], { refining: 6, gold: 8 }, { unlocks: [building("sunwell")] }),
  tech("energy", 2, "crystalCells", ["solarCollection"], { crystalStorage: 30, refining: 4 }, { unlocks: [{ kind: "good", good: "energyCells" }] }),
  tech("energy", 3, "powerGrid", ["crystalCells"], { prosperity: 6, housing: 1_000 }, { unlocks: [level("workshop")] }),
  tech("energy", 3, "atmosphericEnergy", ["solarCollection"], { water: 20, refining: 8 }, { lane: 1 }),
  tech("energy", 4, "crystalConversion", ["crystalCells"], { crystals: 2, refining: 8 }, { unlocks: [{ kind: "good", good: "reactorParts" }] }),
  tech("energy", 5, "experimentalReactors", ["crystalConversion", "powerGrid"], { refining: 16, research: 10, gold: 30 }, { unlocks: [level("sunwell")] }),

  tech("materials", 1, "ceramicAlloys", [], { stone: 10 }, { unlocks: [building("foundry"), { kind: "good", good: "alloys" }] }),
  tech("materials", 2, "mineralProcessing", ["ceramicAlloys"], { refining: 10, stone: 14 }, { unlocks: [level("quarry")] }),
  tech("materials", 3, "adaptiveMaterials", ["ceramicAlloys"], { buildingCost: 10 }),
  tech("materials", 3, "crystalFabrication", ["mineralProcessing"], { crystals: 1 }, { lane: 1, unlocks: [{ kind: "good", good: "resonators" }] }),
  tech("materials", 4, "selfRepair", ["adaptiveMaterials"], { buildingCost: 6, security: 10, stability: 2 }, { unlocks: [level("walls")] }),
  tech("materials", 5, "livingForges", ["selfRepair", "crystalFabrication"], { refining: 14, stone: 40 }, { unlocks: [level("foundry"), { kind: "good", good: "prototypes" }] }),

  tech("transport", 1, "autonomousCargo", [], { caravanLoad: 20, trade: 4 }),
  tech("transport", 2, "desertRail", ["autonomousCargo"], { provinceYield: 5, connectivity: 8 }, { unlocks: [{ kind: "transport", transport: "rail" }, level("roads")] }),
  tech("transport", 3, "hoverTransport", ["autonomousCargo"], { marchSpeed: 10, expeditionSpeed: 6 }, { unlocks: [{ kind: "transport", transport: "hover" }] }),
  tech("transport", 4, "magneticTransit", ["desertRail"], { caravanSpeed: 20, provinceYield: 8, connectivity: 12 }),
  tech("transport", 5, "atmosphericFlight", ["hoverTransport", "magneticTransit"], { expeditionSpeed: 25, sight: 1 }, { unlocks: [{ kind: "transport", transport: "air" }] }),

  tech("agriculture", 1, "precisionIrrigation", [], { farming: 12, waterEfficiency: 6 }),
  tech("agriculture", 2, "waterHarvesting", [], { water: 35 }, { unlocks: [level("wells")] }),
  tech("agriculture", 2, "climateFarming", ["precisionIrrigation"], { food: 40 }, { lane: 1, unlocks: [level("estate")] }),
  tech("agriculture", 3, "desalination", ["waterHarvesting"], { water: 45, waterStorage: 600 }),
  tech("agriculture", 4, "aquiferCare", ["desalination"], { waterEfficiency: 10, waterStorage: 1_500, water: 25 }),
  tech("agriculture", 5, "desertRestoration", ["aquiferCare", "climateFarming"], { farming: 18, provinceYield: 10, stability: 4, prosperity: 6 }),

  tech("military", 1, "protectiveArmour", [], { armyPower: 5 }),
  tech("military", 2, "reconDrones", ["protectiveArmour"], { sight: 1 }, { unlocks: [{ kind: "unit", unit: "sentinels" }] }),
  tech("military", 2, "siegeEngineering", ["protectiveArmour"], { recruitCost: 8, armyPower: 3 }, { lane: 1, unlocks: [level("training")] }),
  tech("military", 3, "energyShields", ["protectiveArmour", "crystalCells"], { security: 22, armyUpkeep: 8 }),
  tech("military", 4, "energyWeapons", ["energyShields", "siegeEngineering"], { armyPower: 6 }, { unlocks: [{ kind: "unit", unit: "lancers" }, { kind: "good", good: "armaments" }] }),
  tech("military", 5, "strategicDefence", ["energyWeapons", "reconDrones"], { security: 30, armyPower: 8, armyUpkeep: 10, stability: 4 }),

  tech("medicine", 1, "diagnostics", [], { health: 6 }, { unlocks: [building("infirmary")] }),
  tech("medicine", 2, "regeneration", ["diagnostics"], { health: 8 }, { unlocks: [{ kind: "good", good: "medicines" }] }),
  tech("medicine", 3, "adaptation", ["diagnostics"], { expeditionSafety: 8, marchSpeed: 5, housing: 800 }),
  tech("medicine", 4, "genetics", ["regeneration"], { schooling: 10, farming: 8, health: 6 }),
  tech("medicine", 5, "syntheticOrgans", ["genetics"], { health: 20, prosperity: 6 }, { unlocks: [level("infirmary")] }),

  tech("computing", 1, "predictiveAdministration", [], { administration: 12, gold: 8 }),
  tech("computing", 2, "scientificSimulation", ["predictiveAdministration"], { research: 12 }, { unlocks: [level("observatory")] }),
  tech("computing", 3, "imperialNetworks", ["predictiveAdministration"], { provinceYield: 8, diplomacy: 6, influence: 1 }, { unlocks: [level("administration")] }),
  tech("computing", 3, "autonomousIndustry", ["scientificSimulation"], { refining: 8, stone: 15 }, { lane: 1, unlocks: [{ kind: "good", good: "equipment" }] }),
  tech("computing", 4, "strategicIntelligence", ["imperialNetworks"], { cover: 12, armyPower: 4, diplomacy: 6 }),
  tech("computing", 5, "councilOfVoices", ["strategicIntelligence", "autonomousIndustry"], { research: 15, administration: 20, gold: 45 }),

  tech("archaeology", 1, "materialAnalysis", [], { research: 4, expeditionSafety: 4 }),
  tech("archaeology", 2, "ancientEngineering", ["materialAnalysis"], { buildingCost: 6, stone: 12 }, { mystery: "buriedComplex", unlocks: [level("palace")] }),
  tech("archaeology", 3, "forgottenInfrastructure", ["materialAnalysis"], { caravanSpeed: 15, connectivity: 10, expeditionSpeed: 10 }, { mystery: "lostRoads" }),
  tech("archaeology", 3, "preDynasticArchives", ["materialAnalysis"], { research: 12, culture: 15, schooling: 6 }, { lane: 1, mystery: "sealedArchive" }),
  tech("archaeology", 4, "lostEnergy", ["materialAnalysis"], { refining: 14, crystals: 3, gold: 25 }, { mystery: "ancientEngine", unlocks: [level("sunwell")] }),

  tech("architecture", 1, "climateBuildings", [], { housing: 1_200, waterEfficiency: 5 }),
  tech("architecture", 2, "monumentalEngineering", ["climateBuildings"], { culture: 12, influence: 1 }, { unlocks: [level("temple")] }),
  tech("architecture", 3, "urbanNetworks", ["climateBuildings"], { prosperity: 10, housing: 1_600, trade: 4 }, { unlocks: [level("market")] }),
  tech("architecture", 4, "selfSustainingCity", ["urbanNetworks", "waterHarvesting"], { food: 60, water: 40, stability: 4, housing: 2_500 }),

  tech("space", 1, "orbitalObservation", [], { sight: 1, research: 4 }),
  tech("space", 2, "longRangeExploration", ["orbitalObservation"], { expeditionSpeed: 12, expeditionSafety: 8 }),
  tech("space", 3, "deepSpaceSignals", ["orbitalObservation"], { diplomacy: 8, research: 6, caravanSafety: 10 }),
  tech("space", 4, "orbitalInfrastructure", ["longRangeExploration", "deepSpaceSignals"], { sight: 1, research: 12, influence: 2, culture: 10 }),
];

const byId = new Map(TECHNOLOGIES.map((technology) => [technology.id, technology]));
export const technology = (id: TechId): Technology => byId.get(id)!;
export const isTechId = (id: string): id is TechId => byId.has(id as TechId);

/** Coût en points de savoir, et durée la plus courte : une équipe immense ne fait pas tout en un jour. */
const COST: Readonly<Record<TechTier, number>> = { 1: 60, 2: 200, 3: 480, 4: 950, 5: 1_600 };
const LEAST_DAYS: Readonly<Record<TechTier, number>> = { 1: 12, 2: 24, 3: 42, 4: 65, 5: 95 };
export const costOfTech = (id: TechId): number => COST[technology(id).tier];
export const leastDays = (id: TechId): number => LEAST_DAYS[technology(id).tier];

const unlockers = <Kind extends TechUnlock["kind"]>(kind: Kind) =>
  TECHNOLOGIES.flatMap(({ id, unlocks }) => unlocks.flatMap((unlock) => (unlock.kind === kind ? [{ id, unlock: unlock as Extract<TechUnlock, { kind: Kind }> }] : [])));
const units = new Map(unlockers("unit").map(({ id, unlock }) => [unlock.unit, id]));
const goods = new Map(unlockers("good").map(({ id, unlock }) => [unlock.good, id]));
const transports = new Map(unlockers("transport").map(({ id, unlock }) => [unlock.transport, id]));
const levels = unlockers("level");

/** Technique qui ouvre une arme, un produit ou un transport ; `null` s'il est connu depuis toujours. */
export const techForUnit = (unit: Parameters<typeof units.get>[0]): TechId | null => units.get(unit) ?? null;
export const techForGood = (good: string): TechId | null => goods.get(good as Parameters<typeof goods.get>[0]) ?? null;
export const techForTransport = (transport: Parameters<typeof transports.get>[0]): TechId | null => transports.get(transport) ?? null;
/** Techniques qui repoussent le dernier niveau d'un bâtiment. */
export const techsForLevel = (type: BuildingType): readonly TechId[] => levels.filter(({ unlock }) => unlock.type === type).map(({ id }) => id);
