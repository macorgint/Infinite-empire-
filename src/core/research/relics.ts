import { changeStanding } from "@/core/dynasty/standing";
import { heldOf, moveGood } from "@/core/trade/goods";
import type { Campaign } from "@/core/types";
import { gainInsight } from "./insight";

/** Savoir qu'une relique livre aux savants. La vendre rapporte de l'argent, l'étudier du temps. */
export const RELIC_INSIGHT = 60;

/** Confie une relique aux savants : elle quitte l'entrepôt pour toujours. */
export function studyRelic(campaign: Campaign): Campaign {
  if (heldOf(campaign, "relics") < 1) return campaign;
  const next = gainInsight(moveGood(campaign, "relics", -1), RELIC_INSIGHT);
  return { ...next, dynasty: changeStanding(next.dynasty, { prestige: 2 }) };
}
