import type { CityStage, DistrictId, WorkCategory, WorkDefinition, WorkId } from "@/core/types";

export const WORK_CATEGORIES: readonly WorkCategory[] = ["residential", "commercial", "industrial", "agricultural", "water", "military", "scientific", "religious", "administrative", "summ", "summat"];
export const DISTRICTS: readonly DistrictId[] = ["residential", "commercial", "industrial", "agricultural", "military", "research", "royal", "religious"];

/** Quartier où se range chaque sorte d'ouvrage. */
export const DISTRICT_OF: Readonly<Record<WorkCategory, DistrictId>> = {
  residential: "residential", commercial: "commercial", industrial: "industrial", agricultural: "agricultural", water: "agricultural", military: "military",
  scientific: "research", religious: "religious", administrative: "royal", summ: "agricultural", summat: "industrial",
};

type Outline = Partial<Omit<WorkDefinition, "id" | "category" | "district">>;
const work = (category: WorkCategory, id: WorkId, outline: Outline): WorkDefinition => ({
  place: "city", cost: { gold: 120 }, days: 20, upkeep: 2, water: 0, max: 3, jobs: {}, yields: {}, effects: {}, trains: {}, unique: false, stage: 1, after: null, ...outline, id, category, district: DISTRICT_OF[category],
});

/**
 * Tous les ouvrages d'une ville. Chacun a une seule raison d'être, lisible en une ligne ; les chiffres
 * valent par niveau. Une technique peut en ouvrir un : l'arbre des recherches le dit.
 */
