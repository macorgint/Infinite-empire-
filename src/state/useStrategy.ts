"use client";

import { describeLivingRefusal } from "@/i18n/describeLiving";
import { useCampaign } from "./CampaignProvider";
import { performStrategy, type StrategyAct } from "./strategyActs";

/** Raison d'un refus, demandée à la règle elle-même : l'écran ne la devine jamais. */
export function useStrategyRefusal() {
  const { campaign } = useCampaign();
  return (act: StrategyAct): string | null => { const result = performStrategy(campaign, act); return result.ok ? null : describeLivingRefusal(result.refusal); };
}
