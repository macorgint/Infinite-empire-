import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { completeProjects } from "@/core/capital";
import { advanceDynasty } from "@/core/dynasty";
import {
  HISTORY_WEEKS, createReport, drawEvent, emptyBook, listAlerts, nextStreak, planWeek, reopenMarket, summarizeWeek,
} from "@/core/economy";
import { advanceExploration } from "@/core/exploration";
import { advanceRealm } from "@/core/realm";
import type { Campaign, ChronicleEntry, CompletionEvent, NewsItem, ObjectiveId, ResourceId, Stocks, WeekReport } from "@/core/types";
import { claimProgress } from "./progress";

/** Ce qui s'est passé pendant une ou plusieurs semaines. */
export interface WeekOutcome {
  campaign: Campaign;
  reports: readonly WeekReport[];
  completed: readonly CompletionEvent[];
  objectives: readonly ObjectiveId[];
  /** Moments que la chronique a retenus. */
  chronicle: readonly ChronicleEntry[];
  /** Nouvelles des provinces et des royaumes, de la plus ancienne à la plus récente. */
  news: readonly NewsItem[];
}

const unchanged = (campaign: Campaign): WeekOutcome => ({ campaign, reports: [], completed: [], objectives: [], chronicle: [], news: [] });

/** Le temps attend tant que le trône doit une réponse. */
export const isWaiting = ({ economy, dynasty, realm }: Campaign): boolean =>
  economy.event !== null || dynasty.decision !== null || dynasty.succession !== null || realm.event !== null;

/**
 * Clôt une semaine : seul endroit où le temps passe. La production, les chantiers, le
 * marché et les événements y avancent ensemble, dans cet ordre, une seule fois.
 *
 * `week` est la semaine que l'appelant croit clore. Si elle l'est déjà (double appui, message
 * reçu deux fois), rien ne change. Un événement, une décision ou une succession sans réponse bloque aussi le passage.
 */
export function advanceWeek(campaign: Campaign, week = weekOf(campaign.day)): WeekOutcome {
  if (week !== weekOf(campaign.day) || isWaiting(campaign)) return unchanged(campaign);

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
  next = advanceDynasty(next, { report, completed });
  // Le reste du monde vient après Memses : ses armées et ses provinces ont déjà été payées par le bilan.
  next = advanceExploration(advanceRealm(next));
  const claimed = claimProgress(next);
  const known = campaign.dynasty.chronicle.length;
  return {
    campaign: claimed.campaign, reports: [report], completed, objectives: claimed.reached, chronicle: claimed.campaign.dynasty.chronicle.slice(known),
    news: claimed.campaign.realm.news.filter((item) => item.week === week + 1),
  };
}

export const MAX_SKIP = 6;

/**
 * Enchaîne les semaines calmes et s'arrête dès que le joueur a quelque chose à décider :
 * événement, chantier fini, objectif atteint, réserve pleine, nouveau danger ou grande nouvelle du monde.
 */
export function advanceUntilDecision(start: Campaign, week = weekOf(start.day), limit = MAX_SKIP): WeekOutcome {
  if (week !== weekOf(start.day)) return unchanged(start);
  const dangers = (campaign: Campaign) =>
    new Set(listAlerts(campaign, planWeek(campaign)).filter(({ severity }) => severity !== "notice").map((alert) => `${alert.id}-${alert.resource}-${alert.severity}`));
  const known = dangers(start);
  let campaign = start;
  const reports: WeekReport[] = [];
  const chronicle: ChronicleEntry[] = [];
  const news: NewsItem[] = [];
  for (let passed = 0; passed < limit; passed++) {
    const outcome = advanceWeek(campaign);
    reports.push(...outcome.reports);
    chronicle.push(...outcome.chronicle);
    news.push(...outcome.news);
    campaign = outcome.campaign;
    const isCalm =
      outcome.reports.length > 0 && outcome.completed.length === 0 && outcome.objectives.length === 0 && !isWaiting(campaign) && outcome.chronicle.every(({ weight }) => weight < 3) &&
      outcome.news.every(({ weight }) => weight < 3) &&
      [...dangers(campaign)].every((danger) => known.has(danger));
    if (!isCalm) return { campaign, reports, completed: outcome.completed, objectives: outcome.objectives, chronicle, news };
  }
  return { campaign, reports, completed: [], objectives: [], chronicle, news };
}
