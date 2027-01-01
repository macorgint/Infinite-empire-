import { checkExpansion, freeSlots } from "@/core/capital";
import { PEOPLE, WORKS, administrativeCapacity, citiesOf, isSettled, memsesId, reportCity, schoolsFor, staffPlan, type CityWarning } from "@/core/cities";
import { heirOf } from "@/core/dynasty";
import { activeExpeditions, hasMet } from "@/core/exploration";
import { coverageIn } from "@/core/intelligence";
import { chanceFrom, checkAction, foreignKingdoms, haveContact, hopsIn, scoreBetween, verdictFor } from "@/core/realm";
import { availableTechs } from "@/core/research";
import { ACCORD_KINDS, checkAccord } from "@/core/statecraft";
import { summFields, summatPlants } from "@/core/summat";
import { knownMarkets } from "@/core/trade";
import type { BuildingType, Campaign, CityId, KingdomId, PeopleId, WeekPlan, WorkId } from "@/core/types";

/*
 * Développement de l'empire : ce que l'état de la partie rend utile maintenant. Chaque conseil se déduit
 * des mêmes calculs que les écrans, dit pourquoi, et mène où l'on peut agir. Rien n'est jamais imposé.
 */

export const ADVICE_AREAS = ["economy", "infrastructure", "workforce", "technology", "expansion", "trade", "diplomacy", "dynasty"] as const;
export type AdviceArea = (typeof ADVICE_AREAS)[number];
export type AdvicePath =
  | { to: "city"; cityId: CityId; tab: "overview" | "build" | "people" | "work"; building?: BuildingType | WorkId }
  | { to: "economy" } | { to: "technology" } | { to: "exploration" } | { to: "route" } | { to: "summat" } | { to: "accords" } | { to: "blocs" } | { to: "spies" } | { to: "heir" }
  | { to: "site" } | { to: "kingdom"; id: KingdomId };
export type DevelopmentId =
  | "foodDeficit" | "waterDeficit" | "goldDeficit" | "cityNeed" | "freePlots" | "peopleShort" | "research" | "expandCapital" | "foundCity" | "explore" | "firstRoute" | "firstContact" | "treatyReady" | "accordReady" | "blocInvite"
  | "spyCrisis" | "summatPlant" | "heir" | "agents";
export interface Development { id: DevelopmentId; key: string; area: AdviceArea; weight: number; path: AdvicePath; params: Readonly<Record<string, string | number>> }

const SCARCE: Readonly<Record<CityWarning, readonly [BuildingType | WorkId, WorkId]>> = {
  food: ["estate", "agriculturalEstate"], water: ["reservoir", "waterReservoir"], housing: ["workerHousing", "workerHousing"], jobs: ["resourceWorkshop", "resourceWorkshop"], services: ["temple", "templeOfNephar"], soil: ["restorationStation", "restorationStation"], unrest: ["temple", "templeOfNephar"],
};
/** Bâtiment qui répond le mieux à un manque, selon la ville. */
export const remedyFor = (warning: CityWarning, isCapital: boolean): BuildingType | WorkId => SCARCE[warning][isCapital ? 0 : 1];

