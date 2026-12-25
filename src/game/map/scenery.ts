import type { BiomeId, Point, World } from "@/core/types";
import { BIOMES } from "@/core/world";
import { tileAt } from "@/core/world/hex";
import type { FormationKind } from "./formations";
import { createRandom, valueNoise } from "./noise";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneryItem extends Point {
  kind: FormationKind;
  size: number;
  /** Graine propre à l'objet : il a le même aspect dans deux tuiles voisines. */
  seed: number;
}

type Random = () => number;
/** Ce qui pousse ou se dresse dans un milieu : une chance, un objet, sa taille et sa variation. */
type Sowing = readonly [chance: number, kind: FormationKind, size: number, spread: number];

interface Layer {
  spacing: number;
  salt: number;
  largest: number;
  sow: Partial<Record<BiomeId, readonly Sowing[]>>;
  /** Regroupe les objets en bosquets au lieu de les répartir. */
  isClustered?: boolean;
}

const LAYERS: readonly Layer[] = [
  {
    spacing: 78, salt: 211, largest: 50,
    sow: {
      canyon: [[0.22, "spire", 18, 12]],
      highlands: [[0.09, "spire", 16, 12], [0.03, "arch", 18, 10]],
      rocky: [[0.05, "arch", 17, 11], [0.07, "spire", 13, 8]],
      dunes: [[0.014, "buriedRing", 26, 22]],
      deepDesert: [[0.016, "buriedRing", 24, 22]],
      basin: [[0.05, "buriedRing", 20, 14]],
      crystal: [[0.42, "crystals", 11, 9]],
    },
  },
  {
    spacing: 45, salt: 307, largest: 19,
    sow: {
      volcanic: [[0.2, "shard", 8, 10]],
      rocky: [[0.24, "boulder", 4, 8]],
      highlands: [[0.13, "boulder", 4, 6], [0.05, "dryTree", 10, 4]],
      canyon: [[0.18, "boulder", 4, 6]],
      crystal: [[0.3, "crystals", 5, 5], [0.12, "boulder", 4, 4]],
      deepDesert: [[0.02, "boulder", 3, 4]],
      steppe: [[0.16, "dryTree", 11, 5], [0.08, "boulder", 3, 4]],
      coast: [[0.07, "sailTree", 10, 5]],
      basin: [[0.05, "dryTree", 10, 4]],
      salt: [[0.1, "saltCone", 4, 4]],
    },
  },
  {
    spacing: 19, salt: 503, largest: 19, isClustered: true,
    sow: {
      fertile: [[0.5, "sailTree", 11, 7], [0.24, "shrub", 5, 3]],
      oasis: [[0.6, "sailTree", 12, 7], [0.25, "shrub", 5, 3]],
      steppe: [[0.13, "shrub", 4, 3]],
    },
  },
  // Semis fin, visible seulement de près.
  {
    spacing: 13, salt: 607, largest: 4.6,
    sow: {
      fertile: [[0.2, "tuft", 2.6, 2]],
      steppe: [[0.24, "tuft", 2.6, 2]],
      oasis: [[0.24, "tuft", 2.6, 2]],
      coast: [[0.05, "tuft", 2.2, 1.6]],
      rocky: [[0.14, "boulder", 1.4, 1.8]],
      highlands: [[0.08, "boulder", 1.4, 1.6], [0.05, "tuft", 2.2, 1.4]],
      canyon: [[0.12, "boulder", 1.4, 1.8]],
      volcanic: [[0.06, "shard", 2, 2]],
      crystal: [[0.1, "crystals", 1.8, 1.6]],
      mountains: [[0.07, "boulder", 1.5, 1.6]],
    },
  },
];

/** En dessous de cette taille à l'écran, un objet n'est plus qu'une tache. */
const MIN_PIXELS = 4.5;
/** Marge autour d'une zone : un objet peut déborder d'une tuile sur l'autre. */
const MARGIN = 60;
/** Champs cultivés autour d'une ville. */
const FARMED = 190;
/** Côté des cases qui gardent dégagés les villes, les routes et les gisements. */
const CLEARING = 16;

/** Décide où poser rochers, arbres et vestiges, d'après le milieu de chaque case. */
export class SceneryPlanner {
  private readonly blocked = new Set<number>();
  private readonly settled: readonly Point[];

