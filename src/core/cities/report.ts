import { FOOD_PER_HEAD, WATER_PER_HEAD } from "@/core/economy/consumption";
import { boonOf } from "@/core/empire/boons";
import { clamp } from "@/core/realm/query";
import type { Campaign, City, CityId, CityStage, PeopleId, ResourceAmounts, ResourceId, SpecialityId, Work, WorkCategory, WorkEffectId } from "@/core/types";
import { depositsNear } from "./suitability";
import { PEOPLE, cityById, effectSum, levelsOf, memsesId, ownerOfCity, peopleOf, stageOf, worksOf } from "./state";
import { CITY_STAGES, CROPS, SYNERGIES, WORKS, isField, isPlant, workDefinition } from "./works";

/** Part des habitants en âge de travailler. */
const WORKFORCE = 0.55;
const TAX_PER_HEAD = 0.007;

export type CityWarning = "food" | "water" | "housing" | "jobs" | "services" | "soil" | "unrest";
export interface WorkOutput {
  work: Work;
  /** Part de la production réelle, de 0 à 1,6 environ, et ce qui la fait. */
  rate: number;
  staffing: number;
  synergy: number;
  soil: number;
  water: number;
  yields: ResourceAmounts;
}
export interface CityReport {
  cityId: CityId;
  stage: CityStage;
  population: number;
  housing: number;
  /** Postes ouverts par métier, et habitants capables de les tenir. */
  jobs: Readonly<Record<PeopleId, number>>;
  jobCount: number;
  employment: number;
  services: { given: number; needed: number };
  slots: { used: number; total: number };
  lands: { used: number; total: number };
  outputs: readonly WorkOutput[];
  tax: number;
  upkeep: number;
  /** Production, puis besoins, par semaine. */
  yields: Readonly<Record<ResourceId, number>>;
  needs: { food: number; water: number };
  /** Eau de la province et de ses ouvrages, contre ce que la ville y prend. */
  water: { supply: number; demand: number };
  soil: number | null;
  speciality: SpecialityId | null;
  warnings: readonly CityWarning[];
}

const NOTHING: Readonly<Record<ResourceId, number>> = { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0 };
const NO_JOBS = Object.fromEntries(PEOPLE.map((id) => [id, 0])) as Record<PeopleId, number>;
const done = (works: readonly Work[]) => works.filter(({ level }) => level > 0);

/** Renfort venu des ouvrages voisins, en pour cent. */
export const synergyOf = (works: readonly Work[], { type }: Pick<Work, "type">): number => SYNERGIES.reduce((sum, { a, b, percent }) => sum + (a === type && levelsOf(works, b) > 0 ? percent : 0), 0);

const SPECIALITY: Readonly<Partial<Record<WorkCategory, SpecialityId>>> = {
  agricultural: "agricultural", summ: "agricultural", commercial: "commercial", industrial: "industrial", summat: "industrial", military: "military", scientific: "scientific", religious: "religious", administrative: "administrative",
};