export const WORKS: readonly WorkDefinition[] = [
  work("residential", "workerHousing", { cost: { gold: 90, stone: 90 }, days: 14, upkeep: 1, effects: { housing: 700 } }),
  work("residential", "residentialComplex", { cost: { gold: 190, stone: 190 }, days: 26, upkeep: 3, water: 4, stage: 2, effects: { housing: 1_500, services: 3 } }),
  work("residential", "nobleResidence", { cost: { gold: 280, stone: 160 }, days: 28, upkeep: 4, water: 4, stage: 2, jobs: { nobles: 120, workers: 60 }, yields: { influence: 0.4 }, effects: { housing: 250, tax: 8 } }),
  work("residential", "scholarsQuarter", { cost: { gold: 210, stone: 130 }, days: 22, upkeep: 3, effects: { housing: 420, services: 1 }, trains: { scholars: 50, administrators: 20 } }),
  work("residential", "habitatTower", { cost: { gold: 420, stone: 300, crystals: 1 }, days: 40, upkeep: 7, water: 8, stage: 3, effects: { housing: 3_600, services: 6 } }),
  work("residential", "protectedHousing", { cost: { gold: 220, stone: 220 }, days: 28, upkeep: 3, effects: { housing: 900, services: 5, attraction: 6 } }),
  work("residential", "industrialHousing", { cost: { gold: 210, stone: 230 }, days: 28, upkeep: 3, water: 3, effects: { housing: 1_200, services: 2 }, trains: { workers: 200 } }),
  work("residential", "agriculturalSettlement", { cost: { gold: 130, stone: 100 }, days: 18, upkeep: 2, water: 4, effects: { housing: 500 }, trains: { farmers: 160 } }),

  work("commercial", "royalMarket", { cost: { gold: 160, stone: 80 }, days: 18, unique: true, jobs: { merchants: 120, workers: 60 }, yields: { gold: 14 }, effects: { services: 4 } }),
  work("commercial", "tradeExchange", { cost: { gold: 340, stone: 160 }, days: 34, upkeep: 4, unique: true, stage: 3, after: "royalMarket", jobs: { merchants: 180, administrators: 60 }, yields: { gold: 26 }, effects: { tradeIncome: 2 } }),
  work("commercial", "merchantQuarter", { cost: { gold: 210, stone: 120 }, days: 24, stage: 2, jobs: { merchants: 200, artisans: 80 }, yields: { gold: 16 }, effects: { housing: 300 } }),
  work("commercial", "caravanserai", { cost: { gold: 180, stone: 120 }, days: 20, unique: true, jobs: { merchants: 60, workers: 100 }, effects: { caravans: 1, caravanSafety: 1 } }),
  work("commercial", "commercialPort", { cost: { gold: 300, stone: 220 }, days: 34, upkeep: 4, unique: true, stage: 2, jobs: { merchants: 140, workers: 160 }, yields: { gold: 24, food: 20 } }),
  work("commercial", "customsStation", { cost: { gold: 140, stone: 60 }, days: 16, unique: true, max: 2, jobs: { administrators: 80 }, yields: { gold: 8 }, effects: { control: 6 } }),
  work("commercial", "merchantGuild", { cost: { gold: 190, stone: 90 }, days: 22, unique: true, jobs: { merchants: 40, administrators: 10 }, yields: { gold: 5 }, trains: { merchants: 120 } }),
  work("commercial", "tradeAcademy", { cost: { gold: 340, stone: 160 }, days: 34, upkeep: 5, unique: true, stage: 2, after: "merchantGuild", jobs: { merchants: 40, scholars: 20 }, effects: { tradeIncome: 2 }, trains: { merchants: 260, administrators: 40 } }),

  work("industrial", "resourceWorkshop", { cost: { gold: 130, stone: 60 }, days: 18, jobs: { artisans: 140, workers: 80 }, yields: { stone: 16 }, effects: { output: 2 } }),
  work("industrial", "manufacturingComplex", { cost: { gold: 320, stone: 200 }, days: 34, upkeep: 6, water: 6, stage: 2, jobs: { artisans: 260, workers: 200 }, yields: { gold: 30 }, effects: { output: 3 } }),
  work("industrial", "crystalRefinery", { cost: { gold: 380, stone: 240 }, days: 38, upkeep: 7, unique: true, stage: 2, jobs: { artisans: 160, scholars: 40 }, yields: { crystals: 0.5 }, effects: { crystalStorage: 40 } }),
  work("industrial", "energyFacility", { cost: { gold: 300, stone: 140 }, days: 30, upkeep: 4, unique: true, stage: 2, jobs: { artisans: 90, scholars: 40 }, effects: { output: 8, services: 5 } }),
  work("industrial", "automatedPlant", { cost: { gold: 620, stone: 320, crystals: 2 }, days: 52, upkeep: 12, water: 8, stage: 3, after: "manufacturingComplex", jobs: { artisans: 120, scholars: 60 }, yields: { gold: 62, stone: 20 } }),
  work("industrial", "artisanQuarter", { cost: { gold: 160, stone: 110 }, days: 20, jobs: { artisans: 40 }, yields: { gold: 4 }, effects: { housing: 200 }, trains: { artisans: 130 } }),
  work("industrial", "technicalCenter", { cost: { gold: 300, stone: 160 }, days: 32, upkeep: 5, unique: true, stage: 2, jobs: { artisans: 40, scholars: 20 }, effects: { output: 2 }, trains: { artisans: 280 } }),
  work("industrial", "manufacturingSchool", { cost: { gold: 520, stone: 260, crystals: 1 }, days: 46, upkeep: 9, unique: true, stage: 3, after: "technicalCenter", jobs: { artisans: 60, scholars: 40 }, effects: { output: 4 }, trains: { artisans: 460 } }),

  work("agricultural", "agriculturalEstate", { place: "tile", cost: { gold: 110, stone: 40 }, days: 16, water: 14, jobs: { farmers: 240 }, yields: { food: 70 } }),
  work("agricultural", "greenhouse", { place: "tile", cost: { gold: 230, stone: 120 }, days: 26, upkeep: 4, water: 7, jobs: { farmers: 140, artisans: 30 }, yields: { food: 62 } }),
  work("agricultural", "hydroponics", { cost: { gold: 340, stone: 160, crystals: 1 }, days: 34, upkeep: 7, water: 5, stage: 2, jobs: { farmers: 90, scholars: 40 }, yields: { food: 80 } }),
  work("agricultural", "grainStorage", { cost: { gold: 100, stone: 110 }, days: 16, upkeep: 1, jobs: { workers: 40 }, effects: { foodStorage: 900 } }),
  work("agricultural", "restorationStation", { cost: { gold: 210, stone: 60 }, days: 24, upkeep: 4, water: 4, unique: true, jobs: { farmers: 40, scholars: 60 }, effects: { soil: 2 } }),
  work("agricultural", "agriculturalTraining", { cost: { gold: 200, stone: 90 }, days: 24, upkeep: 3, water: 4, unique: true, jobs: { farmers: 60 }, yields: { food: 12 }, trains: { farmers: 280 } }),

  work("water", "irrigationNetwork", { cost: { gold: 160, stone: 120 }, days: 22, unique: true, jobs: { workers: 60 }, effects: { waterThrift: 8, soil: -0.3, output: 3 } }),
  work("water", "waterReservoir", { cost: { gold: 140, stone: 180 }, days: 22, upkeep: 1, jobs: { workers: 30 }, effects: { waterStorage: 700 } }),
  work("water", "atmosphericHarvester", { place: "tile", cost: { gold: 260, stone: 100 }, days: 28, upkeep: 4, jobs: { workers: 40, scholars: 20 }, yields: { water: 42 } }),
  work("water", "undergroundExtraction", { place: "tile", cost: { gold: 320, stone: 200 }, days: 34, upkeep: 5, jobs: { workers: 90 }, yields: { water: 75 } }),
  work("water", "waterDistribution", { cost: { gold: 200, stone: 160 }, days: 26, unique: true, stage: 2, jobs: { workers: 50, administrators: 20 }, effects: { waterThrift: 6, services: 8 } }),
  work("water", "waterRecycling", { cost: { gold: 300, stone: 160 }, days: 32, upkeep: 5, unique: true, stage: 2, jobs: { workers: 40, scholars: 30 }, effects: { waterThrift: 16, soil: 0.5 } }),

  work("military", "recruitmentGrounds", { cost: { gold: 120, stone: 60 }, days: 16, unique: true, jobs: { soldiers: 100 }, effects: { manpower: 60 }, trains: { soldiers: 100 } }),
  work("military", "barracks", { cost: { gold: 200, stone: 180 }, days: 26, upkeep: 4, after: "recruitmentGrounds", jobs: { soldiers: 260 }, effects: { manpower: 90, order: 5, defence: 60 } }),
  work("military", "armory", { cost: { gold: 260, stone: 140 }, days: 28, upkeep: 4, unique: true, stage: 2, jobs: { artisans: 80, soldiers: 60 }, effects: { defence: 90 } }),
  work("military", "vehicleAssembly", { cost: { gold: 420, stone: 260 }, days: 42, upkeep: 8, unique: true, stage: 3, jobs: { artisans: 200, soldiers: 60 }, effects: { caravanLoad: 3, manpower: 40 } }),
  work("military", "logisticsCenter", { cost: { gold: 280, stone: 180 }, days: 30, upkeep: 4, unique: true, stage: 2, jobs: { administrators: 60, workers: 100 }, effects: { caravans: 1, caravanSafety: 2 } }),
  work("military", "defensiveWorks", { cost: { gold: 200, stone: 320 }, days: 32, upkeep: 3, unique: true, jobs: { soldiers: 80 }, effects: { defence: 140, order: 3 } }),
  work("military", "militaryAcademy", { cost: { gold: 340, stone: 220 }, days: 36, upkeep: 6, unique: true, stage: 2, jobs: { soldiers: 60, administrators: 20 }, effects: { manpower: 50, order: 2 }, trains: { soldiers: 300 } }),

  work("scientific", "researchInstitute", { cost: { gold: 260, stone: 120 }, days: 30, upkeep: 5, unique: true, stage: 2, jobs: { scholars: 140 }, effects: { research: 4 } }),
  work("scientific", "academy", { cost: { gold: 380, stone: 200 }, days: 38, upkeep: 6, unique: true, stage: 2, after: "researchInstitute", jobs: { scholars: 200 }, effects: { research: 5, attraction: 4 }, trains: { scholars: 320 } }),
  work("scientific", "university", { cost: { gold: 300, stone: 180 }, days: 34, upkeep: 6, unique: true, jobs: { scholars: 30 }, effects: { research: 2, attraction: 3 }, trains: { scholars: 180, clergy: 20 } }),
  work("scientific", "crystalLaboratory", { cost: { gold: 360, stone: 140, crystals: 2 }, days: 36, upkeep: 6, unique: true, stage: 2, jobs: { scholars: 120 }, yields: { crystals: 0.2 }, effects: { research: 3 } }),
  work("scientific", "computingCenter", { cost: { gold: 620, stone: 240, crystals: 3 }, days: 50, upkeep: 10, unique: true, stage: 3, jobs: { scholars: 180, administrators: 60 }, effects: { research: 6, administration: 1 } }),

  work("religious", "templeOfNephar", { cost: { gold: 160, stone: 180 }, days: 24, jobs: { clergy: 80 }, yields: { influence: 0.5 }, effects: { services: 6, order: 5 }, trains: { clergy: 60 } }),
  work("religious", "grandSanctuary", { cost: { gold: 460, stone: 480 }, days: 52, upkeep: 6, unique: true, stage: 3, after: "templeOfNephar", jobs: { clergy: 220 }, yields: { influence: 1.4 }, effects: { services: 12, order: 9, attraction: 5 } }),
  work("religious", "royalMonument", { cost: { gold: 300, stone: 420 }, days: 44, upkeep: 2, unique: true, max: 1, stage: 2, yields: { influence: 1 }, effects: { attraction: 10, order: 4 } }),
  work("religious", "ceremonialPlaza", { cost: { gold: 140, stone: 160 }, days: 18, unique: true, max: 1, effects: { services: 8, attraction: 5 } }),
  work("religious", "mausoleum", { cost: { gold: 400, stone: 520 }, days: 56, upkeep: 2, unique: true, max: 1, stage: 3, jobs: { clergy: 60 }, yields: { influence: 1.6 }, effects: { order: 8 } }),

  work("administrative", "governorResidence", { cost: { gold: 200, stone: 180 }, days: 24, upkeep: 3, unique: true, jobs: { administrators: 80, nobles: 40 }, effects: { housing: 60, order: 8, tax: 5 } }),
  work("administrative", "administrativeComplex", { cost: { gold: 320, stone: 260 }, days: 34, upkeep: 5, unique: true, stage: 2, jobs: { administrators: 200 }, effects: { administration: 1, tax: 6 }, trains: { administrators: 80 } }),
  work("administrative", "provincialArchive", { cost: { gold: 160, stone: 120 }, days: 20, unique: true, max: 2, jobs: { administrators: 40, scholars: 40 }, effects: { research: 1, order: 4 }, trains: { scholars: 40, administrators: 40 } }),
  work("administrative", "taxationOffice", { cost: { gold: 180, stone: 100 }, days: 20, unique: true, jobs: { administrators: 90 }, effects: { tax: 14, order: -2 } }),
  work("administrative", "regionalCenter", { cost: { gold: 520, stone: 420 }, days: 48, upkeep: 8, unique: true, max: 2, stage: 3, after: "administrativeComplex", jobs: { administrators: 260 }, effects: { administration: 2, order: 6 } }),
  work("administrative", "governmentAcademy", { cost: { gold: 260, stone: 160 }, days: 30, upkeep: 5, unique: true, jobs: { administrators: 30, scholars: 10 }, effects: { order: 2 }, trains: { administrators: 200 } }),

  // Le Summ : une plante rare. Aucun de ces ouvrages ne donne de Summat.
  work("summ", "summField", { place: "tile", cost: { gold: 180, stone: 40, water: 80 }, days: 20, upkeep: 3, water: 16, jobs: { farmers: 200 } }),
  work("summ", "summEstate", { place: "tile", cost: { gold: 380, stone: 160, water: 160 }, days: 36, upkeep: 7, water: 26, stage: 2, jobs: { farmers: 360, artisans: 40 } }),
  work("summ", "protectedSummEstate", { place: "tile", cost: { gold: 520, stone: 280, water: 160 }, days: 46, upkeep: 11, water: 18, stage: 2, jobs: { farmers: 260, scholars: 40, soldiers: 40 }, effects: { control: 4 } }),
  work("summ", "summIrrigation", { cost: { gold: 170, stone: 110 }, days: 22, unique: true, jobs: { workers: 50 }, effects: { summYield: 10, waterThrift: 4 } }),
  work("summ", "summStorage", { cost: { gold: 120, stone: 120 }, days: 18, jobs: { workers: 40 }, effects: { summStorage: 60 } }),
  work("summ", "summResearch", { cost: { gold: 260, stone: 100 }, days: 30, upkeep: 5, unique: true, jobs: { scholars: 80, farmers: 40 }, effects: { summYield: 8, soil: 1 } }),

  // Le Summat : toujours du Summ et du Cristal, toujours dans une usine.
  work("summat", "summatFacility", { place: "tile", cost: { gold: 320, stone: 180 }, days: 32, upkeep: 6, water: 6, jobs: { artisans: 140, scholars: 20 } }),
  work("summat", "summatRefinery", { place: "tile", cost: { gold: 720, stone: 360, crystals: 3 }, days: 56, upkeep: 14, water: 10, stage: 2, after: "summatFacility", jobs: { artisans: 220, scholars: 60 }, effects: { summatOutput: 6 } }),
  work("summat", "summatAuthority", { cost: { gold: 300, stone: 200 }, days: 30, upkeep: 5, unique: true, max: 2, jobs: { administrators: 120 }, effects: { control: 20 } }),
  work("summat", "summatStorage", { cost: { gold: 220, stone: 200 }, days: 24, upkeep: 2, jobs: { workers: 40, soldiers: 20 }, effects: { summatStorage: 60, control: 3 } }),
  work("summat", "summatLaboratory", { cost: { gold: 420, stone: 160, crystals: 2 }, days: 40, upkeep: 8, unique: true, stage: 2, jobs: { scholars: 120 }, effects: { summatOutput: 8, research: 2 } }),

  // Ouvrages nés d'un âge : la technique qui les ouvre en porte la date.
  work("administrative", "hallOfLineages", { cost: { gold: 240, stone: 200 }, days: 28, upkeep: 3, unique: true, jobs: { nobles: 40, administrators: 60 }, yields: { influence: 0.8 }, effects: { housing: 60, order: 4, attraction: 3 } }),
  work("religious", "dynasticMonument", { cost: { gold: 420, stone: 620 }, days: 60, upkeep: 3, unique: true, max: 1, stage: 2, jobs: { clergy: 40 }, yields: { influence: 1.4 }, effects: { attraction: 14, order: 6 } }),
  work("administrative", "hallOfMeasures", { cost: { gold: 360, stone: 260 }, days: 36, upkeep: 5, unique: true, stage: 2, jobs: { administrators: 140 }, effects: { administration: 3, tax: 5, output: 2 }, trains: { administrators: 120 } }),
  work("scientific", "houseOfDiscovery", { cost: { gold: 520, stone: 260, crystals: 2 }, days: 46, upkeep: 8, unique: true, stage: 2, jobs: { scholars: 160 }, effects: { research: 5, attraction: 5 }, trains: { scholars: 120 } }),
  work("residential", "harmonicDistrict", { cost: { gold: 680, stone: 460, crystals: 3 }, days: 54, upkeep: 9, water: 6, stage: 3, jobs: { artisans: 60 }, effects: { housing: 4_200, services: 12, attraction: 6 } }),
  work("scientific", "crystalSpire", { cost: { gold: 1_200, stone: 800, crystals: 8 }, days: 90, upkeep: 14, unique: true, max: 1, stage: 3, jobs: { scholars: 160, clergy: 60 }, yields: { crystals: 1, influence: 1.5 }, effects: { research: 6, attraction: 16 } }),
];

