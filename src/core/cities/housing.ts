import { reportCapital } from "@/core/capital/effects";
import { reignOf } from "@/core/dynasty/query";
import { greatHouses } from "@/core/families/houses";
import type { Campaign, CityId, HomeClass, PeopleId, WorkId } from "@/core/types";
import { PEOPLE, cityById, ownerOfCity, worksOf } from "./state";
import { workDefinition } from "./works";

/*
 * Les logements ont une classe. Chacun cherche d'abord un toit fait pour son métier ; à défaut, il se serre
 * ailleurs et vit moins bien. Une seule porte reste fermée : les résidences nobles n'accueillent que la noblesse,
 * et aucun autre logement n'en fait naître.
 */
export const HOME_CLASSES: readonly HomeClass[] = ["common", "basic", "artisan", "advanced", "scholarly", "noble"];
/** Classe des logements de chaque ouvrage qui en offre. */
export const HOMES_OF: Readonly<Partial<Record<WorkId, HomeClass>>> = {
  workerHousing: "basic", agriculturalSettlement: "basic", industrialHousing: "basic", protectedHousing: "basic", artisanQuarter: "artisan", merchantQuarter: "artisan",
  residentialComplex: "advanced", habitatTower: "advanced", harmonicDistrict: "advanced", scholarsQuarter: "scholarly", nobleResidence: "noble", governorResidence: "noble", hallOfLineages: "noble",
};
/** Métiers pour qui chaque classe est faite. Les vieux quartiers mêlent tout le monde. */
export const SUITED: Readonly<Record<HomeClass, readonly PeopleId[]>> = {
  common: ["workers", "farmers", "soldiers", "clergy", "artisans", "merchants", "scholars", "administrators"], basic: ["workers", "farmers", "soldiers"], artisan: ["artisans", "merchants"],
  advanced: ["artisans", "merchants", "administrators", "scholars", "clergy"], scholarly: ["scholars", "administrators", "clergy"], noble: ["nobles"],
};
/** Confort de chaque classe, de 0 à 100. Un vieux quartier vaut juste la moyenne. */
export const COMFORT: Readonly<Record<HomeClass, number>> = { common: 50, basic: 44, artisan: 58, advanced: 74, scholarly: 72, noble: 92 };
const CRAMPED = 36;
const HOMELESS = 10;
/** Appartements de la cour, par niveau du palais : Memses loge déjà une partie de sa noblesse. */
const PALACE_ROOMS = 340;

/** Ordre dans lequel chaque métier cherche un toit. */
const SEARCH: Readonly<Record<PeopleId, readonly HomeClass[]>> = {
  nobles: ["noble", "common", "advanced", "artisan", "basic", "scholarly"], scholars: ["scholarly", "advanced", "common", "artisan", "basic"], administrators: ["advanced", "scholarly", "common", "artisan", "basic"],
  clergy: ["common", "scholarly", "advanced", "artisan", "basic"], artisans: ["artisan", "advanced", "common", "scholarly", "basic"], merchants: ["artisan", "advanced", "common", "scholarly", "basic"],
  soldiers: ["basic", "common", "artisan", "advanced", "scholarly"], farmers: ["basic", "common", "artisan", "advanced", "scholarly"], workers: ["basic", "common", "artisan", "advanced", "scholarly"],
};
const ORDER: readonly PeopleId[] = ["nobles", "scholars", "administrators", "artisans", "merchants", "clergy", "soldiers", "farmers", "workers"];
const SKILLS: ReadonlySet<PeopleId> = new Set(["scholars", "administrators", "artisans", "merchants"]);

export interface Lodging {
  homes: readonly { id: HomeClass; capacity: number; used: number; free: number }[];
  capacity: number;
  /** Places ouvertes à tous, résidences nobles vides exclues. */
  open: number;
  /** Habitants logés dans une maison qui ne convient pas à leur métier. */
  cramped: Readonly<Partial<Record<PeopleId, number>>>;
  homeless: number;
  /** Niveau de vie moyen, de 0 à 100 ; 50 est l'ordinaire. */
  standard: number;
}

