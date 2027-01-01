import { redress } from "@/core/atlas";
import { missingFor, spend } from "@/core/economy/inventory";
import { knows } from "@/core/research/effects";
import { note } from "@/core/journal";
import { editLand, withRealm } from "@/core/realm/edit";
import { canPay, missingOf, pay } from "@/core/realm/accounts";
import { holderOf, kingdomOf, landsOf } from "@/core/realm/query";
import type { Campaign, City, CityId, KingdomId, PeopleId, ProvinceId, ResourceAmounts } from "@/core/types";
import { hexDistance, tileId } from "@/core/world/hex";
import { NameSmith } from "@/core/world/names";
import { randomFor } from "@/core/world/seed";
import { citiesIn, citiesOf, cityById, effectSum, ownWorks, workAt } from "./state";
import { judgeSite, type SiteBlocker, type SiteReport } from "./suitability";

export const SETTLERS = 500;
/** Une province pauvre en hommes ne peut pas envoyer de colons. */
const LEAST_PEOPLE = 4_000;
const LEAST_CALM = 25;

/** Villes que l'administration de Memses peut suivre, Memses à part. */
export function administrativeCapacity(campaign: Campaign): number {
  const { capital, research, realm } = campaign;
  // La première terre conquise apporte une place, puis une toutes les deux terres.
  const lands = Math.min(5, Math.ceil((landsOf(realm, realm.playerId).length - 1) / 2));
  const office = capital.buildings.find(({ type }) => type === "administration")?.level ?? 0;
  return 1 + Math.max(0, lands) + Math.floor(capital.level / 2) + office + Number(knows(research, "predictiveAdministration")) + Number(knows(research, "imperialNetworks")) + effectSum(ownWorks(campaign), "administration");
}
export const capacityFor = (campaign: Campaign, id: KingdomId): number => (id === campaign.realm.playerId ? administrativeCapacity(campaign) : 1 + Math.min(5, Math.ceil(landsOf(campaign.realm, id).length / 2)));

export type FoundingRefusal =
  | { reason: SiteBlocker | "foreign" | "unsettled" | "settlers" | "unsuitable" | "crowded" | "same" }
  | { reason: "administration"; max: number }
  | { reason: "resources"; missing: ResourceAmounts };

/** Une ville de plus coûte plus cher que la précédente ; un sol ingrat aussi. */
export function foundingCost(campaign: Campaign, by: KingdomId, site: Pick<SiteReport, "rating">): ResourceAmounts {
  const factor = (1 + citiesOf(campaign, by).filter(({ origin }) => origin === "founded").length * 0.3) * ({ excellent: 0.95, good: 1, average: 1.1, poor: 1.35, unsuitable: 1.6 }[site.rating]);
  const round = (amount: number) => Math.round((amount * factor) / 10) * 10;
  return { gold: round(420), food: round(400), stone: round(260), water: round(220) };
}
export const foundingDays = (campaign: Campaign, tile: number): number => 14 + Math.round(hexDistance(campaign.atlas.capitalTile, tile) * 0.6);
/** Villes qu'une province peut porter. */
export const roomIn = (campaign: Pick<Campaign, "atlas">, landId: ProvinceId): number => 1 + Math.floor(campaign.atlas.provinces.filter((id) => id === landId).length / 22);

export function checkFounding(campaign: Campaign, by: KingdomId, tile: number): FoundingRefusal | null {
  const { atlas, realm } = campaign;
  const landId = atlas.provinces[tile];
  const land = landId ? realm.lands[landId] : undefined;
  if (!land || land.ownerId !== by || holderOf(land) !== by) return { reason: "foreign" };
  const site = judgeSite(campaign, tile);
  if (site.blocker) return { reason: site.blocker };
  if (workAt(campaign, tile)) return { reason: "occupied" };
  if (site.rating === "unsuitable") return { reason: "unsuitable" };
  if (land.revoltSince !== null || land.stability < LEAST_CALM) return { reason: "unsettled" };
  if (citiesIn(campaign, land.id).length >= roomIn(campaign, land.id)) return { reason: "crowded" };
  if (land.population < LEAST_PEOPLE) return { reason: "settlers" };
  const max = capacityFor(campaign, by);
  if (citiesOf(campaign, by).length >= max) return { reason: "administration", max };
  const missing = missingOf(campaign, by, foundingCost(campaign, by, site));
  return missing && { reason: "resources", missing };
}

