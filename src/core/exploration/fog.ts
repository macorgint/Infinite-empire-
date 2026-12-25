import { tilesWithin } from "@/core/atlas";
import { armiesOf, holderOf, landOf } from "@/core/realm/query";
import type { Atlas, Campaign, CharacterId, ChartedBy, Exploration, ProvinceId, TileRecord, Visibility } from "@/core/types";
import { TILE_COUNT } from "@/core/world/hex";

const provinceTiles = new WeakMap<Atlas, ReadonlyMap<ProvinceId, readonly number[]>>();

/** Cases de chaque province. */
export function tilesOfProvinces(atlas: Atlas): ReadonlyMap<ProvinceId, readonly number[]> {
  const known = provinceTiles.get(atlas);
  if (known) return known;
  const groups = new Map<ProvinceId, number[]>();
  atlas.provinces.forEach((id, tile) => {
    if (id === null) return;
    const group = groups.get(id);
    if (group) group.push(tile);
    else groups.set(id, [tile]);
  });
  provinceTiles.set(atlas, groups);
  return groups;
}

/** Une province et le bord de l'eau ou des montagnes qui la ferment. */
export function shoreOf(atlas: Atlas, id: ProvinceId): readonly number[] {
  const inside = tilesOfProvinces(atlas).get(id) ?? [];
  const all = new Set(inside);
  for (const tile of inside) for (const other of tilesWithin(tile, 1)) if (atlas.provinces[other] === null) all.add(other);
  return [...all];
}

const ownLands = ({ realm }: Campaign) => Object.values(realm.lands).filter((land) => land.ownerId === realm.playerId || holderOf(land) === realm.playerId);

/** Provinces que les hommes du joueur parcourent en ce moment : les siennes, leurs voisines, celles de ses armées. */
export function landsInSight(campaign: Campaign): ReadonlySet<ProvinceId> {
  const { realm } = campaign;
  const seen = new Set<ProvinceId>();
  for (const { id, links } of ownLands(campaign)) {
    seen.add(id);
    for (const link of links) seen.add(link.id);
  }
  for (const { landId, troops } of armiesOf(realm, realm.playerId)) {
    seen.add(landId);
    // Des éclaireurs regardent aussi par-delà la frontière.
    if ((troops.scouts ?? 0) > 0) for (const link of landOf(realm, landId).links) seen.add(link.id);
  }
  return seen;
}

/** Case où se trouve une expédition aujourd'hui. */
export function positionOf({ path, step, stage, workUntil, returnDay }: Campaign["exploration"]["expeditions"][number], day: number): number {
  if (stage === "back") return path[0]!;
  if (stage !== "returning") return path[step]!;
  const share = Math.min(1, Math.max(0, (day - workUntil) / Math.max(1, returnDay - workUntil)));
  return path[Math.round(step * (1 - share))]!;
}

/** Ce qu'une expédition voit autour d'elle. */
export const sightOf = ({ role }: Pick<Campaign["exploration"]["expeditions"][number], "role">, bonus = 0): number => (role === "cartographer" || role === "reconnaissance" ? 3 : 2) + bonus;

/** Cases sous les yeux des hommes du joueur en ce moment. */
export function tilesInSight(campaign: Campaign, lands = landsInSight(campaign)): ReadonlySet<number> {
  const { atlas, exploration, day, capital } = campaign;
  const seen = new Set<number>();
  for (const id of lands) for (const tile of shoreOf(atlas, id)) seen.add(tile);
  for (const expedition of exploration.expeditions) {
    if (expedition.stage !== "back") for (const tile of tilesWithin(positionOf(expedition, day), sightOf(expedition, capital.boons.sight))) seen.add(tile);
  }
  return seen;
}

export const isKnownTile = ({ tiles }: Exploration, tile: number): boolean => (tiles[tile] ?? 0) > 0;
export const recordOf = ({ tiles, records }: Exploration, tile: number): TileRecord | null => records[(tiles[tile] ?? 0) - 1] ?? null;

export function tileVisibility(campaign: Campaign, tile: number, inSight = tilesInSight(campaign)): Visibility {
  if (inSight.has(tile)) return "visible";
  return isKnownTile(campaign.exploration, tile) ? "discovered" : "unknown";
}

/** Une province est connue dès qu'un quart de ses terres l'est. */
const KNOWN_SHARE = 0.25;
export function shareKnown({ atlas, exploration }: Campaign, id: ProvinceId): number {
  const tiles = tilesOfProvinces(atlas).get(id) ?? [];
  return tiles.length === 0 ? 0 : tiles.filter((tile) => isKnownTile(exploration, tile)).length / tiles.length;
}

export function visibilityOf(campaign: Campaign, inSight: ReadonlySet<ProvinceId>, id: ProvinceId): Visibility {
  if (inSight.has(id)) return "visible";
  return shareKnown(campaign, id) >= KNOWN_SHARE ? "discovered" : "unknown";
}

/** Une ville se connaît quand on a vu sa case. */
export const isKnownPlace = ({ atlas, exploration }: Campaign, siteId: string): boolean => isKnownTile(exploration, atlas.sites[siteId]?.tile ?? -1);

/** Inscrit sur la carte des cases jamais vues. Une terre connue ne s'oublie plus et garde sa première date. */
export function chart(exploration: Exploration, tiles: Iterable<number>, day: number, by: CharacterId | null, how: ChartedBy): { exploration: Exploration; charted: number } {
  const fresh = [...new Set(tiles)].filter((tile) => tile >= 0 && !isKnownTile(exploration, tile));
  if (fresh.length === 0) return { exploration, charted: 0 };
  const last = exploration.records.findIndex((record) => record.day === day && record.by === by && record.how === how);
  const records = last === -1 ? [...exploration.records, { day, by, how }] : exploration.records;
  const rank = last === -1 ? records.length : last + 1;
  const next = [...exploration.tiles];
  for (const tile of fresh) next[tile] = rank;
  return { exploration: { ...exploration, tiles: next, records }, charted: fresh.length };
}

export const BLANK_MAP: readonly number[] = Array.from({ length: TILE_COUNT }, () => 0);

/** Part des terres connues, de 0 à 1. La mer et le voile ne comptent pas. */
export function knownShare({ atlas, exploration }: Campaign): number {
  let [land, known] = [0, 0];
  atlas.provinces.forEach((id, tile) => {
    if (id === null) return;
    land++;
    if (isKnownTile(exploration, tile)) known++;
  });
  return land === 0 ? 1 : known / land;
}

/** Un royaume est rencontré quand la carte montre au moins une ville de sa province capitale. */
export const hasMet = (campaign: Campaign, kingdomId: string): boolean => {
  const seat = campaign.realm.kingdoms[kingdomId]?.capitalId;
  return Object.values(campaign.atlas.sites).some(({ id, kind, provinceId }) => kind === "settlement" && provinceId === seat && isKnownPlace(campaign, id));
};
