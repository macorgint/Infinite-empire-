import { describe, expect, it } from "vitest";
import {
  COLUMNS, DIRECTIONS, HEX_WIDTH, ROWS, TILE_COUNT, WORLD_HEIGHT, WORLD_WIDTH, axialOf, centerOf, cornersOf, hexDistance, indexOf, neighborOf, neighborsOf, tileAt, tileId, tileIndex, xOf, yOf,
} from "./hex";

const all = Array.from({ length: TILE_COUNT }, (_, index) => index);

describe("grille hexagonale", () => {
  it("donne à chaque case des coordonnées et un identifiant uniques, réversibles", () => {
    expect(new Set(all.map(tileId)).size).toBe(COLUMNS * ROWS);
    for (const index of all) {
      const { q, r } = axialOf(index);
      expect(indexOf(q, r)).toBe(index);
      expect(tileIndex(tileId(index))).toBe(index);
    }
  });

  it("refuse un identifiant abîmé ou hors de la grille", () => {
    for (const id of ["", "12", "a,b", "1,2,3", "999,0", "0,-1", "-40,3", "0,48"]) expect(tileIndex(id), id).toBe(-1);
  });

  it("relie chaque case à ses six voisines, dans les deux sens", () => {
    for (const index of all) {
      DIRECTIONS.forEach((_, direction) => {
        const other = neighborOf(index, direction);
        if (other === -1) return;
        expect(neighborOf(other, (direction + 3) % 6)).toBe(index);
        expect(hexDistance(index, other)).toBe(1);
        expect(Math.hypot(xOf(other) - xOf(index), yOf(other) - yOf(index))).toBeCloseTo(HEX_WIDTH, 6);
      });
    }
    expect(neighborsOf(indexOf(0, 0))).toHaveLength(2);
    expect(neighborsOf(indexOf(10, 20))).toHaveLength(6);
  });

  it("mesure les distances en pas", () => {
    expect(hexDistance(indexOf(3, 4), indexOf(3, 4))).toBe(0);
    expect(hexDistance(indexOf(0, 10), indexOf(5, 10))).toBe(5);
    expect(hexDistance(indexOf(5, 10), indexOf(2, 15))).toBe(5);
    expect(hexDistance(indexOf(2, 2), indexOf(5, 6))).toBe(7);
  });

  it("retrouve la case sous le pointeur, jusqu'aux coins", () => {
    for (const index of all) {
      const { x, y } = centerOf(index);
      expect(tileAt(x, y)).toBe(index);
      for (const corner of cornersOf(index)) expect(tileAt(x + (corner.x - x) * 0.97, y + (corner.y - y) * 0.97)).toBe(index);
    }
    expect(tileAt(-500, 100)).toBe(-1);
    expect(tileAt(100, 9_999)).toBe(-1);
  });

  it("couvre tout le monde sans trou", () => {
    for (let y = 60; y < WORLD_HEIGHT - 60; y += 37) for (let x = 60; x < WORLD_WIDTH - 60; x += 41) expect(tileAt(x, y)).not.toBe(-1);
  });
});
