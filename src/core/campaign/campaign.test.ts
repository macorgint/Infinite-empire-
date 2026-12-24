import { describe, expect, it } from "vitest";
import {
  BUILDING_TYPES, CAPITAL_STAGES, CREWS, buildingDefinition, checkConstruction, checkExpansion, checkUpgrade, costOfLevel,
  daysOfLevel, freeSlots, listSlots, nextStage, orderConstruction, orderExpansion, orderUpgrade, reportCapital,
  requirementsOfLevel, statusOf, type OrderResult,
} from "@/core/capital";
import type { BuildingType, Campaign, ResourceId } from "@/core/types";
import { generateWorld } from "@/core/world";
import { STARTING_EMPIRE, advanceCampaign, decodeCampaign, encodeCampaign, startCampaign } from ".";

const world = generateWorld("KARU");
const fresh = startCampaign(world);
const home = fresh.capital.provinceId;
const RICH = { gold: 1e6, food: 1e6, stone: 1e6, influence: 1e6, crystals: 1e6 };

const accept = (result: OrderResult): Campaign => {
  if (!result.ok) throw new Error(`Refusé : ${JSON.stringify(result.refusal)}`);
  return result.campaign;
};
const refusalOf = (result: OrderResult) => (result.ok ? null : result.refusal);
const build = (campaign: Campaign, type: BuildingType) => {
  const ordered = accept(orderConstruction(campaign, home, type));
  return { ...advanceCampaign(ordered, daysOfLevel(type, 1)).campaign, stocks: campaign.stocks };
};

describe("départ", () => {
  it("donne une capitale modeste, avec un palais et de la place pour grandir", () => {
    expect(fresh.capital.level).toBe(1);
    expect(fresh.capital.buildings.map(({ type }) => type)).toEqual(["palace", "estate", "granary"]);
    expect(freeSlots(fresh.capital)).toHaveLength(3);
    expect(listSlots(fresh.capital).filter(({ unlocksAt }) => unlocksAt !== null)).toHaveLength(8);
    expect(fresh.stocks).toEqual(STARTING_EMPIRE.stocks);
  });

  it("commence sans déficit", () => {
    for (const { income, expenses } of Object.values(reportCapital(fresh.capital).flows)) expect(income).toBeGreaterThanOrEqual(expenses);
  });
});

describe("construction", () => {
  it("prélève le coût exact et occupe un emplacement", () => {
    const next = accept(orderConstruction(fresh, home, "market"));
    const cost = costOfLevel("market", 1);
    for (const id of Object.keys(fresh.stocks) as ResourceId[]) expect(next.stocks[id]).toBe(fresh.stocks[id] - (cost[id] ?? 0));
    expect(statusOf(next.capital.buildings.at(-1)!)).toBe("building");
    expect(freeSlots(next.capital)).toHaveLength(2);
    // La partie d'origine n'est jamais modifiée.
    expect(fresh.capital.buildings).toHaveLength(3);
  });

  it("n'applique les effets qu'à l'achèvement, le jour prévu", () => {
    const before = reportCapital(fresh.capital).flows.gold.income;
    const ordered = accept(orderConstruction(fresh, home, "market"));
    const days = daysOfLevel("market", 1);
    const almost = advanceCampaign(ordered, days - 1);
    expect(almost.events).toEqual([]);
    expect(almost.campaign.capital.buildings.at(-1)!.level).toBe(0);
    const done = advanceCampaign(almost.campaign, 1);
    expect(done.events).toEqual([{ kind: "built", type: "market", level: 1 }]);
    expect(reportCapital(done.campaign.capital).flows.gold.income).toBeGreaterThan(before + 100);
  });

  it("refuse sans rien modifier quand les ressources manquent", () => {
    const poor = { ...fresh, stocks: { ...fresh.stocks, gold: 100 } };
    expect(refusalOf(orderConstruction(poor, home, "market"))).toEqual({ reason: "resources", missing: { gold: 220 } });
    expect(poor.capital).toBe(fresh.capital);
  });

  it("refuse un second bâtiment unique, même en chantier", () => {
    expect(checkConstruction(fresh, home, "palace")).toEqual({ reason: "duplicate" });
    const next = accept(orderConstruction(fresh, home, "market"));
    expect(checkConstruction(next, home, "market")).toEqual({ reason: "duplicate" });
    expect(checkConstruction(fresh, home, "estate")).toBeNull();
  });

  it("refuse de bâtir hors de Memses", () => {
    for (const { id } of world.provinces.filter((province) => province.id !== home)) {
      expect(checkConstruction({ ...fresh, stocks: RICH }, id, "estate")).toEqual({ reason: "notControlled" });
    }
  });

  it("respecte les équipes, les emplacements et les conditions", () => {
    let campaign: Campaign = { ...fresh, stocks: RICH };
    expect(checkConstruction(campaign, home, "temple")).toMatchObject({ reason: "requirement" });
    for (let crew = 0; crew < CREWS; crew++) campaign = accept(orderConstruction(campaign, home, "estate"));
    expect(checkConstruction(campaign, home, "granary")).toEqual({ reason: "crews" });
    campaign = build({ ...advanceCampaign(campaign, 60).campaign, stocks: RICH }, "granary");
    expect(checkConstruction(campaign, home, "granary")).toEqual({ reason: "slots" });
  });
});

