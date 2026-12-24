import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { completeProjects } from "@/core/capital";
import {
  HISTORY_WEEKS, claimObjectives, createReport, drawEvent, emptyBook, listAlerts, nextStreak, planWeek, reopenMarket, summarizeWeek,
} from "@/core/economy";
import type { Campaign, CompletionEvent, ObjectiveId, ResourceId, Stocks, WeekReport } from "@/core/types";

/** Ce qui s'est passé pendant une ou plusieurs semaines. */
export interface WeekOutcome {
  campaign: Campaign;
  reports: readonly WeekReport[];
  completed: readonly CompletionEvent[];
  objectives: readonly ObjectiveId[];
}

/**
 * Clôt une semaine : seul endroit où le temps passe. La production, les chantiers, le
 * marché et les événements y avancent ensemble, dans cet ordre, une seule fois.
 *
 * `week` est la semaine que l'appelant croit clore. Si elle l'est déjà (double appui, message
 * reçu deux fois), rien ne change. Un événement sans réponse bloque aussi le passage.
 */
export function advanceWeek(campaign: Campaign, week = weekOf(campaign.day)): WeekOutcome {
  if (week !== weekOf(campaign.day) || campaign.economy.event) return { campaign, reports: [], completed: [], objectives: [] };

  const plan = planWeek(campaign);
  const { flows, population } = plan;
  const { economy } = campaign;
  const day = campaign.day + DAYS_PER_WEEK;

  // Les chantiers finis cette semaine produiront à partir de la suivante.
  const { capital, events: completed } = completeProjects(campaign.capital, day);
  const report = createReport(plan, economy.book, completed);

  let next: Campaign = {
    ...campaign,
    day,
    stocks: Object.fromEntries(Object.entries(flows).map(([id, { after }]) => [id as ResourceId, after])) as Stocks,
    capital: { ...capital, population: population.after },
    economy: {
      ...economy,
      satisfaction: population.satisfaction.after,
      streaks: {
        food: nextStreak(economy.streaks.food, flows.food.unmet),
        water: nextStreak(economy.streaks.water, flows.water.unmet),
        gold: nextStreak(economy.streaks.gold, flows.gold.unmet),
      },
      modifiers: economy.modifiers.filter(({ until }) => until === null || until > week + 1),
      counters: { ...economy.counters, surplusWeeks: flows.gold.net > 0 ? economy.counters.surplusWeeks + 1 : 0 },
      book: emptyBook(flows.gold.after),
      report,
      history: [...economy.history, summarizeWeek(report)].slice(-HISTORY_WEEKS),
    },
  };
  next = reopenMarket(next);
  const event = drawEvent(next);
  if (event) {
    next = { ...next, economy: { ...next.economy, event, eventLog: [...next.economy.eventLog, { id: event, week: week + 1 }] } };
  }
  const claimed = claimObjectives(next);
  return { campaign: claimed.campaign, reports: [report], completed, objectives: claimed.reached };
}

export const MAX_SKIP = 6;

/**
 * Enchaîne les semaines calmes et s'arrête dès que le joueur a quelque chose à décider :
 * événement, chantier fini, objectif atteint, réserve pleine ou nouveau danger.
 */
export function advanceUntilDecision(start: Campaign, week = weekOf(start.day), limit = MAX_SKIP): WeekOutcome {
  if (week !== weekOf(start.day)) return { campaign: start, reports: [], completed: [], objectives: [] };
  const dangers = (campaign: Campaign) =>
    new Set(listAlerts(campaign, planWeek(campaign)).filter(({ severity }) => severity !== "notice").map((alert) => `${alert.id}-${alert.resource}-${alert.severity}`));
  const known = dangers(start);
  let campaign = start;
  const reports: WeekReport[] = [];
  for (let passed = 0; passed < limit; passed++) {
    const outcome = advanceWeek(campaign);
    reports.push(...outcome.reports);
    campaign = outcome.campaign;
    const isCalm =
      outcome.reports.length > 0 && outcome.completed.length === 0 && outcome.objectives.length === 0 && !campaign.economy.event &&
      [...dangers(campaign)].every((danger) => known.has(danger));
    if (!isCalm) return { campaign, reports, completed: outcome.completed, objectives: outcome.objectives };
  }
  return { campaign, reports, completed: [], objectives: [] };
}
