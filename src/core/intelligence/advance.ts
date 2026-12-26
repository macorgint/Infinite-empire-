import type { Campaign } from "@/core/types";
import { growCoverage, payAgents, refreshCandidates } from "./agents";
import { expireCrises } from "./crises";
import { finishMissions } from "./missions";
import { finishPlots, hatchPlot, watchPlots } from "./plots";

/** Un jour de renseignement : les missions qui s'achèvent, les demandes restées sans réponse. */
export function advanceIntelligenceDay(campaign: Campaign): Campaign {
  const { missions, crises, plots } = campaign.intelligence;
  return missions.length + crises.length + plots.length === 0 ? campaign : finishPlots(expireCrises(finishMissions(campaign)));
}
export const advanceIntelligenceWeek = (campaign: Campaign): Campaign => hatchPlot(watchPlots(growCoverage(payAgents(refreshCandidates(campaign)))));
