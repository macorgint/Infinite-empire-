import type { Deposit, DepositId, Landmark, Power, Province, Region, Selection, Settlement, Tile, TileId, World } from "@/core/types";
import { TILE_COUNT, tileAt, tileIndex } from "./hex";
import { NO_PROVINCE } from "./terrainTypes";
import { readTile } from "./tiles";

/** Recherches dans un monde, par identifiant ou par position. */
export interface WorldIndex {
  capital: Settlement;
  region(id: string): Region | undefined;
  province(id: string): Province | undefined;
  settlement(id: string): Settlement | undefined;
  landmark(id: string): Landmark | undefined;
  power(id: string | null): Power | undefined;
  settlementsOf(provinceId: string): readonly Settlement[];
  landmarksOf(provinceId: string): readonly Landmark[];
  /** Case par identifiant, ou `undefined` hors de la grille. */
  tile(id: TileId): Tile | undefined;
  /** Case sous une position du monde, ou `null` hors de la grille. */
  tileAt(x: number, y: number): Tile | null;
  /** Rangs des cases d'une province. */
  tilesOf(provinceId: string): readonly number[];
  deposit(id: DepositId): Deposit | undefined;
  depositAt(tile: TileId): Deposit | undefined;
  depositsOf(provinceId: string): readonly Deposit[];
  /** Ville ou lieu remarquable posé sur une case. */
  settlementAt(tile: TileId): Settlement | undefined;
  landmarkAt(tile: TileId): Landmark | undefined;
  /** Province sous une position du monde, ou `null` en mer et dans le voile. */
  provinceAt(x: number, y: number): Province | null;
  /** Province d'une sélection ; aucune pour une case de mer ou du voile. */
  provinceOf(selection: Selection): Province | undefined;
}

export function createWorldIndex(world: World): WorldIndex {
  const byId = <T extends { id: string }>(items: readonly T[]) => new Map(items.map((item) => [item.id, item]));
  const byProvince = <T extends { provinceId: string }>(items: readonly T[]) => {
    const groups = new Map<string, T[]>();
    for (const item of items) {
      const group = groups.get(item.provinceId);
      if (group) group.push(item);
      else groups.set(item.provinceId, [item]);
    }
    return groups;
  };
  const regions = byId(world.regions);
  const provinces = byId(world.provinces);
  const settlements = byId(world.settlements);
  const landmarks = byId(world.landmarks);
  const powers = byId(world.powers);
  const settlementGroups = byProvince(world.settlements);
  const landmarkGroups = byProvince(world.landmarks);
  const deposits = byId(world.deposits);
  const depositGroups = byProvince(world.deposits);
  const byTile = <T extends { position: { x: number; y: number } }>(items: readonly T[]) => new Map(items.map((item) => [tileAt(item.position.x, item.position.y), item]));
  const depositTiles = byTile(world.deposits);
  const settlementTiles = byTile(world.settlements);
  const landmarkTiles = byTile(world.landmarks);
  const provinceTiles = new Map(world.provinces.map(({ id }) => [id, [] as number[]]));
  for (let index = 0; index < TILE_COUNT; index++) {
    const province = world.provinces[world.tiles.province[index]!];
    if (province) provinceTiles.get(province.id)!.push(index);
  }
  const provinceOfTile = (index: number) => {
    const province = index === -1 ? NO_PROVINCE : world.tiles.province[index]!;
    return province === NO_PROVINCE ? null : (world.provinces[province] ?? null);
  };
  const capital = world.settlements.find(({ type }) => type === "capital");
  if (!capital) throw new Error("Ce monde n'a pas de capitale");

  return {
    capital,
    region: (id) => regions.get(id),
    province: (id) => provinces.get(id),
    settlement: (id) => settlements.get(id),
    landmark: (id) => landmarks.get(id),
    power: (id) => (id === null ? undefined : powers.get(id)),
    settlementsOf: (provinceId) => settlementGroups.get(provinceId) ?? [],
    landmarksOf: (provinceId) => landmarkGroups.get(provinceId) ?? [],
    tile(id) {
      const index = tileIndex(id);
      return index === -1 ? undefined : readTile(world, index);
    },
    tileAt(x, y) {
      const index = tileAt(x, y);
      return index === -1 ? null : readTile(world, index);
    },
    tilesOf: (provinceId) => provinceTiles.get(provinceId) ?? [],
    deposit: (id) => deposits.get(id),
    depositAt: (tile) => depositTiles.get(tileIndex(tile)),
    depositsOf: (provinceId) => depositGroups.get(provinceId) ?? [],
    settlementAt: (tile) => settlementTiles.get(tileIndex(tile)),
    landmarkAt: (tile) => landmarkTiles.get(tileIndex(tile)),
    provinceAt: (x, y) => provinceOfTile(tileAt(x, y)),
    provinceOf({ kind, id }) {
      if (kind === "province") return provinces.get(id);
      if (kind === "army" || kind === "route" || kind === "lane" || kind === "work" || kind === "road" || kind === "caravan") return undefined;
      if (kind === "tile") return provinceOfTile(tileIndex(id)) ?? undefined;
      const place = kind === "settlement" ? settlements.get(id) : landmarks.get(id);
      return place && provinces.get(place.provinceId);
    },
  };
}
