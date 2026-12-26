import { tilesWithin } from "@/core/atlas";
import { boonFactor } from "@/core/empire/boons";
import { note } from "@/core/journal";
import { missingOf } from "@/core/realm/accounts";
import { holderOf, kingdomOf } from "@/core/realm/query";
import { knows } from "@/core/research/effects";
import { techForWork } from "@/core/research/technologies";
import { soilFor } from "@/core/summat/terrain";
import type { BuildingType, Campaign, CityId, CityStage, KingdomId, PlantScale, ResourceAmounts, ResourceId, StaffShortage, TechId, Work, WorkId } from "@/core/types";
import { UNBUILDABLE } from "@/core/world/biomes";
import { tileId } from "@/core/world/hex";
import { CROWN_ROLE, presenceOf } from "./catalogue";
import { crewShortage, jobsOfWork } from "./labour";
import { payWorks } from "./founding";
import { reportCity } from "./report";
import { cityById, isSettled, memsesId, ownerOfCity, workAt, workById, worksOf } from "./state";
import { depositsNear, isShore } from "./suitability";
import { WORKS, isField, isPlant, workDefinition } from "./works";

/** Terres qu'une ville peut mettre en valeur autour d'elle. */
export const CITY_REACH = 3;
/** Chantiers menés de front par une ville. */
export const CREWS = 2;
export type WorkRefusalV11 =
  | { reason: "unknownCity" | "foreign" | "unsettled" | "slots" | "lands" | "busy" | "unique" | "max" | "tileNeeded" | "tileTaken" | "tileFar" | "tileGround" | "summGround" | "farmGround" | "shoreNeeded" | "building" }
  | { reason: "stage"; stage: CityStage } | { reason: "technology"; id: TechId } | { reason: "after"; work: WorkId } | { reason: "crown"; type: BuildingType } | { reason: "workforce"; missing: StaffShortage } | { reason: "resources"; missing: ResourceAmounts };

const GROWTH = 0.75;
/** Prix d'un niveau : chaque niveau coûte plus que le précédent. */
export function workCost(campaign: Pick<Campaign, "capital">, by: KingdomId, playerId: KingdomId, id: WorkId, level: number): ResourceAmounts {
  const factor = (1 + (level - 1) * GROWTH) * (by === playerId ? boonFactor(campaign, "buildingCost", -1) : 1);
  return Object.fromEntries((Object.entries(workDefinition(id).cost) as [ResourceId, number][]).map(([resource, amount]) => [resource, resource === "crystals" ? Math.round(amount * factor * 10) / 10 : Math.round(amount * factor)]));
}
export const workDays = (id: WorkId, level: number): number => Math.round(workDefinition(id).days * (1 + (level - 1) * 0.4));

const ownerFor = (campaign: Campaign, cityId: CityId): KingdomId | null => { const city = cityById(campaign, cityId); return city ? ownerOfCity(campaign, city) : cityId === memsesId(campaign) ? campaign.realm.playerId : null; };
const tileOfCity = (campaign: Campaign, cityId: CityId): number => cityById(campaign, cityId)?.tile ?? campaign.atlas.sites[cityId]!.tile;
const knowsTech = (campaign: Campaign, by: KingdomId, id: TechId) => (by === campaign.realm.playerId ? knows(campaign.research, id) : kingdomOf(campaign.realm, by).techs.includes(id));

