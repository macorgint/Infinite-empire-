import { compassOf, nearestGround, tilesWithin, type Compass } from "@/core/atlas";
import { landOf } from "@/core/realm/query";
import type { Campaign, ExpeditionGoal, Site } from "@/core/types";
import { hexDistance, xOf, yOf } from "@/core/world/hex";
import { isKnownTile } from "./fog";
import { mysteryAt } from "./mysteries";
import { canStudy, discoveryOf } from "./sites";

export interface Target {
  tile: number;
  distance: number;
  compass: Compass;
  /** Lieu connu visé, ou nul pour une terre inconnue. */
  site: Site | null;
  regionRank: number;
}

const point = (tile: number) => ({ x: xOf(tile), y: yOf(tile) });
export const directionTo = ({ atlas }: Campaign, tile: number): Compass => compassOf(point(atlas.capitalTile), point(tile));

const targetOf = (campaign: Campaign, tile: number, site: Site | null): Target => ({
  tile, distance: hexDistance(campaign.atlas.capitalTile, tile), compass: directionTo(campaign, tile), site, regionRank: campaign.atlas.regionOf[tile]!,
});

/** Bords de l'inconnu : dans chaque direction, une terre jamais vue pas trop loin de Memphis. */
function frontiers(campaign: Campaign): readonly Target[] {
  const { atlas, exploration } = campaign;
  const best = new Map<Compass, { tile: number; cost: number }>();
  atlas.provinces.forEach((id, tile) => {
    if (id === null || atlas.costs[tile] === 0 || isKnownTile(exploration, tile)) return;
    const distance = hexDistance(atlas.capitalTile, tile);
    const compass = directionTo(campaign, tile);
    // Un peu au-delà du bord connu : l'expédition révèle le chemin et ce qui l'entoure.
    const around = tilesWithin(tile, 2).filter((other) => atlas.provinces[other] !== null && !isKnownTile(exploration, other)).length;
    const cost = distance - around * 0.8;
    if (cost < (best.get(compass)?.cost ?? Infinity)) best.set(compass, { tile, cost });
  });
  return [...best.values()].map(({ tile }) => targetOf(campaign, tile, null)).toSorted((a, b) => a.distance - b.distance);
}

/** Destinations utiles pour un objectif, de la plus proche à la plus lointaine. */
export function listTargets(campaign: Campaign, goal: ExpeditionGoal): readonly Target[] {
  const { atlas, exploration, realm } = campaign;
  if (goal === "chart") return frontiers(campaign);
  const sites = Object.values(atlas.sites).filter((site) => {
    if (!isKnownTile(exploration, site.tile) || site.tile === atlas.capitalTile) return false;
    if (goal === "recover") return mysteryAt(exploration, site.id)?.stage === "investigated";
    if (goal === "scout") return site.kind === "settlement" && landOf(realm, site.provinceId).ownerId !== null && landOf(realm, site.provinceId).ownerId !== realm.playerId;
    if (goal !== "study") return false;
    if (mysteryAt(exploration, site.id)?.stage === "located") return true;
    // Les ruines d'une terre jamais parcourue restent un secret.
    return canStudy(site) && exploration.surveyed.includes(site.provinceId) && !discoveryOf(campaign, site.id)?.studied;
  });
  if (goal === "prospect") {
    const open = Object.values(realm.lands).filter(({ id }) => !exploration.surveyed.includes(id));
    const found = open.flatMap(({ id }) => {
      const tiles = atlas.provinces.flatMap((owner, tile) => (owner === id && atlas.costs[tile]! > 0 ? [tile] : []));
      const [tile] = tiles.toSorted((a, b) => hexDistance(atlas.capitalTile, a) - hexDistance(atlas.capitalTile, b)).slice(Math.floor(tiles.length / 3));
      return tile === undefined ? [] : [targetOf(campaign, tile, null)];
    });
    return found.toSorted((a, b) => a.distance - b.distance).slice(0, 10);
  }
  const rank = (site: Site) => (mysteryAt(exploration, site.id)?.stage === "located" ? 0 : 1);
  return sites.filter(({ tile }) => nearestGround(atlas, tile) !== null).toSorted((a, b) => rank(a) - rank(b) || hexDistance(atlas.capitalTile, a.tile) - hexDistance(atlas.capitalTile, b.tile)).slice(0, 14).map((site) => targetOf(campaign, site.tile, site));
}
