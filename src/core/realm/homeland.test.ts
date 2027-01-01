import { describe, expect, it } from "vitest";
import { advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { cityVitals } from "@/core/cities/population";
import { citiesOf } from "@/core/cities/state";
import { advanceCourts, wedCourts } from "@/core/lineage/courts";
import type { Campaign, KingdomId, Stocks } from "@/core/types";
import { answerHunger, collectIncome, editKingdom, foreignBalance, foreignKingdoms, isSoundRealm, kingdomOf, laneFood, lanesOf, larderOf, openContact, openLane, withRealm, GRAIN_CARGO } from ".";
import { fresh, world } from "./fixtures";

const [first, second] = foreignKingdoms(fresh.realm).map(({ id }) => id) as [KingdomId, KingdomId];
const stocked = (campaign: Campaign, id: KingdomId, stocks: Partial<Stocks>): Campaign => withRealm(campaign, editKingdom(campaign.realm, id, { stocks: { ...kingdomOf(campaign.realm, id).stocks, ...stocks } }));
/** Un royaume dont les villes mangent plus que ses terres ne donnent. */
const crowded = (campaign: Campaign, id: KingdomId): Campaign => ({
  ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((city) => (citiesOf(campaign, id).some((own) => own.id === city.id) ? { ...city, people: { ...city.people, workers: 30_000 } } : city)) },
});

describe("les vivres des royaumes étrangers", () => {
  it("les villes mangent, et la réserve se compte en semaines", () => {
    const full = crowded(fresh, first);
    expect(foreignBalance(full, first).food!).toBeLessThan(foreignBalance(fresh, first).food!);
    const larder = larderOf(stocked(full, first, { food: 300 }), first);
    expect(larder.weekly).toBeLessThan(0);
    expect(larder.weeks).toBe(Math.floor(300 / -larder.weekly));
    expect(larder.isShort).toBe(true);
  });

  it("une cour à court achète du grain : l'or et les sacs changent vraiment de mains", () => {
    const start = stocked(stocked(crowded(fresh, first), first, { food: 40, gold: 500 }), second, { food: 2_000 });
    const met = withRealm(start, foreignKingdoms(start.realm).reduce((realm, { id }) => (id === first ? realm : openContact(realm, first, id, 0)), start.realm));
    const after = answerHunger(met, first);
    const [decision] = kingdomOf(after.realm, first).decisions.slice(-1);
    expect(decision).toMatchObject({ kind: "grain", reason: "need" });
    const seller = decision!.targetId!;
    const moved = (id: KingdomId, what: "food" | "gold") => kingdomOf(after.realm, id).stocks[what] - kingdomOf(met.realm, id).stocks[what];
    expect(moved(first, "food")).toBe(-moved(seller, "food"));
    expect(moved(first, "gold")).toBe(-moved(seller, "gold"));
    expect(moved(first, "food")).toBeGreaterThan(0);
  });

  it("une cour sans souci ne fait rien, et sans vendeur elle travaille ses terres", () => {
    const calm = stocked(fresh, first, { food: 5_000 });
    expect(answerHunger(calm, first)).toBe(calm);
    const alone = answerHunger(stocked(crowded(fresh, first), first, { food: 200, gold: 900, stone: 500 }), first);
    expect(kingdomOf(alone.realm, first).decisions.at(-1)).toMatchObject({ kind: "work", reason: "need" });
  });

  it("une route de grain vide un grenier pour en remplir un autre", () => {
    const linked = openLane(fresh, first, second, { good: "food", reason: "shortage" }, second);
    expect(lanesOf(linked, first)).toHaveLength(1);
    expect(laneFood(linked, first)).toBe(-GRAIN_CARGO);
    expect(laneFood(linked, second)).toBe(GRAIN_CARGO);
  });

  it("la famine se sait une fois, ébranle le trône, arrête les levées et vide les villes", () => {
    const starved = collectIncome(stocked(crowded(fresh, first), first, { food: 5 }), first);
    expect(larderOf(starved, first).isHungry).toBe(true);
    expect(starved.realm.news.filter(({ kind }) => kind === "famineAbroad")).toHaveLength(1);
    expect(kingdomOf(starved.realm, first).stability).toBeLessThan(kingdomOf(fresh.realm, first).stability);
    expect(collectIncome(starved, first).realm.news.filter(({ kind }) => kind === "famineAbroad")).toHaveLength(1);
    const [city] = citiesOf(starved, first);
    const fed = cityVitals(crowded(fresh, first), city!);
    expect(cityVitals(starved, city!).deaths).toBeGreaterThan(fed.deaths);
  });
});

describe("les familles royales étrangères", () => {
  it("un traité de mariage unit deux vraies personnes", () => {
    const courts = Object.fromEntries(Object.entries(fresh.lineage.courts).map(([id, court]) => [id, { ...court, royals: court.royals.map((person) => ({ ...person, spouse: null, birthWeek: -25 * 9 })) }]));
    const ready: Campaign = { ...fresh, lineage: { ...fresh.lineage, courts } };
    const after = wedCourts(ready, first, second, 3);
    expect([first, second].map((id) => after.lineage.courts[id]!.royals.filter(({ spouse }) => spouse).length)).toEqual([1, 1]);
    const told = after.realm.news.at(-1)!;
    expect(told).toMatchObject({ kind: "royalUnionAbroad", kingdoms: [first, second] });
    expect(told.detail!.split("|")).toHaveLength(2);
  });

  it("vivent sans le joueur : unions, naissances, morts et héritiers, toujours nommés d'après l'état du monde", () => {
    let campaign: Campaign = fresh;
    const kinds = new Set<string>();
    for (let week = 1; week <= 200; week += 1) {
      campaign = ignoring(advanceWeek(campaign).campaign);
      for (const { kind } of campaign.realm.news) kinds.add(kind);
    }
    for (const kind of ["royalBirthAbroad", "royalWeddingAbroad", "royalDeathAbroad"]) expect(kinds).toContain(kind);
    expect(isSoundRealm(campaign.realm, campaign)).toBe(true);
    expect(decodeCampaign(encodeCampaign(campaign), world).campaign).toEqual(campaign);
  });

  it("un trône sans héritier reconnaît l'aîné des enfants, qui quitte alors les rangs de la famille", () => {
    const court = fresh.lineage.courts[first]!;
    const child = { ...court.royals[0]!, id: "aine", spouse: null, birthWeek: -16 * 9, life: { ...court.royals[0]!.life!, blood: { kingdomId: first, degree: 1 as const, renounced: false } } };
    const ready: Campaign = { ...withRealm(fresh, editKingdom(fresh.realm, first, { heir: null })), lineage: { ...fresh.lineage, courts: { ...fresh.lineage.courts, [first]: { ...court, royals: [child] } } } };
    const after = advanceCourts(ready, 9);
    expect(kingdomOf(after.realm, first).heir?.id).toBe("aine");
    expect(after.lineage.courts[first]!.royals.some(({ id }) => id === "aine")).toBe(false);
  });
});
