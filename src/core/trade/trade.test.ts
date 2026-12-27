import { describe, expect, it } from "vitest";
import { advanceDay, advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { planWeek } from "@/core/economy";
import { availablePeople, dutyOf } from "@/core/empire/duties";
import { declareWar, relationFactors, sign } from "@/core/realm";
import { ME, fresh, muster, world } from "@/core/realm/fixtures";
import { completeTech, pathTo } from "@/core/research";
import type { Agreement, Campaign, CaravanRoute, Load } from "@/core/types";
import {
  ADVANCED_GOODS, CATALOGUE, GOOD_IDS, NO_TRADE, RECIPES, acceptOffer, accessTo, availableMerchants, checkRoute, closeRoute, commercialReputation, cycleDays, demandAt, depart, dependenceOf, feeOf, heldOf, homeWorth, judgeProposal,
  knownMarkets, lineSlots, marketOwner, maxRoutes, openPost, openRoute, pauseRoute, placeOf, planRoute, pressKingdom, priceAt, privateTrade, proposeContract, readLines, sanction, sellAtHome, setCustoms, setLine, tollOf, toggleEmbargo, travelDays,
  acceptProposal, declineProposal, orderOfProposal, routeStatus, securityOf,
  type RouteOrder,
} from ".";
import { openMap } from "./testing";

const rich: Campaign = openMap({ ...fresh, stocks: { gold: 6_000, food: 6_000, water: 2_000, stone: 6_000, influence: 400, crystals: 120 }, trade: { ...NO_TRADE, goods: { goldwork: 60, textiles: 60, components: 60 } } });
const near = knownMarkets(rich).filter(({ id }) => accessTo(rich, marketOwner(rich, id)) === "open").toSorted((a, b) => planRoute(rich, order(a.id))!.days - planRoute(rich, order(b.id))!.days)[0]!;
const partner = marketOwner(rich, near.id)!;
function order(siteId: string, more: Partial<RouteOrder> = {}): RouteOrder {
  return { siteId, exports: { good: "goldwork", quantity: 10 }, imports: null, transport: "caravan", guard: "none", merchantId: null, ...more };
}
const must = <T extends { ok: boolean }>(result: T): Extract<T, { ok: true }>["campaign" & keyof Extract<T, { ok: true }>] => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return (result as never as { campaign: never }).campaign;
};
/** Ouvre une route dont les étapes sont déjà bâties, pour suivre ses caravanes dès le premier jour. */
const open = (campaign: Campaign, more: Partial<RouteOrder> = {}): Campaign => {
  const built = must(openRoute(campaign, order(near.id, more)));
  const { id } = built.trade.routes.at(-1)!;
  return depart({ ...built, trade: { ...built.trade, routes: built.trade.routes.map((held) => (held.id === id ? { ...held, ready: built.day, arrives: built.day } : held)) } }, id);
};
const live = (campaign: Campaign, days: number, watch: (campaign: Campaign) => void = () => undefined): Campaign => {
  let next = campaign;
  for (let day = 0; day < days; day++) {
    next = advanceDay(ignoring(next)).campaign;
    watch(next);
  }
  return next;
};
/** Le même monde, aux pistes sûres : le danger y reste au plus bas. */
const calm = (campaign: Campaign): Campaign => ({ ...campaign, atlas: { ...campaign.atlas, hazards: campaign.atlas.hazards.map(() => 0) } });
const route = (campaign: Campaign, rank = 0): CaravanRoute => campaign.trade.routes[rank]!;