/** Cases où cette ville peut poser cet ouvrage, les plus favorables d'abord. */
export function tilesFor(campaign: Campaign, cityId: CityId, id: WorkId): readonly number[] {
  const { atlas } = campaign;
  const worth = (tile: number) => (isField(id) ? soilFor(campaign, tile).score : isPlant(id) ? 100 - soilFor(campaign, tile).score * 0.5 - atlas.ground.fertility[tile]! * 0.5 : id === "undergroundExtraction" ? atlas.ground.water[tile]! : id === "atmosphericHarvester" ? 100 - atlas.ground.water[tile]! : atlas.ground.fertility[tile]!);
  return tilesWithin(tileOfCity(campaign, cityId), CITY_REACH).filter((tile) => checkTile(campaign, cityId, id, tile) === null).sort((a, b) => worth(b) - worth(a) || a - b);
}
export function checkTile(campaign: Campaign, cityId: CityId, id: WorkId, tile: number): WorkRefusalV11 | null {
  const { atlas, realm } = campaign;
  const landId = atlas.provinces[tile];
  if (!landId || holderOf(realm.lands[landId]!) !== ownerFor(campaign, cityId)) return { reason: "foreign" };
  if (!tilesWithin(tileOfCity(campaign, cityId), CITY_REACH).includes(tile)) return { reason: "tileFar" };
  if (workAt(campaign, tile) || (atlas.sitesAt[tile] ?? []).some((site) => atlas.sites[site]!.kind !== "deposit")) return { reason: "tileTaken" };
  if (UNBUILDABLE.has(atlas.ground.biome[tile]!) || atlas.costs[tile] === 0) return { reason: "tileGround" };
  if (isField(id) && soilFor(campaign, tile).rating === "unsuitable") return { reason: "summGround" };
  if (id === "agriculturalEstate" && atlas.ground.fertility[tile]! < 28) return { reason: "farmGround" };
  return null;
}

export function checkWorkOrder(campaign: Campaign, cityId: CityId, id: WorkId, tile: number | null = null): WorkRefusalV11 | null {
  const { realm, day } = campaign;
  const by = ownerFor(campaign, cityId);
  if (!by) return { reason: "unknownCity" };
  const city = cityById(campaign, cityId);
  if (city && !isSettled(city, day)) return { reason: "building" };
  const role = city ? undefined : CROWN_ROLE[id];
  if (role) return { reason: "crown", type: role };
  const land = realm.lands[city?.landId ?? campaign.capital.provinceId]!;
  if (land.occupierId !== null || land.revoltSince !== null) return { reason: "unsettled" };
  const definition = workDefinition(id);
  const works = worksOf(campaign, cityId);
  const report = reportCity(campaign, cityId);
  const tech = techForWork(id);
  if (tech && !knowsTech(campaign, by, tech)) return { reason: "technology", id: tech };
  if (definition.unique && works.some(({ type }) => type === id)) return { reason: "unique" };
  if (definition.after && presenceOf(campaign, cityId, definition.after) === 0) return { reason: "after", work: definition.after };
  if (report.stage < definition.stage) return { reason: "stage", stage: definition.stage };
  if (id === "commercialPort" && !isShore(campaign.atlas, tileOfCity(campaign, cityId))) return { reason: "shoreNeeded" };
  if (definition.place === "tile") {
    if (report.lands.used >= report.lands.total) return { reason: "lands" };
    if (tile === null) return { reason: "tileNeeded" };
    const ground = checkTile(campaign, cityId, id, tile);
    if (ground) return ground;
  } else if (report.slots.used >= report.slots.total) return { reason: "slots" };
  if (works.filter(({ project }) => project !== null).length >= CREWS) return { reason: "busy" };
  const crew = by === realm.playerId ? crewShortage(campaign, cityId, jobsOfWork(id)) : null;
  if (crew) return { reason: "workforce", missing: crew };
  const missing = missingOf(campaign, by, workCost(campaign, by, realm.playerId, id, 1));
  return missing && { reason: "resources", missing };
}

type Ordered = { ok: true; campaign: Campaign } | { ok: false; refusal: WorkRefusalV11 };

