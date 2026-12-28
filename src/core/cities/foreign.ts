import { report, withRealm } from "@/core/realm/edit";
import { larderOf } from "@/core/realm/homeland";
import { canPay, earn, pay } from "@/core/realm/accounts";
import { foreignKingdoms, isStanding, kingdomOf, landsOf, realmRandom, thisWeek } from "@/core/realm/query";
import type { Campaign, City, Kingdom, KingdomId, WorkId } from "@/core/types";
import { buildWork, tilesFor, upgradeWork } from "./building";
import { capacityFor, checkFounding, enrolTown, foundCity, roomIn } from "./founding";
import { reportCity } from "./report";
import { citiesIn, citiesOf, cityById, worksOf } from "./state";
import { bestSites } from "./suitability";
import { workDefinition } from "./works";

/*
 * Les villes des autres royaumes suivent les mêmes règles et paient les mêmes prix que celles du joueur.
 * Chaque cour ne regarde ses chantiers qu'une semaine sur quatre : le monde grandit sans peser sur le jeu.
 */
const ROUND = 4;
/** Réserve qu'une cour garde toujours pour ses armées. */
const PURSE = 260;

/** Ce qu'une cour aime bâtir, selon son gouvernement ; sa géographie corrige ensuite. */
const TASTE: Readonly<Record<Kingdom["government"], readonly WorkId[]>> = {
  absoluteMonarchy: ["governorResidence", "royalMarket", "templeOfNephar", "royalMonument"], nobleMonarchy: ["nobleResidence", "agriculturalEstate", "governorResidence", "royalMarket"],
  theocracy: ["templeOfNephar", "ceremonialPlaza", "grandSanctuary", "provincialArchive"], militaryKingdom: ["recruitmentGrounds", "barracks", "defensiveWorks", "armory"],
  merchantRepublic: ["royalMarket", "caravanserai", "merchantQuarter", "tradeExchange"], tribalConfederation: ["agriculturalEstate", "caravanserai", "recruitmentGrounds", "templeOfNephar"],
};
const COMMON: readonly WorkId[] = ["workerHousing", "agriculturalEstate", "resourceWorkshop", "royalMarket", "waterReservoir", "templeOfNephar", "researchInstitute", "manufacturingComplex", "residentialComplex"];

/** Les capitales étrangères sont des villes dès le premier jour. */
export function settleSeats(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { seatId, capitalId, id } of foreignKingdoms(campaign.realm)) {
    const site = campaign.atlas.sites[seatId];
    if (site && site.provinceId === capitalId && !cityById(next, seatId) && next.realm.lands[capitalId]!.ownerId === id) next = enrolTown(next, seatId, 0);
  }
  return next;
}

function growCity(campaign: Campaign, kingdom: Kingdom, city: City): Campaign {
  const report = reportCity(campaign, city.id);
  const works = worksOf(campaign, city.id);
  const has = (id: WorkId) => works.some(({ type }) => type === id);
  const wanted: WorkId[] = [];
  if (report.population > report.housing * 0.9) wanted.push(report.stage >= 2 ? "residentialComplex" : "workerHousing");
  if (report.services.given < report.services.needed) wanted.push("templeOfNephar", "ceremonialPlaza");
  const land = campaign.realm.lands[city.landId]!;
  if (land.mainResource === "food" || larderOf(campaign, kingdom.id).isShort) wanted.unshift("agriculturalEstate", "greenhouse", "hydroponics");
  if (land.mainResource === "stone" || land.mainResource === "crystals") wanted.push("resourceWorkshop");
  if (kingdom.ambition === "controlTrade") wanted.push("caravanserai");
  wanted.push(...TASTE[kingdom.government], ...COMMON);
  for (const id of new Set(wanted)) {
    if (has(id) && id !== "workerHousing" && id !== "residentialComplex") continue;
    const { cost, place } = workDefinition(id);
    if (!canPay(campaign, kingdom.id, { ...cost, gold: (cost.gold ?? 0) + PURSE })) continue;
    const result = buildWork(campaign, city.id, id, place === "tile" ? (tilesFor(campaign, city.id, id)[0] ?? null) : null);
    if (result.ok) return result.campaign;
  }
  const smallest = works.filter(({ project, type, level }) => !project && level < workDefinition(type).max).sort((a, b) => a.level - b.level || a.id.localeCompare(b.id))[0];
  if (smallest && kingdom.stocks.gold > PURSE * 2.2) {
    const result = upgradeWork(campaign, smallest.id);
    if (result.ok) return result.campaign;
  }
  return campaign;
}

