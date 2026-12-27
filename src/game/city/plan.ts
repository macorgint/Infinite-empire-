import { developmentOf, networksOf, peopleIn, reportCity, structuresOf, type CityStructure, type DevelopmentStage, type NetworkId } from "@/core/cities";
import { OUTDATED, ageRank, hasReachedAge } from "@/core/ages";
import { cityById } from "@/core/cities";
import type { Campaign, CityId, CultureId, DistrictId, WorkId } from "@/core/types";

/*
 * Plan de la maquette : où se dresse chaque bâtiment, combien de maisons, quels réseaux. Il ne contient que
 * des nombres tirés de la partie ; le dessin vient après. À état égal, le plan est toujours le même.
 */

export type ZoneId = DistrictId | "gardens";
/** Neuf quartiers autour du palais. L'axe u descend vers la droite de l'écran, l'axe v vers la gauche. */
export const ZONES: Readonly<Record<ZoneId, readonly [number, number]>> = {
  royal: [0, 0], religious: [-1, 0], research: [0, -1], commercial: [1, 0], residential: [0, 1], industrial: [1, -1], agricultural: [1, 1], military: [-1, 1], gardens: [-1, -1],
};
const ZONE_IDS = Object.keys(ZONES) as ZoneId[];
/** Pas entre deux quartiers, et côté d'une parcelle. */
export const ZONE_STEP = 6;
export const CELL = 1.6;
/** Les parcelles d'un quartier se remplissent du centre vers les bords. */
const CELLS: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

export interface PlacedStructure extends CityStructure {
  u: number; v: number; size: number;
  /** Monument historique, ouvrage d'un âge passé, ou construction de son temps. */
  era: "monument" | "dated" | "present";
}
export interface House { u: number; v: number; size: number; height: number; tone: number; isTower: boolean }
export interface CityModelPlan {
  name: string;
  stage: DevelopmentStage;
  culture: CultureId;
  isCapital: boolean;
  /** Encore un camp de fondateurs. */
  isRising: boolean;
  structures: readonly PlacedStructure[];
  houses: readonly House[];
  networks: Readonly<Record<NetworkId, number>>;
  /** Rang de l'âge de ceux qui y règnent, de 1 à 7. */
  age: number;
  /** Poids de chaque quartier : ses niveaux bâtis. */
  districts: Readonly<Record<DistrictId, number>>;
  /** Distance du centre au bord de la ville. */
  reach: number;
}

/** Hasard fixe d'un point : une maison garde sa taille d'un affichage à l'autre. */
const chance = (a: number, b: number, salt: number) => { const x = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43_758.5453; return x - Math.floor(x); };

/** Terres autour de la ville, à gauche et à droite d'abord. */
const FIELDS: readonly (readonly [number, number])[] = [[12.6, 3], [3, 12.6], [12.6, -4], [-4, 12.6], [12.6, 9.4], [9.4, 12.6], [17.2, 0], [0, 17.2], [17.2, 6], [6, 17.2], [12.6, -10], [-10, 12.6], [17.2, -7], [-7, 17.2]];

