import { renameCapital } from "@/core/world/capital";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { advanceDay, advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { BIOMES, UNBUILDABLE } from "@/core/world/biomes";
import { hexDistance } from "@/core/world/hex";
import { openIncident, answerIncident, answersFor, banOf } from "@/core/covert";
import { planWeek } from "@/core/economy";
import { refreshBoons } from "@/core/empire/boons";
import { sign } from "@/core/realm";
import { ME, SEEDS, fresh, give, neighbours, worlds, world } from "@/core/realm/fixtures";
import { foreignKingdoms, landsOf } from "@/core/realm/query";
import { completeTech, pathTo } from "@/core/research";
import type { Campaign, CovertOperation, SummatLaw, WorkId } from "@/core/types";
import { accessTo, assignCaravan, caravanStatus, closeRoute, convoyOf, depart, fleetOf, freeCaravans, heldOf, knownMarkets, marketOwner, moveGood, openRoute, orderCapacity, planRoute, recallConvoy, repairCaravan, upgradeCaravan, type RouteOrder } from "@/core/trade";
import { openMap } from "@/core/trade/testing";
import {
  WORKS, administrativeCapacity, bestSites, buildWork, checkFounding, checkTile, checkWorkOrder, citiesOf, cityById, cityLines, foundCity, foundingCost, judgeSite, memsesId, moodFactors, peopleOf, reportCity, stageOf, synergyOf, tilesFor, upgradeWork, workDefinition,
} from "@/core/cities";
import { abandonRoad, layRoad, ownRoads, repairRoad, roadKind, roadState, upgradeRoad, editRoad } from "@/core/roads";
import {
  AFFAIRS, LAWS, SUMMAT_RECIPE, answerAffair, answerDelegation, crystalLedger, crystalsForSummat, demandFor, drawAffair, dueAffairs, industryOverview, isForbidden, leakOf, planPlants, reviewLaws, setLaw, setPolicy, setReserve, setStance, soilFor, summatAccess, viewDelegation, viewField,
} from "@/core/summat";

const must = <T extends { ok: boolean }>(result: T): Campaign => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return (result as unknown as { campaign: Campaign }).campaign;
};
const wealthy: Campaign = openMap({ ...fresh, stocks: { gold: 9_000, food: 9_000, water: 4_000, stone: 9_000, influence: 200, crystals: 60 } });
const home = wealthy.capital.provinceId;
const memses = memsesId(wealthy);
const site = bestSites(wealthy, home, 1)[0]!;
const live = (campaign: Campaign, days: number): Campaign => { let next = campaign; for (let day = 0; day < days; day++) next = advanceDay(ignoring(next)).campaign; return next; };
/** Ouvrages finis, sans attendre le chantier. */
const put = (campaign: Campaign, type: WorkId, more: { tile?: number | null; level?: number; cityId?: string } = {}): Campaign => ({
  ...campaign, cities: { ...campaign.cities, nextId: campaign.cities.nextId + 1, works: [...campaign.cities.works, {
    id: `work-${campaign.cities.nextId}`, type, cityId: more.cityId ?? memses, tile: more.tile ?? null, landId: home, level: more.level ?? 1, project: null, soil: 100, scale: type === "summatFacility" ? "commercial" : type === "summatRefinery" ? "industrial" : null, paused: false,
  }] },
});
const stock = (campaign: Campaign, summ: number, summat = 0): Campaign => ({ ...campaign, trade: { ...campaign.trade, goods: { ...campaign.trade.goods, summ, summat } } });
const field = tilesFor(wealthy, memses, "summField")[0]!;