const byId = new Map(WORKS.map((definition) => [definition.id, definition]));
export const workDefinition = (id: WorkId): WorkDefinition => byId.get(id)!;
export const isWorkId = (id: string): id is WorkId => byId.has(id as WorkId);

export const SUMM_FIELDS: readonly WorkId[] = ["summField", "summEstate", "protectedSummEstate"];
export const SUMMAT_PLANTS: readonly WorkId[] = ["summatFacility", "summatRefinery"];
/** Cultures qui fatiguent le sol. */
export const CROPS: readonly WorkId[] = ["agriculturalEstate", ...SUMM_FIELDS];
export const isField = (id: WorkId): boolean => SUMM_FIELDS.includes(id);
export const isPlant = (id: WorkId): boolean => SUMMAT_PLANTS.includes(id);

/** Emplacements dans les murs, puis habitants et ouvrages qu'il faut pour atteindre chaque âge. */
export const CITY_STAGES: readonly { stage: CityStage; slots: number; people: number; works: number; lands: number }[] = [
  { stage: 1, slots: 6, people: 0, works: 0, lands: 5 },
  { stage: 2, slots: 12, people: 1_500, works: 4, lands: 7 },
  { stage: 3, slots: 20, people: 5_000, works: 10, lands: 10 },
  { stage: 4, slots: 32, people: 12_000, works: 18, lands: 14 },
];

