import { landsInSight } from "@/core/exploration";
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { enlarge } from "@/core/campaign/migrations/v10";
import type { Campaign } from "@/core/types";
import { loadWorld, saveWorld } from "@/services/worldStorage";
import { NO_PROVINCE, UNBUILDABLE, WORLD_FORMAT, createWorldIndex, decodeWorld, encodeWorld, fingerprintWorld, generateWorld, type LegacyWorldDocument } from ".";
import { renameCapital } from "./capital";
import { components } from "./graph";
import { centerOf, tileAt, tileIndex } from "./hex";

/** Vraie partie de la phase 7, jouée plusieurs années dans le monde KARU, telle que le navigateur l'avait gardée. */
const played = JSON.parse(brotliDecompressSync(readFileSync(new URL("./fixtures/phase7-karu.json.br", import.meta.url))).toString()) as { world: string; campaign: string };
// La capitale a changé de nom depuis : tout le reste doit se retrouver mot pour mot.
const old = JSON.parse(renameCapital(played.world)) as LegacyWorldDocument;
const world = decodeWorld(old);
const index = createWorldIndex(world);
const before = JSON.parse(renameCapital(played.campaign)) as Campaign;

describe("monde d'avant les cases", () => {
  it("garde ses provinces, ses royaumes, ses villes et ses régions", () => {
    expect(world.seed).toBe("KARU");
    expect(world.generatorVersion).toBe(old.generatorVersion);
    expect(world.powers).toEqual(old.powers);
    const bare = <T extends object>(items: readonly T[], ...moved: string[]) => items.map((item) => Object.fromEntries(Object.entries(item).filter(([key]) => !moved.includes(key))));
    // Seules la surface, comptée en cases, et la place des noms changent.
    expect(bare(world.provinces, "area", "label")).toEqual(bare(old.provinces, "area", "label"));
    expect(bare(world.settlements, "position")).toEqual(bare(old.settlements, "position"));
    expect(bare(world.landmarks, "position")).toEqual(bare(old.landmarks, "position"));
    expect(world.regions.map(({ id, kind, name }) => ({ id, kind, name }))).toEqual(old.regions.map(({ id, kind, name }) => ({ id, kind, name })));
  });

  it("garde chaque province d'un seul tenant et chaque ville dans la sienne", () => {
    world.provinces.forEach(({ area, name }, province) => {
      expect(components((tile) => world.tiles.province[tile] === province).map(({ length }) => length), name).toEqual([area]);
    });
    for (const { position, provinceId } of world.settlements) {
      expect(index.provinceAt(position.x, position.y)?.id).toBe(provinceId);
      expect(UNBUILDABLE.has(world.tiles.biome[tileAt(position.x, position.y)]!)).toBe(false);
    }
  });

  it("laisse la géographie en place", () => {
    const layer = Buffer.from(old.layers.province, "base64");
    let same = 0;
    let land = 0;
    world.tiles.province.forEach((province, tile) => {
      if (province === NO_PROVINCE) return;
      const { x, y } = centerOf(tile);
      land++;
      if (layer[Math.floor(y / old.cellSize) * old.columns + Math.floor(x / old.cellSize)] === province) same++;
    });
    expect(same / land).toBeGreaterThan(0.95);
    for (const settlement of old.settlements) {
      const { x, y } = index.settlement(settlement.id)!.position;
      expect(Math.hypot(x - settlement.position.x, y - settlement.position.y)).toBeLessThan(70);
    }
  });

  it("garde tous ses gisements, un par case", () => {
    for (const { id } of world.provinces) {
      const kinds = old.deposits.filter(({ provinceId }) => provinceId === id).map(({ mineral, richness }) => `${mineral} ${richness}`).sort();
      const now = index.depositsOf(id).map(({ kind, richness }) => `${kind} ${richness}`);
      expect(now).toEqual(expect.arrayContaining(kinds));
    }
    expect(new Set(world.deposits.map(({ tile }) => tile)).size).toBe(world.deposits.length);
    for (const { tile } of world.deposits) expect(tileIndex(tile)).not.toBe(-1);
  });

  it("se convertit toujours de la même façon, puis se relit à l'identique", () => {
    expect(fingerprintWorld(decodeWorld(old))).toBe(fingerprintWorld(world));
    expect(decodeWorld(JSON.parse(JSON.stringify(encodeWorld(world))))).toEqual(world);
  });

  it("donne à la capitale son nom d'aujourd'hui", () => {
    // Une partie de la version 13 s'appelait Memphis : elle retrouve Memses à la lecture.
    const renamed = played.world.replaceAll("Memses", "Memphis");
    const told = JSON.stringify(encodeWorld(decodeWorld(JSON.parse(renamed))));
    expect(told).toContain("Memses");
    expect(told).not.toContain("Memphis");
  });

  it("refuse un ancien document abîmé", () => {
    expect(() => decodeWorld({ ...old, layers: { ...old.layers, terrain: "AAAA" } })).toThrow();
    expect(() => decodeWorld({ ...old, columns: 12 })).toThrow();
  });
});

