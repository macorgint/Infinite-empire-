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

  /** Formations visibles de loin seulement : montagnes, plateaux et terres noires. */
  overview(): SceneryItem[] {
    const area = { x: 0, y: 0, width: this.world.columns * this.world.cellSize, height: this.world.rows * this.world.cellSize };
    return this.collect(area, 62, 901, (terrain, random) => {
      if (terrain === TERRAIN.mountains) return ["peak", 34 + random() * 22];
      if (terrain === TERRAIN.plateau && random() < 0.4) return ["mesa", 24 + random() * 16];
      if (terrain === TERRAIN.volcanic && random() < 0.24) return ["darkPeak", 20 + random() * 16];
      if (terrain === TERRAIN.canyon && random() < 0.25) return ["spire", 24 + random() * 10];
      return null;
    });
  }

  detail(area: Rect): SceneryItem[] {
    const items = [
      ...this.collect(area, 38, 101, (terrain, random) => {
        if (terrain === TERRAIN.mountains) return ["peak", 21 + random() * 20];
        if (terrain === TERRAIN.volcanic && random() < 0.12) return ["darkPeak", 18 + random() * 16];
        return null;
      }),
      ...this.collect(area, 74, 211, (terrain, random) => {
        if (terrain === TERRAIN.plateau && random() < 0.52) return ["mesa", 19 + random() * 20];
        if (terrain === TERRAIN.canyon && random() < 0.4) return ["spire", 22 + random() * 14];
        if (terrain === TERRAIN.rockyDesert && random() < 0.07) return [random() < 0.3 ? "arch" : "mesa", 18 + random() * 12];
        if ((terrain === TERRAIN.dunes || terrain === TERRAIN.goldenSand) && random() < 0.018) return ["buriedRing", 26 + random() * 24];
        return null;
      }),
      ...this.collect(area, 46, 307, (terrain, random) => {
        if (terrain === TERRAIN.volcanic && random() < 0.34) return ["shard", 9 + random() * 10];
        if (terrain === TERRAIN.rockyDesert && random() < 0.3) return ["boulder", 5 + random() * 9];
        if (terrain === TERRAIN.plateau && random() < 0.2) return ["spire", 10 + random() * 9];
        if (terrain === TERRAIN.aquifer && random() < 0.35) return ["shrub", 4 + random() * 3];
        return null;
      }),
      ...this.collect(area, 34, 401, (terrain, random, point) => {
        if (terrain !== TERRAIN.fertile || random() > 0.3) return null;
        const farmed = this.settled.some(({ x, y }) => (x - point.x) ** 2 + (y - point.y) ** 2 < 230 ** 2);
        return farmed ? ["ringField", 12 + random() * 9] : null;
      }),
      ...this.collect(area, 21, 503, (terrain, random, point) => {
        if (terrain !== TERRAIN.fertile && terrain !== TERRAIN.oasis) return null;
        const grove = terrain === TERRAIN.oasis ? 0.7 : valueNoise(point.x / 66, point.y / 66, 509) * 1.5 - 0.5;
        if (random() > grove) return null;
        return random() < 0.55 ? ["sailTree", 11 + random() * 7] : ["shrub", 5 + random() * 3];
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
    choose: (terrain: number, random: () => number, point: Point) => [FormationKind, number] | null,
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
