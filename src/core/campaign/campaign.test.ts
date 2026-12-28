import { describe, expect, it } from "vitest";
import {
  BUILDING_TYPES, CAPITAL_STAGES, CREWS, buildingDefinition, checkConstruction, checkExpansion, checkUpgrade, costOfLevel,
  daysOfLevel, freeSlots, listSlots, nextStage, orderConstruction, orderExpansion, orderUpgrade,
  requirementsOfLevel, statusOf, type OrderResult,
} from "@/core/capital";
import { weeksFor } from "@/core/calendar";
import { capacitiesOf, planWeek } from "@/core/economy";
import type { BuildingType, Campaign, ResourceId } from "@/core/types";
import { generateWorld } from "@/core/world";
import { ignoring } from "./bots";
import { STARTING_EMPIRE, advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from ".";

const world = generateWorld("KARU");
const fresh = startCampaign(world);
const home = fresh.capital.provinceId;
const RICH = { gold: 1e6, food: 1e6, water: 1e6, stone: 1e6, influence: 1e6, crystals: 1e6 };

const accept = (result: OrderResult): Campaign => {
  if (!result.ok) throw new Error(`Refusé : ${JSON.stringify(result.refusal)}`);
  return result.campaign;
};
const refusalOf = (result: OrderResult) => (result.ok ? null : result.refusal);
/** Fait passer des semaines sans que les événements n'interrompent le test. */
function pass(start: Campaign, weeks: number) {
  let campaign = start;
  const events = [];
  for (let week = 0; week < weeks; week++) {
    const outcome = advanceWeek(ignoring(campaign));
    campaign = outcome.campaign;
    events.push(...outcome.completed);
  }
  return { campaign, events };
}
const build = (campaign: Campaign, type: BuildingType) => {
  const ordered = accept(orderConstruction(campaign, home, type));
  return { ...pass(ordered, weeksFor(daysOfLevel(type, 1))).campaign, stocks: campaign.stocks };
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
    for (const { income, expenses } of Object.values(planWeek(fresh).flows)) expect(income).toBeGreaterThanOrEqual(expenses);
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

  it("n'applique les effets qu'à l'achèvement, la semaine prévue", () => {
    const before = planWeek(fresh).flows.gold.income;
    const ordered = accept(orderConstruction(fresh, home, "market"));
    const weeks = weeksFor(daysOfLevel("market", 1));
    const almost = pass(ordered, weeks - 1);
    expect(almost.events).toEqual([]);
    expect(almost.campaign.capital.buildings.at(-1)!.level).toBe(0);
    const done = pass(almost.campaign, 1);
    expect(done.events).toEqual([{ kind: "built", type: "market", level: 1 }]);
    expect(planWeek(done.campaign).flows.gold.income).toBeGreaterThan(before + 30);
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
    campaign = build({ ...pass(campaign, 6).campaign, stocks: RICH }, "granary");
    expect(checkConstruction(campaign, home, "granary")).toEqual({ reason: "slots" });
  });
});

describe("amélioration", () => {
  it("garde l'ancien niveau actif pendant les travaux, puis renforce l'effet", () => {
    const estate = fresh.capital.buildings.find(({ type }) => type === "estate")!;
    const food = (campaign: Campaign) => planWeek({ ...campaign, day: 0, economy: fresh.economy }).lines.find(({ source }) => source === "estate")!.amount;
    const ordered = accept(orderUpgrade(fresh, estate.id));
    expect(food(ordered)).toBe(food(fresh));
    expect(ordered.stocks.gold).toBe(fresh.stocks.gold - costOfLevel("estate", 2).gold!);
    expect(refusalOf(orderUpgrade(ordered, estate.id))).toEqual({ reason: "busy" });
    const { campaign, events } = pass(ordered, weeksFor(daysOfLevel("estate", 2)));
    expect(events).toEqual([{ kind: "upgraded", type: "estate", level: 2 }]);
    expect(food(campaign)).toBeCloseTo(food(fresh) * 2, -1);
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
    campaign = pass(accept(orderUpgrade(campaign, campaign.capital.buildings[0]!.id)), 20).campaign;
    const slots = freeSlots(campaign.capital).length;
    const { campaign: grown, events } = pass(accept(orderExpansion({ ...campaign, stocks: RICH })), 6);
    expect(events).toEqual([{ kind: "expanded", level: 2 }]);
    expect(freeSlots(grown.capital)).toHaveLength(slots + 2);
  });

  it("ne demande jamais plus que les réserves ne peuvent contenir", () => {
    for (const { level } of CAPITAL_STAGES) {
      const capacities = capacitiesOf({ ...fresh.capital, level, buildings: [] });
      const affordable = (cost: object) => {
        for (const [id, amount] of Object.entries(cost)) expect(amount, `${id}, niveau ${level}`).toBeLessThanOrEqual(capacities[id as ResourceId]);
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
});

describe("sauvegarde", () => {
  it("relit une partie en cours, chantier compris", () => {
    const ordered = pass(accept(orderConstruction(fresh, home, "market")), 2).campaign;
    expect(decodeCampaign(encodeCampaign(ordered), world)).toEqual({ campaign: ordered, isUpgraded: false, isAwakened: false, isEnlarged: false, isCivilized: false, isMended: false, isModernised: false, isEnlivened: false, isDeepened: false, isRevived: false });
  });

  it("refuse une partie abîmée ou d'un autre monde", () => {
    expect(() => decodeCampaign(encodeCampaign(fresh), { ...world, seed: "ALPHA" })).toThrow();
    expect(() => decodeCampaign(encodeCampaign({ ...fresh, day: NaN }), world)).toThrow();
    expect(() => decodeCampaign("{", world)).toThrow();
  });
});
