import { describe, expect, it } from "vitest";
import { advanceDay, advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { checkConstruction, checkUpgrade, maxLevelOf, orderConstruction, priceOfLevel } from "@/core/capital";
import { planWeek } from "@/core/economy";
import { availablePeople, dutyOf } from "@/core/empire/duties";
import { refreshBoons } from "@/core/empire/boons";
import { advanceMystery } from "@/core/exploration/mysteries";
import { armyCosts, checkRecruit, findRoute, marchBoost, scoreBetween } from "@/core/realm";
import { ME, SEAT, fresh, muster, world } from "@/core/realm/fixtures";
import type { Campaign, TechId } from "@/core/types";
import {
  FUNDING, QUEUE_LIMIT, TECHNOLOGIES, TECH_BRANCHES, assignScholar, checkTech, completeTech, daysToLearn, fundResearch, gainInsight, knows, layoutTechs, leastDays, pathTo, queueResearch,
  researchCandidates, scienceRate, startResearch, statusOfTech, teamSlots, technology,
} from ".";

const rich: Campaign = { ...fresh, stocks: { gold: 9_000, food: 9_000, water: 3_000, stone: 9_000, influence: 900, crystals: 300 } };
const learn = (campaign: Campaign, ...ids: TechId[]) => refreshBoons(ids.reduce((next, id) => pathTo(next, id).reduce(completeTech, next), campaign));
const go = (campaign: Campaign, id: TechId): Campaign => {
  const result = startResearch(campaign, id);
  if (!result.ok) throw new Error(result.refusal.reason);
  return result.campaign;
};
const live = (campaign: Campaign, days: number) => {
  let next = campaign;
  for (let day = 0; day < days; day++) next = advanceDay(ignoring(next)).campaign;
  return next;
};

describe("arbre des techniques", () => {
  it("propose dix branches, chacune avec plusieurs techniques d'âges différents", () => {
    expect(new Set(TECHNOLOGIES.map(({ id }) => id)).size).toBe(TECHNOLOGIES.length);
    for (const branch of TECH_BRANCHES) {
      const techs = TECHNOLOGIES.filter((tech) => tech.branch === branch);
      expect(techs.length).toBeGreaterThanOrEqual(4);
      expect(new Set(techs.map(({ tier, lane }) => `${tier}-${lane}`)).size).toBe(techs.length);
      expect(techs.some(({ tier }) => tier === 1)).toBe(true);
    }
  });

  it("n'a ni boucle ni prérequis plus avancé que la technique", () => {
    for (const { id, tier, requires } of TECHNOLOGIES) for (const required of requires) expect(technology(required).tier, id).toBeLessThan(tier);
  });

  it("mène chaque branche à son quatrième âge sans passer par plus de deux autres", () => {
    for (const branch of TECH_BRANCHES) {
      const goal = TECHNOLOGIES.find((tech) => tech.branch === branch && tech.tier === 4)!;
      expect(new Set(pathTo(fresh, goal.id).map((id) => technology(id).branch)).size, branch).toBeLessThanOrEqual(3);
    }
  });

  it("donne à chaque technique un effet ou une ouverture", () => {
    for (const { boons, unlocks } of TECHNOLOGIES) expect(Object.keys(boons).length + unlocks.length).toBeGreaterThan(0);
  });

  it("place chaque technique dans la bande de sa branche, sans superposition", () => {
    const { nodes, bands, links } = layoutTechs();
    expect(new Set(nodes.map(({ column, row }) => `${column}-${row}`)).size).toBe(TECHNOLOGIES.length);
    for (const { tech, row } of nodes) {
      const band = bands.find(({ branch }) => branch === tech.branch)!;
      expect(row >= band.row && row < band.row + band.rows).toBe(true);
    }
    expect(links).toHaveLength(TECHNOLOGIES.reduce((sum, { requires }) => sum + requires.length, 0));
  });
});

describe("prérequis", () => {
  it("n'ouvre au départ que les techniques sans condition", () => {
    for (const { id, requires, mystery, age } of TECHNOLOGIES) expect(checkTech(fresh, id) === null).toBe(requires.length === 0 && !mystery && !age);
    expect(startResearch(fresh, "crystalCells")).toEqual({ ok: false, refusal: { reason: "techs", missing: ["solarCollection"] } });
    expect(statusOfTech(learn(fresh, "solarCollection"), "crystalCells")).toBe("available");
  });

  it("demande l'étude d'un mystère sur place", () => {
    const ready = learn(fresh, "materialAnalysis");
    expect(checkTech(ready, "lostEnergy")).toEqual({ reason: "mystery", mystery: "ancientEngine" });
    expect(checkTech(advanceMystery(ready, "ancientEngine", "located"), "lostEnergy")).not.toBeNull();
    expect(checkTech(advanceMystery(ready, "ancientEngine", "investigated"), "lostEnergy")).toBeNull();
  });
});

describe("recherche", () => {
  it("avance chaque jour au rythme annoncé, et finit au jour annoncé", () => {
    let campaign = go(fresh, "solarCollection");
    const { daily } = scienceRate(campaign, "solarCollection");
    campaign = live(campaign, 1);
    expect(campaign.research.progress.solarCollection).toBeCloseTo(daily);
    const left = daysToLearn(campaign, "solarCollection");
    expect(knows(live(campaign, left - 1).research, "solarCollection")).toBe(false);
    expect(knows(live(campaign, left).research, "solarCollection")).toBe(true);
  });

  it("n'avance pas sans jour, et un jour reçu deux fois ne compte qu'une fois", () => {
    const campaign = go(fresh, "solarCollection");
    const once = advanceDay(campaign, campaign.day).campaign;
    expect(advanceDay(once, campaign.day).campaign).toBe(once);
  });

  it("ne va jamais plus vite que la durée la plus courte", () => {
    const buildings = [...rich.capital.buildings, { id: "o", type: "observatory" as const, level: 4, slot: 5, project: null }];
    let campaign: Campaign = gainInsight({ ...rich, capital: { ...rich.capital, buildings } }, 500);
    for (const { id } of researchCandidates(campaign).slice(0, 5)) {
      const result = assignScholar(campaign, id);
      if (result.ok) campaign = result.campaign;
    }
    expect(daysToLearn(fundResearch(campaign, "generous"), "solarCollection")).toBeGreaterThanOrEqual(leastDays("solarCollection"));
  });

  it("garde les points d'une recherche mise de côté", () => {
    const begun = live(go(fresh, "solarCollection"), 5);
    const points = begun.research.progress.solarCollection!;
    const other = live(go(begun, "ceramicAlloys"), 3);
    expect(other.research.progress.solarCollection).toBe(points);
    expect(other.research.queue).toEqual(["solarCollection"]);
    expect(go(other, "solarCollection").research.progress.solarCollection).toBe(points);
  });

  it("enchaîne la file toute seule, prérequis compris, et prévient quand elle est vide", () => {
    const planned = queueResearch(fresh, "powerGrid");
    if (!planned.ok) throw new Error();
    expect([planned.campaign.research.current, ...planned.campaign.research.queue]).toEqual(["solarCollection", "crystalCells", "powerGrid"]);
    let campaign = planned.campaign;
    for (const id of ["solarCollection", "crystalCells", "powerGrid"] as const) {
      expect(campaign.research.current).toBe(id);
      campaign = completeTech(campaign, id);
    }
    expect(campaign.research.current).toBeNull();
    expect(campaign.journal.entries.some(({ kind }) => kind === "researchIdle")).toBe(true);
    expect(TECHNOLOGIES.reduce((next, { id }) => { const result = queueResearch(next, id); return result.ok ? result.campaign : next; }, fresh).research.queue.length).toBeLessThanOrEqual(QUEUE_LIMIT);
  });

  it("retire de la file ce qui n'a plus ses prérequis", () => {
    const planned = queueResearch(go(fresh, "ceramicAlloys"), "powerGrid");
    if (!planned.ok) throw new Error();
    const removed = queueResearch(planned.campaign, "solarCollection");
    expect(removed.ok && removed.campaign.research.queue).toEqual([]);
  });

  it("n'acquiert jamais deux fois la même technique", () => {
    const once = completeTech(fresh, "solarCollection");
    expect(completeTech(once, "solarCollection")).toBe(once);
  });

  it("coûte ce que son budget annonce, et rien quand elle est arrêtée", () => {
    const cost = (campaign: Campaign) => planWeek(campaign).lines.filter(({ source }) => source === "research").map(({ resource, amount }) => [resource, amount]);
    expect(cost(fresh)).toEqual([]);
    expect(cost(go(fresh, "solarCollection"))).toEqual([["gold", -FUNDING.steady.cost.gold!]]);
    expect(cost(fundResearch(go(fresh, "solarCollection"), "generous"))).toEqual([["gold", -60], ["crystals", -0.6]]);
  });
});

describe("rythme", () => {
  const rate = (campaign: Campaign, id: TechId = "experimentalReactors") => scienceRate(campaign, id).daily;

  it("dépend de l'observatoire, du budget, de la spécialisation et du savoir du terrain", () => {
    const base = rate(rich);
    expect(rate({ ...rich, capital: { ...rich.capital, buildings: [...rich.capital.buildings, { id: "o", type: "observatory", level: 2, slot: 5, project: null }] } })).toBeGreaterThan(base);
    expect(rate(fundResearch(rich, "generous"))).toBeGreaterThan(base);
    expect(rate(fundResearch(rich, "lean"))).toBeLessThan(base);
    expect(rate(learn(rich, "crystalCells"))).toBeGreaterThan(base);
    expect(rate(gainInsight(rich, 40))).toBeGreaterThan(base);
    expect(rate({ ...rich, economy: { ...rich.economy, streaks: { ...rich.economy.streaks, gold: 2 } } })).toBeLessThan(base);
  });

  it("consomme le savoir du terrain peu à peu", () => {
    const campaign = live(gainInsight(go(fresh, "solarCollection"), 20), 3);
    expect(campaign.research.insight).toBeLessThan(20);
    expect(campaign.research.insight).toBeGreaterThan(0);
  });

  it("gagne à employer un savant, qui n'est alors plus libre pour autre chose", () => {
    const [scholar] = researchCandidates(rich);
    const result = assignScholar(rich, scholar!.id);
    if (!result.ok) throw new Error();
    expect(rate(result.campaign)).toBeGreaterThan(rate(rich));
    expect(dutyOf(result.campaign, scholar!.id)).toBe("research");
    expect(availablePeople(result.campaign).some(({ id }) => id === scholar!.id)).toBe(false);
    expect(teamSlots(rich)).toBe(1);
    expect(assignScholar(result.campaign, researchCandidates(result.campaign)[0]!.id)).toEqual({ ok: false, refusal: { reason: "teamFull" } });
  });

  it("un savant mort quitte les travaux", () => {
    const [scholar] = researchCandidates(rich);
    const result = assignScholar(rich, scholar!.id);
    if (!result.ok) throw new Error();
    const { dynasty } = result.campaign;
    const dead: Campaign = { ...result.campaign, dynasty: { ...dynasty, characters: { ...dynasty.characters, [scholar!.id]: { ...scholar!, deathWeek: 0, health: 0 } } } };
    expect(live(dead, 1).research.team).toEqual([]);
  });
});

describe("ce que les techniques changent", () => {
  it("ouvre des bâtiments et repousse les niveaux", () => {
    expect(checkConstruction(rich, SEAT, "sunwell")).toEqual({ reason: "requirement", requirement: { kind: "technology", id: "solarCollection" } });
    const bright = learn(rich, "solarCollection");
    expect(checkConstruction(bright, SEAT, "sunwell")).toBeNull();
    expect(orderConstruction(bright, SEAT, "sunwell").ok).toBe(true);
    const wells = { id: "w", type: "wells" as const, level: 5, slot: 4, project: null };
    const grown = { ...rich, capital: { ...rich.capital, level: 5 as const, buildings: [...rich.capital.buildings, wells] } };
    expect(checkUpgrade(grown, wells)).toEqual({ reason: "maxLevel" });
    expect(maxLevelOf(learn(grown, "waterHarvesting"), "wells")).toBe(6);
    expect(checkUpgrade(learn(grown, "waterHarvesting"), wells)).toBeNull();
  });

  it("ouvre des troupes, allège les armées et presse leur marche", () => {
    expect(checkRecruit(rich, ME, SEAT, "sentinels", 100)).toEqual({ reason: "technology", id: "reconDrones" });
    expect(checkRecruit(learn(rich, "reconDrones"), ME, SEAT, "sentinels", 100)?.reason).not.toBe("technology");
    const [army, marching] = muster(rich, ME, SEAT, { heavy: 1_000 });
    const target = Object.values(marching.realm.lands).find(({ links, id }) => id !== SEAT && !links.some((link) => link.id === SEAT) && findRoute(marching.realm, army, id))!.id;
    const ready = learn(marching, "strategicDefence", "hoverTransport", "adaptation");
    expect(armyCosts(ready, ME).pay).toBeLessThan(armyCosts(marching, ME).pay);
    expect(marchBoost(ready, { kingdomId: ME, commanderId: null })).toBeCloseTo(1.15);
    expect(findRoute(ready.realm, army, target, marchBoost(ready, { kingdomId: ME, commanderId: null }))!.weeks).toBeLessThanOrEqual(findRoute(marching.realm, army, target)!.weeks);
  });

  it("améliore les récoltes, les prix des chantiers et la parole des envoyés", () => {
    const net = (campaign: Campaign, id: "food" | "stone") => planWeek(campaign).flows[id].income;
    expect(net(learn(rich, "precisionIrrigation"), "food")).toBeGreaterThan(net(rich, "food"));
    // Un effet chiffré en ressources arrive tout entier dans les comptes de la semaine.
    expect(net(learn(rich, "ceramicAlloys"), "stone")).toBe(net(rich, "stone") + 10);
    const forge = { id: "f", type: "foundry" as const, level: 1, slot: 5, project: null };
    expect(net({ ...rich, capital: { ...rich.capital, buildings: [...rich.capital.buildings, forge] } }, "stone")).toBeGreaterThan(net(rich, "stone"));
    expect(priceOfLevel(learn(rich, "adaptiveMaterials"), "market", 1).gold).toBeLessThan(priceOfLevel(rich, "market", 1).gold!);
    const other = Object.keys(rich.realm.kingdoms).find((id) => id !== ME)!;
    expect(scoreBetween(learn(rich, "deepSpaceSignals"), ME, other)).toBeGreaterThan(scoreBetween(rich, ME, other));
  });

  it("se sauvegarde et refuse une recherche abîmée", () => {
    const campaign = live(go(learn(rich, "crystalCells"), "powerGrid"), 12);
    const back = decodeCampaign(encodeCampaign(campaign), world).campaign;
    expect(back.research).toEqual(campaign.research);
    expect(back.capital.boons).toEqual(campaign.capital.boons);
    expect(advanceWeek(ignoring(back)).campaign).toEqual(advanceWeek(ignoring(campaign)).campaign);
    const broken = { ...campaign, research: { ...campaign.research, done: [{ id: "unknownTech" as TechId, day: 1 }] } };
    expect(() => decodeCampaign(encodeCampaign(broken), world)).toThrow();
  });
});
