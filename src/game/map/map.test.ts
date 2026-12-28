import { describe, expect, it, vi } from "vitest";
import { surveyedLands } from "@/core/exploration";
import { foreignKingdoms, landOf } from "@/core/realm";
import { FREE, ME, SEAT, borderWith, changeLand, fresh, give, neighbours, world } from "@/core/realm/fixtures";
import { BIOME, NO_PROVINCE, createWorldIndex, tileValue } from "@/core/world";
import { HEX_RADIUS, HEX_WIDTH, TILE_COUNT, neighborsOf, tileAt, tileId, xOf, yOf } from "@/core/world/hex";
import { DETAIL, CAMERA } from "../config/constants";
import { GroundPainter } from "./ground/GroundPainter";
import { groundSource } from "./ground/fields";
import { tilesIn } from "./hexArt";
import { knownLanes } from "./routePlan";
import { ECONOMIC_LENSES, LENS_COLORS, MAP_FILTERS, MAP_MODES, MAP_NAMES, createMapPlan, lensColor } from "./mapPlan";
import { createRealmTracer, createTerritories, roundLoop, traceLoops } from "./territories";

// Seul le navigateur connaît Path2D ; les contours eux-mêmes se vérifient sans lui.
vi.stubGlobal("Path2D", class { moveTo() {} lineTo() {} closePath() {} });

const index = createWorldIndex(world);
const plan = (campaign = fresh, ...how: [Parameters<typeof createMapPlan>[2], Parameters<typeof createMapPlan>[3]?]) => createMapPlan(campaign, index, ...how);
const COLOR = /^#[0-9a-f]{6}$/i;

/** Aire signée d'une boucle, trous comptés en négatif. */
const areaOf = (loop: readonly { x: number; y: number }[]) =>
  Math.abs(loop.reduce((sum, { x, y }, at) => sum + x * loop[(at + 1) % loop.length]!.y - loop[(at + 1) % loop.length]!.x * y, 0) / 2);
const HEX_AREA = HEX_WIDTH * HEX_RADIUS * 1.5;

describe("frontières", () => {
  it("entourent exactement les cases de chaque province", () => {
    world.provinces.forEach(({ area, name }, province) => {
      const loops = traceLoops((tile) => world.tiles.province[tile] === province).map(areaOf).sort((a, b) => b - a);
      const [outside = 0, ...holes] = loops;
      expect((outside - holes.reduce((sum, hole) => sum + hole, 0)) / HEX_AREA, name).toBeCloseTo(area, 6);
    });
  });

  it("restent fermées, avec un trou pour une enclave", () => {
    const center = tileAt(3000, 2300);
    const ring = new Set(neighborsOf(center));
    const loops = traceLoops((tile) => ring.has(tile));
    expect(loops.map(({ length }) => length).sort((a, b) => a - b)).toEqual([6, 18]);
    for (const loop of loops) {
      loop.forEach((point, at) => {
        const next = loop[(at + 1) % loop.length]!;
        expect(Math.hypot(next.x - point.x, next.y - point.y)).toBeCloseTo(HEX_RADIUS, 6);
      });
      expect(roundLoop(loop)).toHaveLength(loop.length * 5);
    }
  });

  it("suivent une conquête : la terre prise passe dans le contour du vainqueur", () => {
    const trace = createRealmTracer(world);
    const spread = (campaign: typeof fresh, id: string) => {
      const { realms } = trace(plan(campaign, "political"));
      return realms.get(id)!.reduce((sum, { points }) => sum + areaOf(points), 0) / HEX_AREA;
    };
    const mine = index.province(SEAT)!.area;
    expect(spread(fresh, ME)).toBeGreaterThan(mine * 0.95);
    const grown = spread(give(fresh, FREE, ME), ME);
    expect(grown).toBeGreaterThan((mine + index.province(FREE)!.area) * 0.95);
    expect(plan(give(fresh, FREE, ME), "political").flags[FREE]).toBe(plan(fresh, "political").flags[SEAT]);
  });

  it("ne reprennent que le royaume qui a changé", () => {
    const trace = createRealmTracer(world);
    const [other] = neighbours as [string];
    const first = trace(plan(fresh, "political")).realms;
    const second = trace(plan(give(fresh, FREE, ME), "political")).realms;
    expect(second.get(other)).toBe(first.get(other));
    expect(second.get(ME)).not.toBe(first.get(ME));
  });

  it("donnent un contour à chacune des provinces", () => {
    expect(createTerritories(world).provinces.size).toBe(world.provinces.length);
  });
});

