import { redress } from "@/core/atlas";
import { NO_CITIES, isSoundCities, unpackWorks } from "@/core/cities/state";
import { NO_ROADS, isSoundRoads, layRoad } from "@/core/roads";
import { NO_INDUSTRY, isSoundIndustry } from "@/core/summat/state";
import { NO_FLEET, addCaravan, convoyOf, isSoundFleet } from "@/core/trade/fleet";
import { siteAtCapital } from "@/core/trade/markets";
import type { Campaign } from "@/core/types";
import { settleWorld } from "../start";

/*
 * Vers la version 11. Le monde reste le même : chaque section neuve naît vide, puis se remplit de ce que
 * la partie contient déjà. Les routes ouvertes reçoivent leur tracé et une caravane, les capitales
 * étrangères leur ville, et chaque royaume sa loi sur le Summat.
 */

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

/** Le Summat se fabrique et ne pousse pas : une ancienne « plantation de Summat » était un champ de Summ. */
const FORMER_WORKS: Readonly<Record<string, string>> = { summatField: "summField", summatFields: "summField", summatPlantation: "summEstate", summatEstate: "summEstate" };
const FORMER_GOODS: Readonly<Record<string, string>> = { rawSummat: "summ", summatLeaf: "summ", summatPlant: "summ" };
export function renameSummat(raw: Campaign): Campaign {
  const { cities, trade } = raw as unknown as { cities?: unknown; trade?: unknown };
  let next = raw;
  if (isRecord(cities) && Array.isArray(cities.works) && cities.works.some((work) => isRecord(work) && String(work.type) in FORMER_WORKS)) {
    const works = cities.works.map((work: Raw) => (String(work.type) in FORMER_WORKS ? { ...work, type: FORMER_WORKS[String(work.type)], scale: null } : work));
    next = { ...next, cities: { ...cities, works } } as unknown as Campaign;
  }
  if (isRecord(trade) && isRecord(trade.goods) && Object.keys(trade.goods).some((id) => id in FORMER_GOODS)) {
    const goods: Record<string, number> = {};
    for (const [id, amount] of Object.entries(trade.goods)) { const name = FORMER_GOODS[id] ?? id; goods[name] = (goods[name] ?? 0) + Number(amount); }
    next = { ...next, trade: { ...trade, goods } } as unknown as Campaign;
  }
  return next;
}

/** Donne à toute partie relue les sections de la version 11, vides, avant la moindre vérification. */
export const foresee = (raw: Campaign): Campaign => {
  const saved = renameSummat(raw);
  return { ...saved, cities: isRecord(saved.cities) ? unpackWorks(saved.cities) : NO_CITIES, roads: saved.roads ?? NO_ROADS, industry: saved.industry ?? NO_INDUSTRY, ...(saved.trade ? { trade: { ...saved.trade, fleet: saved.trade.fleet ?? NO_FLEET } } : {}) };
};

/** Remplace une section abîmée par une section neuve : le reste de la partie n'a pas à en souffrir. */
export function mend(campaign: Campaign): { campaign: Campaign; isMended: boolean } {
  // Avant les royaumes, aucune de ces sections n'a de sens : elles repartent de zéro.
  if (!campaign.realm) return { campaign: { ...campaign, cities: NO_CITIES, roads: NO_ROADS, industry: NO_INDUSTRY }, isMended: false };
  const patch: Partial<Campaign> = {};
  if (!isSoundCities(campaign.cities, campaign)) patch.cities = NO_CITIES;
  if (!isSoundRoads(campaign.roads, campaign)) patch.roads = NO_ROADS;
  if (!isSoundIndustry(campaign.industry, campaign)) patch.industry = NO_INDUSTRY;
  if (campaign.trade && !isSoundFleet(campaign.trade.fleet, campaign.trade.routes)) patch.trade = { ...campaign.trade, fleet: NO_FLEET };
  return Object.keys(patch).length === 0 ? { campaign, isMended: false } : { campaign: { ...campaign, ...patch }, isMended: true };
}

/** Chaque route ouverte devient une vraie route, servie par une caravane qui lui est dédiée. */
export function equipRoutes(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { id, path, transport, ready, originId } of campaign.trade.routes) {
    next = layRoad(next, next.realm.playerId, path, transport, Math.min(ready, next.day));
    if (convoyOf(next, id).length === 0) next = addCaravan(next, transport, originId ?? siteAtCapital(next), id, "dedicated");
  }
  return redress(next);
}

/** Une partie d'avant la version 11, une fois sa carte refaite : elle ne recommence rien, elle s'enrichit. */
export const civilize = (campaign: Campaign): Campaign => equipRoutes(settleWorld(campaign));
