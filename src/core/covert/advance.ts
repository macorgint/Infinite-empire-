import type { Campaign } from "@/core/types";
import { advanceIncidents, calmSuspicion } from "./incidents";
import { advanceOperations, drawCovertOffers } from "./operations";

/** Un jour d'affaires secrètes : les convois, puis les plaintes en attente. */
export const advanceCovertDay = (campaign: Campaign): Campaign => {
  const { operations, incidents, detained } = campaign.covert;
  return operations.length === 0 && incidents.every(({ answerBy }) => answerBy === null) && Object.keys(detained).length === 0 ? campaign : advanceIncidents(advanceOperations(campaign));
};
export const advanceCovertWeek = (campaign: Campaign): Campaign => drawCovertOffers(calmSuspicion(campaign));