describe("fonder une ville", () => {
  const founded = must(foundCity(wealthy, ME, site.tile, "Tesharet"));
  const city = citiesOf(founded, ME)[0]!;

  it("explique la valeur de chaque case et n'en propose aucune d'impossible", () => {
    expect(site.score).toBeGreaterThan(judgeSite(wealthy, tilesFor(wealthy, memses, "summField").at(-1)!).score - 60);
    expect(site.factors.length).toBeGreaterThan(3);
    expect(site.blocker).toBeNull();
    const sea = wealthy.atlas.ground.biome.findIndex((biome) => UNBUILDABLE.has(biome));
    expect(judgeSite(wealthy, sea)).toMatchObject({ rating: "unsuitable", blocker: "ground" });
    expect(judgeSite(wealthy, wealthy.atlas.capitalTile).blocker).toBe("occupied");
  });

  it("refuse une terre étrangère, une administration saturée et des réserves vides", () => {
    const abroad = landsOf(wealthy.realm, neighbours[0]!)[0]!;
    expect(checkFounding(wealthy, ME, bestSites(wealthy, abroad.id, 1)[0]?.tile ?? 0)).toMatchObject({ reason: "foreign" });
    expect(checkFounding({ ...wealthy, stocks: { ...wealthy.stocks, gold: 10 } }, ME, site.tile)).toMatchObject({ reason: "resources" });
    let full = founded;
    for (let extra = 0; extra < 9; extra++) full = { ...full, cities: { ...full.cities, list: [...full.cities.list, { ...city, id: `extra-${extra}`, tile: -10 - extra }] } };
    expect(["administration", "crowded"]).toContain(checkFounding(full, ME, bestSites(full, home, 5).at(-1)!.tile)?.reason);
    expect(administrativeCapacity(wealthy)).toBeGreaterThanOrEqual(1);
  });

  it("se paie, prend des habitants à la province, paraît sur la carte et garde son identifiant", () => {
    const cost = foundingCost(wealthy, ME, site);
    expect(founded.stocks.gold).toBe(wealthy.stocks.gold - cost.gold!);
    expect(founded.realm.lands[home]!.population).toBe(wealthy.realm.lands[home]!.population - 500);
    expect(founded.atlas.sites[city.id]).toMatchObject({ name: "Tesharet", tile: site.tile, kind: "settlement" });
    expect(founded.realm.lands[home]!.ownerId).toBe(ME);
    // Une ville en chantier n'accepte encore rien.
    expect(checkWorkOrder(founded, city.id, "workerHousing")).toEqual({ reason: "building" });
    const settled = live(founded, city.ready - founded.day);
    expect(settled.journal.entries.some(({ kind }) => kind === "citySettled")).toBe(true);
    const reread = decodeCampaign(encodeCampaign(settled), world).campaign;
    expect(reread.cities).toEqual(settled.cities);
    expect(reread.atlas.sites[city.id]).toEqual(settled.atlas.sites[city.id]);
  });

  it("grandit quand on y bâtit, et change d'âge", () => {
    let next = live(founded, city.ready);
    const ground = tilesFor(next, city.id, "agriculturalEstate")[0]!;
    next = must(buildWork(next, city.id, "workerHousing"));
    next = must(buildWork(next, city.id, "agriculturalEstate", ground));
    expect(checkWorkOrder(next, city.id, "royalMarket")).toEqual({ reason: "busy" });
    next = live(next, 30);
    expect(reportCity(next, city.id).yields.food).toBeGreaterThan(0);
    expect(cityLines(next, "food").yields).toBeGreaterThan(0);
    expect(planWeek(next).lines.some(({ source, amount }) => source === "cities" && amount > 0)).toBe(true);
    for (const type of ["royalMarket", "templeOfNephar", "resourceWorkshop", "ceremonialPlaza"] as const) next = put(next, type, { cityId: city.id });
    const before = peopleOf(cityById(next, city.id)!);
    next = live(next, 300);
    const now = cityById(next, city.id)!;
    expect(peopleOf(now)).toBeGreaterThan(before * 1.4);
    expect(now.satisfaction).toBeGreaterThan(55);
    const crowded = { ...next, cities: { ...next.cities, list: next.cities.list.map((other) => (other.id === city.id ? { ...other, people: { ...other.people, workers: 6_000 }, homes: 9_000 } : other)) } };
    expect(stageOf(next, now)).toBeLessThan(3);
    expect(stageOf(crowded, cityById(crowded, city.id)!)).toBeGreaterThanOrEqual(2);
  });

  it("souffre quand on la néglige : le logement et les services manquent, la satisfaction baisse", () => {
    const settled = live(founded, city.ready);
    const packed = { ...settled, cities: { ...settled.cities, list: settled.cities.list.map((other) => (other.id === city.id ? { ...other, people: { ...other.people, workers: 4_000 } } : other)) } };
    const report = reportCity(packed, city.id);
    expect(report.warnings).toEqual(expect.arrayContaining(["housing", "services"]));
    expect(moodFactors(packed, cityById(packed, city.id)!, report).find(({ id }) => id === "housing")!.points).toBeLessThan(0);
    const later = live(packed, 100);
    expect(cityById(later, city.id)!.satisfaction).toBeLessThan(cityById(packed, city.id)!.satisfaction);
    expect(peopleOf(cityById(later, city.id)!)).toBeLessThan(peopleOf(cityById(packed, city.id)!));
  });

  it("tire parti de ses voisinages, et chaque ouvrage a une fonction", () => {
    const paired = put(put(live(founded, city.ready), "royalMarket", { cityId: city.id }), "caravanserai", { cityId: city.id });
    expect(synergyOf(paired.cities.works, { type: "royalMarket" })).toBe(15);
    for (const { id, yields, effects, category } of WORKS) if (category !== "summ" && category !== "summat") expect([id, Object.keys(yields).length + Object.keys(effects).length > 0]).toEqual([id, true]);
  });

  it("demande un rivage à un port et une étape à un chantier avancé", () => {
    const settled = live(founded, city.ready);
    expect(checkWorkOrder(settled, city.id, "tradeExchange")?.reason).toMatch(/stage|after/);
    // Depuis la version 12, Memses bâtit les mêmes ouvrages que les autres villes, sauf ceux que la couronne y tient déjà.
    expect(checkWorkOrder(settled, memses, "academy")?.reason).toMatch(/technology|after|stage/);
    expect(checkWorkOrder(settled, memses, "royalMarket")).toEqual({ reason: "crown", type: "market" });
  });
});

