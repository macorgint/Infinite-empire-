import { landsInSight } from "@/core/exploration";
import { haveContact, kingdomOf, lanePath, reportsOn } from "@/core/realm";
import { isDangerous, pathTo, routeStatus } from "@/core/trade";
import type { Campaign, KingdomId, Point, RouteStatus } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { centerOf } from "@/core/world/hex";
import type { MapFilter, MapMode } from "./mapPlan";

/** Couleur d'une route selon son état, reprise par la légende. */
export const ROUTE_COLORS: Readonly<Record<Exclude<RouteStatus, "closed"> | "dangerous" | "foreign", string>> = {
  proposed: "#c9a4f0", construction: "#f0d38a", active: "#5fe6da", disrupted: "#f0a04a", blockaded: "#f0604a", suspended: "#b9b4c6", dangerous: "#ffd24a", foreign: "#9db4ff",
};

/** Une route prête à dessiner, avec son vrai tracé. */
export interface RouteLine {
  id: string;
  kind: "own" | "foreign" | "proposed";
  status: Exclude<RouteStatus, "closed">;
  isDangerous: boolean;
  points: readonly Point[];
}

/** Une route étrangère se connaît par la cour qui la tient, ou parce qu'elle part d'une terre en vue. */
export function knownLanes(campaign: Campaign) {
  const { realm } = campaign;
  const inSight = landsInSight(campaign);
  const isKnown = (id: KingdomId) => reportsOn(campaign, id) || haveContact(realm, realm.playerId, id) || inSight.has(kingdomOf(realm, id).capitalId);
  return realm.lanes.filter(({ from, to }) => isKnown(from) || isKnown(to));
}

/** Routes à montrer : celles de l'empire partout, celles des autres et les propositions sur le plan du commerce. */
export function createRouteLines(campaign: Campaign, index: WorldIndex, mode: MapMode, filter: MapFilter): readonly RouteLine[] {
  const { trade } = campaign;
  const own = trade.routes.map((route): RouteLine => ({ id: route.id, kind: "own", status: routeStatus(campaign, route) as RouteLine["status"], isDangerous: isDangerous(campaign, route), points: route.path.map(centerOf) }));
  if (mode !== "trade") return own;
  // Le plan du Summat ne garde que les routes qui en portent.
  if (filter === "summat") return own.filter(({ id }) => trade.routes.some((route) => route.id === id && (route.exports?.good === "summat" || route.exports?.good === "summ")));
  const proposed = trade.proposals.flatMap(({ id, siteId }): RouteLine[] => {
    const path = pathTo(campaign, siteId);
    return path ? [{ id, kind: "proposed", status: "proposed", isDangerous: false, points: path.map(centerOf) }] : [];
  });
  // Une route étrangère suit le tracé que son royaume a posé, et à défaut les provinces qu'elle traverse.
  const foreign = knownLanes(campaign).map((lane): RouteLine => {
    const road = campaign.roads.list.find(({ id }) => id === `road-${lane.id}`);
    return { id: lane.id, kind: "foreign", status: lane.status, isDangerous: false, points: road ? road.tiles.map(centerOf) : lanePath(campaign, lane).flatMap((id) => index.province(id)?.label ?? []) };
  });
  return [...(filter === "own" ? [] : foreign), ...(filter === "foreign" ? [] : [...own, ...proposed])];
}
