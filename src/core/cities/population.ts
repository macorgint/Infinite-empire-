import { editLand, withRealm } from "@/core/realm/edit";
import { clamp, landOf, landsOf } from "@/core/realm/query";
import type { Campaign, City, PeopleId } from "@/core/types";
import { reportCity, type CityReport } from "./report";
import { PEOPLE, citiesOf, effectSum, ownerOfCity, peopleOf, worksOf } from "./state";

export type MoodFactorId = "calm" | "food" | "water" | "housing" | "employment" | "services" | "order" | "province" | "prosperity" | "soil";

/** Ce que ressentent les habitants, raison par raison. Un manque pèse, il ne vide jamais une ville d'un coup. */
export function moodFactors(campaign: Campaign, city: City, report: CityReport): readonly { id: MoodFactorId; points: number }[] {
  const land = landOf(campaign.realm, city.landId);
  const isOwn = ownerOfCity(campaign, city) === campaign.realm.playerId;
  const { streaks } = campaign.economy;
  const crowd = report.population / Math.max(1, report.housing);
  const care = report.services.given / Math.max(1, report.services.needed);
  return ([
    { id: "calm", points: 50 },
    { id: "food", points: isOwn ? (streaks.food > 0 ? -Math.min(26, 8 + streaks.food * 4) : 5) : land.damage > 40 ? -10 : 4 },
    { id: "water", points: (isOwn && streaks.water > 0 ? -Math.min(24, 8 + streaks.water * 4) : 3) - (report.water.demand > report.water.supply ? Math.min(14, (report.water.demand / report.water.supply - 1) * 30) : 0) },
    { id: "housing", points: crowd > 1 ? -Math.min(20, (crowd - 1) * 60 + 4) : crowd > 0.92 ? -2 : 4 },
    { id: "employment", points: (report.employment - 0.7) * 28 },
    { id: "services", points: clamp((care - 0.8) * 18, -14, 12) },
    { id: "order", points: Math.min(12, effectSum(worksOf(campaign, city.id), "order") * 0.6) },
    { id: "province", points: (land.stability - 50) * 0.18 - land.damage * 0.12 - (land.revoltSince !== null ? 15 : 0) },
    { id: "prosperity", points: (city.prosperity - 50) * 0.16 },
  ] satisfies { id: MoodFactorId; points: number }[]).map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
}

/** Envie de venir s'installer, de 0 à 1. */
export function attractionOf(campaign: Campaign, city: City, report: CityReport): number {
  const room = clamp((report.housing - report.population) / Math.max(200, report.housing), 0, 1);
  const pull = 0.25 + (city.satisfaction - 45) / 90 + (city.prosperity - 40) / 180 + Math.min(0.25, effectSum(worksOf(campaign, city.id), "attraction") / 100) + (report.jobCount > report.population * 0.55 ? 0.15 : 0);
  return room === 0 ? 0 : clamp(pull * Math.min(1, room * 4), 0, 1);
}

const toward = (from: number, to: number, share: number) => Math.round((from + (to - from) * share) * 10) / 10;

/** Répartit les habitants entre les métiers : on suit les postes ouverts, une petite part chaque semaine. */
function shiftPeople(people: City["people"], jobs: CityReport["jobs"], total: number): Record<PeopleId, number> {
  const posts = PEOPLE.reduce((sum, id) => sum + jobs[id], 0);
  const before = PEOPLE.reduce((sum, id) => sum + people[id], 0);
  const next = {} as Record<PeopleId, number>;
  for (const id of PEOPLE) {
    const now = before > 0 ? people[id] / before : id === "workers" ? 1 : 0;
    const wanted = posts > 0 ? jobs[id] / posts : now;
    next[id] = Math.max(0, Math.round(total * (now + (wanted - now) * 0.14)));
  }
  next.workers = Math.max(0, next.workers + total - PEOPLE.reduce((sum, id) => sum + next[id], 0));
  return next;
}

/** Une semaine dans la vie d'une ville : son humeur, sa richesse, ses naissances et ceux qui arrivent. */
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
  const pull = attractionOf(campaign, city, report);
  // La place libre, la taille de la ville et la province fixent le pas : jamais une foule en une nuit.
  const near = Math.max(0, land.population - 3_000) * 0.008;
  const others = landsOf(campaign.realm, land.ownerId ?? "").filter(({ id, population }) => id !== land.id && population > 5_000).sort((a, b) => b.population - a.population || a.id.localeCompare(b.id));
  // Les autres provinces du royaume envoient aussi des familles vers une ville qui promet.
  const far = Math.min(60, others.reduce((sum, { population }) => sum + population, 0) * 0.0006);
  // Des voyageurs de passage restent toujours, plus nombreux dans une ville déjà vivante.
  const drifters = 9 + total * 0.008;
  const arrivals = pull > 0 ? Math.min((report.housing - total) * 0.16, total * 0.05 + 26, near + far + drifters) * pull : 0;
  const births = total * (satisfaction > 50 && total < report.housing ? 0.003 : 0);
  const leaving = satisfaction < 35 || total > report.housing * 1.1 ? total * Math.min(0.02, 0.006 + Math.max(0, 35 - satisfaction) / 1_500) : 0;
  const moved = Math.round(arrivals - leaving) || 0;
  const after = Math.max(200, Math.round(total + births + moved));
  const strained = report.warnings.length > 0 ? week : city.strained;
  const next = { ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((other) => (other.id === city.id ? { ...other, people: shiftPeople(city.people, report.jobs, after), satisfaction, prosperity, stability, moved, strained } : other)) } };
  if (moved === 0) return next;
  const away = moved > 0 && others[0] ? Math.round((moved * far) / (near + far + drifters)) : 0;
  const realm = editLand(next.realm, city.landId, { population: Math.max(0, land.population - moved + away) });
  return withRealm(next, away > 0 ? editLand(realm, others[0]!.id, { population: Math.max(0, others[0]!.population - away) }) : realm);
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
