import { describe, expect, it } from "vitest";
import { advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { landOf } from "@/core/realm";
import { ME, SEAT, fresh, give, muster, world } from "@/core/realm/fixtures";
import type { Deposit } from "@/core/types";
import { createWorldIndex, traitsOf, tileValue, BIOME } from "@/core/world";
import { TILE_COUNT, neighborsOf, tileId, tileIndex } from "@/core/world/hex";
import {
  RESOURCE_OF, depositState, extractionPotential, isKnownLandmark, landsInSight, rarityOf, surveyShare, surveyedLands, tilesOfProvinces, visibilityOf, chart,
} from ".";

const index = createWorldIndex(world);
const far = Object.values(fresh.realm.lands).find(({ id }) => !landsInSight(fresh).has(id) && world.deposits.some(({ kind, provinceId }) => provinceId === id && kind === "crystals") && landOf(fresh.realm, id).mainResource !== "crystals")!.id;
const vein = world.deposits.find(({ kind, provinceId }) => kind === "crystals" && provinceId === far)!;

describe("découverte", () => {
  it("commence par Memphis et ses voisines", () => {
    const seen = landsInSight(fresh);
    expect([...seen].sort()).toEqual([SEAT, ...landOf(fresh.realm, SEAT).links.map(({ id }) => id)].sort());
    expect([...fresh.exploration.surveyed].sort()).toEqual([...seen].sort());
    expect(surveyShare(fresh)).toBeCloseTo(seen.size / world.provinces.length);
  });

  it("cache une veine rare jusqu'au passage d'une armée, puis pour toujours la montre", () => {
    expect(depositState(fresh, surveyedLands(fresh), vein)).toBe("undiscovered");
    const [army, visiting] = muster(fresh, ME, far, { infantry: 200 });
    expect(depositState(visiting, surveyedLands(visiting), vein)).not.toBe("undiscovered");
    const noted = advanceWeek(ignoring(visiting)).campaign;
    expect(noted.exploration.surveyed).toContain(far);
    expect(noted.realm.news.some(({ kind }) => kind === "surveyed")).toBe(true);
    const armies = Object.fromEntries(Object.entries(noted.realm.armies).filter(([id]) => id !== army.id));
    const gone = { ...noted, realm: { ...noted.realm, armies } };
    expect(depositState(gone, surveyedLands(gone), vein)).not.toBe("undiscovered");
  });

  it("dit si un gisement est exploité ou épuisé", () => {
    const [mine] = index.depositsOf(SEAT) as [Deposit];
    const developed = landOf(fresh.realm, SEAT).development >= 1;
    expect(depositState(fresh, surveyedLands(fresh), mine)).toBe(developed ? "active" : "discovered");
    const spent = { ...fresh, exploration: { ...fresh.exploration, exhausted: [mine.id] } };
    expect(depositState(spent, surveyedLands(spent), mine)).toBe("exhausted");
  });

  it("sait décrire un monde dont la géographie est inconnue", () => {
    const inSight = landsInSight(fresh);
    expect(visibilityOf(fresh, inSight, SEAT)).toBe("visible");
    expect(visibilityOf(fresh, inSight, far)).toBe("unknown");
    const { exploration } = chart(fresh.exploration, tilesOfProvinces(fresh.atlas).get(far)!, 3, null, "envoy");
    expect(visibilityOf({ ...fresh, exploration }, inSight, far)).toBe("discovered");
  });

  it("cache les ruines d'une terre jamais parcourue", () => {
    const ruins = { kind: "ruins", provinceId: far } as const;
    expect(isKnownLandmark(surveyedLands(fresh), ruins)).toBe(false);
    expect(isKnownLandmark(new Set([far]), ruins)).toBe(true);
    expect(isKnownLandmark(surveyedLands(fresh), { kind: "volcano", provinceId: far })).toBe(true);
  });

  it("se sauvegarde, et refuse une connaissance abîmée", () => {
    expect(decodeCampaign(encodeCampaign(fresh), world).campaign.exploration).toEqual(fresh.exploration);
    const broken = { ...fresh, exploration: { ...fresh.exploration, surveyed: ["nulle-part"] } };
    expect(() => decodeCampaign(encodeCampaign(broken), world)).toThrow();
  });
});

describe("valeur d'un gisement", () => {
  it("rattache chaque richesse à une ressource du royaume, sans autre réserve", () => {
    for (const { kind } of world.deposits) expect(fresh.stocks).toHaveProperty(RESOURCE_OF[kind]);
  });

  it("classe les gisements par rareté", () => {
    expect(rarityOf({ kind: "sandstone", richness: 40 })).toBe("common");
    expect(rarityOf({ kind: "gold", richness: 40 })).toBe("uncommon");
    expect(rarityOf({ kind: "crystals", richness: 40 })).toBe("rare");
    expect(rarityOf({ kind: "crystals", richness: 90 })).toBe("legendary");
  });

  it("paie mieux une veine au bord d'une route qu'une veine perdue en montagne", () => {
    const road = { landform: "plain", features: { road: true }, water: 50 };
    const peak = { landform: "mountains", features: { road: false }, water: 5 };
    expect(extractionPotential({ richness: 60 }, road)).toBeGreaterThan(extractionPotential({ richness: 80 }, peak));
    expect(extractionPotential({ richness: 100 }, road)).toBe(100);
  });
});

describe("atouts des cases", () => {
  const ownerOf = (campaign: typeof fresh) => (id: string) => landOf(campaign.realm, id).ownerId;
  const tiles = Array.from({ length: TILE_COUNT }, (_, tile) => tile);
  const read = (tile: number) => index.tile(tileId(tile))!;

  it("viennent de la géographie", () => {
    const found = new Set(tiles.flatMap((tile) => traitsOf(world, index, read(tile), ownerOf(fresh))));
    for (const trait of ["highGround", "waterSource", "farmland", "tradeRoute", "borderland", "richVein"] as const) expect(found, trait).toContain(trait);
    for (const tile of tiles) {
      const traits = traitsOf(world, index, read(tile), ownerOf(fresh));
      if (world.tiles.biome[tile] === BIOME.sea) expect(traits).toEqual([]);
      if (traits.includes("seaAccess")) expect(neighborsOf(tile).some((other) => world.tiles.biome[other] === BIOME.sea)).toBe(true);
      if (traits.includes("farmland")) expect(world.tiles.fertility[tile]).toBeGreaterThanOrEqual(60);
    }
  });

  it("suivent les frontières du moment", () => {
    const border = (campaign: typeof fresh) => index.tilesOf(SEAT).filter((tile) => traitsOf(world, index, read(tile), ownerOf(campaign)).includes("borderland")).length;
    const [next] = landOf(fresh.realm, SEAT).links;
    expect(border(give(fresh, next!.id, ME))).toBeLessThan(border(fresh));
  });

  it("donnent une valeur économique à la terre seulement", () => {
    for (const tile of tiles) {
      const value = tileValue(world, "production", tile);
      if (read(tile).provinceId === null) expect(value).toBeNull();
      else expect(value! >= 0 && value! <= 100).toBe(true);
    }
    const { tile, richness } = world.deposits.find(({ kind, richness: rich }) => kind === "gold" && rich > 50)!;
    expect(tileValue(world, "production", tileIndex(tile), richness)).toBeGreaterThanOrEqual(tileValue(world, "production", tileIndex(tile))!);
  });
});
