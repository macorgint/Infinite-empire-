import { rulesOf } from "@/core/difficulty";
import { editLand, withRealm } from "@/core/realm/edit";
import { clamp, landOf, landsOf } from "@/core/realm/query";
import type { Campaign, City, Factor, GrowthFactorId, Vitals } from "@/core/types";
import { boonOf } from "@/core/empire/boons";
import { technology } from "@/core/research/technologies";
import { lodgingOf, nextNobles } from "./housing";
import { shiftPeople } from "./labour";
import { reportCity, type CityReport } from "./report";
import { citiesOf, effectSum, memsesId, ownerOfCity, peopleOf, worksOf } from "./state";

/** À l'étranger, les villes mangent au grenier de leur cour : quand il est vide, elles ont faim. */
const isStarving = (campaign: Campaign, city: City): boolean => {
  const owner = ownerOfCity(campaign, city);
  return owner !== null && owner !== campaign.realm.playerId && (campaign.realm.kingdoms[owner]?.stocks.food ?? 1) <= 0;
};

export type MoodFactorId = "calm" | "food" | "water" | "housing" | "standards" | "employment" | "services" | "order" | "province" | "prosperity" | "soil";

/** Ce que ressentent les habitants, raison par raison. Un manque pèse, il ne vide jamais une ville d'un coup. */
export function moodFactors(campaign: Campaign, city: City, report: CityReport): readonly { id: MoodFactorId; points: number }[] {
  const land = landOf(campaign.realm, city.landId);
  const isOwn = ownerOfCity(campaign, city) === campaign.realm.playerId;
  const { streaks } = campaign.economy;
  const { hardship } = rulesOf(campaign).population;
  const crowd = report.population / Math.max(1, report.housing);
  const care = report.services.given / Math.max(1, report.services.needed);
  return ([
    { id: "calm", points: 50 },
    { id: "food", points: isOwn ? (streaks.food > 0 ? -Math.min(26, 8 + streaks.food * 4) : 5) : land.damage > 40 ? -10 : isStarving(campaign, city) ? -16 : 4 },
    { id: "water", points: (isOwn && streaks.water > 0 ? -Math.min(24, 8 + streaks.water * 4) : 3) - (report.water.demand > report.water.supply ? Math.min(14, (report.water.demand / report.water.supply - 1) * 30) : 0) },
    { id: "housing", points: crowd > 1 ? -Math.min(20, (crowd - 1) * 60 + 4) : crowd > 0.92 ? -2 : 4 },
    { id: "standards", points: clamp((report.lodging.standard - 50) * 0.28, -8, 9) },
    { id: "employment", points: (report.employment - 0.7) * 28 },
    { id: "services", points: clamp((care - 0.8) * 18, -14, 12) },
    { id: "order", points: Math.min(12, effectSum(worksOf(campaign, city.id), "order") * 0.6) },
    { id: "province", points: (land.stability - 50) * 0.18 - land.damage * 0.12 - (land.revoltSince !== null ? 15 : 0) },
    { id: "prosperity", points: (city.prosperity - 50) * 0.16 },
  ] satisfies { id: MoodFactorId; points: number }[]).map(({ id, points }) => ({ id, points: Math.round(points < 0 ? points * hardship : points) })).filter(({ points }) => points !== 0);
}

/** Envie de venir s'installer, de 0 à 1. */
export function attractionOf(campaign: Campaign, city: City, report: CityReport): number {
  const room = clamp((report.lodging.open - report.population) / Math.max(200, report.housing), 0, 1);
  const pull = 0.25 + (city.satisfaction - 45) / 90 + (city.prosperity - 40) / 180 + Math.min(0.25, effectSum(worksOf(campaign, city.id), "attraction") / 100) + (report.jobCount > report.population * 0.55 ? 0.15 : 0) + clamp((report.lodging.standard - 50) / 200, -0.06, 0.1);
  return room === 0 ? 0 : clamp(pull * Math.min(1, room * 4), 0, 1);
}

const toward = (from: number, to: number, share: number) => Math.round((from + (to - from) * share) * 10) / 10;

/** Soins qu'un royaume sait donner, de 0 à 40 environ : la médecine se compte en vies. */
export function careOf(campaign: Campaign, city: City): number {
  const owner = campaign.realm.lands[city.landId]!.ownerId;
  if (owner === campaign.realm.playerId) return Math.min(40, boonOf(campaign, "health"));
  const techs = owner ? campaign.realm.kingdoms[owner]?.techs ?? [] : [];
  return Math.min(40, techs.filter((id) => technology(id)?.branch === "medicine").length * 8);
}

