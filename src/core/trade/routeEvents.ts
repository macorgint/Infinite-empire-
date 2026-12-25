import { weekOf } from "@/core/calendar";
import { receive, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { areAtWar, kingdomOf } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import { hasPower } from "@/core/realm/science";
import type { Campaign, CaravanRoute, RouteEventId } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { countTrade, editRoute, logRoute, riskOf } from "./caravans";
import { isSanctioned, marketOwner, pressMarket } from "./markets";
import { commercialReputation, markTrade } from "./reputation";
import { routeStatus } from "./status";

/*
 * La vie d'une route. Un événement n'arrive que si la situation l'explique, et rarement : une seule
 * route peut en connaître un dans la semaine, et la même est laissée en paix plusieurs semaines.
 */

const CHANCE = 0.16;
const REST_DAYS = 60;

interface Happening { id: RouteEventId; weight: number }

/** Ce qui pourrait arriver à cette route aujourd'hui, selon le chemin, le partenaire et le chargement. */
export function routeHappenings(campaign: Campaign, route: CaravanRoute): readonly Happening[] {
  const { realm, atlas, covert } = campaign;
  const owner = marketOwner(campaign, route.siteId);
  const foreign = owner !== null && owner !== realm.playerId ? owner : null;
  const relation = foreign ? scoreBetween(campaign, realm.playerId, foreign) : 0;
  const { risk } = riskOf(campaign, route);
  const crossed = [...new Set(route.path.flatMap((tile) => atlas.provinces[tile] ?? []))].map((id) => realm.lands[id]!);
  const troubled = crossed.some(({ ownerId, revoltSince, occupierId }) => revoltSince !== null || occupierId !== null || (ownerId !== null && ownerId !== realm.playerId && (kingdomOf(realm, ownerId).crisisUntil !== null || realm.wars.some((war) => war.end === null && [...war.attackers, ...war.defenders].includes(ownerId)))));
  const list: (Happening | false)[] = [
    route.exports !== null && { id: "demand", weight: 2 },
    risk >= 16 && { id: "bandits", weight: (risk / 12) * (hasPower(campaign, realm.playerId, "convoyGuard") ? 0.5 : 1) },
    route.guard === "none" && { id: "theft", weight: 1.5 },
    (route.merchantId === null || commercialReputation(campaign) < 45) && foreign !== null && { id: "dispute", weight: 1.2 },
    foreign !== null && relation < -5 && { id: "tension", weight: 2 },
    foreign !== null && relation < 12 && { id: "incident", weight: 0.8 },
    troubled && { id: "borderClosed", weight: 2.5 },
    foreign !== null && (isSanctioned(campaign, foreign, "inspections") || (covert.suspicion[foreign] ?? 0) > 20) && { id: "inspection", weight: 3 },
    (route.transport !== "caravan" || crossed.some(({ infrastructure, damage }) => infrastructure < 15 || damage > 25)) && { id: "breakdown", weight: 1.2 },
    route.trips >= 4 && (foreign === null || relation >= 20) && { id: "opportunity", weight: 2 },
  ];
  return list.filter((entry): entry is Happening => entry !== false);
}

/** Jours pendant lesquels la caravane suivante attend. */
const HOLD: Readonly<Partial<Record<RouteEventId, number>>> = { bandits: 9, borderClosed: 16, tension: 12, inspection: 5, breakdown: 8 };

function happen(campaign: Campaign, route: CaravanRoute, id: RouteEventId): Campaign {
  const { realm, day } = campaign;
  const owner = marketOwner(campaign, route.siteId);
  const foreign = owner !== null && owner !== realm.playerId ? owner : null;
  const value = Math.max(20, Math.min(160, route.last?.revenue ?? 60));
  const lose = (share: number) => Math.min(Math.floor(campaign.stocks.gold), Math.round(value * share));
  const bond = (current: Campaign, amount: number) => (foreign ? withRealm(current, remember(current.realm, realm.playerId, foreign, "commerce", amount)) : current);
  let next = campaign;
  let gold = 0;
  switch (id) {
    case "demand": if (route.exports) next = pressMarket(next, route.siteId, route.exports.good, 18); break;
    case "theft": gold = -lose(0.35); break;
    case "bandits": gold = -lose(0.2); break;
    case "breakdown": gold = -lose(0.25); break;
    case "dispute": gold = -lose(0.15); next = markTrade(bond(next, -2), "disputes", -1.5); break;
    case "tension": next = bond(next, -2); break;
    case "incident": next = bond(next, -5); break;
    case "opportunity": gold = Math.round(value * 0.45); next = bond(next, 3); break;
    default: break;
  }
  if (gold > 0) next = countTrade(receive(next, { gold }, "sales"), { sales: gold });
  if (gold < 0) next = countTrade(spend(next, { gold: -gold }, "purchases"), { transport: -gold });
  const hold = HOLD[id];
  if (hold) next = editRoute(next, route.id, { trouble: { id, until: day + hold } });
  next = editRoute(next, route.id, gold >= 0 ? { earned: route.earned + gold } : { spent: route.spent - gold });
  next = logRoute(next, route.id, { id, day, gold });
  const isGood = id === "demand" || id === "opportunity";
  return note(next, "routeEvent", { weight: isGood ? 1 : 2, tone: isGood ? "good" : "bad", params: { event: id, town: campaign.atlas.sites[route.siteId]!.name, gold, days: hold ?? 0 }, link: { to: "view", view: "trade" } });
}

export function drawRouteEvents(campaign: Campaign): Campaign {
  const { trade, day, worldSeed, realm } = campaign;
  const random = randomFor(worldSeed, `route-events-${weekOf(day)}`);
  // Une guerre a déjà ses propres effets sur les routes : blocus, marchés fermés, embuscades.
  const ready = trade.routes.filter((route) => routeStatus(campaign, route) === "active" && route.trips > 0 && !areAtWar(realm, realm.playerId, marketOwner(campaign, route.siteId)) && day - (route.events.findLast(({ id }) => id !== "delivery")?.day ?? -REST_DAYS) >= REST_DAYS);
  if (ready.length === 0 || !random.chance(CHANCE)) return campaign;
  const route = random.pick(ready);
  const list = routeHappenings(campaign, route);
  let ticket = random.next() * list.reduce((sum, { weight }) => sum + weight, 0);
  const drawn = list.find(({ weight }) => (ticket -= weight) < 0);
  return drawn ? happen(campaign, route, drawn.id) : campaign;
}