describe("plans de la carte", () => {
  it("le plan politique ne nomme que royaumes et villes ; les provinces ont le leur", () => {
    expect([...MAP_NAMES.political]).toEqual(["kingdoms"]);
    expect(MAP_NAMES.provinces.has("provinces")).toBe(true);
    const { washes } = plan(fresh, "provinces");
    expect(Object.keys(washes)).toHaveLength(Object.keys(fresh.realm.lands).length);
    expect(washes[SEAT]!.color).toBe(plan(fresh, "political").flags[SEAT]);
  });

  it("montrent les propriétaires d'aujourd'hui, chacun avec sa couleur", () => {
    const { realms, flags } = plan(fresh, "political");
    const rivals = realms.filter(({ status }) => status === "foreign");
    expect(rivals).toHaveLength(foreignKingdoms(fresh.realm).filter(({ kind }) => kind !== "local").length);
    expect(new Set(rivals.map(({ color }) => color)).size).toBe(rivals.length);
    expect(rivals.map(({ color }) => color)).not.toContain(realms.find(({ id }) => id === ME)!.color);
    for (const { lands, color } of realms) for (const land of lands) expect(flags[land]).toBe(color);
  });

  it("distinguent une terre occupée, disputée ou révoltée", () => {
    const { campaign, mine, theirs } = borderWith(fresh, neighbours[0]!);
    const occupied = changeLand(campaign, theirs, { occupierId: ME });
    expect(plan(occupied, "political").hatches[theirs]).toEqual({ color: plan(fresh, "political").flags[SEAT], kind: "occupied" });
    expect(plan(changeLand(campaign, mine, { revoltSince: 1 }), "political").hatches[mine]).toMatchObject({ kind: "revolt" });
    expect(plan(fresh, "political").hatches).toEqual({});
    // L'occupation ne change pas le propriétaire : la frontière du royaume reste en place.
    expect(landOf(occupied.realm, theirs).ownerId).toBe(neighbours[0]);
  });

  it("ne montrent que les gisements connus, dans tous les plans", () => {
    const surveyed = surveyedLands(fresh);
    for (const mode of MAP_MODES) {
      const { deposits, unsurveyed } = plan(fresh, mode);
      expect(unsurveyed).toHaveLength(world.provinces.length - surveyed.size);
      expect(deposits.length).toBeGreaterThan(20);
      expect(deposits.length).toBeLessThan(world.deposits.length);
      for (const { kind, landId } of deposits) {
        if (kind === "crystals" && landOf(fresh.realm, landId).mainResource !== "crystals") expect(surveyed.has(landId)).toBe(true);
      }
    }
  });

  it("changent de lecture économique", () => {
    for (const lens of ECONOMIC_LENSES) {
      const { lens: active, washes } = plan(fresh, "economic", lens);
      expect(active).toBe(lens === "development" ? null : lens);
      expect(Object.keys(washes).length > 0).toBe(lens === "development");
      expect(new Set([0, 20, 40, 60, 90].map((value) => lensColor(lens, value))).size).toBe(5);
      for (const color of LENS_COLORS[lens]) expect(color).toMatch(COLOR);
    }
    expect(tileValue(world, "fertility", index.tilesOf(SEAT)[0]!)).toBeTypeOf("number");
  });

  it("colorent la guerre et la diplomatie selon le joueur", () => {
    const { washes } = plan(fresh, "diplomatic");
    expect(Object.keys(washes)).toHaveLength(Object.values(fresh.realm.lands).filter(({ ownerId }) => ownerId !== null).length);
    expect(plan(fresh, "military").washes[SEAT]).toBeDefined();
    expect(plan(fresh, "economic", "stability").washes[SEAT]).toBeDefined();
  });
});