describe("les autres civilisations", () => {
  it("ont des villes dès le premier jour, les développent, en fondent et tracent des routes", () => {
    let next = fresh;
    const before = next.cities.list.length;
    expect(before).toBe(foreignKingdoms(fresh.realm).length);
    for (let week = 0; week < 90; week++) next = advanceWeek(ignoring(next)).campaign;
    const abroad = next.cities.list.filter((city) => city.origin === "founded" && next.realm.lands[city.landId]!.ownerId !== ME);
    expect(abroad.length).toBeGreaterThan(0);
    expect(next.cities.works.length).toBeGreaterThan(before);
    expect(next.roads.list.some(({ ownerId }) => ownerId !== ME)).toBe(true);
    for (const { tile } of abroad) for (const other of next.cities.list) if (other.tile !== tile) expect(hexDistance(tile, other.tile)).toBeGreaterThanOrEqual(3);
  }, 30_000);
});

const near = knownMarkets(wealthy).filter(({ id }) => accessTo(wealthy, marketOwner(wealthy, id)) === "open").toSorted((a, b) => planRoute(wealthy, order(a.id))!.days - planRoute(wealthy, order(b.id))!.days);
function order(siteId: string, more: Partial<RouteOrder> = {}): RouteOrder { return { siteId, exports: { good: "stone", quantity: 100 }, imports: null, transport: "caravan", guard: "none", merchantId: null, ...more }; }
const ready = (campaign: Campaign): Campaign => ({ ...campaign, trade: { ...campaign.trade, routes: campaign.trade.routes.map((route) => ({ ...route, ready: campaign.day, arrives: campaign.day })) }, roads: { ...campaign.roads, list: campaign.roads.list.map((road) => ({ ...road, ready: Math.min(road.ready, campaign.day) })) } });
const opened = ready(must(openRoute(wealthy, order(near[0]!.id))));
const calm = (campaign: Campaign): Campaign => ({ ...campaign, atlas: { ...campaign.atlas, hazards: campaign.atlas.hazards.map(() => 0) } });

describe("routes tracées", () => {
  const road = ownRoads(opened)[0]!;
  const [route] = opened.trade.routes;

  it("confirme une route : elle est tracée, tuile par tuile, et la caravane suit exactement ce tracé", () => {
    expect(road.tiles[0]).toBe(wealthy.atlas.capitalTile);
    expect(road.tiles.at(-1)).toBe(near[0]!.tile);
    expect(route!.path).toEqual(road.tiles);
    for (let step = 1; step < road.tiles.length; step++) expect(hexDistance(road.tiles[step - 1]!, road.tiles[step]!)).toBe(1);
    expect(road.tiles.some((tile) => ["ocean", "sea"].includes(BIOMES[opened.atlas.ground.biome[tile]!]!))).toBe(false);
    expect(decodeCampaign(encodeCampaign(opened), world).campaign.roads).toEqual(opened.roads);
  });

  it("reste sur la carte quand la route commerciale ferme, puis resert sans être payée deux fois", () => {
    const closed = closeRoute(opened, route!.id);
    expect(closed.trade.routes).toHaveLength(0);
    expect(ownRoads(closed)).toHaveLength(1);
    expect(roadState(closed, ownRoads(closed)[0]!)).toBe("inactive");
    const again = must(openRoute(closed, order(near[0]!.id)));
    expect(ownRoads(again)).toHaveLength(1);
    // La caravane rendue libre reprend du service : rien d'autre à payer que le voyage.
    expect(fleetOf(again)).toHaveLength(1);
    expect(wealthy.stocks.gold - opened.stocks.gold).toBeGreaterThan(closed.stocks.gold - again.stocks.gold);
  });

  it("s'améliore, s'use, se répare et s'abandonne", () => {
    const paved = must(upgradeRoad(opened, road.id, "surfaces"));
    expect([roadKind(road), roadKind(ownRoads(paved)[0]!)]).toEqual(["track", "reinforced"]);
    expect(planRoute(paved, order(near[0]!.id))!.days).toBeLessThanOrEqual(planRoute(opened, order(near[0]!.id))!.days);
    expect(upgradeRoad(opened, road.id, "infrastructure")).toMatchObject({ ok: false, refusal: { reason: "technology" } });
    const worn = editRoad(opened, road.id, { condition: 20 });
    expect(roadState(worn, ownRoads(worn)[0]!)).toBe("damaged");
    expect(ownRoads(must(repairRoad(worn, road.id)))[0]!.condition).toBe(100);
    const left = abandonRoad(closeRoute(opened, route!.id), road.id);
    expect(roadState(left, ownRoads(left)[0]!)).toBe("abandoned");
    // Une route en service ne s'abandonne pas.
    expect(abandonRoad(opened, road.id)).toBe(opened);
  });

  it("prend l'allure de son transport", () => {
    expect((["caravan", "rail", "hover", "air"] as const).map((transport) => roadKind({ transport, upgrades: [] }))).toEqual(["track", "cargo", "hover", "elevated"]);
    expect(layRoad(opened, ME, road.tiles.toReversed(), "caravan", 0).roads.list).toHaveLength(opened.roads.list.length);
  });
});

