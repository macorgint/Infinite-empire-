import { rulesOf } from "@/core/difficulty";
import { buildingDefinition } from "@/core/capital/buildings";
import { salariesOf } from "@/core/dynasty/effects";
import type { LedgerLine, LineGroup, TaxPolicy, WeekBook } from "@/core/types";
import { LineBook, addFlatModifiers, addRealmLines, crownPercents, modifierPercents, type EconomyContext } from "./context";
import { richness } from "./production";

const TAX_PER_HEAD = 0.009;

/** Part de l'impôt normal, et effet sur l'humeur des habitants. */
export const TAXES: Readonly<Record<TaxPolicy, { rate: number; satisfaction: number }>> = {
  low: { rate: 0.7, satisfaction: 8 },
  fair: { rate: 1, satisfaction: 0 },
  high: { rate: 1.3, satisfaction: -14 },
};

export function treasuryLines(context: EconomyContext): LedgerLine[] {
  const { campaign, effects, report, levels, modifiers, morale } = context;
  const { capital, economy } = campaign;

  const taxes = new LineBook("gold")
    .add("taxes", "tax", capital.population * TAX_PER_HEAD * TAXES[economy.tax].rate)
    .scale([["morale", morale]], "tax");

  const market = new LineBook("gold")
    .add("market", "market", (levels.get("market") ?? 0) * (buildingDefinition("market").effects.gold ?? 0))
    .add("sunwell", "market", (levels.get("sunwell") ?? 0) * (buildingDefinition("sunwell").effects.gold ?? 0));
  const trade = new LineBook("gold")
    .add("tolls", "trade", 8 + report.connectivity * 0.4)
    .add("oreSales", "trade", richness(context, "gold") * 0.2 + richness(context, "salt") * 0.1);
  const commerce = new LineBook("gold");
  const commercial = market.total + trade.total;
  for (const [source, percent = 0] of [["tradeBonus", effects.trade] as const, ...modifierPercents(context, "gold")]) {
    commerce.add(source, "trade", (commercial * percent) / 100);
  }
  commerce.add("routes", "trade", economy.routes.reduce((total, { status, revenue }) => total + (status === "active" ? revenue : 0), 0));

  const upkeep = new LineBook("gold");
  for (const [type, level] of levels) upkeep.add(type, "maintenance", -buildingDefinition(type).upkeep * level);
  const thrift = [...modifiers.map(({ id, effects: { upkeep: percent } }) => [id, percent] as const), ["difficulty", rulesOf(campaign).economy.upkeep] as const, ...crownPercents(context, "upkeep")];
  upkeep.scale(thrift, "maintenance");

  const other = new LineBook("gold")
    .add("crownLands", "other", 20)
    .add("heritage", "other", economy.heritage.gold ?? 0)
    // Une ville plus grande demande plus de scribes.
    .add("scribes", "administration", -(10 + capital.population * 0.001 + (capital.level - 1) * 8))
    .add("salaries", "administration", -salariesOf(campaign.dynasty))
    // Un bon souverain et un bon vizir font mieux rentrer l'impôt et le commerce.
    .add("ruler", "other", ((taxes.total + commercial) * context.ruler.revenue) / 100)
    .add("court", "other", ((taxes.total + commercial) * context.court.revenue) / 100);
  addFlatModifiers(other, context);
  addRealmLines(other, context);

  return [...taxes.lines, ...market.lines, ...trade.lines, ...commerce.lines, ...other.lines, ...upkeep.lines];
}

/** Recettes et dépenses d'une semaine, par poste, tels que le trésor les présente. */
export interface TreasurySummary {
  income: readonly { id: "tax" | "market" | "trade" | "other"; amount: number }[];
  expenses: readonly { id: "maintenance" | "administration" | "otherExpenses"; amount: number }[];
  totalIncome: number;
  totalExpenses: number;
  net: number;
}

export function summarizeTreasury(lines: readonly LedgerLine[]): TreasurySummary {
  const sum = (group: LineGroup) =>
    lines.reduce((total, line) => total + (line.resource === "gold" && line.group === group ? line.amount : 0), 0);
  const income = (["tax", "market", "trade", "other"] as const).map((id) => ({ id, amount: sum(id) }));
  const expenses = [
    { id: "maintenance" as const, amount: -sum("maintenance") },
    { id: "administration" as const, amount: -sum("administration") },
    { id: "otherExpenses" as const, amount: -sum("loss") - sum("consumption") },
  ];
  const totalIncome = income.reduce((total, { amount }) => total + amount, 0);
  const totalExpenses = expenses.reduce((total, { amount }) => total + amount, 0);
  return { income, expenses, totalIncome, totalExpenses, net: totalIncome - totalExpenses };
}

export const emptyBook = (opening: number): WeekBook => ({ opening, sales: 0, purchases: 0, works: 0, decrees: 0, realm: 0, fortune: 0 });

/** Solde des mouvements décidés par le joueur pendant la semaine. */
export const bookBalance = ({ sales, purchases, works, decrees, realm, fortune }: WeekBook): number =>
  sales + fortune - purchases - works - decrees - realm;
