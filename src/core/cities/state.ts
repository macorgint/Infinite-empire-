import type { Campaign, Cities, City, CityId, CityStage, KingdomId, PeopleId, ProvinceId, Work, WorkEffectId, WorkId } from "@/core/types";
import { holderOf } from "@/core/realm/query";
import { CITY_STAGES, isWorkId, workDefinition } from "./works";

export const NO_CITIES: Cities = { nextId: 1, list: [], works: [], week: 0 };
export const PEOPLE: readonly PeopleId[] = ["workers", "farmers", "artisans", "merchants", "scholars", "soldiers", "nobles", "clergy", "administrators"];

type Located = Pick<Campaign, "atlas" | "realm">;

/** Memphis reste gérée par son propre chantier ; ses terres peuvent pourtant porter des ouvrages. */
export const memsesId = ({ atlas }: Pick<Campaign, "atlas">): CityId => (atlas.sitesAt[atlas.capitalTile] ?? []).find((id) => atlas.sites[id]?.kind === "settlement")!;
export const cityById = ({ cities }: Pick<Campaign, "cities">, id: CityId): City | undefined => cities.list.find((city) => city.id === id);
export const cityAt = ({ cities }: Pick<Campaign, "cities">, tile: number): City | undefined => cities.list.find((city) => city.tile === tile);
export const ownerOfCity = ({ realm }: Pick<Campaign, "realm">, { landId }: Pick<City | Work, "landId">): KingdomId | null => holderOf(realm.lands[landId]!);
export const citiesOf = (campaign: Pick<Campaign, "cities" | "realm">, id: KingdomId): readonly City[] => campaign.cities.list.filter((city) => ownerOfCity(campaign, city) === id);
export const citiesIn = ({ cities }: Pick<Campaign, "cities">, landId: ProvinceId): readonly City[] => cities.list.filter((city) => city.landId === landId);
const NONE: readonly Work[] = [];
const byCity = new WeakMap<readonly Work[], Map<CityId, Work[]>>();
export function worksOf({ cities: { works } }: Pick<Campaign, "cities">, id: CityId): readonly Work[] {
  let sorted = byCity.get(works);
  if (!sorted) {
    sorted = new Map();
    for (const work of works) { const own = sorted.get(work.cityId); if (own) own.push(work); else sorted.set(work.cityId, [work]); }
    byCity.set(works, sorted);
  }
  return sorted.get(id) ?? NONE;
}
export const workById = ({ cities }: Pick<Campaign, "cities">, id: string): Work | undefined => cities.works.find((work) => work.id === id);
export const workAt = ({ cities }: Pick<Campaign, "cities">, tile: number): Work | undefined => cities.works.find((work) => work.tile === tile);
/** Ouvrages que l'empire tient vraiment : une province perdue emporte les siens. */
export const ownWorks = (campaign: Pick<Campaign, "cities" | "realm">): readonly Work[] => campaign.cities.works.filter((work) => ownerOfCity(campaign, work) === campaign.realm.playerId);
export const levelsOf = (works: readonly Work[], type: WorkId): number => works.reduce((sum, work) => sum + (work.type === type ? work.level : 0), 0);
export const effectSum = (works: readonly Work[], effect: WorkEffectId): number => works.reduce((sum, { type, level }) => sum + (workDefinition(type).effects[effect] ?? 0) * level, 0);

export const peopleOf = ({ people }: City): number => PEOPLE.reduce((sum, id) => sum + people[id], 0);
export const isSettled = ({ ready }: City, day: number): boolean => day >= ready;

/** Âge de la ville : ses habitants et ses ouvrages en décident ensemble. */
export function stageOf(campaign: Pick<Campaign, "cities">, city: City): CityStage {
  const people = peopleOf(city);
  const works = worksOf(campaign, city.id).reduce((sum, { level }) => sum + level, 0);
  return CITY_STAGES.findLast((stage) => people >= stage.people && works >= stage.works)?.stage ?? 1;
}

export const editCity = (campaign: Campaign, id: CityId, patch: Partial<City>): Campaign => ({ ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((city) => (city.id === id ? { ...city, ...patch } : city)) } });
export const editWork = (campaign: Campaign, id: string, patch: Partial<Work>): Campaign => ({ ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.map((work) => (work.id === id ? { ...work, ...patch } : work)) } });

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
/** Ce que vaut un ouvrage ordinaire : ces mentions ne s'écrivent pas dans la sauvegarde, elles se retrouvent à la lecture. */
const PLAIN = { tile: null, project: null, soil: 100, scale: null, paused: false } as const;
export const packWorks = (cities: Cities): Cities => ({ ...cities, works: cities.works.map((work) => Object.fromEntries(Object.entries(work).filter(([key, value]) => !(key in PLAIN) || PLAIN[key as keyof typeof PLAIN] !== value)) as unknown as Work) });
// Chaque mention reprend sa place : une partie relue se réécrit mot pour mot.
const unpackWork = ({ id, type, cityId, tile = PLAIN.tile, landId, level, project = PLAIN.project, soil = PLAIN.soil, scale = PLAIN.scale, paused = PLAIN.paused }: Work): Work => ({ id, type, cityId, tile, landId, level, project, soil, scale, paused });
export const unpackWorks = (cities: Cities): Cities => (Array.isArray(cities.works) ? { ...cities, works: cities.works.map(unpackWork) } : cities);

export function isSoundCities(cities: Cities | undefined, { realm }: Located): boolean {
  if (!cities || !isNumber(cities.nextId) || !isNumber(cities.week) || !Array.isArray(cities.list) || !Array.isArray(cities.works)) return false;
  return (
    cities.list.every(({ id, name, tile, landId, founded, ready, people, homes, prosperity, satisfaction, stability }) => typeof id === "string" && typeof name === "string" && landId in realm.lands && [tile, founded, ready, homes, prosperity, satisfaction, stability].every(isNumber) && PEOPLE.every((group) => isNumber(people[group]) && people[group] >= 0)) &&
    cities.works.every(({ id, type, tile, landId, level, project, soil }) => typeof id === "string" && isWorkId(type) && landId in realm.lands && (tile === null || isNumber(tile)) && [level, soil].every(isNumber) && (project === null || (isNumber(project.endDay) && isNumber(project.targetLevel)))) &&
    new Set(cities.list.map(({ id }) => id)).size === cities.list.length && new Set(cities.works.map(({ id }) => id)).size === cities.works.length
  );
}
