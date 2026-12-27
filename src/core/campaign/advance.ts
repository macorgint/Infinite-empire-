import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { keepCounsel } from "@/core/advisor/counsel";
import { closeReigns, keepAnnals } from "@/core/annals";
import { advanceAges } from "@/core/ages";
import { advanceAims } from "@/core/aims";
import { completeProjects } from "@/core/capital";
import { advanceCitiesDay, advanceCitiesWeek } from "@/core/cities";
import { advanceDynasty } from "@/core/dynasty";
import {
  HISTORY_WEEKS, createReport, drawEvent, emptyBook, listAlerts, nextStreak, planWeek, reopenMarket, summarizeWeek,
} from "@/core/economy";
import { advanceCovertDay, advanceCovertWeek, isBanned } from "@/core/covert";
import { refreshBoons } from "@/core/empire/boons";
import { advanceExpeditions, advanceExploration } from "@/core/exploration";
import { advanceFamilies, settleProposals } from "@/core/families";
import { advanceIntelligenceDay, advanceIntelligenceWeek } from "@/core/intelligence";
import { gather, notesSince } from "@/core/journal";
import { advanceLineage } from "@/core/lineage";
import { advanceRealm } from "@/core/realm";
import { advanceResearch } from "@/core/research/research";
import { advanceRoads } from "@/core/roads";
import { advanceStory } from "@/core/story";
import { advanceStatecraft } from "@/core/statecraft";
import { advanceIndustryWeek } from "@/core/summat";
import { advanceTradeDay, advanceTradeWeek } from "@/core/trade";
import type { Campaign, ChronicleEntry, CompletionEvent, JournalEntry, NewsItem, ObjectiveId, ResourceId, Stocks, WeekReport } from "@/core/types";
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
  /** Ce que le registre central vient de noter. */
  notes: readonly JournalEntry[];
}

const unchanged = (campaign: Campaign): WeekOutcome => ({ campaign, reports: [], completed: [], objectives: [], chronicle: [], news: [], notes: [] });

/** Le temps attend tant que le trône doit une réponse. */
export const isWaiting = ({ economy, dynasty, realm, story }: Campaign): boolean =>
  economy.event !== null || story.event !== null || dynasty.decision !== null || dynasty.succession !== null || realm.event !== null;

/** Une nouvelle grave qui touche le joueur : elle peut arrêter le temps. */
export const isAlarming = ({ campaign: { realm }, chronicle, news, notes }: WeekOutcome): boolean =>
  news.some(({ weight, tone, kingdoms }) => weight === 3 && tone === "bad" && kingdoms.includes(realm.playerId)) ||
  notes.some(({ kind, weight, tone }) => weight === 3 && tone === "bad" && kind !== "news" && kind !== "chronicle") ||
  chronicle.some(({ kind, weight }) => weight === 3 && kind === "death");

/**
 * Fait passer un jour : seul endroit où le temps avance. Les chantiers, les expéditions, la recherche
 * et les caravanes progressent chaque jour ; le dixième jour clôt la semaine.
 *
 * `day` est le jour que l'appelant croit finir. S'il l'est déjà (battement reçu deux fois, deux écrans
 * ouverts), rien ne change. Un événement, une décision ou une succession sans réponse arrête aussi le temps.
 */
export function advanceDay(campaign: Campaign, day = campaign.day): WeekOutcome {
  if (day !== campaign.day || isWaiting(campaign)) return unchanged(campaign);
  const tomorrow = day + 1;
  const closes = tomorrow % DAYS_PER_WEEK === 0;
  const lived = liveDay({ ...campaign, day: tomorrow });
  if (closes) return closeWeek(lived, campaign);
  // Un chantier fini en cours de semaine sert aussitôt ; le bilan de la semaine le citera.
  const { capital, events } = completeProjects(lived.capital, tomorrow);
  if (events.length === 0) return { ...unchanged(lived), notes: notesSince(campaign.journal, lived.journal) };
  const { economy } = lived;
  const next = { ...lived, capital, economy: { ...economy, finished: [...economy.finished, ...events] } };
  return { ...unchanged(next), completed: events, notes: notesSince(campaign.journal, next.journal) };
}

