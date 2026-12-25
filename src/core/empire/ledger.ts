import { FUNDING } from "@/core/research/science";
import { mineIncome } from "@/core/exploration/works";
import type { Campaign, LineGroup, LineSource, ResourceId } from "@/core/types";

/** Lignes hebdomadaires des systèmes vivants : effets durables, gisements ouverts, recherche et commerce lointain. */
export const livingLines = (campaign: Campaign, resource: ResourceId): readonly (readonly [LineSource, LineGroup, number])[] => [
  ["boons", "base", campaign.capital.boons[resource] ?? 0],
  ["mines", "base", mineIncome(campaign, resource)],
  ["research", "administration", campaign.research.current ? -(FUNDING[campaign.research.funding].cost[resource] ?? 0) : 0],
];
