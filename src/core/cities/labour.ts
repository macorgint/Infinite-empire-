import type { BuildingType, Campaign, City, CityId, PeopleId, StaffPriority, StaffShortage, Work, WorkId, Workforce } from "@/core/types";
import { CROWN_JOBS } from "./catalogue";
import { crampedShare, lodgingOf, nextNobles, type Lodging } from "./housing";
import { PEOPLE, cityById, memsesId, worksOf } from "./state";
import { workDefinition } from "./works";

/*
 * La main-d'œuvre. Chaque habitant a un métier ; une part d'entre eux travaille ; chaque poste prend une
 * personne, et une seule. Les ouvrages prioritaires se servent d'abord, puis les autres à parts égales.
 */

/** Part des habitants qui peut tenir un poste. */
export const PARTICIPATION = 0.7;
/** Métiers qui s'apprennent : un chantier en demande avant de commencer. */
export const SKILLED: readonly PeopleId[] = ["artisans", "merchants", "scholars", "administrators", "soldiers", "clergy"];
/** Part des postes d'un ouvrage qu'il faut pouvoir pourvoir avant de le bâtir. */
const CORE_CREW = 0.3;
/** Réserve qu'une ville garde du métier qu'elle encourage, en part de ses bras. */
const FOCUS_SHARE = 0.05;

export type Posts = Readonly<Partial<Record<PeopleId, number>>>;
type Counts = Record<PeopleId, number>;
const ZERO = Object.fromEntries(PEOPLE.map((id) => [id, 0])) as Counts;
const none = (): Counts => ({ ...ZERO });
const each = (posts: Posts) => Object.entries(posts) as [PeopleId, number][];

export const NO_WORKFORCE: Workforce = { capital: none(), focus: {}, priorities: {} };

/** Petits métiers qu'aucun ouvrage ne porte. À Memses, ils suivent la population. */
const TOWN_TRADES: Posts = { workers: 0.2, farmers: 0.14, artisans: 0.05, merchants: 0.04 };
const CAPITAL_TRADES: Posts = { workers: 0.16, farmers: 0.1, artisans: 0.035, merchants: 0.03, scholars: 0.008, soldiers: 0.015, nobles: 0.008, clergy: 0.012, administrators: 0.012 };
const tradesOf = (campaign: Campaign, city: City | undefined): Counts => {
  const counts = none();
  const base = city ? city.homes : campaign.capital.population;
  for (const [id, share] of each(city ? TOWN_TRADES : CAPITAL_TRADES)) counts[id] = Math.round(base * share);
  return counts;
};

export const peopleIn = (campaign: Campaign, id: CityId): Readonly<Record<PeopleId, number>> => cityById(campaign, id)?.people ?? campaign.workforce.capital;
export const jobsOfWork = (type: WorkId, level = 1): Posts => Object.fromEntries(each(workDefinition(type).jobs).map(([id, count]) => [id, count * level]));
export const jobsOfCrown = (type: BuildingType, level = 1): Posts => Object.fromEntries(each(CROWN_JOBS[type]).map(([id, count]) => [id, count * level]));

export interface StaffedPost {
  /** Identifiant de l'ouvrage ou du bâtiment. */
  id: string;
  source: "work" | "building";
  type: WorkId | BuildingType;
  level: number;
  priority: StaffPriority | 0;
  wanted: Posts;
  staff: Posts;
  /** Part des postes pourvus, de 0 à 1. */
  rate: number;
}
export interface StaffPlan {
  population: number;
  /** Bras disponibles par métier, postes ouverts, postes pourvus, bras libres. */
  labour: Counts;
  jobs: Counts;
  assigned: Counts;
  free: Counts;
  /** Postes sans personne. */
  short: Counts;
  /** Bras retenus par les chantiers en cours. */
  reserved: Counts;
  /** Places d'apprentissage, et postes qu'ouvriront les chantiers en cours. */
  training: Counts;
  planned: Counts;
  posts: readonly StaffedPost[];
  totals: { labour: number; employed: number; unemployed: number; openings: number };
}

