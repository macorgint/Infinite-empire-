import { expect, it } from "vitest";
import { advanceDay, startCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { bestSites, buildWork, citiesOf, foundCity, isSettled, peopleOf, tilesFor } from "@/core/cities";
import { ME, fresh, give, neighbours, world } from "@/core/realm/fixtures";
import { closeRoute, knownMarkets, marketOwner, openRoute, planRoute } from "@/core/trade";
import { openMap } from "@/core/trade/testing";
import type { Campaign } from "@/core/types";
import { createWorldIndex } from "@/core/world";
import { centerOf } from "@/core/world/hex";
import { createCivicPlan, createConvoys, summCells } from "./civicPlan";
import { createRouteLines } from "./routePlan";

const index = createWorldIndex(world);
const wealthy: Campaign = openMap({ ...fresh, stocks: { gold: 9_000, food: 9_000, water: 4_000, stone: 9_000, influence: 200, crystals: 60 } });
const must = (result: { ok: boolean }): Campaign => { if (!result.ok) throw new Error(JSON.stringify(result)); return (result as unknown as { campaign: Campaign }).campaign; };
const live = (campaign: Campaign, days: number) => { let next = campaign; for (let day = 0; day < days; day++) next = advanceDay(ignoring(next)).campaign; return next; };
const order = (campaign: Campaign) => {
  const orders = knownMarkets(campaign).filter(({ id }) => marketOwner(campaign, id) !== ME).map(({ id }) => ({ name: null, originId: null, siteId: id, exports: { good: "stone" as const, quantity: 40 }, imports: null, transport: "caravan" as const, guard: "escort" as const, merchantId: null, mode: "dedicated" as const }));
  return orders.map((one) => ({ one, plan: planRoute(campaign, one) })).filter(({ one, plan }) => plan !== null && openRoute(campaign, one).ok).toSorted((a, b) => a.plan!.path.length - b.plan!.path.length)[0]!.one;
};

it("une terre conquise accueille une ville, qui paraît sur la carte puis se peuple", () => {
  const land = neighbours.map((id) => Object.values(wealthy.realm.lands).find(({ ownerId }) => ownerId === id)!).find(({ id }) => bestSites(give(wealthy, id, ME), id, 1).length > 0)!;
  const taken = give(wealthy, land.id, ME);
  const [site] = bestSites(taken, land.id, 1);
  const founded = must(foundCity(taken, ME, site!.tile, "Kharune"));
  const city = citiesOf(founded, ME).find(({ name }) => name === "Kharune")!;
  expect(city.landId).toBe(land.id);
  const drawn = (campaign: Campaign) => createCivicPlan(campaign, index, "all").cities.find(({ id }) => id === city.id)!;
  expect(drawn(founded)).toMatchObject({ isOwn: true, isFounded: true, position: centerOf(site!.tile), look: { stage: 1, isRising: true } });
  let later = live(founded, city.ready);
  expect(isSettled(citiesOf(later, ME).find(({ id }) => id === city.id)!, later.day)).toBe(true);
  expect(drawn(later).look.isRising).toBe(false);
  later = live(must(buildWork(later, city.id, "workerHousing")), 120);
  expect(drawn(later).people).toBe(peopleOf(citiesOf(later, ME).find(({ id }) => id === city.id)!));
  expect(drawn(later).look.quarters).toContain("residential");
});

it("un champ de Summ se dessine sur sa case, et la carte colore chaque terre connue", () => {
  const memses = Object.values(wealthy.atlas.sites).find(({ tile }) => tile === wealthy.atlas.capitalTile)!.id;
  const [tile] = tilesFor(wealthy, memses, "summField");
  const sown = must(buildWork(wealthy, memses, "summField", tile));
  expect(createCivicPlan(sown, index, "all").works.find(({ type, isOwn }) => type === "summField" && isOwn)).toMatchObject({ position: centerOf(tile!), isBuilding: true });
  const colors = new Set(summCells(wealthy).map(({ color }) => color));
  expect(colors.size).toBeGreaterThan(2);
});

it("la caravane reste sur sa route, avance avec les jours et s'arrête avec eux", () => {
  let campaign = must(openRoute(wealthy, order(wealthy)));
  const [route] = campaign.trade.routes;
  const convoyIn = (now: Campaign) => createConvoys(now, index).find(({ owner }) => owner === "own")!;
  const places: number[] = [];
  for (let day = 0; day < 60 && campaign.trade.routes[0]?.stage !== "inbound"; day++) { campaign = live(campaign, 1); if (campaign.trade.routes[0]?.stage === "outbound") places.push(convoyIn(campaign).at); }
  expect(places.length).toBeGreaterThan(2);
  expect(places).toEqual([...places].sort((a, b) => a - b));
  expect(places.every((at) => at >= 0 && at <= route!.path.length - 1)).toBe(true);
  expect(convoyIn(campaign)).toMatchObject({ points: route!.path.map(centerOf) });
  // Sans jour nouveau, rien ne bouge : la place se lit dans la date.
  expect(createConvoys(campaign, index)).toEqual(createConvoys(campaign, index));
});

it("la route au sol survit à la route commerciale, et les convois étrangers suivent les leurs", () => {
  const open = must(openRoute(wealthy, order(wealthy)));
  const mine = (campaign: Campaign) => createCivicPlan(campaign, index, "all").roads.filter(({ isOwn }) => isOwn);
  expect(mine(open)).toHaveLength(1);
  const closed = closeRoute(open, open.trade.routes[0]!.id);
  expect(mine(closed).map(({ id, points }) => [id, points])).toEqual(mine(open).map(({ id, points }) => [id, points]));
  const later = openMap(live(wealthy, 200));
  const foreign = createConvoys(later, index).filter(({ owner }) => owner === "foreign");
  expect(foreign.length).toBeGreaterThan(0);
  expect(foreign.length).toBeLessThanOrEqual(14);
  for (const { routeId, points } of foreign) {
    expect(later.roads.list.find(({ id }) => id === `road-${routeId}`)!.tiles.map(centerOf)).toEqual(points);
    expect(createRouteLines(later, index, "trade", "all").find(({ id }) => id === routeId)?.points).toEqual(points);
  }
});

it("rien d'étranger ne se montre avant d'avoir été vu", () => {
  const blind = startCampaign(world);
  const plan = createCivicPlan(blind, index, "all");
  expect(plan.cities.length).toBeLessThan(createCivicPlan(openMap(blind), index, "all").cities.length);
  expect(createConvoys(blind, index).filter(({ owner }) => owner === "foreign")).toEqual([]);
});