describe("caravanes possédées", () => {
  const [route] = opened.trade.routes;
  const caravan = convoyOf(opened, route!.id)[0]!;

  it("ouvre une route avec une vraie caravane, dont l'état se lit jour après jour", () => {
    expect(caravan).toMatchObject({ transport: "caravan", mode: "dedicated", routeId: route!.id });
    const states = new Set<string>();
    let next = depart(calm(opened), route!.id);
    for (let day = 0; day < route!.days * 2 + 6; day++) { states.add(caravanStatus(next, convoyOf(next, route!.id)[0] ?? caravan)); next = advanceDay(ignoring(next)).campaign; }
    expect([...states]).toEqual(expect.arrayContaining(["departing", "travelling", "returning"]));
    expect(next.trade.fleet.caravans[0]!.trips).toBeGreaterThan(0);
  });

  it("limite le volume à ce que portent les caravanes", () => {
    const idle = closeRoute(opened, route!.id);
    const one = orderCapacity(idle, order(near[0]!.id, { caravanIds: [caravan.id] }));
    const strong = must(upgradeCaravan(idle, caravan.id));
    expect(orderCapacity(strong, order(near[0]!.id, { caravanIds: [caravan.id] }))).toBeGreaterThan(one);
  });

  it("rend une caravane flexible à son dépôt, et la confie à une autre route", () => {
    const flexible: Campaign = { ...opened, trade: { ...opened.trade, fleet: { ...opened.trade.fleet, caravans: [{ ...caravan, mode: "flexible" }] } } };
    let next = depart(calm(flexible), route!.id);
    expect(freeCaravans(next)).toHaveLength(0);
    next = live(next, next.trade.routes[0]!.days * 2 + 3);
    expect(freeCaravans(next).map(({ id }) => id)).toEqual([caravan.id]);
    expect(next.trade.routes[0]).toMatchObject({ stage: "waiting", waiting: "caravan" });
    const second = must(openRoute(next, order(near[1]!.id, { caravanIds: [caravan.id] })));
    expect(fleetOf(second)).toHaveLength(1);
    expect(convoyOf(second, second.trade.routes.at(-1)!.id)[0]!.id).toBe(caravan.id);
    expect(must(assignCaravan(next, caravan.id, route!.id)).trade.fleet.caravans[0]!.routeId).toBe(route!.id);
  });

  it("se rappelle en chemin avec sa cargaison, et se répare", () => {
    let next = live(depart(calm(opened), route!.id), 2);
    const left = next.stocks.stone;
    next = must(recallConvoy(next, route!.id));
    expect(assignCaravan(next, caravan.id, null)).toMatchObject({ ok: false, refusal: { reason: "travelling" } });
    next = live(next, 4);
    expect(freeCaravans(next)).toHaveLength(1);
    expect(next.stocks.stone).toBeGreaterThanOrEqual(left + 95);
    const worn: Campaign = { ...next, trade: { ...next.trade, fleet: { ...next.trade.fleet, caravans: [{ ...next.trade.fleet.caravans[0]!, condition: 30 }] } } };
    expect(caravanStatus(must(repairCaravan(worn, caravan.id)), must(repairCaravan(worn, caravan.id)).trade.fleet.caravans[0]!)).toBe("repairing");
  });
});