/** Places de chaque classe dans une ville, chantiers non compris. */
export function homesIn(campaign: Campaign, cityId: CityId): Record<HomeClass, number> {
  const city = cityById(campaign, cityId);
  const homes: Record<HomeClass, number> = { common: 0, basic: 0, artisan: 0, advanced: 0, scholarly: 0, noble: 0 };
  let built = 0;
  for (const { type, level } of worksOf(campaign, cityId)) {
    const places = (workDefinition(type).effects.housing ?? 0) * level;
    homes[HOMES_OF[type] ?? "basic"] += places;
    built += places;
  }
  if (city) return { ...homes, common: city.homes };
  const { capital } = campaign;
  const old = Math.max(0, reportCapital(capital).housing - built);
  const court = Math.min(old, capital.buildings.reduce((sum, { type, level }) => sum + (type === "palace" ? level * PALACE_ROOMS : 0), 0));
  return { ...homes, common: old - court, noble: homes.noble + court };
}

/** Loge chaque habitant, du métier le plus exigeant au plus souple. */
export function lodgingOf(campaign: Campaign, cityId: CityId): Lodging {
  const people = cityById(campaign, cityId)?.people ?? campaign.workforce.capital;
  const capacity = homesIn(campaign, cityId);
  const free = { ...capacity };
  const cramped: Partial<Record<PeopleId, number>> = {};
  let homeless = 0;
  let comfort = 0;
  let total = 0;
  for (const group of ORDER) {
    let left = people[group];
    total += left;
    for (const id of SEARCH[group]) {
      const count = Math.min(left, free[id]);
      if (count <= 0) continue;
      free[id] -= count;
      left -= count;
      const isCramped = (id === "basic" && SKILLS.has(group)) || (group === "nobles" && id !== "noble");
      if (isCramped) cramped[group] = (cramped[group] ?? 0) + count;
      comfort += count * (isCramped ? CRAMPED : COMFORT[id]);
    }
    homeless += left;
    comfort += left * HOMELESS;
  }
  const all = HOME_CLASSES.reduce((sum, id) => sum + capacity[id], 0);
  return {
    homes: HOME_CLASSES.map((id) => ({ id, capacity: Math.round(capacity[id]), used: Math.round(capacity[id] - free[id]), free: Math.round(free[id]) })),
    capacity: Math.round(all), open: Math.round(all - free.noble), cramped, homeless: Math.round(homeless), standard: total > 0 ? Math.round(comfort / total) : COMFORT.common,
  };
}

/** Un métier savant s'apprend moins vite dans une ville qui n'a que des dortoirs à offrir. */
export const crampedShare = ({ cramped }: Lodging, people: Readonly<Record<PeopleId, number>>, group: PeopleId): number => (cramped[group] ?? 0) / Math.max(1, people[group]);

/* ---------- La noblesse ---------- */

/** Ce qui fait entrer des familles dans la noblesse, cause par cause, en personnes par semaine. */
export function ennoblement(campaign: Campaign, cityId: CityId): { rooms: number; pace: number; factors: readonly { id: "custom" | "legitimacy" | "houses"; points: number }[] } {
  const noble = lodgingOf(campaign, cityId).homes.find(({ id }) => id === "noble")!;
  const city = cityById(campaign, cityId);
  const isOwn = !city || ownerOfCity(campaign, city) === campaign.realm.playerId;
  const factors = [
    { id: "custom" as const, points: 3 },
    { id: "legitimacy" as const, points: Math.round((isOwn ? reignOf(campaign.dynasty).legitimacy : 55) * 0.09) },
    { id: "houses" as const, points: isOwn ? Math.min(8, greatHouses(campaign.families).length) : 5 },
  ];
  return { rooms: noble.free, pace: Math.min(noble.free, factors.reduce((sum, { points }) => sum + points, 0)), factors };
}
/** Nobles de la ville la semaine prochaine : sans résidence libre, leur nombre ne monte pas. */
export function nextNobles(campaign: Campaign, cityId: CityId, total: number): number {
  const people = cityById(campaign, cityId)?.people ?? campaign.workforce.capital;
  return Math.min(Math.round(total * 0.12), people.nobles + ennoblement(campaign, cityId).pace);
}
export const isPeople = (id: string): id is PeopleId => PEOPLE.includes(id as PeopleId);
