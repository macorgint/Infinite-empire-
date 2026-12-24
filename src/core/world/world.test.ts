import { describe, expect, it } from "vitest";
import { hopsFrom } from "@/core/territory";
import type { World } from "@/core/types";
import {
  CAPITAL_NAME,
  NO_PROVINCE,
  TERRAIN,
  createWorldIndex,
  decodeWorld,
  encodeWorld,
  fingerprintWorld,
  generateWorld,
  normalizeSeed,
} from ".";

const SEEDS = ["KARU", "ALPHA", "NEPHAR-7", "SUNGATE", "2B7Q-XK4M", "Z"];
const worlds = new Map(SEEDS.map((seed) => [seed, generateWorld(seed)]));

const cellAt = (world: World, { x, y }: { x: number; y: number }) =>
  Math.floor(y / world.cellSize) * world.columns + Math.floor(x / world.cellSize);

const around = (world: World, cell: number) => [cell - 1, cell + 1, cell - world.columns, cell + world.columns];

function groupsOf(world: World, includes: (cell: number) => boolean): number[] {
  const seen = new Set<number>();
  const sizes: number[] = [];
  for (let start = 0; start < world.columns * world.rows; start++) {
    if (seen.has(start) || !includes(start)) continue;
    const queue = [start];
    seen.add(start);
    for (const cell of queue) {
      for (const next of around(world, cell)) {
        const wraps = Math.abs((next % world.columns) - (cell % world.columns)) > 1;
        if (wraps || seen.has(next) || !includes(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    sizes.push(queue.length);
  }
  return sizes;
}

const count = <T>(items: Iterable<T>, matches: (item: T) => boolean) => [...items].filter(matches).length;

describe("graines", () => {
  it("donne deux fois le même monde pour la même graine", () => {
    for (const [seed, world] of worlds) expect(fingerprintWorld(generateWorld(seed))).toBe(fingerprintWorld(world));
  }, 30_000);

  it("ignore la casse et les espaces superflus", () => {
    expect(normalizeSeed("  karu ")).toBe("KARU");
    expect(fingerprintWorld(generateWorld(" karu "))).toBe(fingerprintWorld(worlds.get("KARU")!));
  });

  it("refuse une graine vide", () => {
    expect(() => generateWorld("  ")).toThrow();
  });

  /**
   * Si ce test échoue, le générateur ne produit plus les mêmes mondes :
   * augmenter `GENERATOR_VERSION`, puis mettre à jour l'empreinte.
   */
  it("garde l'empreinte de la version actuelle du générateur", () => {
    expect(fingerprintWorld(worlds.get("KARU")!)).toMatchInlineSnapshot(`"6329355D-54BE7E9C"`);
  });

  it("change nettement la géographie d'une graine à l'autre", () => {
    const list = [...worlds.values()];
    expect(new Set(list.map(fingerprintWorld)).size).toBe(list.length);
    list.forEach((a, index) => {
      for (const b of list.slice(index + 1)) {
        const land = [...a.layers.terrain.keys()].filter(
          (cell) => a.layers.province[cell] !== NO_PROVINCE && b.layers.province[cell] !== NO_PROVINCE,
        );
        const changed = land.filter(
          (cell) => a.regions[a.layers.region[cell]!]!.kind !== b.regions[b.layers.region[cell]!]!.kind,
        );
        expect(changed.length / land.length).toBeGreaterThan(0.55);
      }
    });
  });
});

describe("sauvegarde", () => {
  it("relit exactement le monde enregistré", () => {
    const world = worlds.get("ALPHA")!;
    const restored = decodeWorld(JSON.parse(JSON.stringify(encodeWorld(world))));
    expect(restored).toEqual(world);
    expect(fingerprintWorld(restored)).toBe(fingerprintWorld(world));
    // Une base de données peut rendre les clés dans un autre ordre.
    const shuffled = Object.fromEntries(Object.entries(restored).reverse()) as unknown as World;
    expect(fingerprintWorld(shuffled)).toBe(fingerprintWorld(world));
  });

  it("refuse un document abîmé", () => {
    const document = encodeWorld(worlds.get("ALPHA")!);
    expect(() => decodeWorld({ ...document, format: 99 })).toThrow();
    expect(() => decodeWorld({ ...document, layers: { ...document.layers, water: "AAAA" } })).toThrow();
  });
});

describe.each([...worlds])("monde %s", (_, world) => {
  const { layers, provinces, settlements, landmarks, regions } = world;
  const index = createWorldIndex(world);
  const land = [...layers.terrain.keys()].filter((cell) => layers.province[cell] !== NO_PROVINCE);
  const share = (type: number) => count(land, (cell) => layers.terrain[cell] === type) / land.length;

  it("contient les sept types de régions", () => {
    expect(new Set(regions.map(({ kind }) => kind)).size).toBe(7);
  });

  it("découpe toute la terre en provinces d'un seul tenant", () => {
    expect(provinces).toHaveLength(64);
    provinces.forEach((province, number) => {
      expect(groupsOf(world, (cell) => layers.province[cell] === number)).toEqual([province.area]);
      expect(province.area).toBeGreaterThan(200);
    });
    expect(count(layers.terrain, (type) => type !== TERRAIN.veil)).toBe(land.length);
  });

  it("déclare des voisinages réciproques", () => {
    for (const { id, neighbors } of provinces) {
      expect(neighbors.length).toBeGreaterThan(0);
      for (const { id: other, barrier } of neighbors) {
        expect(index.province(other)?.neighbors).toContainEqual({ id, barrier });
      }
    }
  });

  it("donne des noms et des identifiants uniques", () => {
    for (const list of [provinces, settlements, landmarks, regions]) {
      expect(new Set(list.map(({ id }) => id)).size).toBe(list.length);
    }
    // Memses est à la fois une ville et sa province.
    const names = [...provinces, ...settlements.filter(({ type }) => type !== "capital"), ...landmarks].map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("garde des notes entre 0 et 100", () => {
    for (const { fertility, water, strategicValue, developmentPotential, minerals } of provinces) {
      const notes = [fertility, water.availability, strategicValue, developmentPotential, ...minerals.map(({ richness }) => richness)];
      for (const note of notes) expect(note >= 0 && note <= 100).toBe(true);
    }
  });

  it("place les villes sur un terrain habitable, dans leur province", () => {
    const forbidden = [TERRAIN.veil, TERRAIN.lake, TERRAIN.mountains, TERRAIN.canyon];
    for (const { position, provinceId } of [...settlements, ...landmarks.filter(({ kind }) => kind === "site")]) {
      expect(forbidden).not.toContain(layers.terrain[cellAt(world, position)]);
      expect(index.provinceAt(position.x, position.y)?.id).toBe(provinceId);
    }
    expect(count(settlements, ({ type }) => type === "capital")).toBe(1);
  });

  it("donne à la capitale de l'eau et une terre impériale", () => {
    const home = index.province(index.capital.provinceId)!;
    expect(home.ownership.status).toBe("imperial");
    expect(home.water.availability).toBeGreaterThan(30);
    expect(home.neighbors.length).toBeGreaterThanOrEqual(3);
  });

  it("ne donne au joueur que la province de Memses", () => {
    const owned = provinces.filter(({ ownership }) => ownership.status === "imperial");
    expect(owned.map(({ name }) => name)).toEqual([CAPITAL_NAME]);
    expect(index.capital.name).toBe(CAPITAL_NAME);
    expect(index.settlementsOf(owned[0]!.id)).toHaveLength(1);
    expect(owned[0]!.population).toBeLessThanOrEqual(15_000);
  });

  it("place des empires étrangers petits, variés et à bonne distance", () => {
    const hops = hopsFrom(world, index.capital.provinceId);
    const rivals = world.powers.filter(({ kind }) => kind === "kingdom" || kind === "hostile");
    expect(rivals.length).toBeGreaterThanOrEqual(4);
    expect(rivals.length).toBeLessThanOrEqual(5);
    expect(new Set(rivals.map(({ culture }) => culture)).size).toBe(rivals.length);
    expect(new Set(rivals.map(({ name }) => name)).size).toBe(rivals.length);
    expect(rivals.map(({ rivalIndex }) => rivalIndex)).toEqual(rivals.map((_, rank) => rank));
    const seats = rivals.map(({ capitalId }) => index.province(index.settlement(capitalId)!.provinceId)!);
    expect(new Set(seats.map(({ regionId }) => regionId)).size).toBeGreaterThanOrEqual(3);
    for (const { id } of rivals) {
      const lands = provinces.filter(({ ownership }) => ownership.powerId === id);
      expect(lands.length).toBeLessThanOrEqual(3);
      expect(Math.min(...lands.map((land) => hops.get(land.id)!))).toBeGreaterThanOrEqual(3);
      // Ni collé à Memses, ni si loin qu'il ne compte pas.
      expect(Math.min(...lands.map((land) => hops.get(land.id)!))).toBeLessThanOrEqual(6);
    }
  });

  it("entoure Memses de terres libres et de quelques cités indépendantes", () => {
    const hops = hopsFrom(world, index.capital.provinceId);
    const owned = (status: string) => count(provinces, ({ ownership }) => ownership.status === status);
    expect(owned("neutral")).toBeGreaterThanOrEqual(40);
    expect(owned("independent")).toBeGreaterThanOrEqual(4);
    const near = provinces.filter(({ id }) => hops.get(id)! === 1 || hops.get(id)! === 2);
    expect(near.length).toBeGreaterThanOrEqual(9);
    expect(count(near, ({ ownership }) => ownership.status === "neutral") / near.length).toBeGreaterThan(0.6);
    expect(new Set(near.map(({ terrain }) => terrain)).size).toBeGreaterThanOrEqual(3);
  });

  it("donne à chaque puissance un territoire continu qui contient son siège", () => {
    for (const { id, capitalId } of world.powers) {
      const members = new Set(provinces.filter(({ ownership }) => ownership.powerId === id).map((province) => province.id));
      expect(members.has(index.settlement(capitalId)!.provinceId)).toBe(true);
      const reached = new Set([[...members][0]!]);
      for (const member of reached) {
        for (const neighbor of index.province(member)!.neighbors) if (members.has(neighbor.id)) reached.add(neighbor.id);
      }
      expect(reached.size).toBe(members.size);
    }
  });

  it("garde l'eau et les terres fertiles rares, mais présentes", () => {
    expect(share(TERRAIN.lake)).toBeGreaterThan(0.004);
    expect(share(TERRAIN.lake)).toBeLessThan(0.05);
    expect(share(TERRAIN.oasis)).toBeLessThan(0.006);
    expect(share(TERRAIN.fertile)).toBeGreaterThan(0.02);
    expect(share(TERRAIN.fertile)).toBeLessThan(0.2);
    const watered = land.filter((cell) => layers.terrain[cell] === TERRAIN.fertile);
    expect(Math.min(...watered.map((cell) => layers.water[cell]!))).toBeGreaterThan(80);
  });

  it("ne trace aucun fleuve à travers le monde", () => {
    for (const channel of world.channels) {
      const xs = channel.map(({ x }) => x);
      const ys = channel.map(({ y }) => y);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan((world.columns * world.cellSize) / 4);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan((world.rows * world.cellSize) / 3);
    }
  });

  it("rassemble les montagnes en chaînes", () => {
    const groups = groupsOf(world, (cell) => layers.terrain[cell] === TERRAIN.mountains);
    const total = groups.reduce((sum, size) => sum + size, 0);
    const inRanges = groups.filter((size) => size >= 40).reduce((sum, size) => sum + size, 0);
    expect(inRanges / total).toBeGreaterThan(0.75);
  });

  it("répartit les minerais selon la géologie", () => {
    const near = (position: { x: number; y: number }, types: readonly number[], radius: number) => {
      const center = cellAt(world, position);
      for (let row = -radius; row <= radius; row++) {
        for (let column = -radius; column <= radius; column++) {
          if (types.includes(layers.terrain[center + row * world.columns + column]!)) return true;
        }
      }
      return false;
    };
    const rules = {
      obsidian: { types: [TERRAIN.volcanic], radius: 2 },
      salt: { types: [TERRAIN.lake], radius: 6 },
      gold: { types: [TERRAIN.mountains], radius: 9 },
      sandstone: { types: [TERRAIN.plateau, TERRAIN.mountains, TERRAIN.canyon], radius: 5 },
    };
    for (const [mineral, { types, radius }] of Object.entries(rules)) {
      const deposits = world.deposits.filter((deposit) => deposit.mineral === mineral);
      expect(deposits.length).toBeGreaterThan(0);
      const matching = count(deposits, ({ position }) => near(position, types, radius));
      expect(matching / deposits.length, mineral).toBeGreaterThan(0.85);
    }
  });
});