describe("marchandises et ateliers", () => {
  it("garde les ressources dans les réserves et le reste à l'entrepôt, sans double compte", () => {
    for (const id of GOOD_IDS) expect(heldOf(rich, id)).toBe(CATALOGUE[id].class === "basic" ? rich.stocks[id as "food"] : (rich.trade.goods[id as "alloys"] ?? 0));
    expect(ADVANCED_GOODS.some((id) => id in rich.stocks)).toBe(false);
  });

  it("transforme chaque semaine des matières comptées au bilan, et s'arrête quand elles manquent", () => {
    const ready = { ...setLine(rich, 0, "components"), trade: { ...rich.trade, lines: ["components" as const], goods: {} } };
    const { flows } = planWeek(ready);
    const idle = planWeek({ ...ready, trade: { ...ready.trade, lines: [] } });
    expect(flows.stone.net).toBeCloseTo(idle.flows.stone.net - RECIPES.components!.input.stone!, 5);
    expect(advanceWeek(ready).campaign.trade.goods.components).toBe(RECIPES.components!.output);
    const poor = { ...ready, stocks: { ...ready.stocks, stone: 5 } };
    expect(readLines(poor)[0]!.state).toBe("short");
    expect(advanceWeek(poor).campaign.trade.goods.components ?? 0).toBe(0);
  });

  it("demande une technique pour les produits avancés", () => {
    expect(setLine(rich, 0, "alloys")).toBe(rich);
    const taught = pathTo(rich, "ceramicAlloys").reduce(completeTech, rich);
    expect(setLine(taught, 0, "alloys").trade.lines[0]).toBe("alloys");
    expect(lineSlots(rich)).toBeGreaterThan(0);
  });

  it("vend à Memphis à moindre prix, et fait baisser ce prix", () => {
    const sold = must(sellAtHome(rich, "goldwork", 20));
    expect(sold.trade.goods.goldwork).toBe(40);
    expect(sold.stocks.gold).toBeGreaterThan(rich.stocks.gold);
    const again = must(sellAtHome(sold, "goldwork", 20));
    expect(again.stocks.gold - sold.stocks.gold).toBeLessThan(sold.stocks.gold - rich.stocks.gold);
  });
});