describe("partie en cours", () => {
  const { campaign, isUpgraded } = decodeCampaign(played.campaign, world);

  it("garde tout : royaume, armées, diplomatie, dynastie, économie et ville", () => {
    expect(isUpgraded).toBe(false);
    const { exploration, ...rest } = campaign;
    // Les grandes maisons ajoutent des personnes : seul le compteur d'identifiants avance.
    expect(rest.dynasty.nextId).toBeGreaterThan(before.dynasty.nextId);
    expect({ ...rest, format: before.format, dynasty: { ...rest.dynasty, nextId: before.dynasty.nextId } }).toMatchObject(enlarge(before));
    expect(campaign.realm).toEqual(enlarge(before).realm);
    for (const part of ["week", "cooldowns", "claims"] as const) if (part in before.realm) expect(campaign.realm[part as "week"]).toEqual(before.realm[part as "week"]);
    expect(Object.values(campaign.realm.armies).map(({ id, troops, landId }) => ({ id, troops, landId }))).toEqual(Object.values(before.realm.armies).map(({ id, troops, landId }) => ({ id, troops, landId })));
    expect(campaign.realm.lands).toEqual(before.realm.lands);
    // L'empire garde ses terres, leurs voisines et ses alliés sur la carte ; le lointain redevient à découvrir.
    for (const land of Object.values(campaign.realm.lands)) if (land.ownerId === campaign.realm.playerId) expect(exploration.surveyed).toContain(land.id);
    expect(exploration.surveyed.length).toBeGreaterThan(landsInSight(campaign).size);
    expect(exploration.mysteries).toHaveLength(6);
  });

  it("continue après une sauvegarde", () => {
    let now = campaign;
    for (let week = 0; week < 20; week++) now = advanceWeek(ignoring(now)).campaign;
    expect(now.day).toBe(before.day + 200);
    expect(decodeCampaign(encodeCampaign(now), world).campaign).toEqual(now);
  });
});

describe("dans le navigateur", () => {
  const store = new Map<string, string>();
  let room = Infinity;
  beforeEach(() => {
    store.clear();
    room = Infinity;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, text: string) => {
        if (text.length > room) throw new Error("plein");
        store.set(key, text);
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const KEY = "infinite-empire.world";

  it("met l'ancienne sauvegarde de côté avant toute conversion", () => {
    store.set(KEY, played.world);
    const saved = loadWorld();
    expect(saved).toMatchObject({ kind: "world", isConverted: true, mayReplace: true });
    expect(store.get("infinite-empire.world.before-hexes")).toBe(played.world);
    // La lecture seule ne remplace rien.
    expect(store.get(KEY)).toBe(played.world);
    if (saved?.kind !== "world") throw new Error("Monde perdu");
    expect(saveWorld(saved.world)).toBe(true);
    expect(loadWorld()).toMatchObject({ kind: "world", isConverted: false });
    expect(JSON.parse(store.get(KEY)!)).toMatchObject({ format: WORLD_FORMAT, seed: "KARU" });
  });

  it("n'écrase jamais l'original si la copie ne tient pas", () => {
    store.set(KEY, played.world);
    room = 1_000;
    expect(loadWorld()).toMatchObject({ kind: "world", isConverted: true, mayReplace: false });
    expect(store.get(KEY)).toBe(played.world);
  });

  it("ne remplace pas en silence un ancien monde abîmé", () => {
    store.set(KEY, played.world.replace(/"terrain":"[^"]{40}/, '"terrain":"'));
    const damaged = store.get(KEY)!;
    expect(loadWorld()).toBeNull();
    expect(store.get("infinite-empire.world.damaged")).toBe(damaged);
  });

  it("relit un monde neuf tel quel", () => {
    const fresh = generateWorld("ALPHA");
    saveWorld(fresh);
    const saved = loadWorld();
    expect(saved).toEqual({ kind: "world", world: fresh, isConverted: false, mayReplace: false });
  });
});
