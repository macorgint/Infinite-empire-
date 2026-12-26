import type { Campaign, GoodId, Industry, SummatWeek } from "@/core/types";

export const EMPTY_SUMMAT_WEEK: SummatWeek = { summ: 0, summat: 0, crystals: 0, domestic: 0, exports: 0, exported: 0, leaked: 0 };
export const NO_INDUSTRY: Industry = {
  nextId: 1, policy: "mixed", networks: "watch", decided: 0, domestic: true, quota: 12, reserves: { research: 0, industry: 0 }, laws: {}, delegations: [], affairs: [], seen: {}, exposed: [], week: EMPTY_SUMMAT_WEEK, history: [], incidents: 0,
};
export const INDUSTRY_HISTORY = 24;
export const EXPOSED_KEPT = 12;

/** Le Summ est une plante, le Summat une drogue : les deux se gardent à l'entrepôt, jamais dans la même jarre. */
export const isSummGood = (good: GoodId): boolean => good === "summ" || good === "summat";

export const editIndustry = (campaign: Campaign, patch: Partial<Industry>): Campaign => ({ ...campaign, industry: { ...campaign.industry, ...patch } });
export const countSummat = (campaign: Campaign, amounts: Partial<SummatWeek>): Campaign => {
  const week = { ...campaign.industry.week };
  for (const [id, amount] of Object.entries(amounts) as [keyof SummatWeek, number][]) week[id] = Math.round((week[id] + amount) * 10) / 10;
  return editIndustry(campaign, { week });
};

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const POLICY_IDS = ["monopoly", "licensed", "mixed", "expansion", "strict", "quotas"];
const LAW_IDS = ["legal", "restricted", "controlled", "illegal", "prohibited"];
export function isSoundIndustry(industry: Industry | undefined, { realm }: Pick<Campaign, "realm">): boolean {
  if (!industry || ![industry.nextId, industry.decided, industry.quota, industry.incidents, industry.reserves?.research, industry.reserves?.industry].every(isNumber)) return false;
  return (
    POLICY_IDS.includes(industry.policy) && ["tolerate", "watch", "crackdown"].includes(industry.networks) &&
    Object.entries(industry.laws).every(([id, { status, since }]) => id in realm.kingdoms && LAW_IDS.includes(status) && isNumber(since)) &&
    industry.delegations.every(({ kingdomId, quantity, price, deliveries, interval, until }) => kingdomId in realm.kingdoms && [quantity, price, deliveries, interval, until].every(isNumber)) &&
    industry.affairs.every(({ kingdomId, until }) => (kingdomId === null || kingdomId in realm.kingdoms) && isNumber(until)) &&
    industry.exposed.every(({ kingdomId }) => kingdomId in realm.kingdoms) && [industry.week, ...industry.history].every((week) => Object.values(week).every(isNumber))
  );
}