interface Entry { works: Campaign["cities"]["works"]; buildings: Campaign["capital"]["buildings"] | null; population: number; priorities: Workforce["priorities"]; plan: StaffPlan }
/** Un effectif ne dépend que des habitants, des ouvrages et des consignes : tant qu'ils ne changent pas, le même plan sert. */
const cache = new WeakMap<object, Map<CityId, Entry>>();
export function staffPlan(campaign: Campaign, cityId: CityId): StaffPlan {
  const { capital, cities, workforce: { priorities } } = campaign;
  const city = cityById(campaign, cityId);
  const people = city?.people ?? campaign.workforce.capital;
  const [buildings, population] = city ? [null, city.homes] : [capital.buildings, capital.population];
  const plans = cache.get(people) ?? new Map<CityId, Entry>();
  cache.set(people, plans);
  const known = plans.get(cityId);
  if (known && known.works === cities.works && known.buildings === buildings && known.population === population && known.priorities === priorities) return known.plan;
  const plan = buildPlan(campaign, cityId);
  plans.set(cityId, { works: cities.works, buildings, population, priorities, plan });
  return plan;
}

function buildPlan(campaign: Campaign, cityId: CityId): StaffPlan {
  const { workforce: { priorities }, capital } = campaign;
  const city = cityById(campaign, cityId);
  const works = worksOf(campaign, cityId);
  const isCapital = !city && cityId === memsesId(campaign);
  const people = peopleIn(campaign, cityId);
  const labour = none();
  for (const id of PEOPLE) labour[id] = Math.floor(people[id] * PARTICIPATION);

  const posts = [
    ...works.filter(({ level, paused }) => level > 0 && !paused).map(({ id, type, level }) => ({ id, source: "work" as const, type, level, wanted: jobsOfWork(type, level) })),
    ...(isCapital ? capital.buildings.filter(({ level }) => level > 0).map(({ id, type, level }) => ({ id, source: "building" as const, type, level, wanted: jobsOfCrown(type, level) })) : []),
  ].map((post) => ({ ...post, priority: priorities[post.id] ?? (0 as const) }));

  const jobs = none();
  const assigned = none();
  const trades = tradesOf(campaign, city);
  const staffed = new Map<string, Counts>(posts.map(({ id }) => [id, none()]));
  for (const group of PEOPLE) {
    let left = labour[group];
    jobs[group] = trades[group] + posts.reduce((sum, { wanted }) => sum + (wanted[group] ?? 0), 0);
    for (const rank of [1, 0, -1] as const) {
      const queue = posts.filter(({ priority, wanted }) => priority === rank && (wanted[group] ?? 0) > 0);
      // Les petits métiers se servent avec les ouvrages ordinaires.
      const wanted = queue.reduce((sum, post) => sum + post.wanted[group]!, 0) + (rank === 0 ? trades[group] : 0);
      if (wanted === 0) continue;
      const share = Math.min(1, left / wanted);
      let given = rank === 0 ? Math.floor(trades[group] * share) : 0;
      for (const post of queue) {
        const count = Math.floor(post.wanted[group]! * share);
        staffed.get(post.id)![group] = count;
        given += count;
      }
      left -= given;
      assigned[group] += given;
    }
  }

  const reserved = none();
  const planned = none();
  const training = none();
  const projects: Posts[] = [...works.filter(({ project }) => project !== null).map(({ type }) => jobsOfWork(type)), ...(isCapital ? capital.buildings.filter(({ project }) => project !== null).map(({ type }) => jobsOfCrown(type)) : [])];
  for (const wanted of projects) {
    for (const [group, count] of each(wanted)) planned[group] += count;
    for (const [group, count] of each(crewFor(wanted))) reserved[group] += count;
  }
  for (const { type, level, paused } of works) if (level > 0 && !paused) for (const [group, count] of each(workDefinition(type).trains)) training[group] += count * level;

  const free = none();
  const short = none();
  for (const id of PEOPLE) {
    free[id] = Math.max(0, labour[id] - assigned[id] - reserved[id]);
    short[id] = Math.max(0, jobs[id] - labour[id]);
  }
  const total = (counts: Counts) => PEOPLE.reduce((sum, id) => sum + counts[id], 0);
  const employed = total(assigned);
  return {
    population: city ? PEOPLE.reduce((sum, id) => sum + people[id], 0) : Math.round(capital.population), labour, jobs, assigned, free, short, reserved, training, planned,
    posts: posts.map((post) => {
      const staff = staffed.get(post.id)!;
      const wanted = each(post.wanted).reduce((sum, [, count]) => sum + count, 0);
      return { ...post, staff: Object.fromEntries(each(post.wanted).map(([group]) => [group, staff[group]])), rate: wanted === 0 ? 1 : each(post.wanted).reduce((sum, [group]) => sum + staff[group], 0) / wanted };
    }),
    totals: { labour: total(labour), employed, unemployed: Math.max(0, total(labour) - employed), openings: total(short) },
  };
}

