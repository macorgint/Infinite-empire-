import { describe, expect, it } from "vitest";
import { advanceDay, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { refreshBoons } from "@/core/empire/boons";
import { ME, fresh, give, world } from "@/core/realm/fixtures";
import type { Campaign, ExpeditionGoal } from "@/core/types";
import { hexDistance } from "@/core/world/hex";
import {
  activeExpeditions, availableExplorers, checkExpedition, checkMine, explorerSkills, isKnownTile, knownShare, launchExpedition, listTargets, mineIncome, mysteryAt, openMine, planExpedition, recallExpedition,
  recordOf, settleMystery, siteValue, tileVisibility, type ExpeditionOrder,
} from ".";

const rich: Campaign = { ...fresh, stocks: { gold: 20_000, food: 20_000, water: 20_000, stone: 20_000, influence: 500, crystals: 200 } };
const orderFor = (campaign: Campaign, goal: ExpeditionGoal, options: Partial<ExpeditionOrder> = {}): ExpeditionOrder => {
  const leader = availableExplorers(campaign).toSorted((a, b) => explorerSkills(campaign, b).exploration - explorerSkills(campaign, a).exploration)[0]!;
  return { leaderId: leader.id, role: "royalExplorer", goal, tile: listTargets(campaign, goal)[0]!.tile, escort: "company", supplies: "ample", ...options };
};
const launch = (campaign: Campaign, order: ExpeditionOrder): Campaign => {
  const result = launchExpedition(campaign, order);
  if (!result.ok) throw new Error(JSON.stringify(result.refusal));
  return result.campaign;
};
/** Passe les jours et répond au plus simple aux questions qui bloquent le temps. */
const pass = (campaign: Campaign, days: number): Campaign => {
  let now = campaign;
  for (let left = days; left > 0; left--) {
    now = { ...now, economy: { ...now.economy, event: null }, dynasty: { ...now.dynasty, decision: null }, realm: { ...now.realm, event: null }, stocks: rich.stocks };
    now = advanceDay(now, now.day).campaign;
  }
  return now;
};
const travel = (campaign: Campaign): Campaign => {
  let now = campaign;
  for (let guard = 0; guard < 400 && activeExpeditions(now).length > 0; guard++) now = pass(now, 1);
  return now;
};

describe("brouillard", () => {
  it("ne montre au départ que Memphis et ses voisines, et retient qui a vu quoi", () => {
    expect(knownShare(fresh)).toBeGreaterThan(0.01);
    expect(knownShare(fresh)).toBeLessThan(0.35);
    const { capitalTile } = fresh.atlas;
    expect(tileVisibility(fresh, capitalTile)).toBe("visible");
    expect(recordOf(fresh.exploration, capitalTile)).toEqual({ day: 0, by: null, how: "home" });
    const [target] = listTargets(fresh, "chart");
    expect(tileVisibility(fresh, target!.tile)).toBe("unknown");
    expect(recordOf(fresh.exploration, target!.tile)).toBeNull();
  });
});

describe("expéditions", () => {
  it("annoncent leur durée, leur coût et leur risque avant de partir", () => {
    const order = orderFor(rich, "chart");
    const plan = planExpedition(rich, order)!;
    expect(plan.outbound).toBeGreaterThan(0);
    expect(plan.back).toBeLessThanOrEqual(plan.outbound);
    expect(plan.cost.gold).toBeGreaterThan(0);
    expect(planExpedition(rich, { ...order, escort: "none", supplies: "light" })!.risk).toBeGreaterThan(plan.risk);
    const away = Object.values(rich.atlas.sites).toSorted((a, b) => hexDistance(b.tile, rich.atlas.capitalTile) - hexDistance(a.tile, rich.atlas.capitalTile)).find(({ tile }) => planExpedition(rich, { ...order, tile }))!;
    expect(planExpedition(rich, { ...order, tile: away.tile })!.outbound).toBeGreaterThan(plan.outbound);
  });

  it("partent, avancent case par case, éclairent la carte puis rentrent", () => {
    const order = orderFor(rich, "chart");
    const left = launch(rich, order);
    const [expedition] = activeExpeditions(left);
    expect(left.stocks.gold).toBeLessThan(rich.stocks.gold);
    expect(availableExplorers(left).some(({ id }) => id === order.leaderId)).toBe(false);
    const midway = pass(left, expedition!.arrivals.at(-1)! - left.day - 1);
    expect(activeExpeditions(midway)[0]!.step).toBeGreaterThan(0);
    const home = travel(left);
    expect(isKnownTile(home.exploration, order.tile)).toBe(true);
    expect(recordOf(home.exploration, order.tile)).toMatchObject({ by: order.leaderId, how: "expedition" });
    expect(knownShare(home)).toBeGreaterThan(knownShare(rich));
    expect(home.exploration.expeditions[0]!.stage).toBe("back");
    expect(home.exploration.journeys[order.leaderId]).toBe(1);
    expect(home.journal.entries.filter(({ kind }) => kind === "expeditionBack")).toHaveLength(1);
    expect(availableExplorers(home).some(({ id }) => id === order.leaderId)).toBe(true);
  });

  it("ne trouvent que des lieux qui existent sur la carte, et les récompensent une fois", () => {
    let now = rich;
    for (let round = 0; round < 4; round++) now = travel(launch(now, orderFor(now, "chart")));
    const { discoveries } = now.exploration;
    expect(discoveries.length).toBeGreaterThan(0);
    expect(new Set(discoveries.map(({ siteId }) => siteId)).size).toBe(discoveries.length);
    for (const { siteId } of discoveries) {
      const site = now.atlas.sites[siteId]!;
      expect(isKnownTile(now.exploration, site.tile)).toBe(true);
      const real = [...world.settlements, ...world.deposits, ...world.landmarks].some(({ id }) => id === siteId);
      expect(real).toBe(true);
    }
  });

  it("refusent un chef absent, un lieu trop proche et une bourse vide", () => {
    const order = orderFor(rich, "chart");
    expect(checkExpedition(rich, { ...order, leaderId: "personne" })?.reason).toBe("leader");
    expect(checkExpedition(rich, { ...order, tile: rich.atlas.capitalTile })?.reason).toBe("tooClose");
    expect(checkExpedition({ ...rich, stocks: { ...rich.stocks, gold: 0 } }, order)?.reason).toBe("resources");
    expect(checkExpedition(launch(rich, order), order)?.reason).toBe("leader");
  });

  it("rentrent plus tôt quand on les rappelle", () => {
    const left = pass(launch(rich, orderFor(rich, "chart")), 3);
    const [before] = activeExpeditions(left);
    const [after] = activeExpeditions(recallExpedition(left, before!.id));
    expect(after!.stage).toBe("returning");
    expect(after!.returnDay).toBeLessThan(before!.returnDay);
  });

  it("se sauvegardent en route et reprennent au même point", () => {
    const left = pass(launch(rich, orderFor(rich, "chart")), 4);
    const restored = decodeCampaign(encodeCampaign(left), world).campaign;
    expect(restored).toEqual(left);
    expect(travel(restored)).toEqual(travel(left));
  });
});

describe("mystères et gisements", () => {
  it("mènent un mystère de la rumeur au choix, avec un effet durable", () => {
    const rumour = rich.exploration.mysteries.find(({ stage }) => stage === "rumoured")!;
    const { tile } = rich.atlas.sites[rumour.siteId]!;
    const stage = (campaign: Campaign) => mysteryAt(campaign.exploration, rumour.siteId)!.stage;
    // Les périls de la route peuvent forcer un demi-tour : on repart jusqu'à réussir.
    const until = (start: Campaign, goal: ExpeditionGoal, wanted: string) => {
      let now = start;
      for (let trial = 0; trial < 6 && stage(now) !== wanted; trial++) now = travel(launch(now, orderFor(now, goal, { tile })));
      expect(stage(now)).toBe(wanted);
      return now;
    };
    const located = until(rich, "chart", "located");
    const investigated = until(located, "study", "investigated");
    const recovered = until(investigated, "recover", "recovered");
    expect(settleMystery(located, rumour.id, "study")).toBe(located);
    const settled = refreshBoons(settleMystery(recovered, rumour.id, "study"));
    expect(Object.keys(settled.capital.boons).length).toBeGreaterThan(0);
    expect(settled.research.insight).toBeGreaterThan(recovered.research.insight);
    expect(settleMystery(settled, rumour.id, "exploit")).toBe(settled);
  });

  it("n'ouvre un gisement que connu et chez soi, puis il rapporte chaque semaine", () => {
    const site = Object.values(rich.atlas.sites).find(({ kind, provinceId, type }) => kind === "deposit" && type === "gold" && rich.realm.lands[provinceId]!.ownerId !== ME && !rich.exploration.surveyed.includes(provinceId))!;
    expect(checkMine(rich, site.id)?.reason).toBe("unknown");
    const owned = give(rich, site.provinceId, ME);
    const known: Campaign = { ...owned, exploration: { ...owned.exploration, surveyed: [...owned.exploration.surveyed, site.provinceId], discoveries: [{ siteId: site.id, day: 1, by: null, expeditionId: null, studied: null }] } };
    expect(checkMine({ ...known, realm: rich.realm }, site.id)?.reason).toBe("foreign");
    const opened = openMine(known, site.id);
    if (!opened.ok) throw new Error(opened.refusal.reason);
    expect(mineIncome(opened.campaign, "gold")).toBeGreaterThan(0);
    expect(checkMine(opened.campaign, site.id)?.reason).toBe("open");
    expect(mineIncome({ ...opened.campaign, realm: rich.realm }, "gold")).toBe(0);
  });

  it("donnent à chaque genre de lieu une valeur", () => {
    for (const site of Object.values(rich.atlas.sites)) expect(siteValue(site).found.insight).toBeGreaterThan(0);
  });
});
