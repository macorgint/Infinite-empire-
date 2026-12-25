import { mineIncome } from "@/core/exploration/works";
import type { Campaign, LineGroup, LineSource, ResourceId } from "@/core/types";

/** Lignes hebdomadaires des systèmes vivants : gisements ouverts, recherche et commerce lointain. */
export const livingLines = (campaign: Campaign, resource: ResourceId): readonly (readonly [LineSource, LineGroup, number])[] => [
  ["mines", "base", mineIncome(campaign, resource)],
];