describe("routes et caravanes", () => {
  it("suit un vrai chemin de la carte, de Memphis à la ville", () => {
    const { path } = planRoute(rich, order(near.id))!;
    expect(path[0]).toBe(rich.atlas.capitalTile);
    expect(path.at(-1)).toBe(near.tile);
    expect(path.slice(1).every((tile) => rich.atlas.costs[tile]! > 0)).toBe(true);
  });

  it("refuse un marché inconnu, fermé, une charge trop lourde et une route de trop", () => {
    const hidden = Object.values(fresh.atlas.sites).find((site) => site.kind === "settlement" && !knownMarkets(fresh).some(({ id }) => id === site.id) && site.tile !== fresh.atlas.capitalTile)!;
    expect(checkRoute(fresh, order(hidden.id))).toEqual({ reason: "unknownTown" });
    expect(checkRoute(toggleEmbargo(rich, partner), order(near.id))).toEqual({ reason: "marketClosed" });
    expect(checkRoute(rich, order(near.id, { exports: { good: "stone", quantity: 5_000 } }))).toEqual({ reason: "tooHeavy" });
    expect(checkRoute(rich, order(near.id, { exports: null }))).toEqual({ reason: "nothingToTrade" });
    expect(checkRoute(rich, order(near.id, { transport: "air" }))).toEqual({ reason: "untaught" });
    let full = rich;
    for (let count = 0; count < maxRoutes(rich); count++) full = open(full);
    expect(checkRoute(full, order(near.id))?.reason).toBe("routeLimit");
  });

  it("part, voyage case par case, vend, revient et repart, une seule fois par étape", () => {
    const start = calm(open(rich));
    const { days } = route(start);
    expect(route(start).stage).toBe("outbound");
    expect(start.trade.goods.goldwork).toBe(50);
    const places = new Set<number>();
    const stages: string[] = [];
    const after = live(start, cycleDays(days), (campaign) => {
      const held = route(campaign);
      places.add(placeOf(held, campaign.day).tile);
      if (stages.at(-1) !== held.stage) stages.push(held.stage);
    });
    expect(places.size).toBeGreaterThan(3);
    expect(stages).toEqual(["outbound", "inbound", "waiting", "outbound"].slice(0, stages.length));
    expect(route(after).trips).toBe(1);
    expect(route(after).last!.revenue).toBeGreaterThan(0);
  });

  it("n'avance pas quand le jour a déjà été compté", () => {
    const start = open(rich);
    const next = advanceDay(start).campaign;
    expect(advanceDay(next, start.day).campaign).toBe(next);
  });

  it("rapporte les importations dans les réserves", () => {
    const before = calm(open(rich, { exports: null, imports: { good: "stone", quantity: 100 } }));
    const { days } = route(before);
    const idle = live(calm(rich), days * 2);
    const after = live(before, days * 2);
    expect(after.stocks.stone - idle.stocks.stone).toBeCloseTo(100, 0);
    expect(route(after).spent).toBeGreaterThan(0);
  });

  it("attend à Memphis quand la marchandise manque, et dit pourquoi", () => {
    const start = calm(open({ ...rich, trade: { ...rich.trade, goods: { goldwork: 10 } } }));
    const after = live(start, cycleDays(route(start).days) + 3);
    expect(route(after)).toMatchObject({ stage: "waiting", waiting: "goods", trips: 1 });
  });

  it("met une route en pause ou la ferme au retour, sans perdre la cargaison", () => {
    const start = calm(open(rich, { exports: null, imports: { good: "stone", quantity: 60 } }));
    const { days } = route(start);
    expect(route(live(pauseRoute(start, route(start).id), days * 2 + 5))).toMatchObject({ stage: "paused", trips: 1 });
    const closed = live(closeRoute(start, route(start).id), days * 2 + 5);
    expect(closed.trade.routes).toHaveLength(0);
    expect(closed.stocks.stone).toBeGreaterThan(live(calm(rich), days * 2 + 5).stocks.stone + 50);
  });

  it("peut être attaquée, et une escorte réduit le danger", () => {
    const plan = planRoute(rich, order(near.id))!;
    expect(planRoute(rich, order(near.id, { guard: "company" }))!.risk).toBeLessThan(plan.risk);
    const danger = { ...rich, atlas: { ...rich.atlas, hazards: rich.atlas.hazards.map(() => 20) } };
    const after = live(must(openRoute(danger, order(near.id, { exports: { good: "food", quantity: 40 } }))), 150);
    expect(route(after).robbed).toBeGreaterThan(0);
    expect(after.journal.entries.some(({ kind }) => kind === "caravanRobbed")).toBe(true);
  });

  it("va plus vite et porte plus avec de meilleurs transports", () => {
    const { path } = planRoute(rich, order(near.id))!;
    expect(travelDays(rich, path, "rail")).toBeLessThanOrEqual(travelDays(rich, path, "caravan"));
    const quick = { ...rich, capital: { ...rich.capital, boons: { caravanSpeed: 60 } } };
    expect(travelDays(quick, planRoute(rich, order(knownMarkets(rich)[0]!.id))!.path, "caravan")).toBeLessThan(planRoute(rich, order(knownMarkets(rich)[0]!.id))!.days);
  });
});

describe("prix", () => {
  it("explique chaque écart avec la valeur de référence", () => {
    for (const site of knownMarkets(rich)) for (const good of GOOD_IDS) {
      const { price, factors } = priceAt(rich, site.id, good, "sell");
      const total = Math.min(130, Math.max(-60, factors.reduce((sum, { points }) => sum + points, 0)));
      expect(price).toBeCloseTo(CATALOGUE[good].value * (1 + total / 100), 1);
    }
  });

  it("baisse sous le poids des ventes, puis remonte", () => {
    const pressed = live(calm(open({ ...rich, trade: { ...rich.trade, goods: { goldwork: 400 } } }, { exports: { good: "goldwork", quantity: 40 } })), planRoute(rich, order(near.id))!.days);
    expect(pressed.trade.pressure[near.id]!.goldwork).toBeLessThan(0);
    expect(priceAt(pressed, near.id, "goldwork", "sell").factors.find(({ id }) => id === "volume")!.points).toBeLessThan(0);
    const later = live(closeRoute(pressed, route(pressed).id), 200);
    expect(later.trade.pressure[near.id]?.goldwork ?? 0).toBeGreaterThan(pressed.trade.pressure[near.id]!.goldwork!);
  });

  it("change la demande à chaque saison, de la même façon pour un même monde", () => {
    const waves = Array.from({ length: 8 }, (_, season) => demandAt(rich, near.id, "food", season));
    expect(new Set(waves).size).toBeGreaterThan(3);
    expect(waves).toEqual(Array.from({ length: 8 }, (_, season) => demandAt(rich, near.id, "food", season)));
  });

  it("tient compte d'un accord, des sanctions et de l'accès au marché", () => {
    const friends = sign(rich, "trade", [ME, partner]);
    expect(tollOf(friends, partner)).toBeLessThan(tollOf(rich, partner));
    expect(priceAt(friends, near.id, "goldwork", "sell").price).toBeGreaterThan(priceAt(rich, near.id, "goldwork", "sell").price);
    expect(tollOf(sanction(rich, partner, "tariff", 100), partner)).toBe(tollOf(rich, partner) + 15);
    expect(accessTo(sanction(rich, partner, "embargo", 100), partner)).toBe("closed");
  });
});