/** Voisinages utiles : deux ouvrages de la même ville qui se renforcent, en pour cent de leur production. */
export const SYNERGIES: readonly { a: WorkId; b: WorkId; percent: number }[] = [
  { a: "royalMarket", b: "caravanserai", percent: 15 }, { a: "tradeExchange", b: "commercialPort", percent: 15 }, { a: "merchantQuarter", b: "royalMarket", percent: 10 }, { a: "customsStation", b: "caravanserai", percent: 20 },
  { a: "manufacturingComplex", b: "energyFacility", percent: 20 }, { a: "automatedPlant", b: "computingCenter", percent: 20 }, { a: "crystalRefinery", b: "crystalLaboratory", percent: 25 }, { a: "resourceWorkshop", b: "manufacturingComplex", percent: 10 },
  { a: "agriculturalEstate", b: "irrigationNetwork", percent: 20 }, { a: "greenhouse", b: "waterRecycling", percent: 15 }, { a: "hydroponics", b: "energyFacility", percent: 15 },
  { a: "researchInstitute", b: "academy", percent: 20 }, { a: "academy", b: "provincialArchive", percent: 10 }, { a: "templeOfNephar", b: "ceremonialPlaza", percent: 20 }, { a: "grandSanctuary", b: "mausoleum", percent: 15 },
  { a: "summField", b: "summIrrigation", percent: 10 }, { a: "summEstate", b: "summResearch", percent: 10 }, { a: "summatFacility", b: "summatLaboratory", percent: 10 }, { a: "summatRefinery", b: "energyFacility", percent: 15 },
];
