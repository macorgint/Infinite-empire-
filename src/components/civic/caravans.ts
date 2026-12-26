import { backOn, caravanStatus, capacityOf, fleetOf } from "@/core/trade";
import type { Campaign, Caravan, CaravanRoute, Load } from "@/core/types";

export interface CaravanView {
  caravan: Caravan;
  status: ReturnType<typeof caravanStatus>;
  route: CaravanRoute | undefined;
  capacity: number;
  cargo: Load | null;
  /** Case où elle se trouve, et villes entre lesquelles elle avance. */
  tile: number;
  from: string;
  to: string | null;
  /** Jours avant l'arrivée en cours, puis avant le retour au dépôt. */
  arrives: number | null;
  back: number | null;
  /** Cases par jour. */
  speed: number | null;
}
/** Tout ce qu'une caravane montre au joueur, lu dans la route qu'elle sert. */
export function viewCaravan(campaign: Campaign, caravan: Caravan): CaravanView {
  const { trade, atlas, day } = campaign;
  const route = trade.routes.find(({ id }) => id === caravan.routeId);
  const isMoving = route !== undefined && (route.stage === "outbound" || route.stage === "inbound");
  const last = route ? route.path.length - 1 : 0;
  const share = isMoving ? Math.min(1, Math.max(0, (day - route.start) / Math.max(1, route.days))) : 0;
  const tile = isMoving ? route.path[Math.round((route.stage === "outbound" ? share : 1 - share) * last)]! : atlas.sites[caravan.depotId]!.tile;
  const home = (route?.originId ? atlas.sites[route.originId]!.name : route ? atlas.capitalTile >= 0 ? nameAt(campaign, atlas.capitalTile) : "" : atlas.sites[caravan.depotId]!.name);
  const far = route ? atlas.sites[route.siteId]!.name : null;
  const back = backOn(campaign, caravan);
  const isHomeward = route?.stage === "inbound";
  return {
    caravan, status: caravanStatus(campaign, caravan), route, capacity: capacityOf(campaign, caravan), cargo: isMoving ? route.cargo : null, tile, from: isHomeward ? far! : home, to: isHomeward ? home : far,
    arrives: isMoving ? route.arrives - day : null, back: back === null ? null : back - day, speed: route ? last / Math.max(1, route.days) : null,
  };
}
const nameAt = ({ atlas }: Campaign, tile: number): string => (atlas.sitesAt[tile] ?? []).map((id) => atlas.sites[id]!).find(({ kind }) => kind === "settlement")?.name ?? "";
export const viewFleet = (campaign: Campaign): readonly CaravanView[] => fleetOf(campaign).map((caravan) => viewCaravan(campaign, caravan));