describe("coûts et revenus", () => {
  it("annonce tous les coûts, et tient parole quand rien n'arrive en route", () => {
    const start = calm(rich);
    const plan = planRoute(start, order(near.id))!;
    expect(plan.profit).toBe(plan.revenue + plan.bonus + plan.importValue - plan.duties - plan.fees - plan.transport - plan.purchases - plan.goodsCost - Math.round((plan.upkeep * cycleDays(plan.days)) / 10));
    expect(plan.goodsCost).toBe(homeWorth({ good: "goldwork", quantity: 10 }, "sell"));
    const after = live(open(start), plan.days * 2);
    expect(route(after).last ?? route(after).current).toMatchObject({ costs: plan.transport });
    // Le marché bouge entre le départ et l'arrivée : le revenu reste proche de l'annonce.
    expect(Math.abs((route(after).last ?? route(after).current).revenue - (plan.revenue - plan.duties - plan.fees))).toBeLessThan(plan.revenue * 0.25);
  });

  it("inscrit chaque recette au livre de la semaine et au bilan du commerce", () => {
    const start = calm(open(rich));
    let sales = 0;
    live(start, route(start).days, ({ trade }) => (sales = Math.max(sales, trade.week.sales, trade.history.at(-1)?.sales ?? 0)));
    expect(sales).toBeGreaterThan(0);
    expect(planWeek(start).lines.some(({ source, amount }) => source === "caravans" && amount < 0)).toBe(true);
  });

  it("taxe le commerce privé selon la politique choisie", () => {
    const heavy = setCustoms(rich, "heavy");
    expect(privateTrade(heavy)).toBeLessThan(privateTrade(rich));
    const lineOf = (campaign: Campaign) => planWeek(campaign).lines.find(({ source }) => source === "customs")!.amount;
    expect(lineOf(heavy)).toBeGreaterThan(lineOf(rich));
  });
});