  constructor(private readonly world: World) {
    this.settled = world.settlements.map(({ position }) => position);
    for (const point of this.settled) this.block(point, 58, 46);
    for (const { position, kind } of world.landmarks) {
      if (kind !== "range" && kind !== "canyon" && kind !== "duneSea" && kind !== "lake" && kind !== "mesa" && kind !== "basin") this.block(position, 34, 30);
    }
    // Le cœur d'une case à gisement reste libre pour son symbole.
    for (const { position } of world.deposits) this.block(position, 22, 22);
    for (const path of [...world.roads, ...world.conduits, ...world.channels]) {
      path.forEach((point, index) => {
        const next = path[index + 1] ?? point;
        const steps = Math.max(1, Math.ceil(Math.hypot(next.x - point.x, next.y - point.y) / CLEARING));
        for (let step = 0; step < steps; step++) this.block({ x: point.x + ((next.x - point.x) * step) / steps, y: point.y + ((next.y - point.y) * step) / steps }, 0, 0);
      });
    }
  }

  /**
   * Objets d'une zone dessinée à `step` unités par pixel. Ceux qui seraient trop petits pour
   * être lisibles sont omis : la carte s'enrichit à mesure que l'on s'approche.
   */
  collectIn(area: Rect, step: number): SceneryItem[] {
    const smallest = step * MIN_PIXELS;
    const items = LAYERS.flatMap((layer) => (layer.largest < smallest ? [] : this.sowLayer(area, layer)));
    if (smallest <= 20) items.push(...this.fields(area));
    return items.filter(({ size }) => size >= smallest).sort((a, b) => a.y - b.y || a.x - b.x);
  }

  private sowLayer(area: Rect, { spacing, salt, sow, isClustered }: Layer): SceneryItem[] {
    return this.scatter(area, spacing, salt, (biome, random, { x, y }) => {
      const sowings = sow[biome];
      if (!sowings) return null;
      const density = isClustered ? Math.max(0, valueNoise(x / 62, y / 62, 509) * 2.5 - 1) : 1;
      let draw = random();
      for (const [chance, kind, size, spread] of sowings) {
        if (draw < chance * density) return [kind, size + random() * spread];
        draw -= chance * density;
      }
      return null;
    });
  }

  /** Cultures en anneaux, autour des villes des terres fertiles. */
  private fields(area: Rect): SceneryItem[] {
    return this.scatter(area, 36, 401, (biome, random, point) => {
      if ((biome !== "fertile" && biome !== "oasis" && biome !== "steppe") || random() > 0.4) return null;
      const isFarmed = this.settled.some(({ x, y }) => (x - point.x) ** 2 + (y - point.y) ** 2 < FARMED ** 2);
      return isFarmed ? ["ringField", 12 + random() * 8] : null;
    });
  }

  private readonly cellOf = (x: number, y: number) => Math.floor(y / CLEARING) * 4096 + Math.floor(x / CLEARING);

  private block({ x, y }: Point, reachX: number, reachY: number): void {
    for (let dy = -reachY; dy <= reachY; dy += CLEARING) for (let dx = -reachX; dx <= reachX; dx += CLEARING) this.blocked.add(this.cellOf(x + dx, y + dy));
  }

  /** Grille irrégulière ancrée au monde, et non à la tuile. */
  private scatter(area: Rect, step: number, salt: number, choose: (biome: BiomeId, random: Random, point: Point) => [FormationKind, number] | null): SceneryItem[] {
    const items: SceneryItem[] = [];
    const lastRow = Math.floor((area.y + area.height + MARGIN) / step);
    const lastColumn = Math.floor((area.x + area.width + MARGIN) / step);
    for (let row = Math.floor((area.y - MARGIN) / step); row <= lastRow; row++) {
      for (let column = Math.floor((area.x - MARGIN) / step); column <= lastColumn; column++) {
        const seed = Math.imul(row + 4000, 73856093) ^ Math.imul(column + 4000, 19349663) ^ Math.imul(salt, 83492791);
        const random = createRandom(seed);
        const x = (column + 0.5 + (random() - 0.5) * 0.9) * step;
        const y = (row + 0.5 + (random() - 0.5) * 0.9) * step;
        const tile = tileAt(x, y);
        if (tile === -1 || this.blocked.has(this.cellOf(x, y))) continue;
        const biome = BIOMES[this.world.tiles.biome[tile]!]!;
        // Un objet reste à distance d'une eau voisine : les rives sont irrégulières.
        const isShore = [[18, 0], [-18, 0], [0, 18], [0, -18]].some(([dx, dy]) => {
          const other = tileAt(x + dx!, y + dy!);
          const near = other === -1 ? "veil" : BIOMES[this.world.tiles.biome[other]!];
          return near === "sea" || near === "lake" || near === "veil";
        });
        const choice = isShore ? null : choose(biome, random, { x, y });
        if (choice) items.push({ x, y, kind: choice[0], size: choice[1], seed });
      }
    }
    return items;
  }
}
