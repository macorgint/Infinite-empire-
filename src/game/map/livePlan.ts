import { hasReached, isKnownTile, positionOf, shareKnown, siteValue, tilesInSight } from "@/core/exploration";
import { placeOf } from "@/core/trade";
import type { Campaign, CaravanRoute, JournalLink, Point, ProvinceId, SettlementId, Visibility } from "@/core/types";
import { TILE_COUNT, centerOf } from "@/core/world/hex";
import { siteName } from "@/i18n/describeLiving";
import { t } from "@/i18n";

/** Un convoi ou une expédition en route, prêt à dessiner. */
export interface TravellerPlan {
  id: string;
  kind: "expedition" | "caravan" | "covert";
  name: string;
  path: readonly Point[];
  position: Point;
  /** Points du trajet déjà parcourus. */
  travelled: number;
  isReturning: boolean;
  link: JournalLink;
}

/** Lieu à part : mystère localisé, découverte marquante ou comptoir. */
export interface PlacePlan {
  id: string;
  kind: "mystery" | "discovery" | "post";
  name: string;
  position: Point;
}

/** Ce qui bouge de jour en jour : le brouillard et ceux qui voyagent. Séparé du plan politique, bien plus lourd à peindre. */
export interface LivePlan {
  sight: readonly Visibility[];
  hiddenTowns: ReadonlySet<SettlementId>;
  hiddenLands: ReadonlySet<ProvinceId>;
  travellers: readonly TravellerPlan[];
  places: readonly PlacePlan[];
}

/** Une caravane ou un convoi : il suit son vrai chemin, case par case. */
function convoyPlan(convoy: Pick<CaravanRoute, "id" | "path" | "days" | "start"> & { stage: string }, kind: "caravan" | "covert", name: string, day: number): TravellerPlan {
  const { tile, step } = placeOf(convoy, day);
  return { id: convoy.id, kind, name, path: convoy.path.map(centerOf), position: centerOf(tile), travelled: step, isReturning: convoy.stage === "inbound", link: { to: "view", view: kind === "covert" ? "covert" : "trade" } };
}

export function createLivePlan(campaign: Campaign): LivePlan {
  const { atlas, exploration, day, dynasty, realm, trade, covert } = campaign;
  const inSight = tilesInSight(campaign);
  const isKnown = (tile: number) => inSight.has(tile) || isKnownTile(exploration, tile);
  const sites = Object.values(atlas.sites);
  const mysteries = exploration.mysteries.filter((mystery) => hasReached(mystery, "located"));
  const secret = new Set(mysteries.map(({ siteId }) => siteId));
  const studied = exploration.discoveries.filter(({ siteId, studied: done }) => !secret.has(siteId) && done !== null && siteValue(atlas.sites[siteId]!).studied);
  return {
    sight: Array.from({ length: TILE_COUNT }, (_, tile) => (inSight.has(tile) ? "visible" : isKnownTile(exploration, tile) ? "discovered" : "unknown")),
    hiddenTowns: new Set(sites.filter(({ kind, tile }) => kind === "settlement" && !isKnown(tile)).map(({ id }) => id)),
    hiddenLands: new Set(Object.keys(realm.lands).filter((id) => shareKnown(campaign, id) < 0.25)),
    travellers: [...exploration.expeditions.filter(({ stage }) => stage !== "back").map((expedition): TravellerPlan => ({
      id: expedition.id, kind: "expedition", name: dynasty.characters[expedition.leaderId]?.name ?? t.living.exploration.expedition, path: expedition.path.map(centerOf), position: centerOf(positionOf(expedition, day)),
      travelled: expedition.step, isReturning: expedition.stage === "returning", link: { to: "view", view: "exploration" },
    })), ...trade.routes.filter(({ stage }) => stage === "outbound" || stage === "inbound").map((route): TravellerPlan => convoyPlan(route, "caravan", atlas.sites[route.siteId]!.name, day)),
    ...covert.operations.map((run): TravellerPlan => convoyPlan(run, "covert", t.living.covert.convoy, day))],
    places: [
      ...trade.posts.map(({ siteId }): PlacePlan => ({ id: `post-${siteId}`, kind: "post", name: t.living.trade.partners.post, position: centerOf(atlas.sites[siteId]!.tile) })),
      ...mysteries.map(({ id, siteId }): PlacePlan => ({ id, kind: "mystery", name: t.living.exploration.mysteries[id].name, position: centerOf(atlas.sites[siteId]!.tile) })),
      ...studied.map(({ siteId }): PlacePlan => ({ id: siteId, kind: "discovery", name: siteName(atlas.sites[siteId]!), position: centerOf(atlas.sites[siteId]!.tile) })),
    ],
  };
}