describe("sélection et zoom", () => {
  it("mène d'une case à sa province", () => {
    for (let tile = 0; tile < TILE_COUNT; tile++) {
      const province = world.tiles.province[tile]!;
      const expected = province === NO_PROVINCE ? undefined : world.provinces[province]!.id;
      expect(index.provinceOf({ kind: "tile", id: tileId(tile) })?.id).toBe(expected);
      expect(index.tileAt(xOf(tile), yOf(tile))!.id).toBe(tileId(tile));
    }
    expect(index.provinceOf({ kind: "tile", id: "oups" })).toBeUndefined();
  });

  it("passe du royaume à la province, puis à la case", () => {
    const steps = [CAMERA.minZoom, DETAIL.province, DETAIL.deposit, DETAIL.regionMax, DETAIL.tile, CAMERA.focusZoom, CAMERA.maxZoom];
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  it("ne dessine que les cases visibles", () => {
    const view = { x: 2000, y: 1500, width: 900, height: 600 };
    const seen = tilesIn(view);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeLessThan(140);
    for (let x = view.x; x < 2900; x += 30) for (let y = view.y; y < 2100; y += 30) expect(seen).toContain(tileAt(x, y));
  });
});

describe("peinture du sol", () => {
  const painter = new GroundPainter(groundSource(world));
  const STEP = 4;

  it("peint toujours la même image, opaque et sans couture entre deux tuiles", () => {
    const area = { x: 2400, y: 2000, step: STEP, width: 96, height: 64 };
    const whole = painter.paint(area);
    expect(painter.paint(area)).toEqual(whole);
    const right = painter.paint({ ...area, x: area.x + 48 * STEP, width: 48 });
    for (let row = 0; row < 64; row++) {
      for (let column = 0; column < 48; column++) {
        for (let channel = 0; channel < 4; channel++) expect(right[(row * 48 + column) * 4 + channel]).toBe(whole[(row * 96 + column + 48) * 4 + channel]);
        expect(whole[(row * 96 + column) * 4 + 3]).toBe(255);
      }
    }
  });

  it("fond deux milieux voisins au lieu de les couper net", () => {
    // Un bord de sable et de verdure, sans eau ni montagne.
    const soft = new Set([BIOME.deepDesert, BIOME.dunes, BIOME.rocky, BIOME.steppe, BIOME.fertile]);
    const pairs: [number, number][] = [];
    for (let tile = 0; tile < TILE_COUNT && pairs.length < 12; tile++) {
      const east = tile + 1;
      const [a, b] = [world.tiles.biome[tile]!, world.tiles.biome[east]!];
      if (neighborsOf(tile).includes(east) && a !== b && soft.has(a) && soft.has(b)) pairs.push([tile, east]);
    }
    expect(pairs.length).toBeGreaterThan(5);
    const jumps = pairs.map(([tile]) => {
      const pixels = painter.paint({ x: xOf(tile), y: yOf(tile), step: 1, width: Math.round(HEX_WIDTH), height: 1 });
      let widest = 0;
      for (let at = 1; at < HEX_WIDTH - 1; at++) widest = Math.max(widest, Math.abs(pixels[at * 4]! - pixels[at * 4 - 4]!));
      return widest;
    });
    expect(jumps.reduce((sum, jump) => sum + jump, 0) / jumps.length).toBeLessThan(45);
  });

  it("reste rapide", () => {
    const start = performance.now();
    painter.paint({ x: 1000, y: 1000, step: 4, width: 512, height: 512 });
    // Une tuile d'écran prend environ un quart de seconde ; la marge couvre une machine chargée.
    expect(performance.now() - start).toBeLessThan(3_000);
    const mark = performance.now();
    for (let run = 0; run < 20; run++) plan(fresh, "economic", "resources");
    expect((performance.now() - mark) / 20).toBeLessThan(60);
  });
});

describe("lectures de la version 10", () => {
  it("chaque lecture et chacun de ses filtres donne un plan complet", () => {
    for (const mode of MAP_MODES) {
      for (const filter of MAP_FILTERS[mode]) {
        const drawn = createMapPlan(fresh, index, mode, filter);
        expect(drawn, `${mode}/${filter}`).toBeDefined();
        expect(JSON.stringify(drawn), `${mode}/${filter}`).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it("une lecture sans filtre choisi prend la première", () => {
    for (const mode of MAP_MODES) expect(plan(fresh, mode)).toEqual(createMapPlan(fresh, index, mode, MAP_FILTERS[mode][0]));
  });
});

describe("routes sur la carte", () => {
  it("aucune ligne ne se dessine au premier jour", () => {
    expect(knownLanes(fresh)).toEqual([]);
  });
});
