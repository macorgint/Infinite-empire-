import type { Point, World } from "@/core/types";
import { TERRAIN } from "@/core/world";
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

type Choose = (terrain: number, random: () => number, point: Point) => [FormationKind, number] | null;

/** En dessous de cette taille à l'écran, un objet n'est plus qu'une tache. */
const MIN_PIXELS = 4.5;
/** Marge autour d'une zone : un objet peut déborder d'une tuile sur l'autre. */
const MARGIN = 90;

/** Décide où poser rochers, arbres et vestiges, d'après le terrain. */
export class SceneryPlanner {
  /** Lieux à garder dégagés, rangés par case pour rester rapide. */
  private readonly blocked = new Set<number>();
  private readonly settled: readonly Point[];

  constructor(private readonly world: World) {
    this.settled = world.settlements.map(({ position }) => position);
    for (const point of this.settled) this.block(point, 4, 3);
    for (const { position, kind } of world.landmarks) {
      if (kind !== "range" && kind !== "canyon" && kind !== "duneSea" && kind !== "lake") this.block(position, 2, 2);
    }
    for (const path of [...world.roads, ...world.conduits]) for (const point of path) this.block(point, 0, 0);
  }

  /**
   * Objets d'une zone dessinée à `step` unités par pixel. Ceux qui seraient trop petits pour
   * être lisibles sont omis : la carte s'enrichit à mesure que l'on s'approche.
   */
  collectIn(area: Rect, step: number): SceneryItem[] {
    const smallest = step * MIN_PIXELS;
    const sown = (spacing: number, salt: number, largest: number, choose: Choose) =>
      largest < smallest ? [] : this.collect(area, spacing, salt, choose).filter(({ size }) => size >= smallest);
    const items = [
      ...sown(74, 211, 50, (terrain, random) => {
        if (terrain === TERRAIN.canyon && random() < 0.34) return ["spire", 18 + random() * 13];
        if (terrain === TERRAIN.rockyDesert && random() < 0.03) return ["arch", 18 + random() * 12];
        if ((terrain === TERRAIN.dunes || terrain === TERRAIN.goldenSand) && random() < 0.018) return ["buriedRing", 26 + random() * 24];
        return null;
      }),
      ...sown(46, 307, 19, (terrain, random) => {
        if (terrain === TERRAIN.volcanic && random() < 0.3) return ["shard", 8 + random() * 10];
        if (terrain === TERRAIN.rockyDesert && random() < 0.26) return ["boulder", 4 + random() * 8];
        if (terrain === TERRAIN.plateau && random() < 0.18) return ["spire", 10 + random() * 9];
        if (terrain === TERRAIN.mountains && random() < 0.3) return ["boulder", 4 + random() * 6];
        if (terrain === TERRAIN.aquifer && random() < 0.35) return ["shrub", 4 + random() * 3];
        return null;
      }),
      ...sown(34, 401, 21, (terrain, random, point) => {
        if (terrain !== TERRAIN.fertile || random() > 0.17) return null;
        const farmed = this.settled.some(({ x, y }) => (x - point.x) ** 2 + (y - point.y) ** 2 < 230 ** 2);
        return farmed ? ["ringField", 12 + random() * 9] : null;
      }),
      ...sown(21, 503, 18, (terrain, random, point) => {
        if (terrain !== TERRAIN.fertile && terrain !== TERRAIN.oasis) return null;
        const grove = terrain === TERRAIN.oasis ? 0.7 : valueNoise(point.x / 66, point.y / 66, 509) * 1.5 - 0.5;
        if (random() > grove) return null;
        return random() < 0.55 ? ["sailTree", 11 + random() * 7] : ["shrub", 5 + random() * 3];
      }),
      // Semis fin, visible seulement de près.
      ...sown(13, 607, 3.4, (terrain, random) => {
        const chance = random();
        const size = 1.5 + random() * 1.9;
        if (terrain === TERRAIN.rockyDesert || terrain === TERRAIN.canyon || terrain === TERRAIN.plateau) return chance < 0.15 ? ["boulder", size] : null;
        if (terrain === TERRAIN.fertile || terrain === TERRAIN.aquifer || terrain === TERRAIN.oasis) return chance < 0.2 ? ["shrub", size] : null;
        if (terrain === TERRAIN.volcanic) return chance < 0.08 ? ["shard", size * 1.4] : null;
        return null;
      }),
    ];
    return items.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  private block({ x, y }: Point, columns: number, rows: number): void {
    const { cellSize } = this.world;
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    for (let row = -rows; row <= rows; row++) {
      for (let column = -columns; column <= columns; column++) {
        this.blocked.add((cy + row) * this.world.columns + cx + column);
      }
    }
  }

  /** Grille irrégulière ancrée au monde, et non à la tuile. */
  private collect(
    area: Rect,
    step: number,
    salt: number,
    choose: Choose,
  ): SceneryItem[] {
    const { columns, rows, cellSize, layers } = this.world;
    const items: SceneryItem[] = [];
    const lastRow = Math.floor((area.y + area.height + MARGIN) / step);
    const lastColumn = Math.floor((area.x + area.width + MARGIN) / step);
    for (let row = Math.floor((area.y - MARGIN) / step); row <= lastRow; row++) {
      for (let column = Math.floor((area.x - MARGIN) / step); column <= lastColumn; column++) {
        const seed = Math.imul(row + 4000, 73856093) ^ Math.imul(column + 4000, 19349663) ^ Math.imul(salt, 83492791);
        const random = createRandom(seed);
        const x = (column + 0.5 + (random() - 0.5) * 0.9) * step;
        const y = (row + 0.5 + (random() - 0.5) * 0.9) * step;
        const cx = Math.floor(x / cellSize);
        const cy = Math.floor(y / cellSize);
        if (cx < 0 || cy < 0 || cx >= columns || cy >= rows) continue;
        const cell = cy * columns + cx;
        if (this.blocked.has(cell)) continue;
        const choice = choose(layers.terrain[cell]!, random, { x, y });
        if (choice) items.push({ x, y, kind: choice[0], size: choice[1], seed });
      }
    }
    return items;
  }
}
