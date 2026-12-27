import type { AgeId, Boons, BuildingType, MilitaryPower, MysteryId, TechBranch, TechId, TechTier, TechUnlock, Technology, UnitId, WorkId } from "@/core/types";

export const TECH_BRANCHES: readonly TechBranch[] = [
  "energy", "materials", "transport", "agriculture", "military", "arms", "armoured", "medicine", "computing", "archaeology", "architecture", "space", "heritage",
];

const building = (type: BuildingType): TechUnlock => ({ kind: "building", type });
const unit = (id: UnitId): TechUnlock => ({ kind: "unit", unit: id });
const power = (id: MilitaryPower): TechUnlock => ({ kind: "power", power: id });
const work = (id: WorkId): TechUnlock => ({ kind: "work", work: id });
const level = (type: BuildingType): TechUnlock => ({ kind: "level", type });

interface Extra { unlocks?: readonly TechUnlock[]; mystery?: MysteryId; lane?: 0 | 1 | 2; age?: AgeId }
const tech = (branch: TechBranch, tier: TechTier, id: TechId, requires: readonly TechId[], boons: Boons, { unlocks = [], mystery, lane = 0, age }: Extra = {}): Technology =>
  ({ id, branch, tier, lane, requires, mystery: mystery ?? null, age: age ?? null, boons, unlocks });

/**
 * L'arbre entier. Les prérequis ne reviennent jamais en arrière d'un âge, et aucune branche n'est
 * obligatoire : chacune mène seule à son quatrième âge, à une ou deux passerelles près.
 */