export function planCityModel(campaign: Campaign, cityId: CityId): CityModelPlan {
  const city = cityById(campaign, cityId);
  const { stage } = developmentOf(campaign, cityId);
  const all = structuresOf(campaign, cityId);
  const { population } = reportCity(campaign, cityId);
  const isRising = city !== undefined && campaign.day < city.ready;
  const { realm } = campaign;
  const ownerId = city ? (realm.lands[city.landId]?.ownerId ?? realm.playerId) : realm.playerId;
  const monuments = new Set(campaign.ages.monuments.map(({ ref }) => ref));
  const eraOf = ({ id, type }: CityStructure): PlacedStructure["era"] => {
    if (monuments.has(id)) return "monument";
    const dated = OUTDATED[type as WorkId];
    return ownerId === realm.playerId && dated && hasReachedAge(campaign, dated.from) ? "dated" : "present";
  };

  const used = new Map<ZoneId, number>();
  const outlying: CityStructure[] = [];
  const placed: Omit<PlacedStructure, "era">[] = [];
  const spill: CityStructure[] = [];
  for (const structure of all) {
    if (structure.isOutlying) { outlying.push(structure); continue; }
    const rank = used.get(structure.district) ?? 0;
    if (rank >= CELLS.length) { spill.push(structure); continue; }
    used.set(structure.district, rank + 1);
    placed.push(at(structure, structure.district, rank));
  }
  // Un quartier plein déborde dans les jardins, puis chez les voisins.
  for (const structure of spill) {
    const zone = (["gardens", ...ZONE_IDS] as const).find((id) => (used.get(id) ?? 0) < CELLS.length);
    if (!zone) break;
    const rank = used.get(zone) ?? 0;
    used.set(zone, rank + 1);
    placed.push(at(structure, zone, rank));
  }
  outlying.slice(0, FIELDS.length).forEach((structure, rank) => placed.push({ ...structure, u: FIELDS[rank]![0], v: FIELDS[rank]![1], size: 3.6 }));

  const districts = Object.fromEntries(ZONE_IDS.filter((id) => id !== "gardens").map((id) => [id, all.reduce((sum, { district, level }) => sum + (district === id ? level : 0), 0)])) as Record<DistrictId, number>;
  return {
    name: city?.name ?? campaign.atlas.sites[cityId]!.name, stage, isCapital: !city, isRising, districts, age: ageRank(campaign, ownerId), structures: isRising ? [] : placed.map((structure) => ({ ...structure, era: eraOf(structure) })),
    culture: !city || (city.origin === "founded") ? "sunthrone" : (campaign.realm.lands[city.landId]?.culture ?? "sunthrone"),
    houses: isRising ? [] : houses(population, stage, used, peopleIn(campaign, cityId).nobles / Math.max(1, population)),
    networks: networksOf(campaign, cityId), reach: [5.6, 7.2, 8.6, 9.6, 9.6, 9.6][stage - 1]!,
  };
}
const at = (structure: CityStructure, zone: ZoneId, rank: number): Omit<PlacedStructure, "era"> => ({ ...structure, u: ZONES[zone][0] * ZONE_STEP + CELLS[rank]![0] * CELL, v: ZONES[zone][1] * ZONE_STEP + CELLS[rank]![1] * CELL, size: CELL * 0.86 });

/** Les maisons suivent la population : elles occupent les parcelles libres, du quartier résidentiel vers les autres. */
function houses(population: number, stage: DevelopmentStage, used: ReadonlyMap<ZoneId, number>, wealth: number): readonly House[] {
  const count = Math.round(8 + 190 * Math.min(1, Math.max(0, Math.log(Math.max(1, population) / 500) / Math.log(60_000 / 500))) ** 1.25);
  const lots: { u: number; v: number; worth: number }[] = [];
  for (const zone of ZONE_IDS) {
    if (zone === "agricultural" && stage < 4) continue;
    const taken = used.get(zone) ?? 0;
    CELLS.forEach(([a, b], rank) => {
      if (rank < taken || (zone === "royal" && rank === 0)) return;
      const [u, v] = [ZONES[zone][0] * ZONE_STEP + a * CELL, ZONES[zone][1] * ZONE_STEP + b * CELL];
      for (const [du, dv] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]] as const) {
        const nearness = Math.hypot(u, v) + (zone === "residential" ? -7 : zone === "gardens" ? 3 : zone === "royal" ? 1.5 : 0);
        lots.push({ u: u + du, v: v + dv, worth: nearness + chance(u + du, v + dv, 1) * 2.4 });
      }
    });
  }
  return lots.sort((a, b) => a.worth - b.worth).slice(0, count).map(({ u, v }): House => {
    const luck = chance(u, v, 2);
    const isTower = stage >= 4 && luck > 0.93 - (stage - 4) * 0.09 - wealth;
    return { u, v, size: 0.62 + chance(u, v, 3) * 0.12, height: isTower ? 1.3 + (stage - 3) * 0.55 + luck : 0.34 + luck * 0.3 + stage * 0.07, tone: chance(u, v, 4), isTower };
  });
}
