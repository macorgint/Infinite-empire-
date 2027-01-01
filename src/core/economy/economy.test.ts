import { describe, expect, it } from "vitest";
import { STARTING_EMPIRE, advanceUntilDecision, advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { STRATEGIES, ignoring, playWeek } from "@/core/campaign/bots";
import { orderConstruction } from "@/core/capital";
import type { Building, BuildingType, Campaign, Economy, Stocks } from "@/core/types";
import { generateWorld } from "@/core/world";
import {
  DECREES, EVENTS, EVENT_COOLDOWN, LAST_RESIDENTS, MODIFIERS, OBJECTIVES, RESOURCE_IDS, TRADE_GOODS, activeObjectives, answerEvent,
  capacitiesOf, checkDecree, claimObjectives, drawEvent, listAlerts, orderDecree, planWeek, previewLevel, quote, setTax, statusOfEconomy,
  summarizeTreasury, trade, unexplained, weeklyLimit,
} from ".";

const SEEDS = ["KARU", "ALPHA", "Z", "D4"];
const worlds = new Map(SEEDS.map((seed) => [seed, generateWorld(seed)]));
const world = worlds.get("KARU")!;
const fresh = startCampaign(world);

const having = (campaign: Campaign, stocks: Partial<Stocks>): Campaign => ({ ...campaign, stocks: { ...campaign.stocks, ...stocks } });
const governed = (campaign: Campaign, economy: Partial<Economy>): Campaign => ({ ...campaign, economy: { ...campaign.economy, ...economy } });
const housing = (campaign: Campaign, population: number): Campaign => ({ ...campaign, capital: { ...campaign.capital, population } });
const equipped = (campaign: Campaign, ...types: BuildingType[]): Campaign => ({
  ...campaign,
  capital: {
    ...campaign.capital,
    buildings: [...campaign.capital.buildings, ...types.map<Building>((type, index) => ({ id: `test-${index}`, type, level: 1, slot: 3 + index, project: null }))],
  },
});
const amountOf = (campaign: Campaign, resource: string, source: string) =>
  planWeek(campaign).lines.find((line) => line.resource === resource && line.source === source)?.amount ?? 0;
/** Passe des semaines sans jamais agir : les événements sont ignorés. */
const wait = (start: Campaign, weeks: number) => {
  let campaign = start;
  for (let week = 0; week < weeks; week++) campaign = advanceWeek(ignoring(campaign)).campaign;
  return campaign;
};
const accept = <T extends { campaign: Campaign }>(result: ({ ok: true } & T) | { ok: false }) => {
  if (!result.ok) throw new Error(`Refusé : ${JSON.stringify(result)}`);
  return result;
};

describe("départ", () => {
  it("garde les réserves de la phase précédente et ajoute de l'eau", () => {
    expect(fresh.stocks).toEqual({ gold: 1_200, food: 2_400, water: 600, stone: 900, influence: 80, crystals: 20 });
    expect(STARTING_EMPIRE.buildings).toEqual(["palace", "estate", "granary"]);
  });

  it("est stable dans chaque monde, sans être riche", () => {
    for (const each of worlds.values()) {
      const campaign = startCampaign(each);
      const plan = planWeek(campaign);
      expect(statusOfEconomy(campaign, plan, listAlerts(campaign, plan))).toBe("stable");
      expect(plan.flows.gold.net).toBeLessThan(150);
    }
  });
});

describe("production et consommation", () => {
  it("additionne exactement les lignes affichées", () => {
    const { lines, flows } = planWeek(equipped(fresh, "market", "quarry", "wells"));
    for (const id of RESOURCE_IDS) {
      const total = lines.filter(({ resource }) => resource === id).reduce((sum, { amount }) => sum + amount, 0);
      expect(total).toBeCloseTo(flows[id].net, 6);
      expect(flows[id].after).toBeCloseTo(flows[id].before + flows[id].net, 6);
    }
  });

  it("donne à chaque bâtiment de production un effet unique", () => {
    const cases: [BuildingType, keyof Stocks][] = [
      ["estate", "food"], ["wells", "water"], ["quarry", "stone"], ["workshop", "stone"], ["market", "gold"], ["temple", "influence"],
    ];
    for (const [type, resource] of cases) {
      const one = planWeek(equipped(fresh, type)).flows[resource].income;
      const two = planWeek(equipped(fresh, type, type)).flows[resource].income;
      const none = planWeek(fresh).flows[resource].income;
      expect(one, type).toBeGreaterThan(none);
      // Le second exemplaire rapporte à peu près autant que le premier, jamais le double.
      expect((two - one) / (one - none), type).toBeCloseTo(1, 0);
    }
  });

  it("ne compte pas un chantier inachevé", () => {
    const ordered = accept(orderConstruction(fresh, fresh.capital.provinceId, "market")).campaign;
    expect(planWeek(ordered).flows.gold.income).toBe(planWeek(fresh).flows.gold.income);
  });

  it("nourrit et abreuve selon la population", () => {
    expect(amountOf(fresh, "food", "people")).toBe(-99);
    expect(amountOf(fresh, "water", "people")).toBe(-90);
    expect(amountOf(housing(fresh, 18_000), "food", "people")).toBe(-198);
    expect(amountOf(housing(fresh, 18_000), "gold", "taxes")).toBe(162);
  });

  it("lie l'eau et les récoltes à la terre et à la saison", () => {
    const dry: Campaign = { ...fresh, capital: { ...fresh.capital, land: { ...fresh.capital.land, fertility: 10, water: { availability: 10, source: "none" } } } };
    expect(planWeek(dry).flows.water.income).toBeLessThan(planWeek(fresh).flows.water.income);
    expect(planWeek(dry).flows.food.income).toBeLessThan(planWeek(fresh).flows.food.income);
    const inHarvest = { ...fresh, day: 180 };
    expect(planWeek(inHarvest).season).toBe("harvest");
    expect(amountOf(inHarvest, "food", "season")).toBeGreaterThan(0);
    expect(amountOf(inHarvest, "water", "season")).toBeLessThan(0);
  });

  it("économise l'eau des champs avec l'irrigation, et le grain avec le grenier", () => {
    expect(amountOf(equipped(fresh, "irrigation"), "water", "farms")).toBeGreaterThan(amountOf(fresh, "water", "farms"));
    expect(amountOf(equipped(fresh, "granary"), "food", "spoilage")).toBeGreaterThan(amountOf(fresh, "food", "spoilage"));
  });

  it("annonce ce qu'un bâtiment changera", () => {
    const now = planWeek(fresh);
    const change = previewLevel(fresh, "wells", null, now);
    expect(change.water).toBeGreaterThan(30);
    expect(change.gold).toBe(-4);
    expect(change.stone).toBeUndefined();
  });
});

describe("trésor", () => {
  it("classe toutes les recettes et dépenses", () => {
    const { lines, flows } = planWeek(equipped(fresh, "market", "roads"));
    const summary = summarizeTreasury(lines);
    expect(summary.totalIncome).toBe(flows.gold.income);
    expect(summary.totalExpenses).toBe(flows.gold.expenses);
    expect(summary.net).toBe(flows.gold.net);
  });

  it("compte l'entretien de chaque niveau", () => {
    expect(amountOf(fresh, "gold", "palace")).toBe(-14);
    const grown = { ...fresh, capital: { ...fresh.capital, buildings: fresh.capital.buildings.map((building) => ({ ...building, level: 2 })) } };
    expect(amountOf(grown, "gold", "palace")).toBe(-28);
  });

  it("change l'impôt et, peu à peu, l'humeur", () => {
    const heavy = setTax(fresh, "high");
    expect(planWeek(heavy).flows.gold.income).toBeGreaterThan(planWeek(fresh).flows.gold.income);
    const { satisfaction } = planWeek(heavy).population;
    expect(satisfaction.target).toBeLessThan(satisfaction.before);
    expect(satisfaction.before - satisfaction.after).toBeLessThanOrEqual(6);
  });

  it("explique chaque pièce, même avec achats, chantiers et événements", () => {
    for (const strategy of STRATEGIES) {
      let campaign = startCampaign(world);
      for (let week = 0; week < 80; week++) {
        const played = playWeek(campaign, strategy, "home");
        for (const report of played.reports) expect(unexplained(report)).toBe(0);
        campaign = played.campaign;
      }
    }
  });
});

describe("réserves", () => {
  it("refuse la production en trop, l'annonce, et ne détruit jamais l'acquis", () => {
    const capacity = capacitiesOf(fresh.capital).stone;
    const full = having(fresh, { stone: capacity - 5 });
    const { stone } = planWeek(full).flows;
    expect(stone.after).toBe(capacity);
    expect(stone.overflow).toBe(stone.net - 5);
    expect(listAlerts(full, planWeek(full)).some(({ id, resource }) => id === "full" && resource === "stone")).toBe(true);
    expect(planWeek(having(fresh, { stone: capacity + 400 })).flows.stone.after).toBe(capacity + 400);
  });

  it("prévient avant la limite", () => {
    const almost = having(fresh, { stone: capacitiesOf(fresh.capital).stone * 0.92 });
    expect(listAlerts(almost, planWeek(almost)).some(({ id }) => id === "nearlyFull")).toBe(true);
  });

  it("grandit avec les bâtiments de stockage", () => {
    const before = capacitiesOf(fresh.capital);
    const after = capacitiesOf(equipped(fresh, "granary", "reservoir", "warehouse").capital);
    expect(after.food - before.food).toBe(2_000);
    expect(after.water - before.water).toBe(600);
    expect(after.stone - before.stone).toBe(1_200);
    expect(after.gold - before.gold).toBe(1_000);
  });
});

describe("pénuries", () => {
  const parched = having(housing(fresh, 14_000), { water: 0 });
  const starving = having(housing(fresh, 14_000), { food: 0 });

  it("réduit les récoltes quand l'eau manque", () => {
    expect(planWeek(parched).flows.water.unmet).toBeGreaterThan(0);
    expect(amountOf(parched, "food", "thirst")).toBeLessThan(0);
    expect(planWeek(parched).population.rate).toBe(0);
  });

  it("ne fait partir personne avant la troisième semaine, puis lentement", () => {
    const first = advanceWeek(starving).campaign;
    expect(first.capital.population).toBe(14_000);
    expect(first.economy.satisfaction).toBeLessThan(starving.economy.satisfaction);
    const second = advanceWeek(first).campaign;
    expect(second.capital.population).toBe(14_000);
    const third = advanceWeek(second).campaign;
    expect(third.capital.population).toBeLessThan(14_000);
    expect(third.capital.population).toBeGreaterThanOrEqual(14_000 * 0.99);
  });

  it("annonce une pénurie avant qu'elle n'arrive, avec plusieurs remèdes", () => {
    const thin = having(housing(fresh, 14_000), { water: 300 });
    const alert = listAlerts(thin, planWeek(thin)).find(({ resource }) => resource === "water")!;
    expect(alert.id).toBe("running");
    expect(alert.weeks).toBeGreaterThan(0);
    expect(alert.remedies.length).toBeGreaterThanOrEqual(3);
    expect(statusOfEconomy(parched, planWeek(parched), listAlerts(parched, planWeek(parched)))).toBe("waterCrisis");
    expect(statusOfEconomy(starving, planWeek(starving), listAlerts(starving, planWeek(starving)))).toBe("foodShortage");
  });

  it("ralentit les équipes après deux semaines d'entretien impayé, sans dette", () => {
    const yards = Array.from({ length: 12 }, () => "training" as const);
    // Sans récompense d'objectif, qui viendrait payer les équipes.
    const completed = OBJECTIVES.map(({ id }) => id);
    let broke = governed(having(equipped(housing(fresh, 4_000), ...yards), { gold: 0 }), { completed });
    expect(planWeek(broke).flows.gold.unmet).toBeGreaterThan(0);
    broke = wait(broke, 2);
    expect(broke.stocks.gold).toBe(0);
    expect(amountOf(broke, "food", "arrears")).toBeLessThan(0);
    expect(planWeek(broke).flows.food.income).toBeGreaterThan(0);
  });

  it("ne vide jamais la ville, même abandonnée dix ans", () => {
    for (const each of worlds.values()) {
      const ruined = governed(having(startCampaign(each), { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0 }), { satisfaction: 5 });
      const later = wait(ruined, 270);
      expect(later.capital.population).toBeGreaterThan(LAST_RESIDENTS);
      expect(later.economy.satisfaction).toBeGreaterThan(40);
      expect(later.stocks.gold).toBeGreaterThan(500);
    }
  }, 30_000);

  it("se relève de la pire situation en jouant", () => {
    for (const strategy of STRATEGIES) {
      let campaign = governed(having(housing(fresh, 14_000), { gold: 0, food: 0, water: 0, stone: 0, influence: 0 }), {
        satisfaction: 10, streaks: { food: 6, water: 6, gold: 6 },
      });
      for (let week = 0; week < 60; week++) campaign = playWeek(campaign, strategy).campaign;
      const { flows } = planWeek(campaign);
      expect(flows.food.unmet + flows.water.unmet + flows.gold.unmet, strategy.name).toBe(0);
      expect(campaign.economy.satisfaction, strategy.name).toBeGreaterThan(50);
    }
  });
});

describe("population", () => {
  it("grandit doucement et dit pourquoi", () => {
    const { population } = planWeek(fresh);
    expect(population.after).toBeGreaterThan(population.before);
    expect(population.rate).toBeLessThanOrEqual(0.8);
    expect(population.growth.reduce((sum, { points }) => sum + points, 0)).toBeCloseTo(population.rate, 6);
    expect(population.satisfaction.factors.reduce((sum, { points }) => sum + points, 0)).toBe(population.satisfaction.target);
  });

  it("s'arrête aux logements", () => {
    const { capacity } = planWeek(fresh).population;
    expect(planWeek(housing(fresh, capacity - 3)).population.after).toBeLessThanOrEqual(capacity);
    expect(planWeek(housing(fresh, capacity)).population.after).toBe(capacity);
  });
});

describe("marché", () => {
  it("achète et vend au prix affiché", () => {
    const plan = planWeek(fresh);
    const { buy, sell } = quote(fresh, plan, "food");
    const bought = accept(trade(fresh, { side: "buy", good: "food", quantity: 50 }));
    expect(bought.total).toBe(Math.ceil(buy * 50));
    expect(bought.campaign.stocks.gold).toBe(1_200 - bought.total);
    expect(bought.campaign.stocks.food).toBe(2_450);
    const sold = accept(trade(fresh, { side: "sell", good: "food", quantity: 50 }));
    expect(sold.total).toBe(Math.floor(sell * 50));
    expect(sold.campaign.stocks.food).toBe(2_350);
  });

  it("fait monter le prix après un achat, le baisse après une vente, puis l'oublie", () => {
    const price = (campaign: Campaign) => quote(campaign, planWeek(campaign), "stone").price;
    const limit = weeklyLimit(fresh, "stone");
    const bought = accept(trade(fresh, { side: "buy", good: "stone", quantity: limit })).campaign;
    const sold = accept(trade(fresh, { side: "sell", good: "stone", quantity: limit })).campaign;
    expect(price(bought)).toBeGreaterThan(price(fresh));
    expect(price(sold)).toBeLessThan(price(fresh));
    expect(Math.abs(wait(sold, 8).economy.market.pressure.stone)).toBeLessThan(0.01);
  });

  it("renchérit ce qui manque et déprécie l'abondance", () => {
    const price = (campaign: Campaign) => quote(campaign, planWeek(campaign), "water").price;
    expect(price(having(fresh, { water: 20 }))).toBeGreaterThan(price(fresh));
    expect(price(having(fresh, { water: 1_200 }))).toBeLessThan(price(fresh));
  });

  it("ne laisse aucun aller-retour rapporter", () => {
    for (const good of TRADE_GOODS) {
      for (const stock of [0.1, 0.5, 0.9]) {
        const rich = having(equipped(fresh, "market"), { gold: 3_000, [good]: Math.floor(capacitiesOf(fresh.capital)[good] * stock) });
        for (const sides of [["buy", "sell"], ["sell", "buy"]] as const) {
          for (const quantity of [1, 2, Math.floor(weeklyLimit(rich, good) / 2)].filter((amount) => amount > 0)) {
            let campaign = rich;
            for (const side of sides) campaign = accept(trade(campaign, { side, good, quantity })).campaign;
            expect(campaign.stocks[good]).toBeCloseTo(rich.stocks[good], 6);
            expect(campaign.stocks.gold, `${good} ${stock} ${sides} ${quantity}`).toBeLessThanOrEqual(rich.stocks.gold);
          }
        }
      }
    }
  });

  it("refuse ce qui dépasse les limites, sans rien changer", () => {
    const attempt = (campaign: Campaign, side: "buy" | "sell", quantity: number) => trade(campaign, { side, good: "food", quantity });
    const limit = weeklyLimit(fresh, "food");
    expect(attempt(fresh, "buy", limit + 1)).toEqual({ ok: false, refusal: "limit" });
    expect(attempt(accept(attempt(fresh, "sell", limit)).campaign, "sell", 1)).toEqual({ ok: false, refusal: "limit" });
    expect(attempt(having(fresh, { food: 5 }), "sell", 6)).toEqual({ ok: false, refusal: "stock" });
    expect(attempt(having(fresh, { gold: 3 }), "buy", 50)).toEqual({ ok: false, refusal: "gold" });
    expect(attempt(having(fresh, { food: capacitiesOf(fresh.capital).food }), "buy", 1)).toEqual({ ok: false, refusal: "storage" });
    expect(attempt(having(fresh, { gold: capacitiesOf(fresh.capital).gold }), "sell", 50)).toEqual({ ok: false, refusal: "treasury" });
    for (const quantity of [0, -5, 1.5, NaN]) expect(attempt(fresh, "buy", quantity)).toEqual({ ok: false, refusal: "quantity" });
  });
});

describe("décrets", () => {
  it("coûte de l'influence, agit, puis s'arrête", () => {
    const thirsty = accept(orderDecree(fresh, "rationing")).campaign;
    expect(thirsty.stocks.influence).toBe(68);
    expect(amountOf(thirsty, "water", "people")).toBeGreaterThan(amountOf(fresh, "water", "people"));
    expect(checkDecree(thirsty, "rationing")).toEqual({ reason: "active" });
    const { weeks } = DECREES.find(({ id }) => id === "rationing")!;
    expect(wait(thirsty, weeks - 1).economy.modifiers).toHaveLength(1);
    expect(wait(thirsty, weeks).economy.modifiers).toHaveLength(0);
  });

  it("devient impossible sans influence, et au-delà de deux", () => {
    expect(checkDecree(having(fresh, { influence: 3 }), "corvee")).toMatchObject({ reason: "resources" });
    const busy = accept(orderDecree(accept(orderDecree(fresh, "rationing")).campaign, "corvee")).campaign;
    expect(checkDecree(busy, "harvestCall")).toEqual({ reason: "council" });
  });
});

describe("événements", () => {
  it("garde toujours une réponse gratuite", () => {
    for (const { id, choices } of EVENTS) expect(choices.some(({ cost }) => !cost), id).toBe(true);
  });

  it("n'applique une réponse qu'une fois", () => {
    const visited = governed(fresh, { event: "caravan" });
    const once = answerEvent(visited, "caravan", "toll");
    expect(once.ok && once.campaign.stocks.gold).toBe(1_245);
    const again = once.ok && answerEvent(once.campaign, "caravan", "toll");
    expect(again && again.ok && again.campaign.stocks.gold).toBe(1_245);
  });

  it("applique les conséquences de chaque réponse possible", () => {
    const rich = having(fresh, { gold: 3_000, water: 900, influence: 200, crystals: 40, stone: 1_500 });
    for (const { id, choices } of EVENTS) {
      for (const choice of choices) {
        const result = answerEvent(governed(rich, { event: id }), id, choice.id);
        if (!result.ok) throw new Error(`${id}/${choice.id}`);
        const { campaign } = result;
        expect(campaign.economy.event).toBeNull();
        for (const resource of RESOURCE_IDS) {
          expect(campaign.stocks[resource]).toBeCloseTo(rich.stocks[resource] - (choice.cost?.[resource] ?? 0) + (choice.gain?.[resource] ?? 0), 6);
        }
        expect(campaign.economy.modifiers.map((modifier) => modifier.id)).toEqual((choice.modifiers ?? []).map((modifier) => modifier.id));
      }
    }
  });

  it("attend la réponse avant de laisser passer le temps", () => {
    const visited = governed(fresh, { event: "caravan" });
    expect(advanceWeek(visited).campaign).toBe(visited);
  });

  it("dépend de la graine, varie, et ne se répète pas trop tôt", () => {
    const logs = SEEDS.map((seed) => {
      let campaign = startCampaign(worlds.get(seed)!);
      const log: { id: string; week: number }[] = [];
      for (let week = 0; week < 200; week++) {
        campaign = advanceWeek(ignoring(campaign)).campaign;
        const last = campaign.economy.eventLog.at(-1);
        if (last && last !== log.at(-1) && campaign.economy.event) log.push(last);
      }
      return log;
    });
    expect(new Set(logs.map((log) => JSON.stringify(log))).size).toBe(SEEDS.length);
    for (const log of logs) {
      expect(log.length).toBeGreaterThan(20);
      expect(log.length).toBeLessThan(67);
      expect(new Set(log.map(({ id }) => id)).size).toBeGreaterThan(9);
      log.forEach(({ id, week }, index) => {
        const previous = log.slice(0, index).findLast((entry) => entry.id === id);
        if (previous) expect(week - previous.week).toBeGreaterThanOrEqual(EVENT_COOLDOWN);
        if (index > 0) expect(week - log[index - 1]!.week).toBeGreaterThanOrEqual(3);
      });
    }
  });

  it("n'accable jamais un empire en difficulté", () => {
    const poor = having(fresh, { gold: 0 });
    for (let week = 3; week < 400; week++) {
      const event = drawEvent({ ...poor, day: week * 10 });
      if (event) expect(EVENTS.find(({ id }) => id === event)!.tone).not.toBe("bad");
    }
  });

  it("ne se sert que d'effets connus", () => {
    for (const { choices } of EVENTS) for (const { modifiers = [] } of choices) for (const { id } of modifiers) expect(MODIFIERS[id]).toBeDefined();
  });
});

describe("objectifs", () => {
  it("en montre trois, un par horizon", () => {
    expect(activeObjectives(fresh).map(({ tier }) => tier)).toEqual(["short", "medium", "long"]);
    const all = OBJECTIVES.map(({ id }) => id);
    expect(activeObjectives(governed(fresh, { completed: all.slice(0, 12) }))).toHaveLength(3);
    expect(activeObjectives(governed(fresh, { completed: all }))).toEqual([]);
  });

  it("récompense une seule fois", () => {
    const { campaign, reached } = claimObjectives(equipped(fresh, "wells"));
    expect(reached).toEqual(["firstWorks"]);
    expect(campaign.stocks.gold).toBe(1_320);
    const second = claimObjectives(campaign);
    expect(second.reached).toEqual(["deepWater"]);
    expect(claimObjectives(second.campaign).reached).toEqual([]);
  });
});

describe("cycle", () => {
  it("applique exactement la prévision", () => {
    let campaign = fresh;
    for (let week = 0; week < 40; week++) {
      campaign = ignoring(campaign);
      const plan = planWeek(campaign);
      const outcome = advanceWeek(campaign);
      const isRewarded = outcome.objectives.length > 0 || outcome.campaign.dynasty.completed.length > campaign.dynasty.completed.length;
      if (!isRewarded) for (const id of RESOURCE_IDS) expect(outcome.campaign.stocks[id]).toBe(plan.flows[id].after);
      expect(outcome.campaign.capital.population).toBe(plan.population.after);
      expect(outcome.campaign.economy.satisfaction).toBe(plan.population.satisfaction.after);
      expect(outcome.campaign.day).toBe(campaign.day + 10);
      campaign = outcome.campaign;
    }
  });

  it("ne traite jamais deux fois la même semaine", () => {
    const { campaign } = advanceWeek(fresh, 0);
    const repeated = advanceWeek(campaign, 0);
    expect(repeated.campaign).toBe(campaign);
    expect(repeated.reports).toEqual([]);
    expect(advanceUntilDecision(campaign, 0).campaign).toBe(campaign);
  });

  it("ne modifie pas la partie reçue", () => {
    const text = encodeCampaign(fresh);
    advanceWeek(fresh);
    trade(fresh, { side: "buy", good: "food", quantity: 10 });
    planWeek(fresh);
    expect(encodeCampaign(fresh)).toBe(text);
  });

  it("donne le même résultat en une fois ou semaine par semaine", () => {
    const skipped = advanceUntilDecision(fresh);
    let campaign = fresh;
    for (const report of skipped.reports) campaign = advanceWeek(campaign, report.week).campaign;
    expect(skipped.reports.length).toBeGreaterThan(1);
    expect(campaign).toEqual(skipped.campaign);
  });

  it("continue à l'identique après une sauvegarde à chaque semaine", () => {
    const strategy = STRATEGIES.at(-1)!;
    let played = fresh;
    let reloaded = fresh;
    for (let week = 0; week < 60; week++) {
      played = playWeek(played, strategy).campaign;
      reloaded = decodeCampaign(encodeCampaign(playWeek(reloaded, strategy).campaign), world).campaign;
    }
    expect(reloaded).toEqual(played);
  });
});

describe("anciennes parties", () => {
  const without = (record: object, key: string) => Object.fromEntries(Object.entries(record).filter(([id]) => id !== key));
  const bare = without(fresh, "economy");
  const stocks = without(fresh.stocks, "water");
  const { fertility, minerals } = fresh.capital.land;
  const land = { fertility, minerals };
  const old = {
    ...bare, format: 1, day: 743, nextId: 5, stocks: { ...stocks, gold: 2_312.4, food: 3_998.7 },
    capital: {
      ...fresh.capital, land, population: 13_999.6,
      buildings: [...fresh.capital.buildings, { id: "building-4", type: "market", level: 0, slot: 3, project: { targetLevel: 1, startDay: 740, endDay: 780 } }],
    },
  };

  it("gardent la ville, les réserves et les chantiers", () => {
    const { campaign, isUpgraded } = decodeCampaign(JSON.stringify(old), world);
    expect(isUpgraded).toBe(true);
    expect(campaign.day).toBe(750);
    expect(campaign.stocks).toMatchObject({ gold: 2_312, food: 3_998, stone: 900, influence: 80, crystals: 20 });
    expect(campaign.capital.population).toBe(14_000);
    expect(campaign.capital.buildings).toEqual(old.capital.buildings);
    expect(decodeCampaign(encodeCampaign(campaign), world)).toEqual({ campaign, isUpgraded: false, isAwakened: false, isEnlarged: false, isCivilized: false, isMended: false, isModernised: false, isEnlivened: false, isDeepened: false, isRevived: false });
  });

  it("ne commencent pas en crise", () => {
    const { campaign } = decodeCampaign(JSON.stringify(old), world);
    const { food, water, gold } = planWeek(campaign).flows;
    for (const flow of [food, water, gold]) expect(flow.net).toBeGreaterThan(0);
    expect(wait(campaign, 3).capital.buildings.at(-1)!.level).toBe(1);
  });
});

describe("équilibre sur 300 semaines", () => {
  const results = STRATEGIES.map((strategy) => {
    let campaign = fresh;
    let shortages = 0;
    let summit = Infinity;
    for (let week = 1; week <= 300; week++) {
      const played = playWeek(campaign, strategy, "home");
      campaign = played.campaign;
      shortages += played.reports.filter(({ flows }) => flows.food.unmet > 0 || flows.water.unmet > 0 || flows.gold.unmet > 0).length;
      if (campaign.capital.level === 5) summit = Math.min(summit, week);
    }
    return { name: strategy.name, campaign, shortages, summit };
  });

  it("permet à chaque stratégie d'atteindre le sommet, sans qu'une seule domine", () => {
    const summits = results.map(({ summit }) => summit);
    for (const summit of summits) expect(summit).toBeLessThanOrEqual(300);
    expect(Math.min(...summits)).toBeGreaterThan(100);
    expect(Math.max(...summits) / Math.min(...summits)).toBeLessThan(2);
  });

  it("garde des ressources finies et peu de pénuries", () => {
    for (const { name, campaign, shortages } of results) {
      expect(shortages, name).toBeLessThan(10);
      const capacities = capacitiesOf(campaign.capital);
      // Seuls les dons et récompenses peuvent dépasser les réserves, de peu.
      for (const id of RESOURCE_IDS) expect(campaign.stocks[id], `${name} ${id}`).toBeLessThanOrEqual(capacities[id] + 1_000);
    }
  });
});
