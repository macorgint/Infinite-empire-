import type { Campaign } from "@/core/types";

/** Quota : unités livrées par six semaines. Au-delà, les caravanes attendent. */
export const QUOTA_WEEKS = 6;
export function quotaLeft({ industry }: Pick<Campaign, "industry">): number | null {
  const { policy, quota, week, history } = industry;
  return policy !== "quotas" ? null : Math.max(0, quota - week.exported - history.slice(-(QUOTA_WEEKS - 1)).reduce((sum, { exported }) => sum + exported, 0));
}
