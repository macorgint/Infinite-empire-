import type { Atlas, Campaign, City, Road, Site } from "@/core/types";

/** Jours pour traverser une case selon la route posée dessus. */
const PAVED = 0.5;
const TRACKED = 0.75;

/** Une route tracée par la partie sert dès qu'elle est finie, et tant qu'elle n'est pas abandonnée. */
const isUsable = ({ ready, abandoned, transport }: Road, day: number) => !abandoned && day >= ready && transport !== "air";

function siteFor(city: City): Site {
  return { id: city.id, kind: "settlement", type: "city", name: city.name, tile: city.tile, provinceId: city.landId, richness: 0, mainResource: null };
}

/**
 * Ajoute à la géographie les villes fondées et les routes bâties pendant la partie. Le monde ne change
 * jamais : tout se refait depuis la sauvegarde, à l'ouverture ou quand une ville ou une route apparaît.
 */
export function dressAtlas(atlas: Atlas, { cities, roads, day }: Pick<Campaign, "cities" | "roads" | "day">): Atlas {
  const base = atlas.base ?? atlas;
  const founded = cities.list.filter(({ origin }) => origin === "founded");
  const laid = roads.list.filter((road) => isUsable(road, day));
  if (founded.length === 0 && laid.length === 0) return base;
  const sites = { ...base.sites };
  const sitesAt: Record<number, readonly string[]> = { ...base.sitesAt };
  for (const city of founded) {
    sites[city.id] = siteFor(city);
    sitesAt[city.tile] = [...(base.sitesAt[city.tile] ?? []), city.id];
  }
  const costs = [...base.costs];
  const hazards = [...base.hazards];
  const paved = [...base.roads];
  for (const { tiles, transport, upgrades } of laid) {
    const isPaved = transport === "rail" || upgrades.includes("surfaces");
    for (const tile of tiles) {
      if (costs[tile] === 0) continue;
      costs[tile] = Math.min(costs[tile]!, isPaved ? PAVED : TRACKED);
      hazards[tile] = Math.min(hazards[tile]!, isPaved ? 1 : 2);
      paved[tile] = true;
    }
  }
  return { ...base, sites, sitesAt, costs, hazards, roads: paved, base };
}

export const redress = (campaign: Campaign): Campaign => ({ ...campaign, atlas: dressAtlas(campaign.atlas, campaign) });