export function buildWork(campaign: Campaign, cityId: CityId, id: WorkId, tile: number | null = null): Ordered {
  const place = workDefinition(id).place === "tile" ? tile : null;
  const refusal = checkWorkOrder(campaign, cityId, id, place);
  if (refusal) return { ok: false, refusal };
  const by = ownerFor(campaign, cityId)!;
  const { day, cities, realm } = campaign;
  const next = payWorks(campaign, by, workCost(campaign, by, realm.playerId, id, 1));
  const work: Work = {
    id: `work-${cities.nextId}`, type: id, cityId, tile: place, landId: place !== null ? campaign.atlas.provinces[place]! : (cityById(campaign, cityId)?.landId ?? campaign.capital.provinceId),
    level: 0, project: { targetLevel: 1, startDay: day, endDay: day + workDays(id, 1) }, soil: 100, scale: isPlant(id) ? (id === "summatRefinery" ? "industrial" : "small") : null, paused: false,
  };
  return { ok: true, campaign: { ...next, cities: { ...next.cities, nextId: cities.nextId + 1, works: [...next.cities.works, work] } } };
}

export function checkUpgrade(campaign: Campaign, workId: string): WorkRefusalV11 | null {
  const work = workById(campaign, workId);
  const by = work && ownerOfCity(campaign, work);
  if (!work || !by) return { reason: "unknownCity" };
  if (work.project) return { reason: "busy" };
  if (work.level >= workDefinition(work.type).max) return { reason: "max" };
  if (worksOf(campaign, work.cityId).filter(({ project }) => project !== null).length >= CREWS) return { reason: "busy" };
  const crew = by === campaign.realm.playerId ? crewShortage(campaign, work.cityId, jobsOfWork(work.type)) : null;
  if (crew) return { reason: "workforce", missing: crew };
  const missing = missingOf(campaign, by, workCost(campaign, by, campaign.realm.playerId, work.type, work.level + 1));
  return missing && { reason: "resources", missing };
}
export function upgradeWork(campaign: Campaign, workId: string): Ordered {
  const refusal = checkUpgrade(campaign, workId);
  if (refusal) return { ok: false, refusal };
  const work = workById(campaign, workId)!;
  const next = payWorks(campaign, ownerOfCity(campaign, work)!, workCost(campaign, ownerOfCity(campaign, work)!, campaign.realm.playerId, work.type, work.level + 1));
  return { ok: true, campaign: patchWork(next, workId, { project: { targetLevel: work.level + 1, startDay: campaign.day, endDay: campaign.day + workDays(work.type, work.level + 1) } }) };
}
const patchWork = (campaign: Campaign, id: string, patch: Partial<Work>): Campaign => ({ ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.map((work) => (work.id === id ? { ...work, ...patch } : work)) } });

/** Un ouvrage démonté libère sa place ; rien n'est remboursé, sauf un chantier à peine commencé. */
export const removeWork = (campaign: Campaign, id: string): Campaign => (workById(campaign, id) ? { ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.filter((work) => work.id !== id) } } : campaign);
export const pauseWork = (campaign: Campaign, id: string): Campaign => { const work = workById(campaign, id); return work ? patchWork(campaign, id, { paused: !work.paused }) : campaign; };
export const setScale = (campaign: Campaign, id: string, scale: PlantScale): Campaign => { const work = workById(campaign, id); return work && isPlant(work.type) ? patchWork(campaign, id, { scale }) : campaign; };

/** Chantiers finis aujourd'hui, chez tous les royaumes. */
export function finishWorks(campaign: Campaign): Campaign {
  const { day, cities, realm } = campaign;
  if (!cities.works.some(({ project }) => project && project.endDay <= day)) return campaign;
  let next: Campaign = { ...campaign, cities: { ...cities, works: cities.works.map((work) => (work.project && work.project.endDay <= day ? { ...work, level: work.project.targetLevel, project: null } : work)) } };
  for (const work of cities.works) {
    if (!work.project || work.project.endDay > day || ownerOfCity(campaign, work) !== realm.playerId) continue;
    next = note(next, "workDone", { weight: work.project.targetLevel === 1 && (isField(work.type) || isPlant(work.type)) ? 2 : 1, tone: "good", params: { work: work.type, level: work.project.targetLevel, city: cityById(campaign, work.cityId)?.name ?? campaign.atlas.sites[work.cityId]!.name }, link: { to: "tile", id: tileId(work.tile ?? tileOfCity(campaign, work.cityId)) } });
  }
  return next;
}
export { WORKS, depositsNear };
