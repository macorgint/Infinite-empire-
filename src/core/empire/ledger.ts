import { FUNDING } from "@/core/research/science";
import { mineIncome } from "@/core/exploration/works";
import { customsIncome } from "@/core/trade/influence";
import { routeUpkeep } from "@/core/trade/caravans";
import { lineNeeds } from "@/core/trade/workshops";
import type { Campaign, LineGroup, LineSource, ResourceId } from "@/core/types";

/** Lignes hebdomadaires des systèmes vivants : effets durables, gisements ouverts, recherche et commerce lointain. */
export const livingLines = (campaign: Campaign, resource: ResourceId): readonly (readonly [LineSource, LineGroup, number])[] => [
  ["boons", "base", campaign.capital.boons[resource] ?? 0],
  ["mines", "base", mineIncome(campaign, resource)],
  ["workshops", "consumption", -lineNeeds(campaign, resource)],
  ["caravans", "maintenance", resource === "gold" ? -routeUpkeep(campaign) : 0],
  ["customs", "trade", resource === "gold" ? customsIncome(campaign) : 0],
  ["research", "administration", campaign.research.current ? -(FUNDING[campaign.research.funding].cost[resource] ?? 0) : 0],
];