describe("contrats", () => {
  const terms = { kingdomId: partner, siteId: near.id, side: "sell" as const, good: "goldwork" as const, quantity: 6, premium: -60 };
  const carrier = { transport: "caravan" as const, guard: "none" as const, merchantId: null };
  const signed = must(proposeContract(calm(rich), terms, carrier));
  const agreement = (campaign: Campaign): Agreement => campaign.trade.agreements[0]!;

  it("dit d'avance si l'autre royaume accepte, et pourquoi", () => {
    const fair = judgeProposal(rich, terms);
    const greedy = judgeProposal(rich, { ...terms, premium: 90 });
    expect(fair.total).toBeGreaterThan(greedy.total);
    expect(proposeContract(rich, { ...terms, premium: 90 }, carrier)).toEqual({ ok: false, refusal: { reason: "unwilling" } });
  });

  it("précise royaumes, marchandise, quantité, prix, rythme, durée, conditions et état, et ouvre sa route", () => {
    expect(agreement(signed)).toMatchObject({ kingdomId: partner, good: "goldwork", quantity: 6, deliveries: 6, status: "active", conditions: ["punctual"] });
    expect(agreement(signed).price).toBeGreaterThan(0);
    expect(agreement(signed).interval).toBeGreaterThanOrEqual(30);
    expect(route(signed).agreementId).toBe(agreement(signed).id);
  });

  it("compte chaque livraison une fois et s'achève tenu", () => {
    const { interval, deliveries } = agreement(signed);
    let most = 0;
    const after = live(signed, interval * (deliveries + 1), (campaign) => {
      const found = campaign.trade.agreements.find(({ id }) => id === agreement(signed).id);
      if (found) most = Math.max(most, found.delivered);
    });
    expect(most).toBe(deliveries);
    expect(after.trade.agreements.find(({ id }) => id === agreement(signed).id)).toMatchObject({ status: "done", missed: 0 });
    expect(after.trade.routes.some(({ agreementId }) => agreementId === agreement(signed).id)).toBe(false);
    expect(commercialReputation(after)).toBeGreaterThan(commercialReputation(signed));
  });

  it("se rompt après trop de livraisons manquées, et coûte de la réputation", () => {
    const empty = { ...signed, trade: { ...signed.trade, goods: {}, routes: [] } };
    const after = live(empty, agreement(signed).interval * 3 + 1);
    expect(after.trade.agreements[0]).toMatchObject({ status: "broken", missed: 3 });
    expect(commercialReputation(after)).toBeLessThan(commercialReputation(signed));
  });

  it("se propose de lui-même quand on commerce, et s'accepte une fois", () => {
    let offered = rich;
    for (let day = 0; day < 900 && offered.trade.offers.length === 0; day += 10) offered = live(offered, 10);
    const offer = offered.trade.offers[0]!;
    expect(offer).toBeDefined();
    const stocked = { ...offered, stocks: { ...rich.stocks } };
    const accepted = must(acceptOffer(stocked, offer.id, carrier));
    expect(accepted.trade.offers.some(({ id }) => id === offer.id)).toBe(false);
    expect(acceptOffer(accepted, offer.id, carrier)).toEqual({ ok: false, refusal: { reason: "offerGone" } });
  });
});

describe("marchands", () => {
  const card = availableMerchants(rich).find(({ house }) => house?.kind === "merchant")!;

  it("viennent des personnes de l'empire et n'ont qu'une tâche à la fois", () => {
    const busy = open(rich, { merchantId: card.person.id });
    expect(dutyOf(busy, card.person.id)).toBe("merchant");
    expect(availablePeople(busy).some(({ id }) => id === card.person.id)).toBe(false);
    expect(checkRoute(busy, order(near.id, { merchantId: card.person.id }))).toEqual({ reason: "merchantBusy" });
    expect(feeOf(card.person.id)).toBeLessThan(feeOf(null));
  });

  it("gagnent en expérience, en relations, et leur maison en fortune", () => {
    const start = calm(open(rich, { merchantId: card.person.id }));
    const after = live(start, route(start).days + 1);
    expect(after.trade.merchants[card.person.id]).toMatchObject({ trips: 1, ties: { [partner]: 1 } });
    expect(after.families.houses[card.house!.id]!.wealth).toBeGreaterThan(rich.families.houses[card.house!.id]!.wealth);
  });
});

describe("commerce et politique", () => {
  it("rapproche les royaumes, crée une dépendance et donne un levier", () => {
    const opened = calm(open({ ...rich, trade: { ...rich.trade, goods: { goldwork: 900 } } }, { exports: { good: "goldwork", quantity: 40 } }));
    // Un incident tout récent : la route vit ensuite sans litige, et seul l'échange compte.
    const start: Campaign = { ...opened, trade: { ...opened.trade, routes: opened.trade.routes.map((held) => ({ ...held, events: [{ id: "demand" as const, day: opened.day, gold: 0 }] })) } };
    const after = live(start, 40);
    expect(relationFactors(after, ME, partner).some(({ id, points }) => id === "commerce" && points > 0)).toBe(true);
    expect(dependenceOf(after, partner)).toBeGreaterThan(0);
    expect(pressKingdom(rich, partner)).toEqual({ ok: false, refusal: { reason: "independentKingdom" } });
    const tied = { ...after, trade: { ...after.trade, flows: { [partner]: 4_000 } } };
    const pressed = must(pressKingdom(sanction(tied, partner, "tariff", 100), partner));
    expect(pressed.stocks.gold).toBeGreaterThan(tied.stocks.gold);
    expect(pressed.trade.sanctions).toHaveLength(0);
    expect(relationFactors(pressed, ME, partner).find(({ id }) => id === "embargo")!.points).toBeLessThan(0);
    expect(pressKingdom(pressed, partner)).toEqual({ ok: false, refusal: { reason: "pressedRecently" } });
  });

  it("ferme le marché par un embargo, et le rouvre", () => {
    const shut = toggleEmbargo(rich, partner);
    expect(accessTo(shut, partner)).toBe("closed");
    expect(accessTo(toggleEmbargo(shut, partner), partner)).not.toBe("closed");
  });

  it("améliore prix et sécurité autour d'un comptoir", () => {
    const post = must(openPost(rich, near.id));
    expect(priceAt(post, near.id, "goldwork", "sell").price).toBeGreaterThan(priceAt(rich, near.id, "goldwork", "sell").price);
    expect(openPost(post, near.id)).toEqual({ ok: false, refusal: { reason: "postOpen" } });
  });
});

