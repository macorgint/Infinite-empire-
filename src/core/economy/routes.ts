import { hopsIn, kingdomOf, foreignKingdoms, treatyBetween } from "@/core/realm/query";
import { tradeRevenue } from "@/core/realm/treaties";
import type { Campaign, KingdomId } from "@/core/types";

/** Commerce extérieur : chaque accord signé avec un royaume ouvre une route (`TradeRoute`), dont le revenu entre au trésor. */
export interface TradeProspect {
  kingdomId: KingdomId;
  /** Longueur du trajet, en frontières. */
  distance: number;
  /** Monnaie par semaine : ce que la route rapporte, ou rapporterait. */
  weekly: number;
  isOpen: boolean;
}

/** Royaumes avec qui commercer : routes ouvertes d'abord, puis les plus proches. */
export function listTradeProspects(campaign: Campaign, count: number): readonly TradeProspect[] {
  const { realm, capital } = campaign;
  const { playerId } = realm;
  const hops = hopsIn(realm, capital.provinceId);
  return foreignKingdoms(realm)
    .map(({ id }) => {
      const treaty = treatyBetween(realm, playerId, id, "trade");
      return { kingdomId: id, distance: hops.get(kingdomOf(realm, id).capitalId) ?? 9, weekly: treaty?.weekly ?? tradeRevenue(campaign, playerId, id), isOpen: treaty !== undefined };
    })
    .sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || a.distance - b.distance)
    .slice(0, count);
}
