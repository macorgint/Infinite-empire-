import type { SettlementType } from "@/core/types";
import { cellDistance, distanceTo } from "./grid";
import type { ProvinceMap } from "./provinces";
import type { Realm } from "./realms";
import type { DepositSite } from "./resources";
import type { randomFor } from "./seed";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

export interface SettlementPlan {
  province: number;
  cell: number;
  type: SettlementType;
}

export interface SitePlan {
  province: number;
  cell: number;
  /** Qualité de l'emplacement, de 0 à 1. */
  quality: number;
}

export interface PlacementSources {
  relief: Relief;
  hydrology: Hydrology;
  fertility: Float32Array;
  provinces: ProvinceMap;
  deposits: readonly DepositSite[];
}

const SECOND_CITY_DISTANCE = 12;
const FREE_SITES = 22;

export function placeSettlements(
  sources: PlacementSources,
  realms: readonly Realm[],
  random: ReturnType<typeof randomFor>,
): { settlements: SettlementPlan[]; sites: SitePlan[] } {
  const { relief, hydrology, fertility, provinces, deposits } = sources;
  const depositCells = new Set(deposits.map(({ cell }) => cell));
  const toDeposit = distanceTo((cell) => depositCells.has(cell));

  /** Jamais dans l'eau, sur une crête ou au fond d'un canyon ; de préférence près de l'eau. */
  const suitability = (cell: number) => {
    const buildable =
      hydrology.lake[cell] === -1 &&
      hydrology.toLake[cell]! >= 2 &&
      relief.range[cell]! < 0.38 &&
      relief.canyon[cell]! < 0.3 &&
      provinces.toBorder[cell]! >= 4;
    if (!buildable) return 0;
    return (
      0.15 +
      hydrology.water[cell]! * 0.9 +
      fertility[cell]! * 0.5 +
      Math.max(0, 1 - toDeposit[cell]! / 5) * 0.3 +
      Math.min(1, provinces.toBorder[cell]! / 12) * 0.35 -
      relief.volcanic[cell]! * 0.15
    );
  };
  const bestCell = (province: number, away?: number) => {
    let best: { cell: number; score: number } | undefined;
    for (const cell of provinces.shapes[province]!.cells) {
      if (away !== undefined && cellDistance(cell, away) < SECOND_CITY_DISTANCE) continue;
      const score = suitability(cell);
      if (score > (best?.score ?? 0)) best = { cell, score };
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
  const typeAt = (province: number, cell: number, realm: number): SettlementType => {
    if (hydrology.oases.some((oasis) => cellDistance(oasis.cell, cell) < 5)) return "oasis";
    if (isFrontier(province, realm)) return "fortress";
    if (toDeposit[cell]! < 5) return "mine";
    if (hydrology.water[cell]! < 0.35) return "cistern";
    return "town";
  };

  const settlements: SettlementPlan[] = [];
  realms.forEach((realm, realmIndex) => {
    realm.provinces.forEach((province, rank) => {
      const main = bestCell(province);
      if (!main) return;
      // Une cité libre n'a pas de siège royal : sa ville suit seulement son terrain.
      const seatType = realm.kind === "empire" ? "capital" : realm.kind === "local" ? null : "city";
      const type = (rank === 0 ? seatType : null) ?? typeAt(province, main.cell, realmIndex);
      settlements.push({ province, cell: main.cell, type });
      const large = provinces.shapes[province]!.cells.length > 1000;
      if (rank === 0 || !(large && random.chance(0.45))) return;
      const second = bestCell(province, main.cell);
      if (second) settlements.push({ province, cell: second.cell, type: typeAt(province, second.cell, realmIndex) });
    });
  });

  const sites = provinces.shapes
    .flatMap((_, province) => {
      if (ownerOf.has(province)) return [];
      const best = bestCell(province);
      return best ? [{ province, cell: best.cell, quality: Math.min(1, best.score / 1.9) }] : [];
    })
    .sort((a, b) => b.quality - a.quality || a.province - b.province)
    .slice(0, FREE_SITES);
  return { settlements, sites };
}
