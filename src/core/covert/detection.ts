import { boonOf } from "@/core/empire/boons";
import { loyaltyOf } from "@/core/dynasty/relationships";
import { areAtWar, clamp, kingdomOf } from "@/core/realm/query";
import { scoreBetween } from "@/core/realm/relations";
import { TRANSPORTS } from "@/core/trade/caravans";
import { CATALOGUE } from "@/core/trade/goods";
import { isSanctioned, marketLand } from "@/core/trade/markets";
import { commerceSkill } from "@/core/trade/merchants";
import type { BehaviourId, Campaign, CharacterId, CovertCare, CovertOffer, CovertRoute, RiskBand, TransportId } from "@/core/types";

export type DetectionFactorId = "base" | "good" | "borders" | "relation" | "roads" | "agent" | "watch" | "suspicion" | "sanctions" | "tension" | "transport" | "care" | "network" | "size";
export interface Detection {
  total: number;
  band: RiskBand;
  factors: readonly { id: DetectionFactorId; points: number }[];
}
/** Vigilance ordinaire de chaque souverain. */
const WATCH: Readonly<Record<BehaviourId, number>> = { ambitious: 2, cautious: 7, diplomatic: -2, aggressive: 5, opportunistic: -6, isolationist: 12 };
export const CARES: Readonly<Record<CovertCare, { points: number; cost: number; pace: number }>> = {
  quick: { points: 6, cost: 0, pace: 1 },
  careful: { points: -8, cost: 0.06, pace: 1.35 },
  bribes: { points: -17, cost: 0.2, pace: 1.1 },
};
export const CARE_IDS = Object.keys(CARES) as CovertCare[];
export const bandFor = (risk: number): RiskBand => (risk < 20 ? "low" : risk < 40 ? "moderate" : risk < 65 ? "high" : "extreme");
/** Un intermédiaire sans attache : il se fait payer cher et connaît peu les chemins. */
const STRANGER = { skill: 4, loyalty: 35 };

/** Risque d'être découvert, avec chacune de ses raisons. C'est exactement le chiffre du tirage : rien n'est caché au joueur. */
export function detectionOf(campaign: Campaign, offer: Pick<CovertOffer, "siteId" | "kingdomId" | "good" | "quantity">, order: { agentId: CharacterId | null; transport: TransportId; route: CovertRoute; care: CovertCare }): Detection {
  const { realm, covert, dynasty } = campaign;
  const kingdom = kingdomOf(realm, offer.kingdomId);
  const land = marketLand(campaign, offer.siteId);
  const agent = order.agentId ? dynasty.characters[order.agentId] : undefined;
  const { skill, loyalty } = agent ? { skill: commerceSkill(campaign, agent), loyalty: loyaltyOf(dynasty, agent) } : STRANGER;
  const { class: kind, value } = CATALOGUE[offer.good];
  const factors = ([
    { id: "base", points: 18 },
    { id: "good", points: kind === "restricted" ? 10 : kind === "luxury" ? 3 : 0 },
    { id: "size", points: Math.min(12, (offer.quantity * value) / 90) },
    // Des douanes en ordre voient mieux que celles d'une province agitée.
    { id: "borders", points: (kingdom.stability - 50) * 0.16 + (land.stability - 50) * 0.08 },
    { id: "relation", points: -scoreBetween(campaign, realm.playerId, offer.kingdomId) * 0.1 },
    { id: "roads", points: order.route === "detour" ? -9 : (land.infrastructure - 30) * 0.12 },
    { id: "agent", points: -(skill - 4) * 1.8 - (loyalty - 50) * 0.12 },
    { id: "watch", points: WATCH[kingdom.behaviour] },
    { id: "suspicion", points: (covert.suspicion[offer.kingdomId] ?? 0) * 0.45 },
    { id: "sanctions", points: isSanctioned(campaign, offer.kingdomId, "inspections", "embargo", "suspension") ? 14 : 0 },
    { id: "tension", points: areAtWar(realm, realm.playerId, offer.kingdomId) ? 16 : 0 },
    { id: "transport", points: -TRANSPORTS[order.transport].cover },
    { id: "care", points: CARES[order.care].points },
    { id: "network", points: -boonOf(campaign, "cover") },
  ] satisfies { id: DetectionFactorId; points: number }[]).map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  const total = clamp(factors.reduce((sum, { points }) => sum + points, 0), 4, 92);
  return { total, band: bandFor(total), factors };
}
