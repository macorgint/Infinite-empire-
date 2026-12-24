import type { CompletionEvent, Economy, WeekPlan, WeekReport, WeekSummary } from "@/core/types";
import { bookBalance } from "./treasury";

export const HISTORY_WEEKS = 24;

/** Bilan d'une semaine close : la prévision appliquée, le livre du joueur et les chantiers achevés. */
export const createReport = (plan: WeekPlan, book: Economy["book"], completed: readonly CompletionEvent[]): WeekReport => ({
  ...plan,
  book,
  completed,
});

/**
 * Pour les graphiques : recettes et dépenses courantes, ventes et achats compris. Les
 * chantiers sont un investissement, visible dans la courbe du trésor.
 */
export function summarizeWeek({ week, flows, population, book }: WeekReport): WeekSummary {
  return {
    week,
    gold: flows.gold.after,
    income: flows.gold.income + book.sales,
    expenses: flows.gold.expenses - flows.gold.unmet + book.purchases,
    population: population.after,
    satisfaction: population.satisfaction.after,
  };
}

/** Écart entre l'ouverture et la clôture que les comptes n'expliquent pas : toujours nul. */
export function unexplained({ flows, book }: WeekReport): number {
  const { gold } = flows;
  return gold.after - (book.opening + bookBalance(book) + gold.net + gold.unmet - gold.overflow);
}
