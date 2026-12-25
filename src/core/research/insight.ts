import type { Campaign } from "@/core/types";

/** Savoir rapporté du terrain : les savants le changent peu à peu en progrès. */
export const gainInsight = (campaign: Campaign, amount: number): Campaign =>
  amount <= 0 ? campaign : { ...campaign, research: { ...campaign.research, insight: Math.round((campaign.research.insight + amount) * 10) / 10 } };
