import type { DifficultyId, DifficultyRules } from "@/core/types";

/*
 * Le seul tableau de la difficulté. Prince vaut exactement les chiffres du jeu tel qu'il a été réglé : toute
 * ancienne partie s'y retrouve. Pharaon ne triche pas : ses rivaux n'ont ni réserves gratuites, ni regard sur ce
 * qu'ils ne peuvent pas voir. Ils préparent mieux leurs guerres, oublient moins et se liguent plus tôt.
 */
export const LEVELS: Readonly<Record<DifficultyId, DifficultyRules>> = {
  noble: {
    economy: { start: 1.25, upkeep: -12, provinces: 0.85, waste: 0.7, marketMemory: 0.9 },
    population: { calmStep: 7, angerStep: 5, patience: 4, births: 0.27, hardship: 0.8 },
    construction: { cost: -6, understaffed: 0.45 },
    research: { pace: 1.1 },
    diplomacy: { forgive: 1.6, forget: 0.8, goodwill: 5, containment: 0 },
    military: { grace: 70, warlust: 0.6, margin: 1.2, warChest: 180, effort: 0.88, cunning: 0 },
    rivals: { landRush: 72, pressure: 0.6 },
    politics: { demandBelow: 38, crisisAfter: 7, intrigue: 0.7, succession: 5 },
    ages: { demand: 0.85 },
    lineage: { bargain: 4, resistance: 0.7, contest: 4, gossip: 0.8 },
    recovery: { repair: 1.35 },
    events: { frequency: 0.9, adversity: 0.75, weight: 0.75 },
  },
  prince: {
    economy: { start: 1, upkeep: 0, provinces: 1, waste: 1, marketMemory: 1 },
    population: { calmStep: 6, angerStep: 6, patience: 3, births: 0.22, hardship: 1 },
    construction: { cost: 0, understaffed: 0.6 },
    research: { pace: 1 },
    diplomacy: { forgive: 1, forget: 1, goodwill: 0, containment: 0 },
    military: { grace: 45, warlust: 1, margin: 1, warChest: 180, effort: 1, cunning: 1 },
    rivals: { landRush: 55, pressure: 1 },
    politics: { demandBelow: 42, crisisAfter: 5, intrigue: 1, succession: 0 },
    ages: { demand: 1 },
    lineage: { bargain: 0, resistance: 1, contest: 0, gossip: 1 },
    recovery: { repair: 1 },
    events: { frequency: 1, adversity: 1, weight: 1 },
  },
  pharaoh: {
    economy: { start: 0.8, upkeep: 60, provinces: 1.6, waste: 2.2, marketMemory: 1.12 },
    population: { calmStep: 4, angerStep: 8, patience: 2, births: 0.17, hardship: 1.7 },
    construction: { cost: 18, understaffed: 0.85 },
    research: { pace: 0.9 },
    diplomacy: { forgive: 0.5, forget: 1.3, goodwill: -5, containment: 1 },
    military: { grace: 32, warlust: 2.4, margin: 0.85, warChest: 320, effort: 1.25, cunning: 2 },
    rivals: { landRush: 36, pressure: 1.8 },
    politics: { demandBelow: 48, crisisAfter: 3, intrigue: 1.5, succession: -8 },
    ages: { demand: 1.12 },
    lineage: { bargain: -4, resistance: 1.4, contest: -6, gossip: 1.3 },
    recovery: { repair: 0.6 },
    events: { frequency: 1.15, adversity: 1.5, weight: 1.4 },
  },
};
export const DIFFICULTY_IDS = Object.keys(LEVELS) as DifficultyId[];
export const DEFAULT_DIFFICULTY: DifficultyId = "prince";
