import { clamp } from "@/core/dynasty/attributes";
import { reignOf, roleOf } from "@/core/dynasty/query";
import { missingFor, spend } from "@/core/economy/inventory";
import { weekOf } from "@/core/calendar";
import type { Campaign, House, HouseId, ResourceAmounts } from "@/core/types";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStance, livingMembers, recordHouse } from "./houses";

export type StanceReason = "head" | "offices" | "union" | "reputation" | "legitimacy" | "wealth";

/** Raisons durables de l'attitude d'une maison : c'est vers leur somme qu'elle revient. */
export function stanceFactors(campaign: Campaign, house: House): readonly { id: StanceReason; points: number }[] {
  const { dynasty, realm } = campaign;
  const { reputation, legitimacy } = reignOf(dynasty);
  const members = livingMembers(campaign, house);
  const offices = members.filter(({ id }) => roleOf(dynasty, id) !== null || Object.values(realm.lands).some(({ ownerId, governorId }) => ownerId === realm.playerId && governorId === id)).length;
  return [
    { id: "head" as const, points: Math.round((dynasty.characters[house.headId]?.opinion ?? 0) * 0.4) },
    { id: "offices" as const, points: Math.min(20, offices * 10) },
    { id: "union" as const, points: members.some(({ spouse }) => spouse !== null && dynasty.characters[spouse]?.royal) ? 14 : 0 },
    { id: "reputation" as const, points: Math.round((reputation - 50) * 0.3) },
    { id: "legitimacy" as const, points: Math.round((legitimacy - 50) * 0.25) },
    { id: "wealth" as const, points: house.kind === "merchant" && house.wealth < 200 ? -8 : 0 },
  ].filter(({ points }) => points !== 0);
}
export const settledStance = (campaign: Campaign, house: House): number => clamp(stanceFactors(campaign, house).reduce((sum, { points }) => sum + points, 0), -100, 100);

/* ---------- Honorer une maison ---------- */

export const HONOUR_COST: ResourceAmounts = { gold: 140, influence: 6 };
export const HONOUR_LIMIT = 60;
export const honourGain = (stance: number): number => Math.max(3, Math.round(11 - Math.max(0, stance) / 8));
export type HonourRefusal = { reason: "devotedHouse" } | { reason: "resources"; missing: ResourceAmounts };

export function honourHouse(campaign: Campaign, id: HouseId): { ok: true; campaign: Campaign } | { ok: false; refusal: HonourRefusal } {
  const house = campaign.families.houses[id];
  if (!house || house.kind === "royal" || house.stance >= HONOUR_LIMIT) return { ok: false, refusal: { reason: "devotedHouse" } };
  const missing = missingFor(campaign.stocks, HONOUR_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const paid = spend(campaign, HONOUR_COST, "fortune");
  const families = recordHouse(changeStance(paid.families, id, honourGain(house.stance)), id, { week: weekOf(campaign.day), kind: "privilege", who: null, detail: "honoured" });
  return { ok: true, campaign: { ...paid, dynasty: changeOpinion(paid.dynasty, house.headId, 6), families } };
}
