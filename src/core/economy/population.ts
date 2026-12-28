import { rulesOf } from "@/core/difficulty";
import { lodgingOf } from "@/core/cities/housing";
import { staffPlan } from "@/core/cities/labour";
import { memsesId } from "@/core/cities/state";
import { legitimacyMood, reputationMood } from "@/core/dynasty/effects";
import { reignOf } from "@/core/dynasty/query";
import { factionWeight } from "@/core/realm/factions";
import { wearinessOf } from "@/core/realm/weariness";
import type { Campaign, Factor, GrowthFactorId, PopulationPlan, ResourceFlow, SatisfactionFactorId, Vitals } from "@/core/types";
import type { EconomyContext } from "./context";
import { TAXES } from "./treasury";

/** Une crise vide des quartiers, jamais la ville. */
export const LAST_RESIDENTS = 4_000;

const FASTEST = 0.8;
const SLOWEST = -1;
const UNREST = 25;
/** Semaines de nourriture d'avance qui rassurent la population. */
const COMFORT_WEEKS = 8;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const sumOf = (factors: readonly Factor<string>[]) => factors.reduce((total, { points }) => total + points, 0);
const round2 = (value: number) => Math.round(value * 100) / 100;

interface Shortages {
  /** Part des besoins non couverte, de 0 à 1. */
  food: number;
  water: number;
}

/** Durée d'une pénurie, semaine en cours comprise. */
export const nextStreak = (streak: number, unmet: number): number => (unmet > 0 ? streak + 1 : 0);

function planSatisfaction(context: EconomyContext, shortages: Shortages, food: ResourceFlow): PopulationPlan["satisfaction"] {
  const { campaign, report, modifiers, arrears } = context;
  const { economy, capital } = campaign;
  const all: Factor<SatisfactionFactorId>[] = [
    { id: "base", points: 48 },
    { id: "prosperity", points: report.prosperity * 0.25 },
    { id: "culture", points: report.culture * 0.12 },
    { id: "stability", points: (report.stability - 40) * 0.15 },
    { id: "taxes", points: TAXES[economy.tax].satisfaction },
    { id: "reserves", points: shortages.food === 0 && food.after > food.expenses * COMFORT_WEEKS ? 4 : 0 },
    { id: "crowding", points: capital.population > report.housing * 0.95 ? -6 : 0 },
    { id: "standards", points: clamp((lodgingOf(campaign, memsesId(campaign)).standard - 50) * 0.25, -6, 8) },
    { id: "foodShortage", points: shortages.food > 0 ? -5 - 18 * shortages.food : 0 },
    { id: "waterShortage", points: shortages.water > 0 ? -5 - 18 * shortages.water : 0 },
    { id: "arrears", points: arrears < 0 ? -6 : 0 },
    { id: "ruler", points: context.ruler.satisfaction },
    { id: "court", points: context.court.satisfaction },
    { id: "legitimacy", points: legitimacyMood(reignOf(campaign.dynasty)) },
    { id: "reputation", points: reputationMood(reignOf(campaign.dynasty)) },
    // Une guerre longue se paie aussi dans les rues de la capitale.
    { id: "war", points: wearinessOf(campaign.realm, campaign.realm.playerId) * -0.12 },
    { id: "realm", points: factionWeight(campaign).satisfaction },
    ...modifiers.map(({ id, effects }) => ({ id, points: effects.satisfaction ?? 0 })),
  ];
  const factors = all.map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  const target = clamp(sumOf(factors), 0, 100);
  // L'humeur suit sa cible peu à peu : une mauvaise semaine ne suffit pas à tout perdre.
  const { calmStep, angerStep } = rulesOf(campaign).population;
  const gap = target - economy.satisfaction;
  const step = gap === 0 ? 0 : Math.sign(gap) * clamp(Math.round(Math.abs(gap) / 4), 1, gap > 0 ? calmStep : angerStep);
  return { before: economy.satisfaction, after: economy.satisfaction + step, target, factors };
}

type Causes = Partial<Record<GrowthFactorId, number>>;
const total = (causes: Causes) => Object.values(causes).reduce((sum, value) => sum + value, 0);

interface Growth { factors: Factor<GrowthFactorId>[]; rate: number; births: number; deaths: number; arrivals: number; departures: number }

