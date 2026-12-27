import { rulesOf } from "@/core/difficulty";
import { legitimacyMood, reputationMood } from "@/core/dynasty/effects";
import { reignOf } from "@/core/dynasty/query";
import { factionWeight } from "@/core/realm/factions";
import { wearinessOf } from "@/core/realm/weariness";
import type { Campaign, Factor, GrowthFactorId, PopulationPlan, ResourceFlow, SatisfactionFactorId } from "@/core/types";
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

function planGrowth(context: EconomyContext, shortages: Shortages): { factors: Factor<GrowthFactorId>[]; rate: number } {
  const { campaign, report } = context;
  const { capital, economy } = campaign;
  const { satisfaction, streaks } = economy;
  const crowding = Math.max(0, capital.population / report.housing - 0.85) / 0.15;
  const longest = Math.max(nextStreak(streaks.food, shortages.food), nextStreak(streaks.water, shortages.water));
  const isShort = shortages.food > 0 || shortages.water > 0;
  const all: Factor<GrowthFactorId>[] = [
    { id: "births", points: rulesOf(campaign).population.births },
    { id: "prosperity", points: (report.prosperity - 30) * 0.004 },
    { id: "satisfaction", points: (satisfaction - 50) * 0.006 },
    { id: "stability", points: (report.stability - 50) * 0.002 },
    { id: "crowding", points: -0.4 * Math.min(1, crowding) },
    { id: "foodShortage", points: shortages.food > 0 ? -0.4 - 0.6 * shortages.food : 0 },
    { id: "waterShortage", points: shortages.water > 0 ? -0.4 - 0.6 * shortages.water : 0 },
  ];
  const factors = all.map(({ id, points }) => ({ id, points: round2(points) })).filter(({ points }) => points !== 0);
  // Une pénurie arrête d'abord la croissance ; il faut qu'elle dure pour que des habitants partent.
  const lowest = isShort && longest >= rulesOf(campaign).population.patience ? SLOWEST : satisfaction < UNREST ? -0.2 : 0;
  const wanted = round2(sumOf(factors));
  const rate = clamp(wanted, lowest, isShort ? 0 : FASTEST);
  if (rate !== wanted) factors.push({ id: "limit", points: round2(rate - wanted) });
  return { factors, rate };
}

/** Population et humeur à la fin de la semaine, avec toutes leurs raisons. */
export function planPopulation(context: EconomyContext, shortages: Shortages, food: ResourceFlow): PopulationPlan {
  const { population: before } = context.campaign.capital;
  const capacity = context.report.housing;
  const { factors, rate } = planGrowth(context, shortages);
  const change = Math.round((before * rate) / 100);
  const after = change >= 0 ? Math.max(before, Math.min(capacity, before + change)) : Math.max(Math.min(before, LAST_RESIDENTS), before + change);
  return { before, after, capacity, rate, growth: factors, satisfaction: planSatisfaction(context, shortages, food) };
}

/** Ajoute ou retire des habitants, dans la limite des logements. */
export function withResidents(campaign: Campaign, housing: number, count: number): Campaign {
  const { population } = campaign.capital;
  const next = Math.max(population, Math.min(housing, population + count));
  return { ...campaign, capital: { ...campaign.capital, population: next } };
}