/** Ce qui avance chaque jour. L'ordre est fixe, et chaque système ne passe qu'une fois. */
const liveDay = (campaign: Campaign): Campaign => refreshBoons(advanceResearch(settleProposals(advanceIntelligenceDay(advanceCovertDay(advanceTradeDay(advanceCitiesDay(advanceExpeditions(campaign))))))));

/** Clôt la semaine : la production, le marché, la dynastie, les royaumes et les familles y avancent ensemble, dans cet ordre. */
function closeWeek(lived: Campaign, before: Campaign): WeekOutcome {
  const { day } = lived;
  const week = weekOf(day) - 1;
  const campaign = { ...lived, day: week * DAYS_PER_WEEK };
  const plan = planWeek(campaign);
  const { flows, population } = plan;
  const { economy } = campaign;

  // Les chantiers finis cette semaine produiront à partir de la suivante.
  const { capital, events } = completeProjects(campaign.capital, day);
  const completed = [...economy.finished, ...events];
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
      finished: [],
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
  next = advanceFamilies(advanceExploration(advanceRealm(next)));
  // Le commerce passe en dernier : il voit les frontières, les guerres et les maisons de la semaine nouvelle.
  next = advanceTradeWeek(next, campaign, (kingdomId, good) => isBanned(next, kingdomId, good));
  // Les villes et les routes vivent, puis l'industrie range sa semaine : ses matières ont été payées par le bilan.
  next = advanceIndustryWeek(advanceRoads(advanceCitiesWeek(next)), campaign, flows.crystals.income);
  next = advanceIntelligenceWeek(advanceCovertWeek(advanceStatecraft(next)));
  // Les récits passent en dernier : ils partent du monde tel que la semaine l'a laissé.
  next = advanceStory(advanceAges(advanceLineage(next)));
  const claimed = claimProgress(closeReigns(advanceAims(next)));
  const known = new Set(before.dynasty.chronicle.map(({ id }) => id));
  const chronicle = claimed.campaign.dynasty.chronicle.filter(({ id }) => !known.has(id));
  const news = claimed.campaign.realm.news.filter((item) => item.week === week + 1);
  // L'historien passe après le registre : ce qu'il recopie n'y revient pas une seconde fois.
  const annalled = keepAnnals(gather(claimed.campaign, chronicle, news));
  const told = keepCounsel(annalled, planWeek(annalled));
  return { campaign: told, reports: [report], completed: events, objectives: claimed.reached, chronicle, news, notes: notesSince(before.journal, told.journal) };
}

const join = (a: WeekOutcome, b: WeekOutcome): WeekOutcome => ({
  campaign: b.campaign, reports: [...a.reports, ...b.reports], completed: [...a.completed, ...b.completed], objectives: [...a.objectives, ...b.objectives],
  chronicle: [...a.chronicle, ...b.chronicle], news: [...a.news, ...b.news], notes: [...a.notes, ...b.notes],
});

/** Fait passer, jour après jour, le reste de la semaine en cours. Une question arrivée en route l'arrête. */
export function advanceWeek(campaign: Campaign, week = weekOf(campaign.day)): WeekOutcome {
  let outcome = unchanged(campaign);
  while (weekOf(outcome.campaign.day) === week) {
    const next = advanceDay(outcome.campaign);
    if (next.campaign === outcome.campaign) break;
    outcome = join(outcome, next);
  }
  return outcome;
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
  const notes: JournalEntry[] = [];
  for (let passed = 0; passed < limit; passed++) {
    const outcome = advanceWeek(campaign);
    reports.push(...outcome.reports);
    chronicle.push(...outcome.chronicle);
    news.push(...outcome.news);
    notes.push(...outcome.notes);
    campaign = outcome.campaign;
    const isCalm =
      outcome.reports.length > 0 && outcome.completed.length === 0 && outcome.objectives.length === 0 && !isWaiting(campaign) && outcome.chronicle.every(({ weight }) => weight < 3) &&
      outcome.news.every(({ weight }) => weight < 3) && outcome.notes.every(({ weight }) => weight < 3) &&
      [...dangers(campaign)].every((danger) => known.has(danger));
    if (!isCalm) return { campaign, reports, completed: outcome.completed, objectives: outcome.objectives, chronicle, news, notes };
  }
  return { campaign, reports, completed: [], objectives: [], chronicle, news, notes };
}