export interface CityVitals extends Vitals {
  /** Variation de la semaine, en pour cent, et ses causes. */
  rate: number;
  causes: readonly Factor<GrowthFactorId>[];
  /** Part des arrivées qui vient des autres provinces. */
  far: number;
}
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Naissances, décès, arrivées et départs de la semaine à venir. L'écran montre ce calcul, et la semaine l'applique. */
export function cityVitals(campaign: Campaign, city: City, report: CityReport = reportCity(campaign, city.id)): CityVitals {
  const land = landOf(campaign.realm, city.landId);
  const total = peopleOf(city);
  const { satisfaction } = city;
  const isOwn = ownerOfCity(campaign, city) === campaign.realm.playerId;
  const { streaks } = campaign.economy;
  const pull = attractionOf(campaign, city, report);
  // La place libre, la taille de la ville et la province fixent le pas : jamais une foule en une nuit.
  const near = Math.max(0, land.population - 3_000) * 0.008;
  // Les autres provinces du royaume envoient aussi des familles vers une ville qui promet.
  const others = landsOf(campaign.realm, land.ownerId ?? "").reduce((sum, { id, population }) => sum + (id !== land.id && population > 5_000 ? population : 0), 0);
  const far = Math.min(60, others * 0.0006);
  // Des voyageurs de passage restent toujours, plus nombreux dans une ville déjà vivante.
  const drifters = 9 + total * 0.008;
  const room = report.lodging.open - total;
  const arrivals = pull > 0 ? Math.max(0, Math.min(room * 0.16, total * 0.05 + 26, near + far + drifters)) * pull : 0;
  const hunger = isOwn ? Math.min(4, streaks.food) : land.damage > 40 ? 1 : isStarving(campaign, city) ? 3 : 0;
  const thirst = (isOwn ? Math.min(4, streaks.water) : 0) + (report.water.demand > report.water.supply ? 1 : 0);
  const crowd = Math.max(0, total / Math.max(1, report.housing) - 1);
  // Chaque cause vaut un pourcentage des habitants.
  const birthCauses = { births: 0.56, satisfaction: (satisfaction - 50) * 0.006, standards: (report.lodging.standard - 50) * 0.002 };
  const deathCauses = { deaths: 0.28, health: -careOf(campaign, city) * 0.004, crowding: Math.min(0.2, crowd * 0.8), foodShortage: hunger * 0.12, waterShortage: thirst * 0.07 };
  const leaving = {
    satisfaction: satisfaction < 35 ? 0.6 + (35 - satisfaction) / 15 : 0, crowding: crowd > 0 ? Math.min(1.2, 0.15 + crowd * 5) : 0, employment: report.employment < 0.35 ? (0.35 - report.employment) * 1.2 : 0,
    foodShortage: hunger > 1 ? hunger * 0.12 : 0, waterShortage: thirst > 1 ? thirst * 0.06 : 0,
  };
  const sum = (causes: Record<string, number>) => Object.values(causes).reduce((all, value) => all + value, 0);
  let births = Math.round((total * Math.max(0.1, sum(birthCauses))) / 100);
  const deaths = Math.round((total * Math.max(0.08, sum(deathCauses))) / 100);
  const departures = Math.round((total * Math.min(2, sum(leaving))) / 100);
  // Sans toit libre, les jeunes ménages attendent.
  births = Math.min(births, deaths + departures + Math.max(0, room));
  const causes: Partial<Record<GrowthFactorId, number>> = {};
  const add = (group: Record<string, number>, sign: 1 | -1) => { for (const [id, value] of Object.entries(group)) causes[id as GrowthFactorId] = (causes[id as GrowthFactorId] ?? 0) + value * sign; };
  add(birthCauses, 1);
  add(deathCauses, -1);
  add(leaving, -1);
  causes.migration = (arrivals * 100) / Math.max(1, total);
  const rate = round2(((births - deaths + Math.round(arrivals) - departures) * 100) / Math.max(1, total));
  const listed = (Object.entries(causes) as [GrowthFactorId, number][]).map(([id, value]) => ({ id, points: round2(value) })).filter(({ points }) => points !== 0);
  const gap = round2(rate - listed.reduce((all, { points }) => all + points, 0));
  return { births, deaths, arrivals: Math.round(arrivals), departures, rate, causes: Math.abs(gap) >= 0.03 ? [...listed, { id: "limit", points: gap }] : listed, far: far / (near + far + drifters) };
}

