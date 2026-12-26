import { clamp } from "@/core/realm/query";
import type { Campaign } from "@/core/types";
import { effectSum, worksOf } from "./state";
import { CROPS } from "./works";

const WEAR = { agriculturalEstate: 0.45, summField: 0.7, summEstate: 1.1, protectedSummEstate: 0.25 } as const;

/** Points de sol qu'une culture perd (ou regagne) chaque semaine. */
export function soilChange(campaign: Campaign, { type, cityId, level, paused }: Campaign["cities"]["works"][number]): number {
  const wear = paused ? -0.8 : (WEAR[type as keyof typeof WEAR] ?? 0) * (0.7 + level * 0.3);
  return Math.round((0.35 + effectSum(worksOf(campaign, cityId), "soil") - wear) * 100) / 100;
}
/** Une culture trop poussée use sa terre ; le repos et les stations de restauration la soignent. */
export function advanceSoil(campaign: Campaign): Campaign {
  if (!campaign.cities.works.some(({ type, level }) => level > 0 && CROPS.includes(type))) return campaign;
  return { ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.map((work) => (work.level > 0 && CROPS.includes(work.type) ? { ...work, soil: Math.round(clamp(work.soil + soilChange(campaign, work), 15, 100) * 100) / 100 } : work)) } };
}
