import type { BiomeId, Deposit, DepositKind, Landmark, Province, Settlement, TerrainType, World, WorldPath } from "@/core/types";
import { fromBase64 } from "./base64";
import { BIOME, FEATURE, UNBUILDABLE, isWater } from "./biomes";
import { OPEN_GROUND, absorbSpecks, landformAt } from "./climate";
import { components, pathTo, pickSpaced, spread } from "./graph";
import { TILE_COUNT, WORLD_HEIGHT, WORLD_WIDTH, centerOf, forNeighbors, hexDistance, neighborsOf, tileAt, tileId } from "./hex";
import { bordersOf, describeShapes } from "./provinces";
import { toWorldPath } from "./routes";
import { randomFor } from "./seed";
import { LEGACY_TERRAINS, NO_PROVINCE } from "./terrainTypes";
import { emptyTiles } from "./tiles";

/*
 * Passage des mondes d'avant les cases hexagonales (format 2). Rien n'est tiré à nouveau :
 * chaque case résume les cellules qu'elle recouvre. Provinces, voisinages, royaumes, villes,
 * noms et notes restent ceux de la partie ; seules les positions glissent au centre d'une case.
 */

type LegacyLayer = "terrain" | "region" | "province" | "elevation" | "water" | "fertility" | "temperature" | "aquifer";

export interface LegacyWorldDocument extends Omit<World, "tiles" | "width" | "height" | "deposits"> {
  format: number;
  columns: number;
  rows: number;
  cellSize: number;
  layers: Record<LegacyLayer, string>;
  deposits: readonly (Pick<Deposit, "richness" | "position" | "provinceId"> & { mineral: DepositKind })[];
}

const LEGACY = { format: 2, columns: 384, rows: 288, cellSize: 16 };

const BIOME_OF: Partial<Record<TerrainType, BiomeId>> = {
  goldenSand: "deepDesert",
  dunes: "dunes",
  rockyDesert: "rocky",
  plateau: "highlands",
  mountains: "mountains",
  canyon: "canyon",
  fertile: "fertile",
  oasis: "oasis",
  aquifer: "steppe",
  volcanic: "volcanic",
};

function readLayers({ format, columns, rows, cellSize, layers }: LegacyWorldDocument): Record<LegacyLayer, Uint8Array | Uint16Array> {
  if (format !== LEGACY.format || columns !== LEGACY.columns || rows !== LEGACY.rows || cellSize !== LEGACY.cellSize) {
    throw new Error(`Format de monde inconnu : ${format}`);
  }
  const cells = columns * rows;
  const names: LegacyLayer[] = ["terrain", "region", "province", "elevation", "water", "fertility", "temperature", "aquifer"];
  return Object.fromEntries(
    names.map((name) => {
      const data = fromBase64(layers[name]);
      if (data.length !== cells * (name === "elevation" ? 2 : 1)) throw new Error(`Grille incomplète : ${name}`);
      return [name, name === "elevation" ? Uint16Array.from({ length: cells }, (_, cell) => data[cell * 2]! | (data[cell * 2 + 1]! << 8)) : data];
    }),
  ) as Record<LegacyLayer, Uint8Array | Uint16Array>;
}

const indexOfMax = (counts: ArrayLike<number>) => {
  let best = 0;
  for (let index = 1; index < counts.length; index++) if (counts[index]! > counts[best]!) best = index;
  return best;
};