/** Une semaine dans la vie d'une ville : son humeur, sa richesse, ses naissances, ses morts et ceux qui vont et viennent. */
export function advanceCity(campaign: Campaign, city: City, week: number): Campaign {
  const report = reportCity(campaign, city.id);
  const land = landOf(campaign.realm, city.landId);
  const mood = clamp(moodFactors(campaign, city, report).reduce((sum, { points }) => sum + points, 0), 0, 100);
  const satisfaction = toward(city.satisfaction, mood, 0.12);
  const trade = report.outputs.reduce((sum, { work, rate }) => sum + (work.type === "royalMarket" || work.type === "merchantQuarter" || work.type === "tradeExchange" || work.type === "commercialPort" ? 4 * rate * work.level : work.type === "caravanserai" ? 3 : 0), 0);
  const wealth = clamp(24 + report.employment * 26 + Math.min(26, trade) + land.infrastructure * 0.1 + report.stage * 3 + (satisfaction - 50) * 0.2, 0, 100);
  const prosperity = toward(city.prosperity, wealth, 0.1);
  const calm = clamp(30 + satisfaction * 0.4 + land.stability * 0.2 + Math.min(20, effectSum(worksOf(campaign, city.id), "order")), 0, 100);
  const stability = toward(city.stability, calm, 0.12);

  const total = peopleOf(city);
  const vitals = cityVitals(campaign, city, report);
  const moved = vitals.arrivals - vitals.departures;
  const after = Math.max(200, total + vitals.births - vitals.deaths + moved);
  const strained = report.warnings.length > 0 ? week : city.strained;
  const people = shiftPeople(city.people, report.staff, after, campaign.workforce.focus[city.id], nextNobles(campaign, city.id, after), report.lodging);
  const next = { ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((other) => (other.id === city.id ? { ...other, people, satisfaction, prosperity, stability, moved, strained } : other)) } };
  if (moved === 0) return next;
  const away = moved > 0 ? Math.round(moved * vitals.far) : 0;
  const realm = editLand(next.realm, city.landId, { population: Math.max(0, land.population - moved + away) });
  if (away === 0) return withRealm(next, realm);
  const source = landsOf(campaign.realm, land.ownerId ?? "").filter(({ id }) => id !== land.id).reduce((best, other) => (other.population > best.population ? other : best));
  return withRealm(next, editLand(realm, source.id, { population: Math.max(0, source.population - away) }));
}

/** Entre deux villes d'un même empire, on part de celle où l'on vit mal vers celle où l'on vit mieux. */
export function moveBetweenCities(campaign: Campaign, playerId: string): Campaign {
  const cities = citiesOf(campaign, playerId).filter(({ ready }) => ready <= campaign.day);
  if (cities.length < 2) return campaign;
  const ranked = cities.map((city) => ({ city, pull: attractionOf(campaign, city, reportCity(campaign, city.id)) })).sort((a, b) => a.pull - b.pull || a.city.id.localeCompare(b.city.id));
  const from = ranked[0]!;
  const to = ranked.at(-1)!;
  if (to.pull - from.pull < 0.2 || from.city.satisfaction >= to.city.satisfaction) return campaign;
  const count = Math.round(Math.min(peopleOf(from.city) * 0.006, 60));
  if (count < 1 || from.city.people.workers < count) return campaign;
  const shift = (city: City, amount: number): City => ({ ...city, moved: city.moved + amount, people: { ...city.people, workers: city.people.workers + amount } });
  return { ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((city) => (city.id === from.city.id ? shift(city, -count) : city.id === to.city.id ? shift(city, count) : city)) } };
}

/** Memses et les autres villes échangent aussi des familles : on quitte une capitale pleine, ou une ville où l'on vit mal. */
export function moveWithCapital(campaign: Campaign): Campaign {
  const { capital, workforce, realm, economy } = campaign;
  const cities = citiesOf(campaign, realm.playerId).filter(({ ready }) => ready <= campaign.day);
  if (cities.length === 0) return campaign;
  const lodging = lodgingOf(campaign, memsesId(campaign));
  const fill = capital.population / Math.max(1, lodging.open);
  const ranked = cities.map((city) => ({ city, pull: attractionOf(campaign, city, reportCity(campaign, city.id)) })).sort((a, b) => b.pull - a.pull || a.city.id.localeCompare(b.city.id));
  const best = ranked[0]!;
  const worst = ranked.at(-1)!.city;
  const room = (city: City) => Math.max(0, reportCity(campaign, city.id).lodging.open - peopleOf(city));
  const send = (city: City, amount: number): Campaign => ({
    ...campaign, capital: { ...capital, population: capital.population - amount }, workforce: { ...workforce, capital: { ...workforce.capital, workers: workforce.capital.workers - amount } },
    cities: { ...campaign.cities, list: campaign.cities.list.map((one) => (one.id === city.id ? { ...one, moved: one.moved + amount, people: { ...one.people, workers: one.people.workers + amount } } : one)) },
  });
  if (fill > 0.95 && best.pull > 0.3) {
    const count = Math.round(Math.min(capital.population * 0.004, 60, room(best.city), workforce.capital.workers * 0.1));
    return count > 0 ? send(best.city, count) : campaign;
  }
  if (worst.satisfaction < 35 && economy.satisfaction > worst.satisfaction + 10 && fill < 0.95) {
    const count = Math.round(Math.min(peopleOf(worst) * 0.005, 60, worst.people.workers * 0.1));
    return count > 0 ? send(worst, -count) : campaign;
  }
  return campaign;
}
