import { receive } from "@/core/economy/inventory";
import type { AdvancedGood, Campaign } from "@/core/types";
import { HOME_SHARE, heldOf, moveGood } from "./goods";
import { lotValue, pressMarket, pressureFrom } from "./markets";
import { countTrade } from "./caravans";

export type SaleRefusal = { reason: "nothingHeld" };

const homeSite = ({ atlas }: Pick<Campaign, "atlas">): string => atlas.sitesAt[atlas.capitalTile]!.find((id) => atlas.sites[id]!.type === "capital")!;
export const homeValue = (campaign: Campaign, good: AdvancedGood, quantity: number): number => Math.floor(lotValue(campaign, homeSite(campaign), { good, quantity }, "sell") * HOME_SHARE);

export function sellAtHome(campaign: Campaign, good: AdvancedGood, wanted: number): { ok: true; campaign: Campaign } | { ok: false; refusal: SaleRefusal } {
  const quantity = Math.min(wanted, heldOf(campaign, good));
  if (!(quantity > 0)) return { ok: false, refusal: { reason: "nothingHeld" } };
  const gold = homeValue(campaign, good, quantity);
  const site = homeSite(campaign);
  const next = pressMarket(moveGood(receive(campaign, { gold }, "sales"), good, -quantity), site, good, -pressureFrom(campaign, site, good, quantity));
  return { ok: true, campaign: countTrade(next, { sales: gold }) };
}
