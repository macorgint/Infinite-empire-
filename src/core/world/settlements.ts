import type { SettlementType } from "@/core/types";
import { BIOME, UNBUILDABLE } from "./biomes";
import type { Climate } from "./climate";
import { distanceTo } from "./graph";
import { hexDistance } from "./hex";
import type { ProvinceMap } from "./provinces";
import type { Realm } from "./realms";
import { isMineral, type DepositSite } from "./resources";
import type { Random } from "./random";
import type { Hydrology } from "./water";

export interface SettlementPlan {
  province: number;
  tile: number;
  type: SettlementType;
}

export interface SitePlan {
  province: number;
  tile: number;
  /** Qualité de l'emplacement, de 0 à 1. */
  quality: number;
}

export interface PlacementSources {
  hydrology: Hydrology;
  climate: Climate;
  provinces: ProvinceMap;
  deposits: readonly DepositSite[];
}

const SECOND_CITY_DISTANCE = 3;
const LARGE_PROVINCE = 26;
const FREE_SITES = 22;

export function placeSettlements(sources: PlacementSources, realms: readonly Realm[], random: Random): { settlements: SettlementPlan[]; sites: SitePlan[] } {
  const { hydrology, climate, provinces, deposits } = sources;
  const { biome, fertility } = climate;
  const mines = new Set(deposits.filter(({ kind }) => isMineral(kind)).map(({ tile }) => tile));
  const wealth = new Set(deposits.map(({ tile }) => tile));
  const toMine = distanceTo((tile) => mines.has(tile));

  /** Jamais dans l'eau, sur une crête ou au fond d'une gorge ; de préférence près de l'eau et à côté d'un gisement. */
  const suitability = (tile: number) => {
    if (UNBUILDABLE.has(biome[tile]!)) return 0;
    return (
      0.15 +
      hydrology.water[tile]! * 0.9 +
      fertility[tile]! * 0.5 +
      (toMine[tile] === 1 ? 0.3 : 0) +
      Math.min(2, provinces.toBorder[tile]!) * 0.25 -
      (wealth.has(tile) ? 0.3 : 0) -
      (biome[tile] === BIOME.volcanic ? 0.12 : 0)
    );
  };
  const bestTile = (province: number, away?: number) => {
    let best: { tile: number; score: number } | undefined;
    for (const tile of provinces.shapes[province]!.tiles) {
      if (away !== undefined && hexDistance(tile, away) < SECOND_CITY_DISTANCE) continue;
      const score = suitability(tile);
      if (score > (best?.score ?? 0)) best = { tile, score };
    }
    return best;
  };

  const ownerOf = new Map(realms.flatMap((realm, index) => realm.provinces.map((p) => [p, index] as const)));
  const isFrontier = (province: number, realm: number) =>
    provinces.shapes[province]!.neighbors.some(({ index }) => {
      const other = ownerOf.get(index);
      if (other === undefined || other === realm) return false;
      return realms[other]!.kind === "hostile" || realms[realm]!.kind === "hostile";
    });
  const typeAt = (province: number, tile: number, realm: number): SettlementType => {
    if (hydrology.oases.some((oasis) => hexDistance(oasis, tile) <= 1)) return "oasis";
    if (isFrontier(province, realm)) return "fortress";
    if (toMine[tile]! <= 1) return "mine";
    if (hydrology.water[tile]! < 0.35) return "cistern";
    return "town";
  };

  const settlements: SettlementPlan[] = [];
  realms.forEach((realm, realmIndex) => {
    realm.provinces.forEach((province, rank) => {
      const main = bestTile(province);
      if (!main) return;
      // Une cité libre n'a pas de siège royal : sa ville suit seulement son terrain.
      const seatType = realm.kind === "empire" ? "capital" : realm.kind === "local" ? null : "city";
      const type = (rank === 0 ? seatType : null) ?? typeAt(province, main.tile, realmIndex);
      settlements.push({ province, tile: main.tile, type });
      const large = provinces.shapes[province]!.tiles.length > LARGE_PROVINCE;
      if (rank === 0 || !(large && random.chance(0.45))) return;
      const second = bestTile(province, main.tile);
      if (second) settlements.push({ province, tile: second.tile, type: typeAt(province, second.tile, realmIndex) });
    });
  });

  const sites = provinces.shapes
    .flatMap((_, province) => {
      if (ownerOf.has(province)) return [];
      const best = bestTile(province);
      return best ? [{ province, tile: best.tile, quality: Math.min(1, best.score / 1.9) }] : [];
    })
    .sort((a, b) => b.quality - a.quality || a.province - b.province)
    .slice(0, FREE_SITES);
  return { settlements, sites };
}