/* ---------- Ce qu'un chantier demande ---------- */

/** Équipe qualifiée qu'il faut avoir sous la main avant de bâtir. */
export const crewFor = (jobs: Posts): Posts => Object.fromEntries(each(jobs).filter(([group]) => SKILLED.includes(group)).map(([group, count]) => [group, Math.ceil((count * CORE_CREW) / 5) * 5]));

/** Personnes qui manquent, métier par métier ; nul quand l'équipe est là. */
export function crewShortage(campaign: Campaign, cityId: CityId, jobs: Posts): StaffShortage | null {
  const { free } = staffPlan(campaign, cityId);
  const missing = each(crewFor(jobs)).map(([group, count]) => [group, count - free[group]] as const).filter(([, count]) => count > 0);
  return missing.length === 0 ? null : Object.fromEntries(missing);
}

/** Ouvrages qui forment à ce métier, du plus simple au plus savant. */
export const schoolsFor = (group: PeopleId, works: readonly { id: WorkId; trains: Posts }[]): readonly WorkId[] =>
  works.filter(({ trains }) => (trains[group] ?? 0) > 0).toSorted((a, b) => a.trains[group]! - b.trains[group]!).map(({ id }) => id);

/* ---------- Les métiers changent ---------- */

const PACE = 0.14;
/** Ce que la ville voudrait : ses postes, ses chantiers, ses écoles et le métier qu'elle encourage. */
export function wantedPeople(plan: StaffPlan, focus: PeopleId | undefined): Counts {
  const wanted = none();
  for (const id of PEOPLE) wanted[id] = plan.jobs[id] + plan.planned[id] + plan.training[id] + (focus === id ? Math.round(plan.totals.labour * FOCUS_SHARE) : 0);
  return wanted;
}
/**
 * Répartit les habitants entre les métiers : une petite part change chaque semaine, davantage là où une école enseigne.
 * La noblesse n'est pas un métier : son nombre vient des résidences et du trône, jamais des postes ouverts.
 */
