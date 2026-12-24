import { reportCapital, type CapitalReport } from "@/core/capital";
import type { Campaign, ResourceId, ResourceStock } from "@/core/types";

const ORDER: readonly ResourceId[] = ["gold", "food", "stone", "influence", "crystals"];

/** Réserves de l'empire, telles que l'interface les montre. */
export const listStocks = ({ stocks }: Campaign, { flows }: CapitalReport): ResourceStock[] =>
  ORDER.map((id) => ({ id, quantity: Math.floor(stocks[id]), ...flows[id] }));

export const reportOf = ({ capital }: Campaign): CapitalReport => reportCapital(capital);