/** Chaque cause agit sur un seul mouvement : elle fait naître, mourir, venir ou partir. Tout est en pour cent des habitants. */
function planGrowth(context: EconomyContext, shortages: Shortages): Growth {
  const { campaign, report, effects } = context;
  const { capital, economy } = campaign;
  const { satisfaction, streaks } = economy;
  const cityId = memsesId(campaign);
  const { totals } = staffPlan(campaign, cityId);
  const crowding = Math.min(1, Math.max(0, capital.population / report.housing - 0.85) / 0.15);
  const longest = Math.max(nextStreak(streaks.food, shortages.food), nextStreak(streaks.water, shortages.water));
  const isShort = shortages.food > 0 || shortages.water > 0;
  const lacking = (share: number, weight: number) => (share > 0 ? weight * (0.4 + 0.6 * share) : 0);
  const births: Causes = {
    births: rulesOf(campaign).population.births + 0.26, prosperity: (report.prosperity - 30) * 0.002, satisfaction: (satisfaction - 50) * 0.003,
    standards: (lodgingOf(campaign, cityId).standard - 50) * 0.002, crowding: -0.2 * crowding,
  };
  const deaths: Causes = { deaths: 0.28, health: -Math.min(0.14, effects.health * 0.004), foodShortage: lacking(shortages.food, 0.4), waterShortage: lacking(shortages.water, 0.4) };
  const freeShare = Math.max(0, 1 - capital.population / Math.max(1, report.housing));
  const arrivals: Causes = { migration: 0.08, freeHomes: isShort ? 0 : Math.min(0.16, freeShare * 0.4), prosperity: (report.prosperity - 30) * 0.002, satisfaction: Math.max(0, satisfaction - 50) * 0.003, stability: (report.stability - 50) * 0.002, crowding: -0.2 * crowding };
  const unemployed = totals.unemployed / Math.max(1, totals.labour);
  const departures: Causes = {
    migration: 0.06, satisfaction: Math.max(0, 50 - satisfaction) * 0.003, employment: Math.max(0, unemployed - 0.4) * 0.3, foodShortage: lacking(shortages.food, 0.6), waterShortage: lacking(shortages.water, 0.6),
  };
  const net: Causes = {};
  for (const [group, sign] of [[births, 1], [deaths, -1], [arrivals, 1], [departures, -1]] as const) for (const [id, value] of Object.entries(group) as [GrowthFactorId, number][]) net[id] = (net[id] ?? 0) + value * sign;
  const factors = (Object.entries(net) as [GrowthFactorId, number][]).map(([id, points]) => ({ id, points: round2(points) })).filter(({ points }) => points !== 0);
  // Une pénurie arrête d'abord la croissance ; il faut qu'elle dure pour que des habitants partent.
  const lowest = isShort && longest >= rulesOf(campaign).population.patience ? SLOWEST : satisfaction < UNREST ? -0.2 : 0;
  const wanted = round2(sumOf(factors));
  const rate = clamp(wanted, lowest, isShort ? 0 : FASTEST);
  if (rate !== wanted) factors.push({ id: "limit", points: round2(rate - wanted) });
  // Une cause qui repousse plus d'arrivants qu'il n'en vient fait partir des habitants.
  const coming = total(arrivals);
  return { factors, rate, births: Math.max(0, total(births)), deaths: Math.max(0.05, total(deaths)), arrivals: Math.max(0, coming), departures: Math.max(0, total(departures)) + Math.max(0, -coming) };
}

/** Accorde les quatre mouvements au total retenu : on retient d'abord ceux qui partent, ou ceux qui arrivent. */
function settleVitals(before: number, change: number, growth: Growth): Vitals {
  const count = (rate: number) => Math.round((before * rate) / 100);
  const vitals = { births: count(growth.births), deaths: count(growth.deaths), arrivals: count(growth.arrivals), departures: count(growth.departures) };
  let gap = change - (vitals.births - vitals.deaths + vitals.arrivals - vitals.departures);
  const [first, second, last] = gap > 0 ? (["departures", "deaths", "arrivals"] as const) : (["arrivals", "births", "departures"] as const);
  for (const id of [first, second]) { const cut = Math.min(vitals[id], Math.abs(gap)); vitals[id] -= cut; gap -= Math.sign(gap) * cut; }
  vitals[last] += Math.abs(gap);
  return vitals;
}

/** Population et humeur à la fin de la semaine, avec toutes leurs raisons. */
export function planPopulation(context: EconomyContext, shortages: Shortages, food: ResourceFlow): PopulationPlan {
  const { campaign } = context;
  const { population: before } = campaign.capital;
  const growth = planGrowth(context, shortages);
  const { factors, rate } = growth;
  // Une résidence noble vide n'est pas un toit pour les autres.
  const { open } = lodgingOf(campaign, memsesId(campaign));
  const change = Math.round((before * rate) / 100);
  const after = change >= 0 ? Math.max(before, Math.min(open, before + change)) : Math.max(Math.min(before, LAST_RESIDENTS), before + change);
  return { before, after, capacity: context.report.housing, rate, growth: factors, vitals: settleVitals(before, after - before, growth), satisfaction: planSatisfaction(context, shortages, food) };
}

/** Ajoute ou retire des habitants, dans la limite des logements. */
export function withResidents(campaign: Campaign, housing: number, count: number): Campaign {
  const { population } = campaign.capital;
  const next = Math.max(population, Math.min(housing, population + count));
  return { ...campaign, capital: { ...campaign.capital, population: next } };
}