describe("Summ, Cristal et Summat", () => {
  it("le Summ ne pousse que sur une terre rare, et chaque case dit pourquoi", () => {
    for (const seed of SEEDS) {
      const campaign = startCampaign(worlds.get(seed)!);
      const land = campaign.atlas.provinces.flatMap((id, tile) => (id ? [tile] : []));
      const good = land.filter((tile) => ["exceptional", "highly", "suitable"].includes(soilFor(campaign, tile).rating));
      expect(good.length / land.length).toBeLessThan(0.2);
      expect(tilesFor(campaign, memsesId(campaign), "summField").length).toBeGreaterThan(0);
    }
    const barren = wealthy.atlas.provinces.findIndex((id, tile) => id === home && soilFor(wealthy, tile).rating === "unsuitable" && !UNBUILDABLE.has(wealthy.atlas.ground.biome[tile]!));
    expect(soilFor(wealthy, field).factors.length).toBeGreaterThan(4);
    if (barren >= 0 && hexDistance(barren, wealthy.atlas.capitalTile) <= 3) expect(checkTile(wealthy, memses, "summField", barren)?.reason).toMatch(/summGround|tileTaken/);
  });

  it("un champ donne du Summ, jamais de Summat", () => {
    const farm = put(wealthy, "summField", { tile: field });
    expect(viewField(farm, farm.cities.works[0]!).harvest).toBeGreaterThan(0);
    const later = live(farm, 30);
    expect(heldOf(later, "summ")).toBeGreaterThan(0);
    expect(heldOf(later, "summat")).toBe(0);
  });

  it("une usine a besoin des deux matières, et les consomme dans la proportion de la recette", () => {
    const plant = put(wealthy, "summatFacility");
    expect(planPlants(stock(plant, 0))[0]).toMatchObject({ status: "noSumm", output: 0 });
    expect(planPlants({ ...stock(plant, 40), stocks: { ...plant.stocks, crystals: 0 } })[0]).toMatchObject({ status: "noCrystals", output: 0 });
    const fed = stock({ ...plant, industry: { ...plant.industry, domestic: false, networks: "crackdown" } }, 40);
    const [view] = planPlants(fed);
    expect(view!.status).toBe("working");
    expect(view!.uses.summ).toBeCloseTo(view!.batches * SUMMAT_RECIPE.summ, 0);
    expect(planWeek(fed).lines.find(({ source, resource }) => source === "summatWorks" && resource === "crystals")!.amount).toBeCloseTo(-view!.uses.crystals, 5);
    const later = live(fed, 10);
    expect(heldOf(later, "summ")).toBeCloseTo(40 - view!.uses.summ, 1);
    expect(later.industry.history.at(-1)).toMatchObject({ summat: view!.output, crystals: view!.uses.crystals });
    expect(heldOf(later, "summat")).toBeGreaterThan(0);
  });

  it("aucune autre voie ne crée de Summat : ni atelier, ni achat, ni affaire secrète sans stock", () => {
    for (const { id, yields } of WORKS) expect([id, "summat" in yields || "summ" in yields]).toEqual([id, false]);
    const idle = live(wealthy, 60);
    expect([heldOf(idle, "summ"), heldOf(idle, "summat")]).toEqual([0, 0]);
  });

  it("ne touche jamais aux cristaux réservés, et prévient avant la pénurie", () => {
    const plant = stock(put(wealthy, "summatFacility"), 40);
    const kept = setReserve(plant, "research", 60);
    expect(crystalsForSummat(kept)).toBe(0);
    expect(planPlants(kept)[0]!.status).toBe("noCrystals");
    expect(crystalLedger(kept, 0)).toMatchObject({ isShort: true, research: 60 });
    const thin = { ...plant, stocks: { ...plant.stocks, crystals: 3 } };
    expect(crystalLedger(thin, 0).weeksLeft).toBeLessThanOrEqual(3);
    expect(dueAffairs(thin, { hardened: null, arrived: null, crystalIncome: 0 }).some(({ kind }) => kind === "crystalShortage")).toBe(true);
  });

  it("les techniques changent vraiment la récolte et le rendement", () => {
    let wise = put(put(wealthy, "summField", { tile: field }), "summatFacility");
    const before = [viewField(wise, wise.cities.works[0]!).harvest, planPlants(stock(wise, 40))[0]!.bonus];
    for (const tech of ["summCultivation", "summatProcessing"] as const) for (const id of [...pathTo(wise, tech), tech]) wise = completeTech(wise, id);
    wise = refreshBoons(wise);
    expect(viewField(wise, wise.cities.works[0]!).harvest).toBeGreaterThan(before[0]!);
    expect(planPlants(stock(wise, 40))[0]!.bonus).toBeGreaterThan(before[1]!);
    expect(checkWorkOrder(wealthy, memses, "summatRefinery")).toMatchObject({ reason: "technology" });
  });
});