export function upgradeWorld(document: LegacyWorldDocument): World {
  const layers = readLayers(document);
  const lists = [document.regions, document.provinces, document.powers, document.settlements, document.landmarks, document.deposits, document.channels, document.conduits, document.roads];
  if (!lists.every(Array.isArray)) throw new Error("Liste manquante dans le monde sauvegardé");
  const { seed, generatorVersion, wind, regions, powers } = document;
  const provinceRank = new Map(document.provinces.map(({ id }, index) => [id, index]));
  const cells = cellsByTile();
  const tiles = emptyTiles();
  const lakeShare = new Float32Array(TILE_COUNT);

  // 1. Moyennes et majorités des cellules sous chaque case.
  cells.forEach((members, tile) => {
    if (members.length === 0) return;
    const terrains = new Uint16Array(LEGACY_TERRAINS.length);
    const owners = new Uint16Array(256);
    const lands = new Uint16Array(256);
    const sums = { elevation: 0, water: 0, fertility: 0, temperature: 0, aquifer: 0 };
    for (const cell of members) {
      terrains[layers.terrain[cell]!]!++;
      owners[layers.province[cell]!]!++;
      lands[layers.region[cell]!]!++;
      for (const name of ["elevation", "water", "fertility", "temperature", "aquifer"] as const) sums[name] += layers[name][cell]!;
    }
    const size = members.length;
    tiles.region[tile] = indexOfMax(lands);
    tiles.elevation[tile] = Math.round(sums.elevation / size / 655.35);
    tiles.water[tile] = Math.round(sums.water / size / 2.55);
    tiles.fertility[tile] = Math.round(sums.fertility / size / 2.55);
    tiles.temperature[tile] = Math.round(12 + (sums.temperature / size / 255) * 46);
    // L'ancienne carte ne notait pas les pluies : la nappe et l'eau de surface en gardent la trace.
    tiles.rainfall[tile] = Math.round(6 + (sums.aquifer * 0.3 + sums.water * 0.15) / size / 2.55);
    if (owners[NO_PROVINCE]! * 2 > size) return;
    owners[NO_PROVINCE] = 0;
    tiles.province[tile] = indexOfMax(owners);
    lakeShare[tile] = terrains[LEGACY_TERRAINS.indexOf("lake")]! / size;
    tiles.biome[tile] = biomeFrom(terrains, size);
  });

  // 2. Une ville garde toujours sa province, et un sol où l'on peut vivre.
  const towns = new Set<number>();
  const claim = ({ provinceId, position }: Pick<Settlement, "provinceId" | "position">) => {
    const tile = tileAt(position.x, position.y);
    if (tile === -1 || towns.has(tile)) throw new Error("Deux villes occupent la même case");
    towns.add(tile);
    tiles.province[tile] = provinceRank.get(provinceId)!;
    if (UNBUILDABLE.has(tiles.biome[tile]!)) {
      const around = neighborsOf(tile).map((other) => tiles.biome[other]!).find((biome) => OPEN_GROUND.has(biome));
      tiles.biome[tile] = around ?? BIOME.rocky;
    }
  };
  document.settlements.forEach(claim);
  reattach(tiles.province, tiles.biome, towns, document.provinces.length);

  // 3. Chaque lac, chaque oasis et chaque volcan garde au moins une case.
  const at = ({ position }: Pick<Landmark, "position">) => tileAt(position.x, position.y);
  tiles.biome.forEach((biome, tile) => {
    if (biome !== BIOME.veil && lakeShare[tile]! >= 0.45 && !towns.has(tile)) tiles.biome[tile] = BIOME.lake;
  });
  for (const landmark of document.landmarks) {
    const tile = at(landmark);
    if (tile === -1 || towns.has(tile) || tiles.province[tile] === NO_PROVINCE) continue;
    if (landmark.kind === "lake") {
      const near = [tile, ...neighborsOf(tile)];
      if (!near.some((other) => tiles.biome[other] === BIOME.lake)) tiles.biome[tile] = BIOME.lake;
    }
    if (landmark.kind === "oasis") tiles.biome[tile] = BIOME.oasis;
    if (landmark.kind === "volcano") tiles.biome[tile] = BIOME.volcanic;
  }
  const volcanoes = new Set(document.landmarks.filter(({ kind }) => kind === "volcano").map(at));
  absorbSpecks(tiles.biome, (tile) => volcanoes.has(tile));

  // 4. Un gisement par case, au plus près de son ancienne place.
  const taken = new Set(towns);
  const settle = (position: { x: number; y: number }, provinceId: string): number => {
    const rank = provinceRank.get(provinceId)!;
    const origin = tileAt(position.x, position.y);
    let best = -1;
    tiles.province.forEach((province, tile) => {
      if (province !== rank || taken.has(tile) || isWater(tiles.biome[tile]!)) return;
      if (best === -1 || hexDistance(tile, origin) < hexDistance(best, origin)) best = tile;
    });
    return best;
  };
  const deposits: Deposit[] = [];
  const place = (kind: DepositKind, tile: number, richness: number) => {
    if (tile === -1) return;
    taken.add(tile);
    const province = document.provinces[tiles.province[tile]!]!;
    deposits.push({ id: `deposit-${deposits.length + 1}`, kind, tile: tileId(tile), richness, position: centerOf(tile), provinceId: province.id });
  };
  for (const { mineral, richness, position, provinceId } of document.deposits) place(mineral, settle(position, provinceId), richness);
  paintRareGround(tiles.biome, deposits);

  // 5. Les lieux remarquables évitent les villes ; les étendues gardent leur centre.
  const spots = new Set(["spring", "reservoir", "ruins", "crystalField", "monolith", "site"]);
  const used = new Set(towns);
  const landmarks = document.landmarks.map<Landmark>((landmark) => {
    const origin = at(landmark);
    const rank = provinceRank.get(landmark.provinceId)!;
    const isFree = (tile: number) =>
      tiles.province[tile] === rank && !used.has(tile) && (!spots.has(landmark.kind) || !isWater(tiles.biome[tile]!)) && (landmark.kind !== "site" || !UNBUILDABLE.has(tiles.biome[tile]!));
    let tile = isFree(origin) ? origin : -1;
    if (tile === -1) {
      tiles.province.forEach((_, other) => {
        if (isFree(other) && (tile === -1 || hexDistance(other, origin) < hexDistance(tile, origin))) tile = other;
      });
    }
    if (tile === -1) tile = origin;
    used.add(tile);
    return { ...landmark, position: centerOf(tile) };
  });

  // 6. Richesses que l'ancienne carte ne montrait pas : puits, terres à grain et lieux sacrés.
  const random = randomFor(seed, "upgrade");
  for (const landmark of landmarks) {
    const tile = at(landmark);
    if (taken.has(tile) || tiles.province[tile] === NO_PROVINCE) continue;
    if (landmark.kind === "spring" || landmark.kind === "oasis") place("water", tile, Math.max(40, tiles.water[tile]!));
    if (landmark.kind === "ruins" || landmark.kind === "monolith") place("sanctum", tile, random.int(35, 95));
  }
  const farmland = Array.from(tiles.biome.keys()).filter((tile) => !taken.has(tile) && (tiles.biome[tile] === BIOME.fertile || tiles.biome[tile] === BIOME.steppe) && tiles.fertility[tile]! > 30);
  for (const tile of pickSpaced(farmland, (other) => tiles.fertility[other]!, 2, 28)) place("grain", tile, Math.min(100, 35 + Math.round(tiles.fertility[tile]! * 0.7)));

  // 7. Les tracés suivent les cases ; les provinces gardent tout, sauf leur surface et la place de leur nom.
  tiles.landform.forEach((_, tile) => (tiles.landform[tile] = landformAt(tile, tiles.biome, tiles.elevation, 100)));
  const retrace = (paths: readonly WorldPath[], flag: number, crossesWater: boolean) =>
    paths.flatMap((path) => {
      const route = followTiles(path, tiles.biome, crossesWater);
      if (route.length < 2) return [];
      for (const tile of route) tiles.features[tile]! |= flag;
      return [toWorldPath(route)];
    });
  const shapes = describeShapes(tiles.province, tiles.biome, bordersOf(tiles.province), document.provinces.length);
  return {
    seed,
    generatorVersion,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    wind,
    channels: retrace(document.channels, FEATURE.riverbed, true),
    conduits: retrace(document.conduits, FEATURE.conduit, false),
    roads: retrace(document.roads, FEATURE.road, false),
    tiles,
    regions,
    provinces: document.provinces.map<Province>((province, index) => ({ ...province, area: shapes[index]!.tiles.length, label: centerOf(shapes[index]!.heart) })),
    powers,
    settlements: document.settlements.map<Settlement>((settlement) => ({ ...settlement, position: centerOf(tileAt(settlement.position.x, settlement.position.y)) })),
    landmarks,
    deposits,
  };
}