/** Répartition des premiers habitants. */
const FIRST: Readonly<Record<PeopleId, number>> = { workers: 0.42, farmers: 0.3, artisans: 0.09, merchants: 0.07, scholars: 0.02, soldiers: 0.04, nobles: 0.01, clergy: 0.02, administrators: 0.03 };
export const spreadPeople = (count: number): Record<PeopleId, number> => Object.fromEntries(Object.entries(FIRST).map(([id, share]) => [id, Math.round(count * share)])) as Record<PeopleId, number>;

export function nameCity({ worldSeed, atlas, cities }: Pick<Campaign, "worldSeed" | "atlas" | "cities">, tongue: "nepharian" | "outland" = "nepharian", rank = cities.nextId): string {
  const taken = [...Object.values(atlas.sites).map(({ name }) => name.toLowerCase()), ...cities.list.map(({ name }) => name.toLowerCase())];
  return new NameSmith(randomFor(worldSeed, `city-name-${rank}`), taken).create(tongue);
}
export const cleanCityName = (name: string | null): string | null => { const clean = (name ?? "").replace(/\s+/g, " ").trim().slice(0, 24); return clean === "" ? null : clean; };

const payFor = (campaign: Campaign, id: KingdomId, cost: ResourceAmounts): Campaign => (id === campaign.realm.playerId ? spend(campaign, cost, "works") : pay(campaign, id, cost));
export { payFor as payWorks };

/** Des colons partent bâtir : aucune famille noble ne les suit avant qu'une résidence l'attende. */
const settlers = (): Record<PeopleId, number> => { const people = spreadPeople(SETTLERS); return { ...people, workers: people.workers + people.nobles, nobles: 0 }; };

/** Fonde une ville : les colons quittent la province, le camp se dresse aussitôt sur sa case. */
export function foundCity(campaign: Campaign, by: KingdomId, tile: number, name: string | null = null): { ok: true; campaign: Campaign; cityId: CityId } | { ok: false; refusal: FoundingRefusal } {
  const refusal = checkFounding(campaign, by, tile);
  if (refusal) return { ok: false, refusal };
  const { realm, cities, day } = campaign;
  const landId = campaign.atlas.provinces[tile]!;
  const site = judgeSite(campaign, tile);
  let next = payFor(campaign, by, foundingCost(campaign, by, site));
  next = withRealm(next, editLand(next.realm, landId, { population: Math.max(0, realm.lands[landId]!.population - SETTLERS) }));
  const id = `city-${cities.nextId}`;
  const city: City = {
    id, name: cleanCityName(name) ?? nameCity(campaign, kingdomOf(realm, by).kind === "hostile" ? "outland" : "nepharian"), tile, landId, origin: "founded", founded: day, ready: day + foundingDays(campaign, tile),
    people: settlers(), homes: 900, prosperity: 38 + Math.round(site.score / 6), satisfaction: 58, stability: 55, moved: 0, strained: null,
  };
  next = redress({ ...next, cities: { ...cities, nextId: cities.nextId + 1, list: [...cities.list, city] } });
  if (by === realm.playerId) next = note(next, "cityFounded", { weight: 3, tone: "good", params: { city: city.name, province: realm.lands[landId]!.name, days: city.ready - day }, link: { to: "tile", id: tileId(tile) } });
  return { ok: true, campaign: next, cityId: id };
}

