import { reportCapital, type CapitalReport } from "@/core/capital";
import { RESOURCE_IDS } from "@/core/economy";
import type { Campaign, ResourceStock, WeekPlan } from "@/core/types";

/** Réserves de l'empire, telles que l'interface les montre. */
export const listStocks = ({ stocks }: Campaign, { flows }: WeekPlan): ResourceStock[] =>
  RESOURCE_IDS.map((id) => ({ id, quantity: stocks[id], capacity: flows[id].capacity, income: flows[id].income, expenses: flows[id].expenses }));

export const reportOf = ({ capital }: Campaign): CapitalReport => reportCapital(capital);
