import { weekOf } from "@/core/calendar";
import { missingFor, spend } from "@/core/economy/inventory";
import type { AttributeId, Campaign, CharacterId, ResourceAmounts } from "@/core/types";
import { editCharacter, withDynasty } from "./edit";
import { characterOf, isAlive, isRelative, roleOf, rulerOf } from "./query";
import { isAdult } from "./time";
import { changeOpinion } from "./relationships";

/** Marque d'estime : elle rapproche une personne du trône, de moins en moins à mesure qu'elle en est proche. */
export const FAVOUR_COST: ResourceAmounts = { gold: 60, influence: 6 };
export const FAVOUR_LIMIT = 70;
export const favourGain = (opinion: number): number => Math.max(4, Math.round(14 - Math.max(0, opinion) / 7));

export type FavourRefusal = { reason: "unavailable" } | { reason: "devoted" } | { reason: "resources"; missing: ResourceAmounts };

export function checkFavour({ dynasty, stocks }: Campaign, id: CharacterId): FavourRefusal | null {
  const person = characterOf(dynasty, id);
  if (!isAlive(person) || id === rulerOf(dynasty).id || !(isRelative(dynasty, person) || roleOf(dynasty, id))) return { reason: "unavailable" };
  if (person.opinion >= FAVOUR_LIMIT) return { reason: "devoted" };
  const missing = missingFor(stocks, FAVOUR_COST);
  return missing && { reason: "resources", missing };
}

export function grantFavour(campaign: Campaign, id: CharacterId): { ok: true; campaign: Campaign } | { ok: false; refusal: FavourRefusal } {
  const refusal = checkFavour(campaign, id);
  if (refusal) return { ok: false, refusal };
  const paid = spend(campaign, FAVOUR_COST, "fortune");
  return { ok: true, campaign: withDynasty(paid, changeOpinion(paid.dynasty, id, favourGain(characterOf(paid.dynasty, id).opinion))) };
}

/** Matière que suit un enfant de la famille. Elle peut changer à tout moment, sans rien coûter. */
export function setStudy(campaign: Campaign, id: CharacterId, study: AttributeId | null): Campaign {
  const { dynasty } = campaign;
  const child = characterOf(dynasty, id);
  if (!child.royal || !isAlive(child) || isAdult(child, weekOf(campaign.day)) || child.study === study) return campaign;
  return withDynasty(campaign, editCharacter(dynasty, id, { study }));
}
