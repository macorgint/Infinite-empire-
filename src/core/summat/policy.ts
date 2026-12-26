import { DAYS_PER_WEEK } from "@/core/calendar";
import { empireEffect } from "@/core/cities/report";
import { spend } from "@/core/economy/inventory";
import { changeStance } from "@/core/families/houses";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { clamp, foreignKingdoms } from "@/core/realm/query";
import { remember } from "@/core/realm/relations";
import type { Campaign, HouseKind, NetworkStance, SummatPolicy } from "@/core/types";
import { isForbidden, lawOf } from "./laws";
import { editIndustry } from "./state";

export interface PolicyEffect {
  /** Fuites vers les réseaux, prix de l'exportation et vente dans l'empire : coefficients. */
  leak: number;
  price: number;
  domestic: number;
  /** Fréquence des délégations. */
  buyers: number;
  /** Humeur des maisons au moment du décret. */
  houses: Readonly<Partial<Record<HouseKind, number>>>;
  /** Avis des royaumes qui interdisent le Summat. */
  abroad: number;
}
export const POLICIES: Readonly<Record<SummatPolicy, PolicyEffect>> = {
  monopoly: { leak: 0.55, price: 1.08, domestic: 0.9, buyers: 0.9, houses: { merchant: -8, political: 5 }, abroad: 0 },
  licensed: { leak: 1.35, price: 1, domestic: 1.25, buyers: 1.1, houses: { merchant: 8, religious: -4 }, abroad: -1 },
  mixed: { leak: 1, price: 1, domestic: 1, buyers: 1, houses: {}, abroad: 0 },
  expansion: { leak: 1.6, price: 0.95, domestic: 1, buyers: 1.7, houses: { merchant: 6, noble: 2, religious: -6 }, abroad: -4 },
  strict: { leak: 0.25, price: 1, domestic: 0.45, buyers: 0.5, houses: { merchant: -8, religious: 7 }, abroad: 4 },
  quotas: { leak: 0.7, price: 1.12, domestic: 1, buyers: 0.9, houses: { merchant: -4, political: 4 }, abroad: 2 },
};
export const POLICY_IDS = Object.keys(POLICIES) as SummatPolicy[];
export const POLICY_COST = { influence: 8 } as const;
/** Une politique tient au moins une saison. */
export const POLICY_HOLD = 12 * DAYS_PER_WEEK;

export const STANCES: Readonly<Record<NetworkStance, { leak: number; share: number; cost: number }>> = { tolerate: { leak: 1.5, share: 0.35, cost: 0 }, watch: { leak: 1, share: 0.08, cost: 0 }, crackdown: { leak: 0.3, share: 0, cost: 10 } };
export const STANCE_IDS = Object.keys(STANCES) as NetworkStance[];

export const swayHouses = (campaign: Campaign, moods: PolicyEffect["houses"]): Campaign => ({ ...campaign, families: Object.values(campaign.families.houses).reduce((families, { id, kind }) => (moods[kind] ? changeStance(families, id, moods[kind]) : families), campaign.families) });

export type PolicyRefusal = { reason: "same" } | { reason: "held"; days: number } | { reason: "influence"; amount: number };
export function checkPolicy(campaign: Campaign, policy: SummatPolicy): PolicyRefusal | null {
  const { industry, day, stocks } = campaign;
  if (industry.policy === policy) return { reason: "same" };
  if (industry.decided > 0 && day - industry.decided < POLICY_HOLD) return { reason: "held", days: POLICY_HOLD - (day - industry.decided) };
  return stocks.influence < POLICY_COST.influence ? { reason: "influence", amount: Math.ceil(POLICY_COST.influence - stocks.influence) } : null;
}
/** Applique une politique sans en demander le prix : un décret, ou la suite d'une affaire. */
export function enactPolicy(campaign: Campaign, policy: SummatPolicy): Campaign {
  if (campaign.industry.policy === policy) return campaign;
  let next = swayHouses(editIndustry(campaign, { policy, decided: campaign.day }), POLICIES[policy].houses);
  const { abroad } = POLICIES[policy];
  if (abroad !== 0) for (const { id } of foreignKingdoms(next.realm)) if (isForbidden(lawOf(next, id))) next = withRealm(next, remember(next.realm, next.realm.playerId, id, "smuggling", abroad));
  return note(next, "summatPolicy", { weight: 2, params: { policy }, link: { to: "view", view: "trade" } });
}
export function setPolicy(campaign: Campaign, policy: SummatPolicy): { ok: true; campaign: Campaign } | { ok: false; refusal: PolicyRefusal } {
  const refusal = checkPolicy(campaign, policy);
  return refusal ? { ok: false, refusal } : { ok: true, campaign: enactPolicy(spend(campaign, POLICY_COST, "realm"), policy) };
}
export const setStance = (campaign: Campaign, networks: NetworkStance): Campaign => editIndustry(campaign, { networks });
export const setDomestic = (campaign: Campaign, domestic: boolean): Campaign => editIndustry(campaign, { domestic });
export const setQuota = (campaign: Campaign, quota: number): Campaign => editIndustry(campaign, { quota: Math.round(clamp(quota, 0, 200)) });
export const setReserve = (campaign: Campaign, kind: "research" | "industry", amount: number): Campaign => editIndustry(campaign, { reserves: { ...campaign.industry.reserves, [kind]: Math.round(clamp(amount, 0, 500)) } });

/** Force du contrôle de l'État, de 0 à 75 : douanes, Autorité et entrepôts sûrs. */
export const controlOf = (campaign: Campaign): number => Math.round(clamp(empireEffect(campaign, "control"), 0, 75));
