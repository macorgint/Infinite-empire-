import { cityLines } from "@/core/cities/report";
import { roadUpkeep } from "@/core/roads";
import { plantNeeds } from "@/core/summat/production";
import { FUNDING } from "@/core/research/science";
import { mineIncome } from "@/core/exploration/works";
import { customsIncome } from "@/core/trade/influence";
import { routeUpkeep } from "@/core/trade/caravans";
import { lineNeeds } from "@/core/trade/workshops";
import type { Campaign, LineGroup, LineSource, ResourceId } from "@/core/types";

/** Lignes hebdomadaires des systèmes vivants : effets durables, gisements ouverts, villes, recherche et commerce lointain. */
export const livingLines = (campaign: Campaign, resource: ResourceId): readonly (readonly [LineSource, LineGroup, number])[] => {
  const cities = cityLines(campaign, resource);
  return [
    ["cities", "other", cities.yields],
    ["cityNeeds", "consumption", -cities.needs],
    ["cityUpkeep", "maintenance", -cities.upkeep],
    ["roadCare", "maintenance", resource === "gold" ? -roadUpkeep(campaign) : 0],
    ["summatWorks", "consumption", -plantNeeds(campaign, resource)],
    ["boons", "base", campaign.capital.boons[resource] ?? 0],
    ["mines", "base", mineIncome(campaign, resource)],
    ["workshops", "consumption", -lineNeeds(campaign, resource)],
    ["caravans", "maintenance", resource === "gold" ? -routeUpkeep(campaign) : 0],
    ["customs", "trade", resource === "gold" ? customsIncome(campaign) : 0],
    ["research", "administration", campaign.research.current ? -(FUNDING[campaign.research.funding].cost[resource] ?? 0) : 0],
  ];
};
