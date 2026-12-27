import { rulesOf } from "@/core/difficulty";
import type { Campaign, KingdomId } from "@/core/types";
import { clamp, foreignKingdoms, landsOf } from "./query";
import { strengthOf } from "./combat";

/** Avance à partir de laquelle un empire commence à faire peur. */
const AHEAD = 1.25;

const cache = new WeakMap<Campaign, number>();
/**
 * Crainte qu'inspire Nephar quand elle dépasse tous les autres, en terres ou en armes : elle se mesure sur ce que
 * tout le monde voit. Elle rend les traités plus difficiles et pousse les cours à se protéger entre elles.
 */
export function dreadOf(campaign: Campaign, id: KingdomId): number {
  const { containment } = rulesOf(campaign).diplomacy;
  if (containment === 0 || id === campaign.realm.playerId) return 0;
  const known = cache.get(campaign);
  if (known !== undefined) return known;
  const { realm } = campaign;
  const others = foreignKingdoms(realm).map(({ id: other }) => ({ lands: landsOf(realm, other).length, strength: strengthOf(campaign, other) }));
  const lands = landsOf(realm, realm.playerId).length / Math.max(3, ...others.map((other) => other.lands));
  const strength = strengthOf(campaign, realm.playerId) / Math.max(400, ...others.map((other) => other.strength));
  const dread = Math.round(clamp((Math.max(lands, strength) - AHEAD) * 22, 0, 22) * containment);
  cache.set(campaign, dread);
  return dread;
}