/** Une cour riche achète aux marchands la pierre qui lui manque, au prix du marché et un peu plus. */
function provision(campaign: Campaign, { id, stocks }: Kingdom): Campaign {
  if (stocks.gold < 700 || stocks.stone >= 420) return campaign;
  const stone = Math.round(Math.min(600 - stocks.stone, (stocks.gold - 400) / 1.2));
  return earn(pay(campaign, id, { gold: Math.round(stone * 1.2) }), id, { stone });
}

/** Une saison sur deux environ, une cour qui a la place garde son or pour une ville nouvelle plutôt que pour ses chantiers. */
const isSaving = (campaign: Campaign, { id, priority }: Kingdom, week: number): boolean =>
  citiesOf(campaign, id).length < capacityFor(campaign, id) && realmRandom(campaign.worldSeed, `city-${id}-${Math.floor(week / 16)}`).chance(priority === "expansion" || priority === "economy" ? 0.7 : 0.4);

/** Fonde une ville de plus quand la cour en a les moyens, la place et une terre qui le vaut. */
function expand(campaign: Campaign, kingdom: Kingdom, week: number): Campaign {
  const { id } = kingdom;
  if (week < 6 || kingdom.stocks.gold < 620 || citiesOf(campaign, id).length >= capacityFor(campaign, id)) return campaign;
  if (!isSaving(campaign, kingdom, week)) return campaign;
  const empty = landsOf(campaign.realm, id).filter((land) => citiesIn(campaign, land.id).length < roomIn(campaign, land.id) && land.revoltSince === null);
  const best = empty.flatMap((land) => bestSites(campaign, land.id, 1)).sort((a, b) => b.score - a.score || a.tile - b.tile)[0];
  if (!best || checkFounding(campaign, id, best.tile) !== null) return campaign;
  const result = foundCity(campaign, id, best.tile);
  if (!result.ok) return campaign;
  const city = cityById(result.campaign, result.cityId)!;
  return withRealm(result.campaign, report(result.campaign.realm, thisWeek(campaign), "cityFoundedAbroad", "politics", { weight: 1, kingdoms: [id], landId: city.landId, detail: city.name }));
}

/** Une semaine de chantiers à l'étranger ; `cities.week` empêche de la jouer deux fois. */
export function advanceForeignCities(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  if (campaign.cities.week >= week) return campaign;
  let next: Campaign = { ...campaign, cities: { ...campaign.cities, week } };
  foreignKingdoms(next.realm).forEach(({ id }, rank) => {
    const cities = citiesOf(next, id);
    // L'impôt des villes entre chaque semaine ; les chantiers se décident à tour de rôle.
    const gold = cities.reduce((sum, city) => { const { tax, yields, upkeep } = reportCity(next, city.id); return sum + (tax + yields.gold) * 0.5 - upkeep * 0.5; }, 0);
    if (Math.round(gold) > 0) next = earn(next, id, { gold: Math.round(gold) });
    if ((week + rank) % ROUND !== 0 || !isStanding(kingdomOf(next.realm, id))) return;
    if (landsOf(next.realm, id).some(({ occupierId }) => occupierId !== null)) return;
    next = provision(next, kingdomOf(next.realm, id));
    const isThrifty = isSaving(next, kingdomOf(next.realm, id), week) && kingdomOf(next.realm, id).stocks.gold < 900;
    if (!isThrifty) for (const city of cities) if (city.ready <= next.day) next = growCity(next, kingdomOf(next.realm, id), city);
    next = expand(next, kingdomOf(next.realm, id), week);
  });
  return next;
}
export const foreignCityOwner = (campaign: Campaign, city: City): KingdomId | null => campaign.realm.lands[city.landId]!.ownerId;
