import type { MineralId } from "@/core/types";
import { CELLS, cellDistance, columnOf, pickSpaced, rowOf } from "./grid";
import { clamp01 } from "./math";
import { createNoise, fractal } from "./noise";
import type { RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

export interface DepositSite {
  mineral: MineralId;
  cell: number;
  richness: number;
}

interface Geology {
  /** Probabilité de trouver le minerai ici, d'après la géologie. */
  potential(cell: number): number;
  count: number;
  spacing: number;
}

/**
 * Chaque minerai suit sa propre géologie, modulée par de grandes veines :
 * l'or près des chaînes, l'obsidienne autour des volcans, les cristaux au-dessus
 * des eaux profondes, le sel sur les rives, le grès dans les plateaux.
 */
export function generateDeposits(
  seed: string,
  { veil }: RegionMap,
  relief: Relief,
  hydrology: Hydrology,
): DepositSite[] {
  const random = randomFor(seed, "resources");
  const { range, canyon, mesa, volcanic, volcanoes } = relief;
  const { aquifer, toLake } = hydrology;
  const nearVolcano = (cell: number) =>
    volcanoes.reduce((best, { cell: cone }) => Math.max(best, 1 - cellDistance(cell, cone) / 26), 0);

  const geology: Record<MineralId, Geology> = {
    gold: {
      potential: (cell) => (range[cell]! > 0.12 && range[cell]! < 0.75 ? 0.5 + range[cell]! * 0.5 : 0),
      count: 22,
      spacing: 13,
    },
    crystals: {
      potential: (cell) => {
        const shore = toLake[cell]! < 9 ? 0.45 : 0;
        const deepWater = aquifer[cell]! > 0.35 ? aquifer[cell]! * 0.6 : 0;
        return deepWater + shore + canyon[cell]! * 0.4 > 0.55 ? deepWater + shore + canyon[cell]! * 0.4 : 0;
      },
      count: 16,
      spacing: 17,
    },
    obsidian: {
      potential: (cell) => (volcanic[cell]! > 0.55 ? 0.25 + nearVolcano(cell) * 0.75 : 0),
      count: 16,
      spacing: 11,
    },
    salt: {
      potential: (cell) => (toLake[cell]! > 1 && toLake[cell]! < 6 ? 0.8 - range[cell]! : 0),
      count: 14,
      spacing: 15,
    },
    sandstone: {
      potential: (cell) => (mesa[cell]! > 0.35 ? 0.35 + mesa[cell]! * 0.6 : range[cell]! > 0.3 ? 0.4 : 0),
      count: 30,
      spacing: 14,
    },
  };

  const land: number[] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    if (!veil[cell] && hydrology.lake[cell] === -1) land.push(cell);
  }
  return (Object.keys(geology) as MineralId[]).flatMap((mineral) => {
    const { potential, count, spacing } = geology[mineral];
    const veins = createNoise(random);
    const value = (cell: number) => {
      const base = potential(cell);
      return base === 0 ? 0 : clamp01(base * (0.72 + fractal(veins, columnOf(cell) / 26, rowOf(cell) / 26, 3)));
    };
    return pickSpaced(land, value, spacing, count).map((cell) => ({
      mineral,
      cell,
      richness: Math.max(10, Math.round(value(cell) * 100)),
    }));
  });
}