describe("amélioration", () => {
  it("garde l'ancien niveau actif pendant les travaux, puis renforce l'effet", () => {
    const estate = fresh.capital.buildings.find(({ type }) => type === "estate")!;
    const food = (campaign: Campaign) => reportCapital(campaign.capital).flows.food.income;
    const ordered = accept(orderUpgrade(fresh, estate.id));
    expect(food(ordered)).toBe(food(fresh));
    expect(ordered.stocks.gold).toBe(fresh.stocks.gold - costOfLevel("estate", 2).gold!);
    expect(refusalOf(orderUpgrade(ordered, estate.id))).toEqual({ reason: "busy" });
    const { campaign, events } = advanceCampaign(ordered, daysOfLevel("estate", 2));
    expect(events).toEqual([{ kind: "upgraded", type: "estate", level: 2 }]);
    expect(food(campaign)).toBe(food(fresh) + 220);
  });

  it("s'arrête au niveau maximal", () => {
    const palace = { ...fresh.capital.buildings[0]!, level: buildingDefinition("palace").maxLevel };
    expect(checkUpgrade({ ...fresh, stocks: RICH }, palace)).toEqual({ reason: "maxLevel" });
  });
});

describe("croissance de la capitale", () => {
  it("ouvre de nouveaux emplacements", () => {
    let campaign: Campaign = { ...fresh, stocks: RICH };
    expect(checkExpansion(campaign)).toMatchObject({ reason: "requirement" });
    campaign = build(build(campaign, "market"), "roads");
    campaign = advanceCampaign(accept(orderUpgrade(campaign, campaign.capital.buildings[0]!.id)), 200).campaign;
    const slots = freeSlots(campaign.capital).length;
    const { campaign: grown, events } = advanceCampaign(accept(orderExpansion({ ...campaign, stocks: RICH })), 60);
    expect(events).toEqual([{ kind: "expanded", level: 2 }]);
    expect(freeSlots(grown.capital)).toHaveLength(slots + 2);
  });

  it("ne demande jamais plus que les réserves ne peuvent contenir", () => {
    for (const { level } of CAPITAL_STAGES) {
      const { flows } = reportCapital({ ...fresh.capital, level, buildings: [] });
      const affordable = (cost: object) => {
        for (const [id, amount] of Object.entries(cost)) expect(amount, `${id}, niveau ${level}`).toBeLessThanOrEqual(flows[id as ResourceId].capacity);
      };
      affordable(nextStage(level)?.cost ?? {});
      for (const type of BUILDING_TYPES) {
        for (let target = 1; target <= buildingDefinition(type).maxLevel; target++) {
          const needed = requirementsOfLevel(type, target).map((rule) => (rule.kind === "capitalLevel" ? rule.level : 1));
          if (Math.max(1, ...needed) === level) affordable(costOfLevel(type, target));
        }
      }
    }
  });

  it.each(["KARU", "ALPHA", "Z"])("se joue jusqu'au dernier niveau sans blocage (%s)", (seed) => {
    let campaign = startCampaign(generateWorld(seed));
    const provinceId = campaign.capital.provinceId;
    const wanted: BuildingType[] = ["market", "workshop", "roads", "irrigation", "estate", "reservoir", "temple", "administration", "walls", "training", "workshop"];
    while (campaign.capital.level < 5 && campaign.day < 6_000) {
      const expansion = orderExpansion(campaign);
      if (expansion.ok) campaign = expansion.campaign;
      const palace = campaign.capital.buildings.find(({ type }) => type === "palace")!;
      const nextPalace = palace.level <= campaign.capital.level ? orderUpgrade(campaign, palace.id) : null;
      if (nextPalace?.ok) campaign = nextPalace.campaign;
      const type = wanted.find((candidate, rank) => campaign.capital.buildings.filter((b) => b.type === candidate).length < wanted.slice(0, rank + 1).filter((other) => other === candidate).length + (candidate === "estate" ? 1 : 0));
      const order = type && orderConstruction(campaign, provinceId, type);
      if (order && order.ok) campaign = order.campaign;
      // Le reste du temps, les bâtiments qui rapportent progressent.
      const earner = [...campaign.capital.buildings].sort((a, b) => a.level - b.level).find(
        (building) => (building.type === "market" || building.type === "workshop" || building.type === "estate") && building.level < campaign.capital.level,
      );
      const upgrade = earner && orderUpgrade(campaign, earner.id);
      if (upgrade && upgrade.ok) campaign = upgrade.campaign;
      campaign = advanceCampaign(campaign, 5).campaign;
    }
    expect(campaign.capital.level).toBe(5);
    // Un joueur appliqué met entre 10 minutes et une heure et demie, à un jour par seconde.
    expect(campaign.day).toBeGreaterThan(600);
    expect(campaign.day).toBeLessThan(5_400);
  });
});

