import type { PowerId, ResourceId, SettlementId, World } from "@/core/types";

/**
 * Fondation du commerce extérieur. Les routes (`TradeRoute`) existent déjà dans la
 * sauvegarde et leur revenu dans le trésor, mais rien ne permet encore d'en ouvrir :
 * caravanes, accords et risques viendront avec la diplomatie.
 */
export interface TradeProspect {
  settlementId: SettlementId;
  powerId: PowerId | null;
  name: string;
  kind: "independent" | "foreign";
  /** Ce que la ville produit surtout. */
  offers: ResourceId;
  /** Longueur du trajet, en semaines de caravane. */
  weeks: number;
}

const UNITS_PER_WEEK = 900;

/** Villes étrangères avec qui commercer un jour, de la plus proche à la plus lointaine. */
export function listTradeProspects(world: World, count: number): readonly TradeProspect[] {
  const home = world.settlements.find(({ type }) => type === "capital")!;
  const provinces = new Map(world.provinces.map((province) => [province.id, province]));
  return world.settlements
    .flatMap((settlement) => {
      const { status, powerId } = provinces.get(settlement.provinceId)!.ownership;
      if (status !== "independent" && status !== "foreign") return [];
      const distance = Math.hypot(settlement.position.x - home.position.x, settlement.position.y - home.position.y);
      return [{ settlementId: settlement.id, powerId, name: settlement.name, kind: status, offers: settlement.mainResource, distance }];
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map(({ distance, ...prospect }) => ({ ...prospect, weeks: Math.max(1, Math.round(distance / UNITS_PER_WEEK)) }));
}
