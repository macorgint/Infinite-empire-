import type { AgeId, AgeMeasure, Boons, InstitutionId, ResourceAmounts, TechId, WorkId } from "@/core/types";

/*
 * Les sept âges de Nephar. Un âge n'ouvre pas de porte à lui seul : il reconnaît ce que l'empire est devenu. Ses
 * exigences viennent de tous les domaines ; certaines sont des socles, les autres des voies dont quelques-unes
 * suffisent. Une dynastie guerrière et une dynastie savante atteignent donc le même âge par des chemins différents.
 */

type Targets = Readonly<Partial<Record<AgeMeasure, number>>>;

export interface AgeDefinition {
  id: AgeId;
  /** Ce que l'âge donne et ce qu'il coûte, tant qu'il dure. */
  boons: Boons;
  strain: Boons;
  /** Exigences pour y entrer. */
  foundations: Targets;
  paths: Targets;
  /** Nombre de voies à remplir. */
  choose: number;
  /** Techniques fondatrices : `known` d'entre elles suffisent. */
  keys: { techs: readonly TechId[]; known: number } | null;
  /** Prix des cérémonies. */
  cost: ResourceAmounts;
  institutions: readonly InstitutionId[];
  works: readonly WorkId[];
  techs: readonly TechId[];
}

export const AGES: readonly AgeDefinition[] = [
  { id: "firstCrowns", boons: {}, strain: {}, foundations: {}, paths: {}, choose: 0, keys: null, cost: {}, institutions: [], works: [], techs: [] },
  {
    id: "greatDynasties", boons: { diplomacy: 3, prosperity: 2 }, strain: { influence: -0.5 },
    foundations: { maturity: 30, techs: 4, people: 6_000, works: 10, legitimacy: 45, line: 1 },
    paths: { lands: 3, treaties: 3, discoveries: 8, monuments: 4, army: 900, routes: 1 }, choose: 3,
    keys: null, cost: { gold: 300, influence: 25 },
    institutions: ["councilOfHouses", "crownCourt", "scribalOrder"], works: ["hallOfLineages"], techs: ["genealogicalArchives"],
  },
  {
    id: "monumentalExpansion", boons: { buildingCost: 5, stone: 10 }, strain: { gold: -12 },
    foundations: { maturity: 36, techs: 10, people: 11_000, works: 20, calm: 45, prestige: 120 },
    paths: { cities: 2, lands: 5, monuments: 8, army: 1_800, treaties: 5, routes: 2, houses: 2 }, choose: 4,
    keys: { techs: ["ceramicAlloys", "precisionIrrigation", "solarCollection", "genealogicalArchives"], known: 3 }, cost: { gold: 600, influence: 40, stone: 400 },
    institutions: ["guildOfMasons", "sacredEnclosures", "royalRoads"], works: ["dynasticMonument"], techs: ["monumentalGeometry"],
  },
  {
    id: "imperialConsolidation", boons: { provinceYield: 5, administration: 8 }, strain: { stability: -2 },
    foundations: { maturity: 45, techs: 18, people: 18_000, works: 34, order: 50, legitimacy: 50, lands: 6 },
    paths: { cities: 3, army: 3_200, treaties: 8, routes: 3, discoveries: 30, houses: 3, monuments: 12 }, choose: 4,
    keys: { techs: ["predictiveAdministration", "desertRail", "monumentalGeometry", "supplyNetworks"], known: 2 }, cost: { gold: 1_000, influence: 60 },
    institutions: ["provincialGovernors", "codeOfLaws", "standingHost"], works: ["hallOfMeasures"], techs: ["provincialCodes"],
  },
  {
    id: "scientificAwakening", boons: { research: 8, schooling: 6 }, strain: { prosperity: -3 },
    foundations: { maturity: 54, techs: 30, knowledge: 6, people: 28_000, works: 50, calm: 48 },
    paths: { cities: 4, discoveries: 50, treaties: 11, routes: 4, prestige: 600, houses: 3, monuments: 16 }, choose: 4,
    keys: { techs: ["scientificSimulation", "crystalFabrication", "ancientEngineering", "provincialCodes"], known: 2 }, cost: { gold: 1_600, influence: 80, crystals: 6 },
    institutions: ["freeAcademies", "royalLaboratories", "militarySciences"], works: ["houseOfDiscovery"], techs: ["openScholarship"],
  },
  {
    id: "advancedCivilization", boons: { housing: 1_500, refining: 6, tradeIncome: 4 }, strain: { waterEfficiency: -4 },
    foundations: { maturity: 60, techs: 44, knowledge: 16, people: 42_000, works: 72, order: 55, calm: 50 },
    paths: { cities: 5, lands: 12, army: 7_000, treaties: 14, routes: 5, prestige: 1_000, monuments: 22 }, choose: 4,
    keys: { techs: ["powerGrid", "climateBuildings", "imperialNetworks", "openScholarship"], known: 3 }, cost: { gold: 2_400, influence: 110, crystals: 12 },
    institutions: ["civicAssemblies", "grandMarkets", "hiddenService"], works: ["harmonicDistrict"], techs: ["harmonicPlanning"],
  },
  {
    id: "crystalRenaissance", boons: { crystals: 1.5, research: 8, prosperity: 4, diplomacy: 5 }, strain: { armyUpkeep: -6 },
    foundations: { maturity: 72, techs: 60, knowledge: 30, people: 60_000, works: 95, order: 58, legitimacy: 60 },
    paths: { cities: 7, discoveries: 75, treaties: 17, routes: 6, prestige: 1_500, monuments: 28, houses: 4 }, choose: 5,
    keys: { techs: ["crystalConversion", "crystalResonance", "experimentalReactors", "harmonicPlanning"], known: 2 }, cost: { gold: 3_600, influence: 150, crystals: 30 },
    institutions: ["crystalConcord", "eternalArchive", "radiantGuard"], works: ["crystalSpire"], techs: ["crystalHarmony"],
  },
];
export const AGE_IDS: readonly AgeId[] = AGES.map(({ id }) => id);
const byId = new Map(AGES.map((age) => [age.id, age]));
export const ageDefinition = (id: AgeId): AgeDefinition => byId.get(id)!;
export const isAgeId = (id: unknown): id is AgeId => byId.has(id as AgeId);
/** De 1, les Premières Couronnes, à 7. */
export const rankOf = (id: AgeId): number => AGE_IDS.indexOf(id) + 1;
export const ageAfter = (id: AgeId): AgeId | null => AGE_IDS[rankOf(id)] ?? null;