describe("temps et sauvegarde", () => {
  it("donne le même résultat en une fois ou jour par jour", () => {
    const ordered = accept(orderConstruction(fresh, home, "market"));
    let daily = ordered;
    for (let day = 0; day < 100; day++) daily = advanceCampaign(daily, 1).campaign;
    expect(advanceCampaign(ordered, 100).campaign).toEqual(daily);
  });

  it("ne dépasse jamais la capacité des réserves", () => {
    const { campaign } = advanceCampaign(fresh, 3_000);
    const { flows } = reportCapital(campaign.capital);
    for (const id of Object.keys(campaign.stocks) as ResourceId[]) {
      expect(campaign.stocks[id]).toBeGreaterThanOrEqual(0);
      expect(campaign.stocks[id]).toBeLessThanOrEqual(flows[id].capacity);
    }
  });

  it("relit une partie en cours, chantier compris", () => {
    const ordered = advanceCampaign(accept(orderConstruction(fresh, home, "market")), 7).campaign;
    expect(decodeCampaign(encodeCampaign(ordered), "KARU")).toEqual(ordered);
  });

  it("refuse une partie abîmée ou d'un autre monde", () => {
    expect(() => decodeCampaign(encodeCampaign(fresh), "ALPHA")).toThrow();
    expect(() => decodeCampaign(encodeCampaign({ ...fresh, day: NaN }), "KARU")).toThrow();
    expect(() => decodeCampaign("{", "KARU")).toThrow();
  });
});