export const TECHNOLOGIES: readonly Technology[] = [
  tech("energy", 1, "solarCollection", [], { refining: 6, gold: 8 }, { unlocks: [work("energyFacility"), building("sunwell")] }),
  tech("energy", 2, "crystalCells", ["solarCollection"], { crystalStorage: 30, refining: 4 }, { unlocks: [{ kind: "good", good: "energyCells" }] }),
  tech("energy", 3, "powerGrid", ["crystalCells"], { prosperity: 6, housing: 1_000 }, { unlocks: [level("workshop")] }),
  tech("energy", 3, "atmosphericEnergy", ["solarCollection"], { water: 20, refining: 8 }, { lane: 1 }),
  tech("energy", 4, "crystalConversion", ["crystalCells"], { crystals: 2, refining: 8 }, { unlocks: [{ kind: "good", good: "reactorParts" }] }),
  tech("energy", 5, "experimentalReactors", ["crystalConversion", "powerGrid"], { refining: 16, research: 10, gold: 30 }, { unlocks: [level("sunwell")] }),

  tech("materials", 1, "ceramicAlloys", [], { stone: 10 }, { unlocks: [work("manufacturingComplex"), building("foundry"), { kind: "good", good: "alloys" }] }),
  tech("materials", 2, "mineralProcessing", ["ceramicAlloys"], { refining: 10, stone: 14 }, { unlocks: [level("quarry")] }),
  tech("materials", 3, "adaptiveMaterials", ["ceramicAlloys"], { buildingCost: 10 }),
  tech("materials", 3, "crystalFabrication", ["mineralProcessing"], { crystals: 1 }, { lane: 1, unlocks: [{ kind: "good", good: "resonators" }] }),
  tech("materials", 4, "selfRepair", ["adaptiveMaterials"], { buildingCost: 6, security: 10, stability: 2 }, { unlocks: [level("walls")] }),
  tech("materials", 5, "livingForges", ["selfRepair", "crystalFabrication"], { refining: 14, stone: 40 }, { unlocks: [level("foundry"), { kind: "good", good: "prototypes" }] }),
  tech("materials", 1, "advancedStorage", [], { summStorage: 60, crystalStorage: 15 }, { lane: 2, unlocks: [work("summatStorage")] }),
  tech("materials", 2, "crystalSummInteraction", ["advancedStorage"], { summatOutput: 10, research: 3 }, { lane: 2, unlocks: [work("summatLaboratory")] }),
  tech("materials", 3, "summatProcessing", ["crystalSummInteraction"], { summatOutput: 15 }, { lane: 2, unlocks: [work("summatRefinery")] }),
  tech("materials", 4, "industrialRefining", ["summatProcessing"], { summatOutput: 20, refining: 5 }, { lane: 2 }),
  tech("materials", 5, "qualityControl", ["industrialRefining"], { summatTrade: 20, summatOutput: 10 }, { lane: 2 }),

  tech("transport", 1, "autonomousCargo", [], { caravanLoad: 20, trade: 4 }),
  tech("transport", 2, "desertRail", ["autonomousCargo"], { provinceYield: 5, connectivity: 8 }, { unlocks: [{ kind: "transport", transport: "rail" }, level("roads")] }),
  tech("transport", 3, "hoverTransport", ["autonomousCargo"], { marchSpeed: 10, expeditionSpeed: 6 }, { unlocks: [work("vehicleAssembly"), { kind: "transport", transport: "hover" }] }),
  tech("transport", 4, "magneticTransit", ["desertRail"], { caravanSpeed: 20, provinceYield: 8, connectivity: 12 }),
  tech("transport", 2, "supplyNetworks", ["autonomousCargo"], { supplyThrift: 15 }, { lane: 1, unlocks: [power("supplyDepots")] }),
  tech("transport", 3, "guidedConvoys", ["autonomousCargo"], { caravanSafety: 8, caravanLoad: 10 }, { lane: 1, unlocks: [power("convoyGuard")] }),
  tech("transport", 3, "commercialDistribution", ["autonomousCargo"], { summatTrade: 10, caravanSpeed: 6, tradeIncome: 4 }, { lane: 2 }),
  tech("transport", 4, "expeditionaryLogistics", ["supplyNetworks"], { supplyThrift: 20, marchSpeed: 8 }, { lane: 1 }),
  tech("transport", 5, "atmosphericFlight", ["hoverTransport", "magneticTransit"], { expeditionSpeed: 25, sight: 1 }, { unlocks: [{ kind: "transport", transport: "air" }] }),

  tech("agriculture", 1, "precisionIrrigation", [], { farming: 12, waterEfficiency: 6 }, { unlocks: [work("greenhouse")] }),
  tech("agriculture", 2, "waterHarvesting", [], { water: 35 }, { unlocks: [work("atmosphericHarvester"), level("wells")] }),
  tech("agriculture", 2, "climateFarming", ["precisionIrrigation"], { food: 40 }, { lane: 1, unlocks: [work("hydroponics"), work("restorationStation"), level("estate")] }),
  tech("agriculture", 3, "desalination", ["waterHarvesting"], { water: 45, waterStorage: 600 }, { unlocks: [work("undergroundExtraction")] }),
  tech("agriculture", 4, "aquiferCare", ["desalination"], { waterEfficiency: 10, waterStorage: 1_500, water: 25 }, { unlocks: [work("waterRecycling")] }),
  tech("agriculture", 5, "desertRestoration", ["aquiferCare", "climateFarming"], { farming: 18, provinceYield: 10, stability: 4, prosperity: 6 }),
  // La filière du Summ, de la plante rare au grand domaine.
  tech("agriculture", 1, "desertAgriculture", [], { summYield: 10, farming: 3 }, { lane: 2, unlocks: [work("summResearch")] }),
  tech("agriculture", 2, "summCultivation", ["desertAgriculture"], { summYield: 15 }, { lane: 2, unlocks: [work("summEstate")] }),
  tech("agriculture", 4, "summYieldOptimization", ["summCultivation"], { summYield: 25, waterEfficiency: 4 }, { lane: 2, unlocks: [work("protectedSummEstate")] }),

  tech("military", 1, "protectiveArmour", [], { armyPower: 5 }),
  tech("military", 2, "reconDrones", ["protectiveArmour"], { sight: 1 }, { unlocks: [unit("sentinels")] }),
  tech("military", 2, "siegeEngineering", ["protectiveArmour"], { recruitCost: 8, armyPower: 3 }, { lane: 1, unlocks: [level("training")] }),
  tech("military", 3, "energyShields", ["protectiveArmour", "crystalCells"], { security: 22, armyUpkeep: 8 }),
  tech("military", 3, "modularWeapons", ["protectiveArmour"], { recruitCost: 8, armyUpkeep: 5 }, { lane: 1, unlocks: [power("quickMuster")] }),
  tech("military", 4, "reinforcedWorks", ["siegeEngineering"], { security: 15, siegePower: 20 }, { unlocks: [power("breachCharges")] }),
  tech("military", 5, "strategicDefence", ["reinforcedWorks", "energyShields"], { security: 30, armyPower: 8, armyUpkeep: 10, stability: 4 }),

  tech("arms", 1, "focusedLight", [], { armyPower: 3 }, { unlocks: [unit("archers")] }),
  tech("arms", 2, "pulseSystems", ["focusedLight"], { siegePower: 10 }, { unlocks: [unit("pulseArtillery")] }),
  tech("arms", 3, "resonanceWeapons", ["focusedLight"], { foresight: 10 }, { unlocks: [unit("resonanceDrones")] }),
  tech("arms", 4, "energyWeapons", ["pulseSystems"], { armyPower: 6 }, { unlocks: [unit("lancers"), { kind: "good", good: "armaments" }] }),
  tech("arms", 5, "mirrorShields", ["energyWeapons", "energyShields"], { security: 25, armyPower: 5, fieldMedicine: 10 }, { unlocks: [level("walls")] }),

  tech("armoured", 1, "compositePlates", [], { drill: 5 }, { unlocks: [unit("heavy")] }),
  tech("armoured", 2, "hoverArmour", ["compositePlates"], { marchSpeed: 6 }, { unlocks: [unit("cavalry")] }),
  tech("armoured", 3, "walkerEngineering", ["compositePlates"], { armyPower: 3 }, { unlocks: [unit("aegisWalkers")] }),
  tech("armoured", 4, "sentinelPlatforms", ["walkerEngineering"], { security: 18 }, { unlocks: [unit("solarBastions")] }),
  tech("armoured", 5, "adaptiveShells", ["sentinelPlatforms", "hoverArmour"], { armyPower: 6, fieldMedicine: 12, drill: 10 }, { unlocks: [power("rearguard")] }),

  tech("medicine", 1, "diagnostics", [], { health: 6 }, { unlocks: [building("infirmary")] }),
  tech("medicine", 2, "regeneration", ["diagnostics"], { health: 8 }, { unlocks: [{ kind: "good", good: "medicines" }] }),
  tech("medicine", 3, "adaptation", ["diagnostics"], { expeditionSafety: 8, marchSpeed: 5, housing: 800 }),
  tech("medicine", 4, "genetics", ["regeneration"], { schooling: 10, farming: 8, health: 6 }),
  tech("medicine", 2, "battlefieldMedicine", ["diagnostics"], { fieldMedicine: 15 }, { lane: 1, unlocks: [power("fieldHospital")] }),
  tech("medicine", 4, "medicalNetworks", ["battlefieldMedicine"], { fieldMedicine: 15, health: 5 }, { lane: 1 }),
  tech("medicine", 5, "syntheticOrgans", ["genetics"], { health: 20, prosperity: 6 }, { unlocks: [level("infirmary")] }),

  tech("computing", 1, "predictiveAdministration", [], { administration: 12, gold: 8 }, { unlocks: [work("regionalCenter")] }),
  tech("computing", 2, "scientificSimulation", ["predictiveAdministration"], { research: 12 }, { unlocks: [work("computingCenter"), level("observatory")] }),
  tech("computing", 3, "imperialNetworks", ["predictiveAdministration"], { provinceYield: 8, diplomacy: 6, influence: 1 }, { unlocks: [level("administration")] }),
  tech("computing", 3, "autonomousIndustry", ["scientificSimulation"], { refining: 8, stone: 15 }, { lane: 1, unlocks: [work("automatedPlant"), { kind: "good", good: "equipment" }] }),
  tech("computing", 4, "strategicIntelligence", ["imperialNetworks"], { cover: 12, armyPower: 4, diplomacy: 6 }),
  tech("computing", 2, "tacticalPrediction", ["predictiveAdministration"], { foresight: 15 }, { lane: 1, unlocks: [power("forecast")] }),
  tech("computing", 4, "battlefieldCoordination", ["tacticalPrediction"], { drill: 12, armyPower: 4 }, { lane: 1 }),
  tech("computing", 5, "droneNetworks", ["battlefieldCoordination"], { sight: 1, foresight: 15, security: 12 }, { lane: 1 }),
  tech("computing", 5, "councilOfVoices", ["strategicIntelligence", "autonomousIndustry"], { research: 15, administration: 20, gold: 45 }),

  tech("archaeology", 1, "materialAnalysis", [], { research: 4, expeditionSafety: 4 }, { unlocks: [work("crystalLaboratory")] }),
  tech("archaeology", 2, "ancientEngineering", ["materialAnalysis"], { buildingCost: 6, stone: 12 }, { mystery: "buriedComplex", unlocks: [level("palace")] }),
  tech("archaeology", 3, "forgottenInfrastructure", ["materialAnalysis"], { caravanSpeed: 15, connectivity: 10, expeditionSpeed: 10 }, { mystery: "lostRoads" }),
  tech("archaeology", 3, "preDynasticArchives", ["materialAnalysis"], { research: 12, culture: 15, schooling: 6 }, { lane: 1, mystery: "sealedArchive" }),
  tech("archaeology", 4, "lostEnergy", ["materialAnalysis"], { refining: 14, crystals: 3, gold: 25 }, { mystery: "ancientEngine", unlocks: [level("sunwell")] }),

  tech("archaeology", 2, "crystalResonance", ["materialAnalysis"], { crystalStorage: 20, crystals: 1 }, { lane: 1 }),
  tech("archaeology", 4, "lostNepharianEngineering", ["ancientEngineering"], { buildingCost: 8, siegePower: 15 }, { lane: 1 }),
  tech("archaeology", 5, "precursorTechnology", ["lostEnergy", "crystalResonance"], { research: 18, armyPower: 5, culture: 10 }, { unlocks: [level("observatory")] }),

  tech("architecture", 1, "climateBuildings", [], { housing: 1_200, waterEfficiency: 5 }, { unlocks: [work("protectedHousing")] }),
  tech("architecture", 2, "monumentalEngineering", ["climateBuildings"], { culture: 12, influence: 1 }, { unlocks: [work("mausoleum"), work("grandSanctuary"), level("temple")] }),
  tech("architecture", 3, "urbanNetworks", ["climateBuildings"], { prosperity: 10, housing: 1_600, trade: 4 }, { unlocks: [work("habitatTower"), level("market")] }),
  tech("architecture", 4, "selfSustainingCity", ["urbanNetworks", "waterHarvesting"], { food: 60, water: 40, stability: 4, housing: 2_500 }),

  tech("space", 1, "orbitalObservation", [], { sight: 1, research: 4 }),
  tech("space", 2, "longRangeExploration", ["orbitalObservation"], { expeditionSpeed: 12, expeditionSafety: 8 }),
  tech("space", 3, "deepSpaceSignals", ["orbitalObservation"], { diplomacy: 8, research: 6, caravanSafety: 10 }),
  tech("space", 4, "orbitalInfrastructure", ["longRangeExploration", "deepSpaceSignals"], { sight: 1, research: 12, influence: 2, culture: 10 }),

  // Le savoir de chaque âge : personne n'y songe avant d'y être entré.
  tech("heritage", 1, "genealogicalArchives", [], { influence: 1, diplomacy: 3 }, { age: "greatDynasties", unlocks: [work("hallOfLineages")] }),
  tech("heritage", 2, "monumentalGeometry", ["genealogicalArchives"], { buildingCost: 5, stone: 12 }, { age: "monumentalExpansion", unlocks: [work("dynasticMonument")] }),
  tech("heritage", 3, "provincialCodes", ["genealogicalArchives"], { provinceYield: 6, stability: 2 }, { age: "imperialConsolidation", unlocks: [work("hallOfMeasures")] }),
  tech("heritage", 4, "openScholarship", ["provincialCodes"], { research: 6, schooling: 10 }, { age: "scientificAwakening", unlocks: [work("houseOfDiscovery")] }),
  tech("heritage", 5, "harmonicPlanning", ["openScholarship"], { housing: 1_500, prosperity: 5 }, { age: "advancedCivilization", unlocks: [work("harmonicDistrict")] }),
  tech("heritage", 5, "crystalHarmony", ["openScholarship"], { crystals: 1.5, research: 6, diplomacy: 5 }, { age: "crystalRenaissance", lane: 1, unlocks: [work("crystalSpire")] }),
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
const works = new Map(unlockers("work").map(({ id, unlock }) => [unlock.work, id]));
const levels = unlockers("level");

/** Technique qui ouvre une arme, un produit ou un transport ; `null` s'il est connu depuis toujours. */
export const techForUnit = (unit: Parameters<typeof units.get>[0]): TechId | null => units.get(unit) ?? null;
export const techForGood = (good: string): TechId | null => goods.get(good as Parameters<typeof goods.get>[0]) ?? null;
export const techForTransport = (transport: Parameters<typeof transports.get>[0]): TechId | null => transports.get(transport) ?? null;
/** Techniques qui repoussent le dernier niveau d'un bâtiment. */
export const techsForLevel = (type: BuildingType): readonly TechId[] => levels.filter(({ unlock }) => unlock.type === type).map(({ id }) => id);
/** Technique qu'une ville doit connaître avant de bâtir cet ouvrage. */
export const techForWork = (id: WorkId): TechId | null => works.get(id) ?? null;