/** Une délégation d'un royaume dont la loi est fixée. */
const buyer = marketOwner(wealthy, near[0]!.id) ?? marketOwner(wealthy, near.find(({ id }) => marketOwner(wealthy, id))!.id)!;
const town = knownMarkets(wealthy).find(({ id }) => marketOwner(wealthy, id) === buyer)!;
const under = (law: SummatLaw): Campaign => {
  const campaign = stock(put(setLaw(wealthy, buyer, law), "summatFacility"), 40, 20);
  return { ...campaign, industry: { ...campaign.industry, delegations: [{ id: "delegation-1", kingdomId: buyer, siteId: town.id, merchant: "Oru", quantity: 6, price: 110, deliveries: 4, interval: 60, since: 0, until: 40 }] } };
};

describe("lois et marchés", () => {
  it.each(SEEDS)("chaque royaume a sa loi : la majorité interdit, il reste toujours où vendre (%s)", (seed) => {
    const { industry, realm } = startCampaign(worlds.get(seed)!);
    const laws = Object.values(industry.laws).map(({ status }) => status);
    expect(laws).toHaveLength(foreignKingdoms(realm).length);
    expect(laws.filter(isForbidden).length).toBeGreaterThan(laws.length / 2);
    expect(laws.some((law) => law === "legal" || law === "restricted")).toBe(true);
    expect(new Set(laws).size).toBeGreaterThanOrEqual(3);
  });

  it("la loi, le traité et l'Autorité décident de l'accès officiel", () => {
    const at = (law: SummatLaw) => summatAccess(setLaw(wealthy, buyer, law), buyer);
    expect(LAWS.map(at)).toEqual(["open", "treaty", "treaty", "forbidden", "forbidden"]);
    const treaty = sign(setLaw(wealthy, buyer, "controlled"), "trade", [ME, buyer]);
    expect(summatAccess(treaty, buyer)).toBe("authority");
    expect(summatAccess(put(treaty, "summatAuthority"), buyer)).toBe("open");
    expect(banOf(setLaw(wealthy, buyer, "prohibited"), buyer, "summat")).toBe("law");
    expect(banOf(setLaw(wealthy, buyer, "legal"), buyer, "summat")).toBeNull();
  });

  it("interdire ne supprime pas la demande", () => {
    const legal = demandFor(setLaw(wealthy, buyer, "legal"), buyer).score;
    const banned = demandFor(setLaw(wealthy, buyer, "prohibited"), buyer).score;
    expect(banned).toBeLessThan(legal);
    expect(banned).toBeGreaterThan(0);
  });

  it("une délégation légale devient un contrat, une route et une livraison ; une délégation interdite ne le peut pas", () => {
    const legal = under("legal");
    expect(viewDelegation(legal, legal.industry.delegations[0]!)).toMatchObject({ isLegal: true, revenue: 660, total: 2_640 });
    const signed = must(answerDelegation(legal, "delegation-1", "official"));
    expect(signed.trade.agreements.at(-1)).toMatchObject({ good: "summat", quantity: 6, kingdomId: buyer });
    expect(signed.trade.routes.at(-1)!.exports).toEqual({ good: "summat", quantity: 6 });
    let next = calm(ready(signed));
    for (let day = 0; day < 80 && next.industry.history.every(({ exported }) => exported === 0) && next.industry.week.exported === 0; day++) next = advanceDay(ignoring(next)).campaign;
    expect([...next.industry.history, next.industry.week].reduce((sum, { exported }) => sum + exported, 0)).toBeGreaterThan(0);

    const banned = under("illegal");
    expect(viewDelegation(banned, banned.industry.delegations[0]!)).toMatchObject({ isLegal: false, risks: expect.arrayContaining(["seizure", "diplomacy"]) });
    expect(answerDelegation(banned, "delegation-1", "official")).toMatchObject({ ok: false, refusal: { reason: "summatLaw", law: "illegal", access: "forbidden" } });
    const secret = must(answerDelegation(banned, "delegation-1", "covert"));
    expect(secret.covert.offers.at(-1)).toMatchObject({ good: "summat", sponsored: true });
    expect(must(answerDelegation(banned, "delegation-1", "refuse")).industry.delegations).toHaveLength(0);
  });

  it("une politique coûte de l'influence, dure une saison et change les fuites", () => {
    const base = under("illegal");
    const strict = must(setPolicy(base, "strict"));
    expect(strict.stocks.influence).toBe(base.stocks.influence - 8);
    expect(leakOf(strict).units).toBeLessThan(leakOf(base).units);
    expect(leakOf(setStance(base, "tolerate")).units).toBeGreaterThan(leakOf(base).units);
    expect(leakOf(setStance(base, "crackdown")).units).toBeLessThan(leakOf(base).units);
    expect(setPolicy({ ...strict, day: strict.day + 10, industry: { ...strict.industry, decided: 5 } }, "expansion")).toMatchObject({ ok: false, refusal: { reason: "held" } });
  });

  it("les quotas retiennent les caravanes officielles", () => {
    const quota: Campaign = { ...under("legal"), industry: { ...under("legal").industry, policy: "quotas", quota: 3 } };
    const signed = ready(must(answerDelegation(quota, "delegation-1", "official")));
    expect(depart(signed, signed.trade.routes.at(-1)!.id).trade.routes.at(-1)).toMatchObject({ stage: "waiting", waiting: "quota" });
  });

  it("les cours revoient leurs lois, surtout après des saisies", () => {
    let next = under("controlled");
    const seen = new Set<SummatLaw>();
    for (let week = 1; week < 400; week++) { next = reviewLaws({ ...next, day: week * 10 }).campaign; for (const { status } of Object.values(next.industry.laws)) seen.add(status); }
    expect(seen.size).toBeGreaterThan(2);
  });
});

