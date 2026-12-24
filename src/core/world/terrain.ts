import { CELLS, blur, cellDistance, columnOf, pickSpaced, rowOf } from "./grid";
import { clamp01, smoothstep } from "./math";
import { createNoise, fractal, ridged } from "./noise";
import type { RegionMap } from "./regions";
import { randomFor } from "./seed";

export interface Relief {
  /** De 0 à 1. */
  elevation: Float32Array;
  range: Float32Array;
  canyon: Float32Array;
  /** Hauteur gagnée par les plateaux en gradins. */
  mesa: Float32Array;
  volcanic: Float32Array;
  dunes: Float32Array;
  volcanoes: readonly { cell: number; radius: number }[];
}

/** Altitude, chaînes, plateaux, canyons et volcans, à partir du caractère des régions. */
export function generateRelief(seed: string, regions: RegionMap): Relief {
  const { profile, uplift, veil } = regions;
  const random = randomFor(seed, "terrain");
  const [hills, crests, steps, cracks, warp, dark, sand] = Array.from({ length: 7 }, () =>
    createNoise(random),
  ) as [Noise, Noise, Noise, Noise, Noise, Noise, Noise];

  const elevation = new Float32Array(CELLS);
  const range = new Float32Array(CELLS);
  const canyon = new Float32Array(CELLS);
  const mesa = new Float32Array(CELLS);
  const volcanic = new Float32Array(CELLS);
  const dunes = new Float32Array(CELLS);
  const volcanoes = placeVolcanoes(regions, random);
  const smoothUplift = blur(uplift, 1);

  for (let cell = 0; cell < CELLS; cell++) {
    const x = columnOf(cell);
    const y = rowOf(cell);
    const crest = ridged(crests, x / 15, y / 15, 3);
    range[cell] = clamp01(smoothUplift[cell]! * (0.55 + 0.55 * crest));

    const step = fractal(steps, x / 24, y / 24, 3);
    mesa[cell] =
      profile.mesa[cell]! *
      (0.6 * smoothstep(-0.02, 0.05, step) + 0.4 * smoothstep(0.2, 0.26, step)) *
      (1 - range[cell]!);

    // Un canyon suit une ligne de niveau du bruit : il serpente sans jamais se croiser.
    const shift = fractal(warp, x / 18, y / 18, 2) * 0.35;
    const line = Math.abs(cracks(x / 34 + shift, y / 34 - shift));
    const cut = smoothstep(0.25, 0.6, profile.canyon[cell]!) * (1 - smoothstep(0.035, 0.085, line));
    canyon[cell] = cut * (1 - smoothstep(0.3, 0.55, range[cell]!));

    let cone = 0;
    let lava = 0;
    for (const volcano of volcanoes) {
      const distance = cellDistance(cell, volcano.cell) / volcano.radius;
      if (distance >= 2) continue;
      // Le cratère creuse le sommet du cône.
      cone = Math.max(cone, distance < 0.25 ? 0.7 : 1 - distance);
      lava = Math.max(lava, 1 - distance / 2);
    }
    volcanic[cell] = clamp01(
      Math.max(profile.volcanic[cell]! + fractal(dark, x / 20, y / 20, 3) * 0.55, lava * 1.2),
    );
    dunes[cell] = clamp01(profile.dunes[cell]! * (0.62 + fractal(sand, x / 34, y / 34, 2) * 1.1));

    const height =
      profile.base[cell]! +
      profile.roughness[cell]! * fractal(hills, x / 30, y / 30, 4) * 1.6 +
      range[cell]! * (0.2 + 0.28 * crest) +
      mesa[cell]! * 0.2 -
      canyon[cell]! * 0.26 +
      Math.max(0, cone) * 0.32;
    elevation[cell] = veil[cell] ? 0.3 : clamp01(height);
  }
  return { elevation, range, canyon, mesa, volcanic, dunes, volcanoes };
}

type Noise = ReturnType<typeof createNoise>;

function placeVolcanoes(
  { kinds, region, veil, uplift }: RegionMap,
  random: ReturnType<typeof randomFor>,
): Relief["volcanoes"] {
  return kinds.flatMap((kind, index) => {
    if (kind !== "obsidian") return [];
    const candidates: number[] = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (region[cell] === index && !veil[cell] && uplift[cell]! < 0.2) candidates.push(cell);
    }
    const scores = new Map(candidates.map((cell) => [cell, random.next()]));
    return pickSpaced(candidates, (cell) => scores.get(cell)!, 22, random.int(2, 3)).map((cell) => ({
      cell,
      radius: random.range(5.5, 8.5),
    }));
  });
}