export function listDevelopments(campaign: Campaign, plan: WeekPlan): readonly Development[] {
  const { realm, statecraft, intelligence, trade, day } = campaign;
  const { playerId } = realm;
  const capital = memsesId(campaign);
  const found: Development[] = [];
  const add = (id: DevelopmentId, area: AdviceArea, weight: number, path: AdvicePath, params: Development["params"] = {}, key: string = id) => found.push({ id, key, area, weight, path, params });

  for (const [resource, id, building] of [["food", "foodDeficit", "estate"], ["water", "waterDeficit", "wells"]] as const) if (plan.flows[resource].net < 0) add(id, "economy", 95, { to: "city", cityId: capital, tab: "build", building }, { amount: Math.round(-plan.flows[resource].net) });
  if (plan.flows.gold.net < 0) add("goldDeficit", "economy", 90, { to: "economy" }, { amount: Math.round(-plan.flows.gold.net) });

  const towns = [capital, ...citiesOf(campaign, playerId).filter((city) => isSettled(city, day)).map(({ id }) => id)];
  for (const cityId of towns) {
    const [warning] = reportCity(campaign, cityId).warnings;
    if (warning) add("cityNeed", "infrastructure", warning === "food" || warning === "water" ? 88 : 70, { to: "city", cityId, tab: "build", building: remedyFor(warning, cityId === capital) }, { cityId, warning }, `cityNeed-${cityId}`);
    const staff = staffPlan(campaign, cityId);
    const group = PEOPLE.reduce<PeopleId | null>((worst, one) => (staff.short[one] > (worst ? staff.short[worst] : 0) ? one : worst), null);
    if (group && staff.short[group] >= 10) {
      const [school] = schoolsFor(group, WORKS);
      add("peopleShort", "workforce", 66, school ? { to: "city", cityId, tab: "build", building: school } : { to: "city", cityId, tab: "work" }, { cityId, group, count: Math.round(staff.short[group]) }, `peopleShort-${cityId}`);
    }
  }
  const plots = freeSlots(campaign.capital).length;
  if (plots > 0) add("freePlots", "infrastructure", 42, { to: "city", cityId: capital, tab: "build" }, { count: plots });
  if (campaign.capital.expansion === null && checkExpansion(campaign) === null) add("expandCapital", "expansion", 64, { to: "city", cityId: capital, tab: "overview" });
  const ready = availableTechs(campaign);
  if (campaign.research.current === null && ready.length > 0) add("research", "technology", 80, { to: "technology" }, { count: ready.length });
  if (citiesOf(campaign, playerId).length < administrativeCapacity(campaign) && campaign.stocks.gold > 600) add("foundCity", "expansion", 46, { to: "site" }, { free: administrativeCapacity(campaign) - citiesOf(campaign, playerId).length });
  if (activeExpeditions(campaign).length === 0) add("explore", "expansion", 38, { to: "exploration" });
  if (trade.routes.length === 0 && knownMarkets(campaign).length > 0) add("firstRoute", "trade", 58, { to: "route" });
  if (summFields(campaign).length > 0 && summatPlants(campaign).length === 0) add("summatPlant", "trade", 52, { to: "summat" });

  for (const { id, kingdomId } of intelligence.crises) add("spyCrisis", "diplomacy", 99, { to: "spies" }, { kingdomId }, id);
  for (const { id, from } of statecraft.invitations) add("blocInvite", "diplomacy", 78, { to: "blocs" }, { kingdomId: from }, id);
  const hops = hopsIn(realm, campaign.capital.provinceId);
  const near = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id)).toSorted((a, b) => (hops.get(a.capitalId) ?? 99) - (hops.get(b.capitalId) ?? 99)).slice(0, 5);
  const stranger = near.find(({ id }) => !haveContact(realm, playerId, id) && checkAction(campaign, playerId, id, "establishRelations", null) === null);
  if (stranger) add("firstContact", "diplomacy", 55, { to: "kingdom", id: stranger.id }, { kingdomId: stranger.id });
  // Une proposition n'est conseillée que si elle a de vraies chances d'aboutir.
  const willing = near.find(({ id }) => haveContact(realm, playerId, id) && checkAction(campaign, playerId, id, "trade", null) === null && chanceOf(campaign, id) >= 60);
  if (willing) add("treatyReady", "diplomacy", 50, { to: "kingdom", id: willing.id }, { kingdomId: willing.id, chance: chanceOf(campaign, willing.id) });
  const buyer = summatPlants(campaign).length > 0 ? near.find(({ id }) => ACCORD_KINDS.some((kind) => checkAccord(campaign, id, kind) === null)) : undefined;
  if (buyer) add("accordReady", "trade", 54, { to: "accords" }, { kingdomId: buyer.id });
  const rival = near.find(({ id }) => scoreBetween(campaign, playerId, id) <= -30 && coverageIn(campaign, id) < 10);
  if (rival && intelligence.agents.length === 0) add("agents", "diplomacy", 34, { to: "spies" }, { kingdomId: rival.id });
  if (heirOf(campaign.dynasty) === null) add("heir", "dynasty", 84, { to: "heir" });
  return found.toSorted((a, b) => b.weight - a.weight || a.key.localeCompare(b.key));
}
function chanceOf(campaign: Campaign, id: KingdomId): number {
  const verdict = verdictFor(campaign, campaign.realm.playerId, id, "trade", null);
  return verdict ? chanceFrom(verdict) : 0;
}