const convoy = (campaign: Campaign, quantity: number): CovertOperation => ({ id: "run-1", siteId: town.id, kingdomId: buyer, side: "sell", good: "summat", quantity, price: 150, until: 99, agentId: null, transport: "caravan", route: "direct", care: "quick", risk: 60, stage: "outbound", path: [campaign.atlas.capitalTile, town.tile], days: 5, start: 0, arrives: 5, spent: 0, proceeds: 0 });

describe("contrebande et accusations", () => {
  it("une saisie accuse sur des preuves, et n'accuse pas toujours l'État", () => {
    const claims = new Set<string>();
    for (let day = 0; day < 60; day++) {
      const caught = openIncident({ ...under("illegal"), day, covert: { ...wealthy.covert, nextId: day + 1 } }, convoy(wealthy, 6), day % 2 ? "network" : "state");
      const incident = caught.covert.incidents.at(-1)!;
      expect(incident.evidence).toBeGreaterThanOrEqual(5);
      claims.add(incident.claim!);
    }
    expect(claims.size).toBeGreaterThan(1);
  });

  it("offre treize réponses dont cinq propres au Summat, et chacune a sa conséquence", () => {
    let opened = openIncident(under("illegal"), convoy(wealthy, 20), "merchants");
    for (let id = 2; opened.covert.incidents.at(-1)!.answerBy === null && id < 30; id++) opened = openIncident({ ...under("illegal"), covert: { ...wealthy.covert, nextId: id } }, convoy(wealthy, 20), "merchants");
    const incident = opened.covert.incidents.at(-1)!;
    expect(answersFor(incident)).toHaveLength(13);
    expect(answersFor({ good: "relics" })).toHaveLength(8);
    const answer = (id: "cooperate" | "punish" | "restrict" | "defend" | "persist") => must(answerIncident(opened, incident.id, id));
    expect(answer("restrict").industry.policy).toBe("strict");
    expect(answer("punish").industry.networks).toBe("crackdown");
    expect(answer("defend").covert.incidents.at(-1)!.answerBy).toBeNull();
    expect(["forgiven", "scandal"]).toContain(answer("persist").covert.incidents.at(-1)!.outcome);
    expect(answer("cooperate").stocks.influence).toBeLessThan(opened.stocks.influence);
  });

  it("les réseaux privés prennent du stock et finissent par être découverts", () => {
    let next = setStance(under("illegal"), "tolerate");
    next = { ...next, industry: { ...next.industry, policy: "expansion", delegations: [] } };
    for (let week = 0; week < 80 && next.industry.incidents === 0; week++) next = live(stock({ ...next, stocks: { ...next.stocks, crystals: 50 } }, 40, 30), 10);
    expect(next.industry.incidents).toBeGreaterThan(0);
    expect(next.industry.exposed.length).toBeGreaterThan(0);
    expect(next.covert.incidents.some(({ origin }) => origin === "network" || origin === "merchants")).toBe(true);
  }, 30_000);
});

