import { DAYS_PER_SEASON } from "@/core/calendar";
import { completeProjects, reportCapital, type CompletionEvent } from "@/core/capital";
import type { Campaign, ResourceId } from "@/core/types";

const DAILY_GROWTH = 0.0016;

/**
 * Fait passer des jours de jeu, un par un. Rien ici ne lit l'horloge : une partie en
 * temps réel, au tour par tour ou rejouée par un serveur donnera le même résultat.
 */
export function advanceCampaign(start: Campaign, days: number): { campaign: Campaign; events: CompletionEvent[] } {
  let campaign = start;
  const events: CompletionEvent[] = [];
  for (let passed = 0; passed < days; passed++) {
    const day = campaign.day + 1;
    const completed = completeProjects(campaign.capital, day);
    events.push(...completed.events);
    const { capital } = completed;
    const report = reportCapital(capital);

    const stocks = { ...campaign.stocks };
    for (const id of Object.keys(stocks) as ResourceId[]) {
      const { income, expenses, capacity } = report.flows[id];
      stocks[id] = Math.min(capacity, Math.max(0, stocks[id] + (income - expenses) / DAYS_PER_SEASON));
    }
    // La ville ne grandit que si elle peut nourrir et loger de nouveaux habitants.
    const grows = stocks.food > 0 && report.flows.food.income > report.flows.food.expenses;
    const population = grows
      ? Math.min(Math.max(report.housing, capital.population), capital.population * (1 + (DAILY_GROWTH * report.prosperity) / 50))
      : capital.population;
    campaign = { ...campaign, day, stocks, capital: { ...capital, population } };
  }
  return { campaign, events };
}