/* ---------- Donner une administration à une ville du monde ---------- */

/** Villes anciennes d'une province de l'empire : elles vivent déjà, il ne leur manque qu'un gouvernement. */
export const charterable = (campaign: Campaign, landId: ProvinceId) => Object.values(campaign.atlas.sites).filter((site) => site.kind === "settlement" && site.provinceId === landId && site.tile !== campaign.atlas.capitalTile && !cityById(campaign, site.id));
export const charterCost = (campaign: Campaign, by: KingdomId): ResourceAmounts => ({ gold: 160 + citiesOf(campaign, by).length * 40, influence: 4 });

export function checkCharter(campaign: Campaign, by: KingdomId, siteId: CityId): FoundingRefusal | null {
  const site = campaign.atlas.sites[siteId];
  const land = site && campaign.realm.lands[site.provinceId];
  if (!site || !land || land.ownerId !== by || holderOf(land) !== by) return { reason: "foreign" };
  if (cityById(campaign, siteId)) return { reason: "same" };
  if (land.revoltSince !== null || land.stability < LEAST_CALM) return { reason: "unsettled" };
  const max = capacityFor(campaign, by);
  if (citiesOf(campaign, by).length >= max) return { reason: "administration", max };
  const missing = missingFor(by === campaign.realm.playerId ? campaign.stocks : kingdomOf(campaign.realm, by).stocks, charterCost(campaign, by));
  return missing && { reason: "resources", missing };
}

/** Habitants d'une ville ancienne : une part de sa province, plus grande là où l'on vit déjà bien. */
export function townFolk({ realm, atlas }: Pick<Campaign, "realm" | "atlas">, siteId: CityId): number {
  const site = atlas.sites[siteId]!;
  const land = realm.lands[site.provinceId]!;
  const share = { city: 0.05, town: 0.032, oasis: 0.024, fortress: 0.018, cistern: 0.018, mine: 0.016 }[site.type as string] ?? 0.02;
  return Math.round(Math.min(9_000, Math.max(700, land.population * share * (0.6 + land.development * 0.2))));
}
/** Inscrit une ville du monde parmi celles qui se gouvernent, sans rien payer. */
export function enrolTown(campaign: Campaign, siteId: CityId, day = campaign.day): Campaign {
  const site = campaign.atlas.sites[siteId]!;
  const count = townFolk(campaign, siteId);
  const land = campaign.realm.lands[site.provinceId]!;
  const city: City = {
    id: siteId, name: site.name, tile: site.tile, landId: site.provinceId, origin: "chartered", founded: day, ready: day, people: spreadPeople(count), homes: Math.round(count * 1.12),
    prosperity: 36 + land.development * 7, satisfaction: 50 + Math.round((land.stability - 50) * 0.2), stability: Math.round(land.stability), moved: 0, strained: null,
  };
  return { ...campaign, cities: { ...campaign.cities, list: [...campaign.cities.list, city] } };
}
export function charterTown(campaign: Campaign, by: KingdomId, siteId: CityId): { ok: true; campaign: Campaign } | { ok: false; refusal: FoundingRefusal } {
  const refusal = checkCharter(campaign, by, siteId);
  if (refusal) return { ok: false, refusal };
  const next = enrolTown(payFor(campaign, by, charterCost(campaign, by)), siteId);
  return { ok: true, campaign: by === campaign.realm.playerId ? note(next, "cityChartered", { weight: 2, tone: "good", params: { city: campaign.atlas.sites[siteId]!.name }, link: { to: "tile", id: tileId(campaign.atlas.sites[siteId]!.tile) } }) : next };
}
export const renameCity = (campaign: Campaign, id: CityId, name: string): Campaign => {
  const clean = cleanCityName(name);
  return clean ? redress({ ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((city) => (city.id === id && city.origin === "founded" ? { ...city, name: clean } : city)) } }) : campaign;
};
export { canPay };