function cellsByTile(): number[][] {
  const groups = Array.from({ length: TILE_COUNT }, () => [] as number[]);
  const { columns, rows, cellSize } = LEGACY;
  for (let cell = 0; cell < columns * rows; cell++) {
    const tile = tileAt(((cell % columns) + 0.5) * cellSize, (Math.floor(cell / columns) + 0.5) * cellSize);
    if (tile !== -1) groups[tile]!.push(cell);
  }
  return groups;
}

/** Milieu dominant. Une crête ou une gorge étroite compte dès qu'elle marque la case. */
function biomeFrom(terrains: Uint16Array, size: number): number {
  const share = (terrain: TerrainType) => terrains[LEGACY_TERRAINS.indexOf(terrain as (typeof LEGACY_TERRAINS)[number])]! / size;
  if (share("mountains") > 0.4) return BIOME.mountains;
  if (share("canyon") > 0.34) return BIOME.canyon;
  let best: BiomeId = "rocky";
  let most = 0;
  for (const [terrain, biome] of Object.entries(BIOME_OF) as [TerrainType, BiomeId][]) {
    if (terrain === "oasis" || share(terrain) <= most) continue;
    [best, most] = [biome, share(terrain)];
  }
  return BIOME[best];
}

/** Chaque province reste d'un seul tenant : une case détachée rejoint la province qui la borde le plus. */
function reattach(owner: Uint8Array, biome: Uint8Array, towns: ReadonlySet<number>, count: number): void {
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (let index = 0; index < count; index++) {
      const pieces = components((tile) => owner[tile] === index);
      const main = pieces.find((piece) => piece.some((tile) => towns.has(tile))) ?? pieces[0];
      for (const piece of pieces) {
        if (piece === main) continue;
        moved = true;
        const contacts = new Map<number, number>();
        for (const tile of piece) {
          forNeighbors(tile, (neighbor) => {
            const other = owner[neighbor]!;
            if (other !== index && other !== NO_PROVINCE) contacts.set(other, (contacts.get(other) ?? 0) + 1);
          });
        }
        const [best] = [...contacts].sort(([a, x], [b, y]) => y - x || a - b);
        for (const tile of piece) {
          owner[tile] = best ? best[0] : NO_PROVINCE;
          if (!best) biome[tile] = BIOME.veil;
        }
      }
    }
    if (!moved) return;
  }
}