export const INSTITUTIONS: Readonly<Record<InstitutionId, Boons>> = {
  councilOfHouses: { stability: 3 }, crownCourt: { influence: 1.5 }, scribalOrder: { research: 5, administration: 4 },
  guildOfMasons: { buildingCost: 6 }, sacredEnclosures: { prosperity: 4, culture: 4 }, royalRoads: { marchSpeed: 5, provinceYield: 4 },
  provincialGovernors: { provinceYield: 8 }, codeOfLaws: { stability: 4, administration: 5 }, standingHost: { armyPower: 4, drill: 6 },
  freeAcademies: { research: 8, schooling: 8 }, royalLaboratories: { refining: 8, crystals: 0.8 }, militarySciences: { foresight: 8, armyPower: 4 },
  civicAssemblies: { prosperity: 6, stability: 3 }, grandMarkets: { tradeIncome: 8, gold: 30 }, hiddenService: { cover: 10, security: 15 },
  crystalConcord: { diplomacy: 10, crystals: 1 }, eternalArchive: { research: 12 }, radiantGuard: { armyPower: 6, security: 20 },
};
export const isInstitutionId = (id: unknown): id is InstitutionId => typeof id === "string" && id in INSTITUTIONS;

/** Puissance des armées : la même règle pour tous les royaumes, par âge franchi. */
export const AGE_ARMS = 1;

/** Ouvrages des débuts qu'un âge a dépassés. Ils restent debout, mais produisent moins ; un ouvrage plus récent fait mieux. */
export const OUTDATED: Readonly<Partial<Record<WorkId, { from: AgeId; by: WorkId }>>> = {
  resourceWorkshop: { from: "scientificAwakening", by: "manufacturingComplex" }, merchantGuild: { from: "scientificAwakening", by: "tradeAcademy" },
  royalMarket: { from: "advancedCivilization", by: "tradeExchange" }, agriculturalEstate: { from: "advancedCivilization", by: "greenhouse" }, artisanQuarter: { from: "advancedCivilization", by: "technicalCenter" },
};
/** Part de la production qu'un ouvrage dépassé garde. */
export const OUTDATED_SHARE = 0.88;
/** Ouvrages assez grands pour devenir, avec le temps, des symboles. */
export const LANDMARKS: readonly WorkId[] = ["templeOfNephar", "grandSanctuary", "royalMonument", "mausoleum", "ceremonialPlaza", "hallOfLineages", "dynasticMonument", "crystalSpire"];