describe("affaires de l'industrie", () => {
  it("naissent de l'état du monde et chaque choix a un effet, silence compris", () => {
    expect(dueAffairs(wealthy, { hardened: null, arrived: null, crystalIncome: 5 })).toEqual([]);
    const crisis = drawAffair(under("illegal"), { hardened: buyer, arrived: null, crystalIncome: 5 });
    expect(crisis.industry.affairs[0]).toMatchObject({ kind: "prohibitionCrisis", kingdomId: buyer });
    for (const [kind, choices] of Object.entries(AFFAIRS)) {
      expect(Object.keys(choices.at(-1)!.cost)).toEqual([]);
      const base = under("illegal");
      const open: Campaign = { ...base, industry: { ...base.industry, affairs: [{ id: "a", kind: kind as keyof typeof AFFAIRS, kingdomId: buyer, day: 0, until: 40 }] } };
      for (const { id } of choices) expect(must(answerAffair(open, "a", id)).industry.affairs).toHaveLength(0);
    }
  });
  it("le tableau de l'industrie dit la même chose que la partie", () => {
    const campaign = put(under("legal"), "summField", { tile: field });
    const view = industryOverview(campaign, planWeek(campaign).flows.crystals.income);
    expect(view.summat.held).toBe(20);
    expect(view.harvest).toBeGreaterThan(0);
    expect(view.production).toBeGreaterThan(0);
    expect(view.markets.find(({ kingdomId }) => kingdomId === buyer)!.law).toBe("legal");
  });
});

describe("sauvegardes de la version 10", () => {
  for (const name of ["v10-commercial", "v10-scientific"]) {
    it(`${name} garde tout, reçoit routes, caravanes et villes, et continue`, () => {
      const text = gunzipSync(readFileSync(new URL(`./campaign/saves/${name}.json.gz`, import.meta.url))).toString("utf8");
      const old = JSON.parse(renameCapital(text)) as Campaign;
      const { campaign, isCivilized, isEnlarged, isMended } = decodeCampaign(text, world);
      expect([isCivilized, isEnlarged, isMended]).toEqual([true, false, false]);
      for (const key of ["day", "stocks", "capital", "economy", "research", "covert", "aims", "journal", "exploration", "realm", "worldSeed", "nextId"] as const) expect(campaign[key]).toEqual(old[key]);
      // Les gens et les maisons d'hier restent mot pour mot ; la version 15 leur ajoute les maisons qui manquaient.
      expect(campaign.dynasty.characters).toMatchObject(old.dynasty.characters);
      for (const key of ["house", "reigns", "court", "heirId", "chronicle"] as const) expect(campaign.dynasty[key], key).toEqual(old.dynasty[key]);
      expect(campaign.families.houses).toMatchObject(old.families.houses);
      expect(campaign.trade).toMatchObject(old.trade as object);
      for (const route of campaign.trade.routes) {
        expect(convoyOf(campaign, route.id)).toHaveLength(1);
        expect(ownRoads(campaign).some(({ tiles }) => tiles.length === route.path.length && [tiles[0], tiles.at(-1)].includes(route.path.at(-1)!))).toBe(true);
      }
      expect(campaign.cities.list.length).toBeGreaterThan(0);
      expect(heldOf(campaign, "summat")).toBe(0);
      const earned = campaign.trade.routes.map(({ trips }) => trips);
      const later = live(campaign, 80);
      if (earned.length > 0) expect(later.trade.routes.concat().length + later.trade.closed.length).toBeGreaterThan(0);
      expect(decodeCampaign(encodeCampaign(later), world).campaign.cities).toEqual(later.cities);
    });
  }

  it("rebaptise une ancienne « plantation de Summat » en champ de Summ, et répare une section abîmée sans toucher au reste", () => {
    const farm = put(put(wealthy, "summField", { tile: field }), "summatFacility");
    const raw = JSON.parse(encodeCampaign(farm)) as { cities: { works: { type: string }[] }; trade: { goods: Record<string, number> } };
    raw.cities.works[0]!.type = "summatPlantation";
    raw.trade.goods.rawSummat = 7;
    const read = decodeCampaign(JSON.stringify(raw), world).campaign;
    expect(read.cities.works.map(({ type }) => type)).toEqual(["summEstate", "summatFacility"]);
    expect(heldOf(read, "summ")).toBe(7);
    const broken = decodeCampaign(JSON.stringify({ ...JSON.parse(encodeCampaign(opened)), industry: { nextId: "x" } }), world);
    expect(broken.isMended).toBe(true);
    expect(broken.campaign.stocks).toEqual(opened.stocks);
    expect(broken.campaign.trade.routes).toEqual(opened.trade.routes);
  });
});

it("une province conquise garde ses villes, et en change de maître", () => {
  const other = foreignKingdoms(wealthy.realm).find(({ id }) => citiesOf(wealthy, id).length > 0)!;
  const [city] = citiesOf(wealthy, other.id);
  const taken = give(wealthy, city!.landId, ME);
  expect(citiesOf(taken, ME).map(({ id }) => id)).toContain(city!.id);
  expect(moveGood(taken, "summ", 5).trade.goods.summ).toBe(5);
  expect(must(upgradeWork(put(wealthy, "summatStorage"), "work-1")).cities.works[0]!.project!.targetLevel).toBe(2);
  expect(workDefinition("summatFacility").category).toBe("summat");
});
