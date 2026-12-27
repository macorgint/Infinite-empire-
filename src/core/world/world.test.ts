import { describe, expect, it } from "vitest";
import { hopsFrom } from "@/core/territory";
import type { World } from "@/core/types";
import {
  BIOME,
  CAPITAL_NAME,
  LANDFORMS,
  NO_PROVINCE,
  UNBUILDABLE,
  isWater,
  createWorldIndex,
  decodeWorld,
  encodeWorld,
  fingerprintWorld,
  generateWorld,
  normalizeSeed,
} from ".";
import { components } from "./graph";
import { TILE_COUNT, WORLD_HEIGHT, WORLD_WIDTH, hexDistance, neighborsOf, tileAt, tileIndex, xOf, yOf } from "./hex";

const SEEDS = ["KARU", "ALPHA", "NEPHAR-7", "SUNGATE", "2B7Q-XK4M", "Z"];
const worlds = new Map(SEEDS.map((seed) => [seed, generateWorld(seed)]));

const tileUnder = ({ x, y }: { x: number; y: number }) => tileAt(x, y);
const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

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
    expect(fingerprintWorld(worlds.get("KARU")!)).toMatchInlineSnapshot(`"FC7514A8-3910F8AB"`);
  });

  it("change nettement la géographie d'une graine à l'autre", () => {
    const list = [...worlds.values()];
    expect(new Set(list.map(fingerprintWorld)).size).toBe(list.length);
    list.forEach((a, index) => {
      for (const b of list.slice(index + 1)) {
        const land = [...a.tiles.biome.keys()].filter(
          (tile) => a.tiles.province[tile] !== NO_PROVINCE && b.tiles.province[tile] !== NO_PROVINCE,
        );
        const changed = land.filter(
          (tile) => a.regions[a.tiles.region[tile]!]!.kind !== b.regions[b.tiles.region[tile]!]!.kind,
        );
        expect(changed.length / land.length).toBeGreaterThan(0.5);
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
    expect(() => decodeWorld({ ...document, tiles: { ...document.tiles, water: "AAAA" } })).toThrow();
    expect(() => decodeWorld({ ...document, provinces: document.provinces.slice(0, 10) })).toThrow();
    expect(() => decodeWorld({ ...document, regions: [] })).toThrow();
  });

  it("tient largement dans la place d'un navigateur", () => {
    for (const world of worlds.values()) expect(JSON.stringify(encodeWorld(world)).length).toBeLessThan(250_000);
  });
});

describe.each([...worlds])("monde %s", (_, world) => {
  const { tiles, provinces, settlements, landmarks, regions } = world;
  const index = createWorldIndex(world);
  const land = [...tiles.biome.keys()].filter((tile) => tiles.province[tile] !== NO_PROVINCE);
  const share = (...biomes: readonly number[]) => count(land, (tile) => biomes.includes(tiles.biome[tile]!)) / land.length;
  const groupsOf = (biome: number) => components((tile) => tiles.biome[tile] === biome);

  it("contient les sept types de régions", () => {
    expect(new Set(regions.map(({ kind }) => kind)).size).toBe(7);
  });

  it("découpe toute la terre en provinces d'un seul tenant", () => {
    expect(provinces).toHaveLength(64);
    provinces.forEach((province, number) => {
      expect(components((tile) => tiles.province[tile] === number).map(({ length }) => length)).toEqual([province.area]);
      expect(province.area).toBeGreaterThan(8);
      expect(index.tilesOf(province.id)).toHaveLength(province.area);
      for (const tile of index.tilesOf(province.id)) expect(index.provinceAt(xOf(tile), yOf(tile))?.id).toBe(province.id);
    });
    // Une case appartient à une seule province, et aucune n'est en mer ou dans le voile.
    expect(provinces.reduce((sum, { area }) => sum + area, 0)).toBe(land.length);
    expect(share(BIOME.sea, BIOME.veil)).toBe(0);
  });

  it("déclare des voisinages réciproques", () => {
    for (const { id, neighbors } of provinces) {
      expect(neighbors.length).toBeGreaterThan(0);
      for (const { id: other, barrier } of neighbors) {
        expect(index.province(other)?.neighbors).toContainEqual({ id, barrier });
      }
      // Deux provinces ne sont voisines que si deux de leurs cases se touchent.
      const touched = new Set(index.tilesOf(id).flatMap(neighborsOf).map((tile) => tiles.province[tile]!).filter((province) => province !== NO_PROVINCE && provinces[province]!.id !== id));
      for (const { id: other } of neighbors) expect([...touched].map((province) => provinces[province]!.id)).toContain(other);
    }
  });

  it("donne des valeurs lisibles à chaque case", () => {
    expect([world.width, world.height]).toEqual([WORLD_WIDTH, WORLD_HEIGHT]);
    for (const layer of Object.values(tiles)) expect(layer).toHaveLength(TILE_COUNT);
    for (const name of ["elevation", "water", "fertility", "rainfall"] as const) expect(Math.max(...tiles[name])).toBeLessThanOrEqual(100);
    expect(Math.max(...tiles.landform)).toBeLessThan(LANDFORMS.length);
    for (const tile of land) {
      expect(tiles.temperature[tile]).toBeGreaterThan(0);
      expect(tiles.temperature[tile]).toBeLessThan(65);
    }
  });

  it("étage le relief : la mer est basse, les montagnes hautes, les pentes continues", () => {
    const heights = (biome: number) => [...groupsOf(biome).flat()].map((tile) => tiles.elevation[tile]!);
    const all = average(land.map((tile) => tiles.elevation[tile]!));
    expect(average(heights(BIOME.mountains))).toBeGreaterThan(all + 15);
    if (heights(BIOME.sea).length > 0) expect(average(heights(BIOME.sea))).toBeLessThan(all - 5);
    if (heights(BIOME.canyon).length > 0) expect(average(heights(BIOME.canyon))).toBeLessThan(average(heights(BIOME.mountains)));
    const steps = land.flatMap((tile) => neighborsOf(tile).map((other) => Math.abs(tiles.elevation[tile]! - tiles.elevation[other]!)));
    expect(average(steps)).toBeLessThan(12);
  });

  it("forme de vrais paysages, sans mosaïque de cases isolées", () => {
    // Un lac, une oasis, un volcan ou une veine de cristal peuvent tenir sur une seule case.
    const small = new Set([BIOME.lake, BIOME.oasis, BIOME.volcanic, BIOME.crystal, BIOME.salt]);
    const alone = land.filter((tile) => !small.has(tiles.biome[tile]!) && neighborsOf(tile).every((other) => tiles.biome[other] !== tiles.biome[tile]));
    expect(alone.length / land.length).toBeLessThan(0.02);
    const alike = average(land.map((tile) => average(neighborsOf(tile).map((other) => Number(tiles.biome[other] === tiles.biome[tile])))));
    expect(alike).toBeGreaterThan(0.5);
    expect(new Set(land.map((tile) => tiles.biome[tile])).size).toBeGreaterThanOrEqual(9);
  });

  it("donne des noms et des identifiants uniques", () => {
    for (const list of [provinces, settlements, landmarks, regions]) {
      expect(new Set(list.map(({ id }) => id)).size).toBe(list.length);
    }
    // Memphis est à la fois une ville et sa province.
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
    for (const { position, provinceId } of [...settlements, ...landmarks.filter(({ kind }) => kind === "site")]) {
      expect(UNBUILDABLE.has(tiles.biome[tileUnder(position)]!)).toBe(false);
      expect(index.provinceAt(position.x, position.y)?.id).toBe(provinceId);
    }
    expect(count(settlements, ({ type }) => type === "capital")).toBe(1);
  });

  it("donne à la capitale de l'eau et une terre impériale", () => {
    const home = index.province(index.capital.provinceId)!;
    expect(home.ownership.status).toBe("imperial");
    expect(home.water.availability).toBeGreaterThan(30);
    expect(home.neighbors.length).toBeGreaterThanOrEqual(3);
    // Sans cristaux, Memphis ne pourrait jamais atteindre son sommet.
    expect(home.minerals.map(({ id }) => id)).toContain("crystals");
  });

  it("ne donne au joueur que la province de Memphis", () => {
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
      // Ni collé à Memphis, ni si loin qu'il ne compte pas.
      expect(Math.min(...lands.map((land) => hops.get(land.id)!))).toBeLessThanOrEqual(6);
    }
  });

  it("entoure Memphis de terres libres et de quelques cités indépendantes", () => {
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
    expect(share(BIOME.lake)).toBeGreaterThan(0.004);
    expect(share(BIOME.lake)).toBeLessThan(0.08);
    expect(share(BIOME.oasis)).toBeLessThan(0.02);
    expect(share(BIOME.fertile)).toBeGreaterThan(0.02);
    expect(share(BIOME.fertile)).toBeLessThan(0.25);
    const water = (tile: number) => tiles.water[tile]!;
    const green = land.filter((tile) => tiles.biome[tile] === BIOME.fertile);
    expect(average(green.map(water))).toBeGreaterThan(average(land.map(water)) * 1.5);
  });

  it("ne trace aucun fleuve à travers le monde", () => {
    for (const channel of world.channels) {
      const xs = channel.map(({ x }) => x);
      const ys = channel.map(({ y }) => y);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(world.width / 4);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(world.height / 3);
    }
  });

  it("rassemble les montagnes en chaînes", () => {
    const groups = groupsOf(BIOME.mountains).map(({ length }) => length);
    const total = groups.reduce((sum, size) => sum + size, 0);
    expect(total).toBeGreaterThan(20);
    expect(groups.filter((size) => size >= 4).reduce((sum, size) => sum + size, 0) / total).toBeGreaterThan(0.75);
  });

  it("pose un gisement par case, dans la province de la case", () => {
    expect(new Set(world.deposits.map(({ tile }) => tile)).size).toBe(world.deposits.length);
    for (const deposit of world.deposits) {
      const tile = tileIndex(deposit.tile);
      expect(tileUnder(deposit.position)).toBe(tile);
      expect(provinces[tiles.province[tile]!]!.id).toBe(deposit.provinceId);
      expect(index.depositAt(deposit.tile)).toBe(deposit);
      expect(isWater(tiles.biome[tile]!)).toBe(false);
      expect(deposit.richness >= 1 && deposit.richness <= 100).toBe(true);
    }
  });

  it("répartit les richesses selon la géographie", () => {
    const near = (tile: number, biomes: readonly number[], radius: number) =>
      land.some((other) => biomes.includes(tiles.biome[other]!) && hexDistance(tile, other) <= radius);
    const rules = {
      obsidian: { biomes: [BIOME.volcanic], radius: 0 },
      salt: { biomes: [BIOME.salt, BIOME.lake], radius: 1 },
      gold: { biomes: [BIOME.mountains], radius: 1 },
      sandstone: { biomes: [BIOME.highlands, BIOME.mountains, BIOME.canyon], radius: 2 },
      grain: { biomes: [BIOME.fertile, BIOME.steppe], radius: 0 },
    };
    for (const [kind, { biomes, radius }] of Object.entries(rules)) {
      const deposits = world.deposits.filter((deposit) => deposit.kind === kind);
      expect(deposits.length, kind).toBeGreaterThan(0);
      expect(count(deposits, ({ tile }) => near(tileIndex(tile), biomes, radius)) / deposits.length, kind).toBeGreaterThan(0.95);
    }
    const home = new Set(world.deposits.map(({ provinceId }) => provinceId));
    // Beaucoup de provinces ont quelque chose, aucune n'a tout.
    expect(home.size).toBeGreaterThan(30);
    for (const { id } of provinces) expect(new Set(index.depositsOf(id).map(({ kind }) => kind)).size).toBeLessThan(7);
  });
});
