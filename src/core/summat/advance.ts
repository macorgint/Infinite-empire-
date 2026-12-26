import { receive } from "@/core/economy/inventory";
import { heldOf, moveGood } from "@/core/trade/goods";
import type { Campaign } from "@/core/types";
import { closeAffairs, drawAffair } from "./affairs";
import { domesticDemand, domesticPrice, drawDelegation } from "./buyers";
import { reviewLaws } from "./laws";
import { advanceNetworks } from "./networks";
import { storeSummat, summatRoom } from "./production";
import { EMPTY_SUMMAT_WEEK, INDUSTRY_HISTORY, countSummat, editIndustry } from "./state";

/** Les villes de l'empire achètent leur part, au grand jour. La moitié de la production reste pour l'étranger, sauf si les réserves débordent. */
function sellDomestic(campaign: Campaign): Campaign {
  const held = heldOf(campaign, "summat");
  const share = Math.max(campaign.industry.week.summat * 0.5, held - summatRoom(campaign) * 0.9);
  const units = Math.round(Math.min(held, domesticDemand(campaign), share) * 10) / 10;
  if (units < 0.1) return campaign;
  return countSummat(receive(moveGood(campaign, "summat", -units), { gold: Math.round(units * domesticPrice(campaign)) }, "sales"), { domestic: units });
}

/** Une semaine d'industrie. `before` est la partie d'avant le bilan ; `crystalIncome`, les cristaux entrés cette semaine. */
export function advanceIndustryWeek(campaign: Campaign, before: Campaign, crystalIncome: number): Campaign {
  const stored = storeSummat(campaign, before);
  const { campaign: reviewed, hardened } = reviewLaws(advanceNetworks(sellDomestic(stored)));
  const { campaign: visited, arrived } = drawDelegation(closeAffairs(reviewed));
  const next = drawAffair(visited, { hardened, arrived: arrived?.kingdomId ?? null, crystalIncome });
  const { week, history } = next.industry;
  return editIndustry(next, { week: EMPTY_SUMMAT_WEEK, history: [...history, week].slice(-INDUSTRY_HISTORY) });
}
