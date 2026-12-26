import type { Campaign, CaravanRoute, RouteStatus } from "@/core/types";
import { isBlockaded, riskOf } from "./caravans";
import { accessTo, marketOwner } from "./markets";

/** Danger à partir duquel une route se signale sur la carte. */
export const DANGEROUS = 32;

/** État d'une route, lu dans ce qui lui arrive : il n'est jamais enregistré, donc jamais faux. */
export function routeStatus(campaign: Campaign, route: CaravanRoute): RouteStatus {
  if (campaign.day < route.ready) return "construction";
  if (isBlockaded(campaign, route.path)) return "blockaded";
  if (accessTo(campaign, marketOwner(campaign, route.siteId)) === "closed" || route.stage === "paused" || route.waiting === "caravan") return "suspended";
  if ((route.trouble && route.trouble.until > campaign.day) || route.waiting === "goods" || route.waiting === "reserve" || route.waiting === "gold") return "disrupted";
  return "active";
}
export const isDangerous = (campaign: Campaign, route: CaravanRoute): boolean => riskOf(campaign, route).risk >= DANGEROUS;

/** Fiabilité d'une route, de 0 à 100 : ses voyages sans perte et le danger du chemin. */
export function securityOf(campaign: Campaign, route: CaravanRoute): number {
  const { risk } = riskOf(campaign, route);
  return Math.max(0, Math.round(100 - risk - (route.trips > 0 ? Math.min(25, (route.robbed / route.trips) * 40) : 0)));
}
