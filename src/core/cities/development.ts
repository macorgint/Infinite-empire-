import { reportCapital } from "@/core/capital/effects";
import { holderOf, kingdomOf } from "@/core/realm/query";
import { TECHNOLOGIES } from "@/core/research/technologies";
import type { Building, BuildingType, Campaign, CityId, DistrictId, Work, WorkId } from "@/core/types";
import { CROWN_CATEGORY } from "./catalogue";
import { cityById, memsesId, peopleOf, worksOf } from "./state";
import { DISTRICTS, DISTRICT_OF, workDefinition } from "./works";

/*
 * Le visage d'une ville : six âges, de la halte à la métropole. Rien n'est enregistré ; ses habitants, ses
 * bâtiments, ses quartiers, ses réseaux, le savoir et la richesse de l'empire en décident ensemble.
 */

export type DevelopmentStage = 1 | 2 | 3 | 4 | 5 | 6;
export type DevelopmentFactor = "population" | "buildings" | "districts" | "infrastructure" | "technology" | "economy";
export type CityStatus = "capital" | "major" | "regional" | "settlement";

/** Ce qui se dresse dans la ville, bâtiments de la couronne et ouvrages réunis. */
export interface CityStructure {
  id: string;
  source: "work" | "building";
  type: WorkId | BuildingType;
  level: number;
  /** Niveau visé par le chantier en cours. */
  rising: number | null;
  district: DistrictId;
  /** Posé sur ses terres, hors des murs. */
  isOutlying: boolean;
  paused: boolean;
}

const ofWork = ({ id, type, level, project, tile, paused }: Work): CityStructure => ({ id, source: "work", type, level, rising: project?.targetLevel ?? null, district: DISTRICT_OF[workDefinition(type).category], isOutlying: tile !== null, paused });
const ofCrown = ({ id, type, level, project }: Building): CityStructure => ({ id, source: "building", type, level, rising: project?.targetLevel ?? null, district: DISTRICT_OF[CROWN_CATEGORY[type]], isOutlying: false, paused: false });
export const structuresOf = (campaign: Campaign, cityId: CityId): readonly CityStructure[] => [
  ...(cityId === memsesId(campaign) ? campaign.capital.buildings.map(ofCrown) : []), ...worksOf(campaign, cityId).map(ofWork),
];

export type NetworkId = "water" | "roads" | "energy" | "walls";
/** Réseaux visibles dans la ville : chacun vient d'un bâtiment ou d'une route qui existe. */
const NETWORKS: Readonly<Record<Exclude<NetworkId, "roads">, readonly (WorkId | BuildingType)[]>> = {
  water: ["irrigation", "reservoir", "wells", "irrigationNetwork", "waterReservoir", "waterDistribution", "waterRecycling", "undergroundExtraction", "atmosphericHarvester"],
  energy: ["sunwell", "energyFacility", "automatedPlant", "computingCenter"],
  walls: ["walls", "defensiveWorks", "barracks"],
};
export function networksOf(campaign: Campaign, cityId: CityId): Readonly<Record<NetworkId, number>> {
  const built = structuresOf(campaign, cityId).filter(({ level }) => level > 0);
  const sum = (ids: readonly string[]) => built.reduce((total, { type, level }) => total + (ids.includes(type) ? level : 0), 0);
  const tile = cityById(campaign, cityId)?.tile ?? campaign.atlas.sites[cityId]!.tile;
  const lanes = campaign.roads.list.filter(({ tiles, abandoned, ready }) => !abandoned && ready <= campaign.day && (tiles[0] === tile || tiles.at(-1) === tile)).length;
  return { water: sum(NETWORKS.water), roads: lanes + sum(["roads", "caravanserai", "logisticsCenter"]), energy: sum(NETWORKS.energy), walls: sum(NETWORKS.walls) };
}

const WEIGHTS: Readonly<Record<DevelopmentFactor, number>> = { population: 30, buildings: 25, districts: 15, infrastructure: 10, technology: 10, economy: 10 };
export const DEVELOPMENT_FACTORS = Object.keys(WEIGHTS) as DevelopmentFactor[];
/** Points qui ouvrent chaque âge. */
export const DEVELOPMENT_STAGES: readonly { stage: DevelopmentStage; from: number }[] = [{ stage: 1, from: 0 }, { stage: 2, from: 16 }, { stage: 3, from: 32 }, { stage: 4, from: 48 }, { stage: 5, from: 64 }, { stage: 6, from: 80 }];

export interface Development {
  stage: DevelopmentStage;
  /** De 0 à 100. */
  score: number;
  status: CityStatus;
  factors: readonly { id: DevelopmentFactor; points: number; max: number }[];
  /** Points du prochain âge ; nul au sommet. */
  next: number | null;
}

const share = (value: number) => Math.min(1, Math.max(0, value));
/** Mille habitants font un village, soixante mille une métropole : chaque doublement compte autant. */
const crowd = (people: number) => share(Math.log(Math.max(1, people) / 700) / Math.log(60_000 / 700));
const FULL_LEVELS = 48;

const cache = new WeakMap<Campaign, Map<CityId, Development>>();
export function developmentOf(campaign: Campaign, cityId: CityId): Development {
  const known = cache.get(campaign) ?? new Map<CityId, Development>();
  cache.set(campaign, known);
  const seen = known.get(cityId);
  if (seen) return seen;
  const city = cityById(campaign, cityId);
  const isCapital = cityId === memsesId(campaign);
  const built = structuresOf(campaign, cityId).filter(({ level }) => level > 0);
  const levels = built.reduce((sum, { level }) => sum + level, 0);
  const networks = Object.values(networksOf(campaign, cityId));
  const owner = city ? holderOf(campaign.realm.lands[city.landId]!) : campaign.realm.playerId;
  const techs = owner === null ? 0 : owner === campaign.realm.playerId ? campaign.research.done.length : kingdomOf(campaign.realm, owner).techs.length;
  const values: Record<DevelopmentFactor, number> = {
    population: crowd(city ? peopleOf(city) : campaign.capital.population),
    buildings: share(levels / FULL_LEVELS),
    districts: DISTRICTS.filter((id) => built.some(({ district }) => district === id)).length / DISTRICTS.length,
    infrastructure: networks.reduce((sum, level) => sum + share(level / 3), 0) / networks.length,
    technology: share(techs / (TECHNOLOGIES.length * 0.85)),
    economy: share((city ? city.prosperity : reportCapital(campaign.capital).prosperity) / 90),
  };
  const factors = DEVELOPMENT_FACTORS.map((id) => ({ id, points: Math.round(values[id] * WEIGHTS[id] * 10) / 10, max: WEIGHTS[id] }));
  const score = Math.round(factors.reduce((sum, { points }) => sum + points, 0));
  const { stage } = DEVELOPMENT_STAGES.findLast(({ from }) => score >= from)!;
  const development: Development = {
    stage, score, factors, next: DEVELOPMENT_STAGES.find(({ from }) => from > score)?.from ?? null,
    status: isCapital ? "capital" : stage >= 4 ? "major" : stage >= 3 ? "regional" : "settlement",
  };
  known.set(cityId, development);
  return development;
}