export function shiftPeople(people: Readonly<Record<PeopleId, number>>, plan: StaffPlan, all: number, focus: PeopleId | undefined, nobles: number, lodging: Lodging): Counts {
  const total = Math.max(0, all - nobles);
  const wanted = { ...wantedPeople(plan, focus), nobles: 0 };
  const posts = PEOPLE.reduce((sum, id) => sum + wanted[id], 0);
  const before = PEOPLE.reduce((sum, id) => sum + people[id], 0) - people.nobles;
  const next = none();
  for (const id of PEOPLE) {
    if (id === "nobles") continue;
    const now = before > 0 ? people[id] / before : id === "workers" ? 1 : 0;
    const goal = posts > 0 ? wanted[id] / posts : now;
    const pace = goal > now ? Math.min(0.32, PACE + (plan.training[id] > 0 ? 0.06 + plan.training[id] / 4_000 : 0) + (focus === id ? 0.04 : 0)) * (1 - 0.4 * crampedShare(lodging, people, id)) : PACE;
    next[id] = Math.max(0, Math.round(total * (now + (goal - now) * pace)));
  }
  next.workers = Math.max(0, next.workers + total - PEOPLE.reduce((sum, id) => sum + next[id], 0));
  next.nobles = nobles;
  return next;
}

/** Métiers de Memses au premier jour, ou dans une partie qui n'en avait pas : ses postes ouverts, à l'échelle de sa population. */
export function firstPeople(campaign: Campaign): Counts {
  const { population } = campaign.capital;
  const plan = staffPlan({ ...campaign, workforce: { ...NO_WORKFORCE, focus: {}, priorities: {} } }, memsesId(campaign));
  const sum = PEOPLE.reduce((all, id) => all + plan.jobs[id], 0);
  const counts = none();
  for (const id of PEOPLE) counts[id] = Math.round((population * plan.jobs[id]) / Math.max(1, sum));
  counts.workers = Math.max(0, counts.workers + Math.round(population) - PEOPLE.reduce((all, id) => all + counts[id], 0));
  return counts;
}
export const settleWorkforce = (campaign: Campaign): Campaign => ({ ...campaign, workforce: { ...campaign.workforce, capital: firstPeople(campaign) } });

/** Une semaine de Memses : ses métiers suivent sa population et ses besoins. */
export function advanceCapitalPeople(campaign: Campaign): Campaign {
  const id = memsesId(campaign);
  const { workforce, capital, cities } = campaign;
  const people = shiftPeople(workforce.capital, staffPlan(campaign, id), Math.round(capital.population), workforce.focus[id], nextNobles(campaign, id, capital.population), lodgingOf(campaign, id));
  // Un ouvrage démoli n'a plus d'ordre de service.
  const known = new Set([...cities.works.map((work) => work.id), ...capital.buildings.map((building) => building.id)]);
  const kept = Object.entries(workforce.priorities).filter(([key]) => known.has(key));
  return { ...campaign, workforce: { ...workforce, capital: people, priorities: kept.length === Object.keys(workforce.priorities).length ? workforce.priorities : Object.fromEntries(kept) } };
}

/* ---------- Les ordres du joueur ---------- */

export function setPriority(campaign: Campaign, id: string, priority: StaffPriority | 0): Campaign {
  const { [id]: before, ...others } = campaign.workforce.priorities;
  return (before ?? 0) === priority ? campaign : { ...campaign, workforce: { ...campaign.workforce, priorities: priority === 0 ? others : { ...others, [id]: priority } } };
}
export function setFocus(campaign: Campaign, cityId: CityId, group: PeopleId | null): Campaign {
  if (group === "nobles") return campaign;
  const { [cityId]: before, ...others } = campaign.workforce.focus;
  return (before ?? null) === group ? campaign : { ...campaign, workforce: { ...campaign.workforce, focus: group === null ? others : { ...others, [cityId]: group } } };
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
export const isSoundWorkforce = (workforce: Workforce | undefined): boolean =>
  !!workforce && !!workforce.capital && !!workforce.focus && !!workforce.priorities && PEOPLE.every((id) => isCount(workforce.capital[id])) && Object.values(workforce.focus).every((id) => PEOPLE.includes(id)) &&
  Object.values(workforce.priorities).every((value) => value === 1 || value === -1);

export const staffRate = (campaign: Campaign, cityId: CityId, id: string): number => staffPlan(campaign, cityId).posts.find((post) => post.id === id)?.rate ?? 1;
export type { Work };