/** Les gisements de sel et de cristal dessinent les salines et les champs de cristal. */
function paintRareGround(biome: Uint8Array, deposits: readonly Deposit[]): void {
  const dry = new Set<number>([BIOME.deepDesert, BIOME.rocky, BIOME.dunes, BIOME.steppe]);
  for (const { kind, position, richness } of deposits) {
    const type = kind === "salt" ? BIOME.salt : kind === "crystals" && richness >= 45 ? BIOME.crystal : null;
    if (type === null) continue;
    const tile = tileAt(position.x, position.y);
    if (!dry.has(biome[tile]!)) continue;
    biome[tile] = type;
    const ground = neighborsOf(tile).filter((other) => dry.has(biome[other]!) && biome[other] !== BIOME.steppe);
    for (const other of ground.slice(0, 2)) biome[other] = type;
  }
}

/** Chemin de case en case qui suit au plus près un ancien tracé. */
function followTiles(path: WorldPath, biome: Uint8Array, crossesWater: boolean): number[] {
  const visited = new Set(path.map(({ x, y }) => tileAt(x, y)).filter((tile) => tile !== -1));
  const list = [...visited];
  const [first, last] = [list[0], list.at(-1)];
  if (first === undefined || last === undefined || first === last) return [];
  const step = (_: number, to: number) => {
    if (biome[to] === BIOME.veil && !visited.has(to)) return Infinity;
    const wet = isWater(biome[to]!) && !crossesWater && to !== last ? 12 : 0;
    return (visited.has(to) ? 1 : 3) + wet;
  };
  return pathTo(last, spread([first], step, { stopAt: last }).parent).reverse();
}