describe("sauvegarde", () => {
  it("garde routes, contrats, prix et marchands", () => {
    const later = live(open(rich, { merchantId: availableMerchants(rich)[0]!.person.id }), 25);
    expect(decodeCampaign(encodeCampaign(later), world).campaign).toEqual(later);
  });
  it("refuse un commerce abîmé", () => {
    const load: Load = { good: "goldwork", quantity: Number.NaN };
    const broken = { ...rich, trade: { ...rich.trade, routes: [{ ...route(open(rich)), exports: load }] } };
    expect(() => decodeCampaign(encodeCampaign(broken), world)).toThrow();
  });
});

describe("état d'une route", () => {
  it("se construit d'abord : aucune caravane ne part avant la dernière étape", () => {
    const built = must(openRoute(rich, order(near.id)));
    expect(routeStatus(built, route(built))).toBe("construction");
    const { ready } = route(built);
    expect(ready).toBeGreaterThan(built.day);
    const finished = live(calm(built), ready - built.day + 1);
    expect(routeStatus(finished, route(finished))).toBe("active");
    expect(route(finished).trips).toBe(0);
    expect(securityOf(finished, route(finished))).toBeGreaterThan(50);
  });

  it("dit une pause, un incident, un marché fermé et un blocus ennemi", () => {
    const active = open(calm(rich));
    expect(routeStatus(active, { ...route(active), stage: "paused" })).toBe("suspended");
    expect(routeStatus(active, { ...route(active), waiting: "goods" })).toBe("disrupted");
    const banned = toggleEmbargo(active, partner);
    expect(routeStatus(banned, route(banned))).toBe("suspended");
    const war = declareWar(active, ME, partner, "conquest", null);
    const atWar = war.ok ? war.campaign : { ...active, realm: { ...active.realm, wars: [{ ...active.realm.wars[0]!, id: "w", attackerId: ME, defenderId: partner, attackers: [ME], defenders: [partner], end: null }] } };
    const crossed = active.atlas.provinces[route(active).path[1]!]!;
    const [, raided] = muster(atWar, partner, crossed, { cavalry: 400 });
    expect(routeStatus(raided, route(raided))).toBe("blockaded");
  });
});

describe("propositions venues d'ailleurs", () => {
  const base = open(rich);
  const proposed: Campaign = { ...base, trade: { ...base.trade, routes: [], proposals: [{ id: "p", kingdomId: partner, siteId: near.id, exports: { good: "goldwork", quantity: 10 }, imports: null, reason: "shortage", week: 0 }] as unknown as Campaign["trade"]["proposals"] } };

  it("n'ouvrent une route que si le joueur accepte", () => {
    expect(proposed.trade.routes).toEqual([]);
    const accepted = must(acceptProposal(proposed, "p"));
    expect(accepted.trade.routes).toHaveLength(1);
    expect(accepted.trade.proposals).toEqual([]);
    expect(route(accepted)).toMatchObject({ siteId: orderOfProposal(proposed.trade.proposals[0]!).siteId });
    expect(acceptProposal(accepted, "p").ok).toBe(false);
    const declined = declineProposal(proposed, "p");
    expect(declined.trade.routes).toEqual([]);
    expect(declined.trade.proposals).toEqual([]);
  });
});