/** La vocation d'une ville se lit dans ce qu'elle a bâti et dans sa terre : personne ne la choisit dans une liste. */
export function specialityOf(campaign: Pick<Campaign, "atlas" | "realm">, city: City, works: readonly Work[]): SpecialityId | null {
  const points: Partial<Record<SpecialityId, number>> = {};
  let total = 0;
  for (const { type, level } of done(works)) {
    const id = SPECIALITY[workDefinition(type).category];
    if (!id) continue;
    points[id] = (points[id] ?? 0) + level;
    total += level;
  }
  const best = (Object.entries(points) as [SpecialityId, number][]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (!best || total < 3 || best[1] / total < (total >= 12 ? 0.2 : 0.34)) return null;
  const land = campaign.realm.lands[city.landId]!;
  if (best[0] === "industrial" && levelsOf(works, "summatFacility") + levelsOf(works, "summatRefinery") === 0 && depositsNear(campaign.atlas, city.tile, 3).length >= 2) return "mining";
  if (best[0] === "military" && land.links.some(({ id }) => { const owner = campaign.realm.lands[id]!.ownerId; return owner !== null && owner !== land.ownerId; })) return "frontier";
  return best[0];
}

const cache = new WeakMap<Campaign, Map<CityId, CityReport>>();

/** Tout ce qu'une ville est et fait aujourd'hui. Rien n'y est enregistré : l'écran et les comptes lisent la même chose. */
export function reportCity(campaign: Campaign, id: CityId): CityReport {
  const reports = cache.get(campaign) ?? new Map<CityId, CityReport>();
  cache.set(campaign, reports);
  const known = reports.get(id);
  if (known) return known;
  const report = buildReport(campaign, id);
  reports.set(id, report);
  return report;
}

function buildReport(campaign: Campaign, id: CityId): CityReport {
  const { realm, capital, atlas } = campaign;
  const city = cityById(campaign, id);
  const works = worksOf(campaign, id);
  const landId = city?.landId ?? atlas.sites[id]!.provinceId;
  const land = realm.lands[landId]!;
  const isOwn = !city || ownerOfCity(campaign, city) === realm.playerId;
  const stage: CityStage = city ? stageOf(campaign, city) : (Math.min(4, Math.max(1, capital.level)) as CityStage);
  const room = CITY_STAGES[stage - 1]!;
  const population = city ? peopleOf(city) : Math.round(capital.population);
  const built = done(works);

  const jobs = { ...NO_JOBS };
  for (const { type, level } of built) for (const [group, count] of Object.entries(workDefinition(type).jobs) as [PeopleId, number][]) jobs[group] += count * level;
  // Les petits métiers qu'aucun ouvrage ne porte : la ville vit déjà d'elle-même.
  if (city) { jobs.workers += Math.round(city.homes * 0.2); jobs.farmers += Math.round(city.homes * 0.14); jobs.artisans += Math.round(city.homes * 0.05); jobs.merchants += Math.round(city.homes * 0.04); }
  const jobCount = PEOPLE.reduce((sum, group) => sum + jobs[group], 0);
  const workforce = population * WORKFORCE;
  const ready = (group: PeopleId) => (city ? city.people[group] * WORKFORCE * 1.6 : Infinity);
  const housing = city ? city.homes + effectSum(built, "housing") : population;
  const services = { given: 8 + effectSum(built, "services"), needed: Math.round((population / 260) * (0.8 + stage * 0.25)) };

  // L'eau : la province en donne, les puits et les condensateurs en ajoutent, les cultures et les maisons en prennent.
  const thrift = Math.min(60, effectSum(built, "waterThrift") + (isOwn ? boonOf(campaign, "waterEfficiency") : 0));
  const drawn = built.reduce((sum, { type, level, paused }) => sum + (paused ? 0 : workDefinition(type).water * level), 0) * (1 - thrift / 100);
  const demand = Math.round(drawn + (city ? population * WATER_PER_HEAD * 0.4 : 0));
  const supply = Math.round(18 + land.water * 0.9 + built.reduce((sum, { type, level }) => sum + (workDefinition(type).yields.water ?? 0) * level, 0));
  const waterShare = demand > supply ? Math.max(0.35, supply / demand) : 1;

  const bonus = effectSum(built, "output");
  const calm = land.revoltSince !== null || land.occupierId !== null ? 0.3 : 1;
  const outputs = built.map((work): WorkOutput => {
    const { jobs: posts, yields, category } = workDefinition(work.type);
    const wanted = (Object.entries(posts) as [PeopleId, number][]).map(([group, count]) => [group, count * work.level] as const);
    const all = wanted.reduce((sum, [, count]) => sum + count, 0);
    const staffing = all === 0 ? 1 : wanted.reduce((sum, [group, count]) => sum + count * Math.min(1, ready(group) / Math.max(1, jobs[group])), 0) / all;
    const synergy = synergyOf(built, work);
    const isCrop = CROPS.includes(work.type);
    const soil = isCrop ? 0.5 + work.soil / 200 : 1;
    const water = isCrop || workDefinition(work.type).water >= 8 ? waterShare : 1;
    const ground = work.type === "agriculturalEstate" && work.tile !== null ? 0.45 + atlas.ground.fertility[work.tile]! / 90 : 1;
    const rate = work.paused ? 0 : staffing * (1 + (synergy + (category === "water" ? 0 : bonus)) / 100) * soil * water * ground * calm;
    return { work, rate, staffing, synergy, soil, water, yields: Object.fromEntries((Object.entries(yields) as [ResourceId, number][]).map(([resource, amount]) => [resource, amount * work.level * rate])) };
  });
  const yields = { ...NOTHING };
  for (const output of outputs) for (const [resource, amount] of Object.entries(output.yields) as [ResourceId, number][]) yields[resource] += amount;

  const tax = city ? population * TAX_PER_HEAD * (0.4 + city.prosperity / 80) * (1 + effectSum(built, "tax") / 100) * calm : 0;
  const upkeep = built.reduce((sum, { type, level }) => sum + workDefinition(type).upkeep * level, 0);
  // Les jardins et les marchés des alentours nourrissent une partie de la ville.
  const local = Math.min(0.9, 0.45 + land.fertility / 200);
  const needs = city ? { food: population * FOOD_PER_HEAD * (1 - local), water: population * WATER_PER_HEAD * (1 - Math.min(0.9, 0.4 + land.water / 180)) } : { food: 0, water: 0 };
  const crops = works.filter(({ type, level }) => level > 0 && CROPS.includes(type));
  const soil = crops.length > 0 ? Math.round(crops.reduce((sum, work) => sum + work.soil, 0) / crops.length) : null;
  const employment = city ? clamp(jobCount / Math.max(1, workforce), 0, 1) : 1;
  const warnings: CityWarning[] = [];
  if (city) {
    if (isOwn && campaign.economy.streaks.food > 0) warnings.push("food");
    if (population > housing * 0.95) warnings.push("housing");
    if (employment < 0.6) warnings.push("jobs");
    if (services.given < services.needed * 0.7) warnings.push("services");
    if (city.stability < 35) warnings.push("unrest");
  }
  if (demand > supply) warnings.push("water");
  if (soil !== null && soil < 55) warnings.push("soil");
  return {
    cityId: id, stage, population, housing: Math.round(housing), jobs, jobCount: Math.round(jobCount), employment, services,
    slots: { used: works.filter(({ tile }) => tile === null).length, total: room.slots }, lands: { used: works.filter(({ tile }) => tile !== null).length, total: room.lands },
    outputs, tax, upkeep, yields, needs, water: { supply, demand }, soil, speciality: city ? specialityOf(campaign, city, works) : null, warnings,
  };
}

/* ---------- Ce que les villes changent pour l'empire ---------- */

const ownIds = (campaign: Campaign): readonly CityId[] => [
  ...(worksOf(campaign, memsesId(campaign)).length > 0 ? [memsesId(campaign)] : []),
  ...campaign.cities.list.filter((city) => city.ready <= campaign.day && ownerOfCity(campaign, city) === campaign.realm.playerId).map(({ id }) => id),
];

/** Production, besoins et entretien de toutes les villes de l'empire, pour une ressource. */
export function cityLines(campaign: Campaign, resource: ResourceId): { yields: number; needs: number; upkeep: number } {
  if (campaign.cities.list.length === 0 && campaign.cities.works.length === 0) return { yields: 0, needs: 0, upkeep: 0 };
  let yields = 0;
  let needs = 0;
  let upkeep = 0;
  for (const id of ownIds(campaign)) {
    const report = reportCity(campaign, id);
    yields += report.yields[resource] + (resource === "gold" ? report.tax : 0);
    if (resource === "food" || resource === "water") needs += report.needs[resource];
    if (resource === "gold") upkeep += report.upkeep;
  }
  return { yields, needs, upkeep };
}

/** Effet d'ouvrage réuni sur tout l'empire, pondéré par la main-d'œuvre. */
export const empireEffect = (campaign: Campaign, effect: WorkEffectId): number => {
  if (campaign.cities.works.length === 0) return 0;
  return ownIds(campaign).reduce((sum, id) => sum + reportCity(campaign, id).outputs.reduce((total, { work, staffing }) => total + (workDefinition(work.type).effects[effect] ?? 0) * work.level * (work.paused ? 0 : 0.4 + staffing * 0.6), 0), 0);
};

export const hasFields = (works: readonly Work[]): boolean => works.some(({ type, level }) => level > 0 && isField(type));
export const hasPlants = (works: readonly Work[]): boolean => works.some(({ type, level }) => level > 0 && isPlant(type));
export { WORKS };
