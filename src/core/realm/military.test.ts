import { describe, expect, it } from "vitest";
import { planWeek } from "@/core/economy";
import type { Campaign, KingdomId } from "@/core/types";
import {
  UNITS, acceptsTerms, addTroops, advanceSieges, armiesIn, armiesOf, armyCosts, assaultRatio, assignCommander, bargain, cancelRecruit, checkRecruit, checkWar, commandBonus, declareWar, disbandArmy, editArmy, editLand,
  eligibleOfficers, expectedRatio, feedArmies, fight, findRoute, finishRecruits, forceOf, halfOf, isRansomed, judgePeace, landOf, landsOf, linkBetween, makePeace, manpowerCap, marchArmies, menIn, menOf, mergeArmies, offerTerms,
  orderAssault, orderMarch, payOf, possibleTerms, previewWar, recruit, recruitCost, resolveBattles, scoreFor, seizeFreeLands, setSiegeDefence, setSiegeTactic, siegeAt, splitArmy, stepCost,
  storesLoss, supplyChange, supplyFactors, treatyBetween, unitDefinition, warObjectives, warScore, wearinessOf, weeksToArrive, withRealm, editKingdom, breachGain, siegeWeeks, statusOf, tire, driftWeariness, postOf,
} from ".";
import { FREE, ME, SEAT, borderWith, changeLand, enrich, fresh, give, muster, neighbours, rich, wait, without } from "./fixtures";

const [near] = neighbours as [KingdomId];
const later = (campaign: Campaign, weeks: number): Campaign => ({ ...campaign, day: campaign.day + weeks * 10 });
const own = (campaign: Campaign) => armiesOf(campaign.realm, ME)[0]!;
const must = (result: { ok: true; campaign: Campaign } | { ok: false }): Campaign => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.campaign;
};
const PLAIN = Object.values(fresh.realm.lands).find(({ terrain, traits }) => (terrain === "goldenSand" || terrain === "fertile") && !traits.includes("naturalFortress"))!.id;

/** Bataille rangée entre deux armées toutes neuves, sur le même terrain. */
function clash(attack: Parameters<typeof muster>[3], defence: Parameters<typeof muster>[3], { a = {}, d = {}, landId = PLAIN } = {}) {
  const [one, first] = muster(fresh, ME, landId, attack, a);
  const [two, second] = muster(first, near, landId, defence, d);
  return { campaign: second, one: second.realm.armies[one.id]!, two: second.realm.armies[two.id]!, landId };
}
const oddsOf = ({ campaign, one, two, landId }: ReturnType<typeof clash>) =>
  expectedRatio(campaign, { landId, attacker: forceOf(campaign, ME, [one]), defender: forceOf(campaign, near, [two]) });

describe("levées", () => {
  it("prennent le prix, les hommes et le temps annoncés", () => {
    const cost = recruitCost(rich, ME, "infantry", 200);
    const ordered = must(recruit(rich, ME, SEAT, "infantry", 200));
    expect(rich.stocks.gold - ordered.stocks.gold).toBe(cost.gold);
    expect(rich.stocks.food - ordered.stocks.food).toBe(cost.food);
    expect(rich.realm.kingdoms[ME]!.manpower - ordered.realm.kingdoms[ME]!.manpower).toBe(200);
    const men = menOf(ordered.realm, ME);
    expect(menOf(finishRecruits(later(ordered, 1)).realm, ME)).toBe(men);
    const ready = finishRecruits(later(ordered, 2));
    expect(menOf(ready.realm, ME)).toBe(men + 200);
    expect(finishRecruits(ready)).toEqual(ready);
  });

  it("refusent sans installation, sans hommes, sans argent ou hors d'une terre sûre", () => {
    expect(checkRecruit(rich, ME, SEAT, "royalGuard", 100)).toMatchObject({ reason: "requirement" });
    expect(checkRecruit(rich, ME, SEAT, "infantry", 90_000)).toMatchObject({ reason: "manpower" });
    expect(checkRecruit({ ...rich, stocks: { ...rich.stocks, gold: 0 } }, ME, SEAT, "infantry", 100)).toMatchObject({ reason: "resources" });
    expect(checkRecruit(rich, ME, FREE, "infantry", 100)).toEqual({ reason: "land" });
    const busy = wait(rich, 2, (campaign) => must(recruit(campaign, ME, SEAT, "infantry", 100)));
    expect(checkRecruit(busy, ME, SEAT, "infantry", 100)).toEqual({ reason: "queue" });
    expect(recruit(rich, ME, SEAT, "infantry", -100).ok).toBe(false);
  });

  it("annulées, elles rendent les hommes et la moitié du prix", () => {
    const ordered = must(recruit(rich, ME, SEAT, "infantry", 200));
    const back = cancelRecruit(ordered, ordered.realm.recruits[0]!.id);
    expect(back.realm.kingdoms[ME]!.manpower).toBe(rich.realm.kingdoms[ME]!.manpower);
    expect(back.stocks.gold - ordered.stocks.gold).toBe(Math.floor(recruitCost(rich, ME, "infantry", 200).gold! / 2));
    expect(cancelRecruit(back, ordered.realm.recruits[0]!.id)).toBe(back);
  });

  it("les hommes disponibles ont une limite", () => {
    expect(manpowerCap(fresh, ME)).toBeGreaterThan(fresh.realm.kingdoms[ME]!.manpower);
    expect(manpowerCap(give(fresh, FREE, ME), ME)).toBeGreaterThanOrEqual(manpowerCap(fresh, ME));
  });
});

describe("armes", () => {
  it("chacune a un prix, une solde et un rôle ; aucune ne domine toutes les autres", () => {
    expect(UNITS).toHaveLength(10);
    const worth = ({ attack, defence, cost }: (typeof UNITS)[number]) => (attack + defence) / cost.gold!;
    const best = Math.max(...UNITS.map(worth));
    const strongest = UNITS.reduce((a, b) => (b.attack + b.defence > a.attack + a.defence ? b : a));
    // La plus forte est la plus chère : à prix égal, elle ne l'emporte pas.
    expect(worth(strongest)).toBeLessThan(best);
    for (const { upkeep, weeks, capacity } of UNITS) for (const value of [upkeep, weeks, capacity]) expect(value).toBeGreaterThan(0);
  });

  it("l'avantage d'une arme se voit face à celle qu'elle bat", () => {
    const cavalryOnArchers = oddsOf(clash({ cavalry: 1000 }, { archers: 1000 }));
    const cavalryOnGuards = oddsOf(clash({ cavalry: 1000 }, { desertGuard: 1000 }));
    expect(cavalryOnArchers).toBeGreaterThan(cavalryOnGuards * 1.3);
  });

  it("une armée variée vaut mieux qu'une seule arme", () => {
    const mixed = oddsOf(clash({ infantry: 500, desertGuard: 500 }, { scouts: 500 }));
    const base = (10 * 5 + 11 * 5) / (10 * 10);
    expect(mixed).toBeGreaterThan(oddsOf(clash({ infantry: 1000 }, { scouts: 500 })) * base * 0.99);
  });
});

describe("armées", () => {
  it("se réunissent et se divisent sans perdre ni créer un homme", () => {
    const [other, campaign] = muster(fresh, ME, SEAT, { archers: 300, scouts: 100 });
    const men = menOf(campaign.realm, ME);
    const merged = mergeArmies(campaign, own(fresh).id, other.id);
    expect(armiesOf(merged.realm, ME)).toHaveLength(1);
    expect(menOf(merged.realm, ME)).toBe(men);
    expect(own(merged).troops).toEqual(addTroops(own(fresh).troops, other.troops));
    const split = splitArmy(merged, own(merged).id, halfOf(own(merged).troops));
    expect(armiesOf(split.realm, ME)).toHaveLength(2);
    expect(menOf(split.realm, ME)).toBe(men);
    expect(new Set(armiesOf(split.realm, ME).map(({ id }) => id)).size).toBe(2);
  });

  it("ne se réunissent pas à distance, ni avec elles-mêmes", () => {
    const [far, campaign] = muster(fresh, ME, FREE, { infantry: 300 });
    expect(mergeArmies(campaign, own(fresh).id, far.id)).toBe(campaign);
    expect(mergeArmies(campaign, far.id, far.id)).toBe(campaign);
  });

  it("renvoyées, elles rendent des hommes au pays", () => {
    const gone = disbandArmy(fresh, own(fresh).id);
    expect(armiesOf(gone.realm, ME)).toHaveLength(0);
    expect(gone.realm.kingdoms[ME]!.manpower).toBeGreaterThan(fresh.realm.kingdoms[ME]!.manpower);
    expect(disbandArmy(gone, own(fresh).id)).toBe(gone);
  });

  it("leur solde et leurs vivres pèsent sur l'économie", () => {
    const [army, larger] = muster(fresh, ME, SEAT, { heavy: 1000 });
    expect(armyCosts(larger, ME).pay).toBeGreaterThan(armyCosts(fresh, ME).pay);
    const { gold, food } = planWeek(larger).flows;
    expect(planWeek(fresh).flows.gold.net - gold.net).toBeCloseTo(payOf(army.troops), -1);
    expect(food.net).toBeLessThan(planWeek(fresh).flows.food.net);
  });

  it("un chef de la cour prend le commandement, une seule armée à la fois", () => {
    const [chief] = eligibleOfficers(rich, "commander");
    const led = must(assignCommander(rich, own(rich).id, chief!.id));
    expect(own(led).commanderId).toBe(chief!.id);
    expect(postOf(led.realm, chief!.id)).toEqual({ kind: "commander", armyId: own(led).id });
    expect(eligibleOfficers(led, "commander").some(({ id }) => id === chief!.id)).toBe(false);
    const [other, two] = muster(led, ME, SEAT, { infantry: 200 });
    expect(assignCommander(two, other.id, chief!.id)).toEqual({ ok: false, refusal: { reason: "unavailable" } });
    const relieved = must(assignCommander(led, own(led).id, null));
    expect(own(relieved).commanderId).toBeNull();
    expect(eligibleOfficers(relieved, "commander").some(({ id }) => id === chief!.id)).toBe(true);
  });
});

describe("marches", () => {
  it("passent de voisine en voisine, sans jamais sauter une province", () => {
    const targets = Object.values(fresh.realm.lands).filter(({ ownerId }) => ownerId === null);
    let found = 0;
    for (const { id } of targets) {
      const route = findRoute(fresh.realm, own(fresh), id);
      if (!route) continue;
      found++;
      let from = SEAT;
      for (const step of route.path) {
        expect(linkBetween(landOf(fresh.realm, from), step), `${from} vers ${step}`).toBeDefined();
        from = step;
      }
      expect(from).toBe(id);
      expect(route.weeks).toBeGreaterThan(0);
      expect(route.weeks).toBeLessThan(25);
    }
    expect(found).toBeGreaterThan(5);
  });

  it("une route coûte moins, une montagne coûte plus", () => {
    const land = landOf(fresh.realm, SEAT);
    const to = landOf(fresh.realm, land.links[0]!.id);
    const link = { id: to.id, barrier: null, road: false };
    const cost = (patch: Partial<typeof link> | { barrier: "mountains" }) => stepCost({ ...land, links: [{ ...link, ...patch } as never] }, to);
    expect(cost({ road: true })).toBeLessThan(cost({}));
    expect(cost({ barrier: "mountains" })).toBeGreaterThan(cost({}));
    expect(stepCost(land, landOf(fresh.realm, neighbours.map((id) => fresh.realm.kingdoms[id]!.capitalId).at(-1)!))).toBe(Infinity);
  });

  it("arrivent à la date annoncée", () => {
    const target = Object.values(fresh.realm.lands).filter(({ ownerId }) => ownerId === null).map(({ id }) => ({ id, route: findRoute(fresh.realm, own(fresh), id) })).filter(({ route }) => route && route.path.length === 3)[0]!;
    let campaign = must(orderMarch(fresh, own(fresh).id, target.id));
    const { weeks } = target.route!;
    expect(weeksToArrive(campaign.realm, own(campaign))).toBe(weeks);
    for (let week = 1; week <= weeks; week++) {
      expect(own(campaign).landId).not.toBe(target.id);
      ({ campaign } = marchArmies(later(campaign, 1)));
    }
    expect(own(campaign)).toMatchObject({ landId: target.id, route: [], progress: 0 });
  });

  it("ne franchissent pas une frontière fermée", () => {
    const { capitalId } = fresh.realm.kingdoms[near]!;
    expect(orderMarch(fresh, own(fresh).id, capitalId)).toEqual({ ok: false, refusal: { reason: "border", kingdomId: near } });
    expect(orderMarch(fresh, own(fresh).id, SEAT)).toEqual({ ok: false, refusal: { reason: "here" } });
  });

  it("la cavalerie arrive avant l'infanterie lourde", () => {
    const { realm } = fresh;
    const far = Object.values(realm.lands).filter(({ ownerId }) => ownerId === null).map(({ id }) => id).find((id) => (findRoute(realm, own(fresh), id)?.path.length ?? 0) >= 4)!;
    const weeks = (troops: object) => findRoute(realm, { kingdomId: ME, landId: SEAT, troops }, far)!.weeks;
    expect(weeks({ cavalry: 300 })).toBeLessThan(weeks({ heavy: 300 }));
    // Un seul bataillon lent ralentit toute la colonne.
    expect(weeks({ cavalry: 300, heavy: 100 })).toBe(weeks({ heavy: 300 }));
  });
});

describe("ravitaillement", () => {
  it("se remplit chez soi et baisse loin de chez soi, avec ses raisons", () => {
    expect(supplyChange(fresh, own(fresh))).toBeGreaterThan(0);
    const { capitalId } = fresh.realm.kingdoms[neighbours.at(-1)!]!;
    const [army, campaign] = muster(fresh, ME, capitalId, { infantry: 2500 });
    const factors = supplyFactors(campaign, army);
    expect(factors.find(({ id }) => id === "distance")!.points).toBeLessThan(-15);
    expect(factors.some(({ id }) => id === "crowding")).toBe(true);
    expect(supplyChange(campaign, army)).toBeLessThan(0);
  });

  it("la faim use une armée peu à peu et ne la détruit jamais d'un coup", () => {
    const { capitalId } = fresh.realm.kingdoms[neighbours.at(-1)!]!;
    const [army, start] = muster(fresh, ME, capitalId, { infantry: 2500 }, { supply: 30 });
    let campaign = start;
    let men = 2500;
    for (let week = 0; week < 12; week++) {
      campaign = feedArmies(campaign);
      const left = menIn(campaign.realm.armies[army.id]!.troops);
      expect(left).toBeGreaterThanOrEqual(Math.floor(men * 0.93));
      men = left;
    }
    expect(men).toBeLessThan(2500);
    expect(men).toBeGreaterThan(1000);
    expect(campaign.realm.news.some(({ kind }) => kind === "armyStarving")).toBe(true);
  });

  it("une armée affamée se bat moins bien", () => {
    expect(oddsOf(clash({ infantry: 1000 }, { infantry: 1000 }, { a: { supply: 10 } }))).toBeLessThan(oddsOf(clash({ infantry: 1000 }, { infantry: 1000 })) * 0.85);
  });
});

describe("batailles", () => {
  it("sont gagnées par le plus fort, et rejouées à l'identique", () => {
    const { campaign, one, two, landId } = clash({ infantry: 2000 }, { infantry: 800 });
    const go = () => fight(campaign, { kind: "field", landId, warId: null, attacker: forceOf(campaign, ME, [one]), defender: forceOf(campaign, near, [two]) });
    const { battle, campaign: after } = go();
    expect(battle.winner).toBe("attacker");
    expect(go().battle).toEqual(battle);
    expect(battle.factors.some(({ id, side }) => id === "numbers" && side === "attacker")).toBe(true);
    expect(battle.attacker).toMatchObject({ before: 2000, after: menIn(after.realm.armies[one.id]!.troops) });
    expect(battle.defender.after).toBe(menIn(after.realm.armies[two.id]!.troops));
  });

  it("coûtent des hommes aux deux camps, plus au vaincu, sans anéantir personne", () => {
    for (const men of [900, 1200, 2000, 6000]) {
      const { campaign, one, two, landId } = clash({ infantry: Math.min(3000, men), heavy: Math.max(0, men - 3000) }, { infantry: 1000 });
      const { battle } = fight(campaign, { kind: "field", landId, warId: null, attacker: forceOf(campaign, ME, [one]), defender: forceOf(campaign, near, [two]) });
      const rate = ({ before, after }: { before: number; after: number }) => (before - after) / before;
      const [won, lost] = battle.winner === "attacker" ? [battle.attacker, battle.defender] : [battle.defender, battle.attacker];
      expect(rate(won)).toBeGreaterThan(0);
      expect(rate(lost)).toBeGreaterThan(rate(won));
      expect(rate(lost)).toBeLessThanOrEqual(0.46);
      expect(lost.moraleAfter).toBeLessThan(lost.moraleBefore);
      expect(won.moraleAfter).toBeGreaterThan(won.moraleBefore);
    }
  });

  it("un bon chef, le moral et l'expérience comptent", () => {
    const [chief] = eligibleOfficers(rich, "commander");
    const withSkill = (military: number) => ({ ...chief!, attributes: { ...chief!.attributes, military } });
    expect(commandBonus(withSkill(9))).toBeGreaterThan(commandBonus(withSkill(5)));
    expect(commandBonus(withSkill(9))).toBeGreaterThan(commandBonus(null) + 15);
    const even = oddsOf(clash({ infantry: 1000 }, { infantry: 1000 }));
    expect(oddsOf(clash({ infantry: 1000 }, { infantry: 1000 }, { a: { morale: 95 } }))).toBeGreaterThan(even);
    expect(oddsOf(clash({ infantry: 1000 }, { infantry: 1000 }, { a: { experience: 90 } }))).toBeGreaterThan(even);
  });

  it("le terrain et les remparts aident le défenseur", () => {
    const flat = clash({ infantry: 1000 }, { infantry: 1000 });
    const { campaign, one, two, landId } = flat;
    const steep = changeLand(campaign, landId, { terrain: "mountains" });
    const odds = (where: Campaign, walls = 0) => expectedRatio(where, { landId, attacker: forceOf(where, ME, [one]), defender: forceOf(where, near, [two]), walls });
    expect(odds(steep)).toBeLessThan(odds(campaign));
    expect(odds(campaign, 100)).toBeLessThan(odds(campaign) * 0.75);
  });

  it("le hasard ne renverse pas un rapport de deux contre un", () => {
    const { campaign, one, two, landId } = clash({ infantry: 2400 }, { infantry: 1000 });
    for (let week = 0; week < 60; week++) {
      const now = later(campaign, week);
      expect(fight(now, { kind: "field", landId, warId: null, attacker: forceOf(now, ME, [one]), defender: forceOf(now, near, [two]) }).battle.winner).toBe("attacker");
    }
  });

  it("deux ennemis dans la même province se battent, et le vaincu se replie à côté", () => {
    const bordered = borderWith(rich, near);
    const war = must(declareWar(without(bordered.campaign, near), ME, near, "conquest", bordered.theirs));
    const [strong, first] = muster(war, ME, bordered.mine, { infantry: 2000 });
    const [weak, both] = muster(first, near, bordered.mine, { infantry: 600 });
    const after = resolveBattles(both, new Map([[weak.id, bordered.theirs]]));
    expect(after.realm.battles).toHaveLength(1);
    expect(after.realm.armies[strong.id]!.landId).toBe(bordered.mine);
    const beaten = after.realm.armies[weak.id]!;
    expect(linkBetween(landOf(after.realm, bordered.mine), beaten.landId)).toBeDefined();
    expect(beaten.rallyUntil).toBe(3);
    expect(resolveBattles(after, new Map()).realm.battles).toHaveLength(1);
    expect(wearinessOf(after.realm, near)).toBeGreaterThan(0);
    expect(scoreFor(after.realm, after.realm.wars[0]!, ME)).toBeGreaterThan(0);
  });

  it("une armée prend une terre libre en battant sa milice", () => {
    const [army, campaign] = muster(fresh, ME, FREE, { infantry: 1500 }, { order: "seize" });
    const after = seizeFreeLands(campaign);
    expect(landOf(after.realm, FREE).ownerId).toBe(ME);
    expect(after.realm.battles[0]!.kind).toBe("militia");
    expect(menIn(after.realm.armies[army.id]!.troops)).toBeLessThan(1500);
    expect(seizeFreeLands(after).realm.battles).toHaveLength(1);
    // Prise de force, elle est bien plus agitée qu'une terre ralliée.
    expect(landOf(after.realm, FREE).stability).toBeLessThan(landOf(give(fresh, FREE, ME).realm, FREE).stability - 15);
  });
});

describe("guerres", () => {
  const { campaign: ready, mine, theirs } = borderWith(rich, near);

  it("proposent des buts réels et annoncent leurs conséquences", () => {
    const options = warObjectives(ready.realm, ME, near);
    expect(options.some(({ objective, landId }) => objective === "conquest" && landId === theirs)).toBe(true);
    const plain = previewWar(ready, ME, near, "conquest", theirs);
    const claimed = changeLand(ready, theirs, { claims: [ME] });
    const just = previewWar(claimed, ME, near, "claim", theirs);
    expect(plain.justification).toBe("none");
    expect(just.justification).toBe("claim");
    expect(just.cost.influence).toBeLessThan(plain.cost.influence!);
    expect(just.legitimacy).toBeGreaterThan(plain.legitimacy);
  });

  it("ne se déclarent ni pendant une trêve, ni sans influence, ni à bout de forces", () => {
    const truce = withRealm(ready, { ...ready.realm, treaties: [{ id: "t", kind: "truce", parties: [ME, near], start: 0, end: 20, weekly: 0, status: "active", brokenBy: null, endedWeek: null }] });
    expect(checkWar(truce, ME, near, "conquest", theirs)).toEqual({ reason: "truce" });
    expect(checkWar({ ...ready, stocks: { ...ready.stocks, influence: 0 } }, ME, near, "conquest", theirs)).toMatchObject({ reason: "resources" });
    expect(checkWar(withRealm(ready, (["losses", "failures", "duration"] as const).reduce((realm, cause) => tire(realm, ME, cause, 40), ready.realm)), ME, near, "conquest", theirs)).toMatchObject({ reason: "exhausted" });
    expect(checkWar(ready, ME, near, "conquest", mine)).toEqual({ reason: "objective" });
  });

  it("entrent dans la chronique et ne se déclarent qu'une fois", () => {
    const war = must(declareWar(ready, ME, near, "conquest", theirs));
    expect(war.dynasty.chronicle.at(-1)!.kind).toBe("warDeclared");
    expect(declareWar(war, ME, near, "conquest", theirs)).toEqual({ ok: false, refusal: { reason: "atWar" } });
    expect(war.stocks.influence).toBe(ready.stocks.influence - previewWar(ready, ME, near, "conquest", theirs).cost.influence!);
  });

  /** Une place forte assiégée par une grande armée. */
  const besiege = (troops: object = { infantry: 2500, engineers: 300 }, fort = 2) => {
    const war = must(declareWar(without(changeLand(ready, theirs, { fort, garrison: 500 }), near), ME, near, "conquest", theirs));
    const [army, campaign] = muster(war, ME, theirs, troops);
    return { army, campaign: advanceSieges(campaign) };
  };

  it("une place forte ne tombe pas en un jour, mais elle finit par tomber", () => {
    const { campaign: start } = besiege();
    const siege = siegeAt(start.realm, theirs)!;
    expect(siege).toMatchObject({ attackerId: ME, defenderId: near, breach: 0, stores: 100, tactic: "engines" });
    expect(landOf(start.realm, theirs).occupierId).toBeNull();
    const expected = siegeWeeks(start, siege);
    let campaign = start;
    let weeks = 0;
    while (siegeAt(campaign.realm, theirs) && weeks < 40) {
      campaign = advanceSieges(later(campaign, 1));
      weeks++;
    }
    expect(weeks).toBe(expected);
    expect(weeks).toBeGreaterThan(1);
    expect(weeks).toBeLessThan(16);
    expect(landOf(campaign.realm, theirs)).toMatchObject({ occupierId: ME, ownerId: near });
    expect(statusOf(campaign.realm, theirs)).toBe("occupied");
    expect(warScore(campaign.realm, campaign.realm.wars[0]!).total).toBeGreaterThan(15);
  });

  it("aucun siège ne dure sans fin, même sans machines", () => {
    for (const fort of [1, 3, 5]) {
      const { campaign } = besiege({ infantry: 1200 }, fort);
      expect(siegeWeeks(campaign, siegeAt(campaign.realm, theirs)!), `rempart ${fort}`).toBeLessThanOrEqual(16);
    }
  });

  it("chaque camp a de vrais choix", () => {
    const { campaign } = besiege();
    const siege = siegeAt(campaign.realm, theirs)!;
    const blockade = siegeAt(setSiegeTactic(campaign, siege.id, "blockade").realm, theirs)!;
    expect(storesLoss(campaign.realm, blockade, 2)).toBeGreaterThan(storesLoss(campaign.realm, siege, 2));
    expect(breachGain(campaign.realm, blockade, 2)).toBeLessThan(breachGain(campaign.realm, siege, 2));
    const rationed = siegeAt(setSiegeDefence(campaign, siege.id, "ration").realm, theirs)!;
    expect(storesLoss(campaign.realm, rationed, 2)).toBeLessThan(storesLoss(campaign.realm, siege, 2));
    expect(menOf(advanceSieges(setSiegeDefence(campaign, siege.id, "harass")).realm, ME)).toBeLessThan(menOf(advanceSieges(campaign).realm, ME));
  });

  it("un assaut trop tôt échoue, un assaut par la brèche réussit", () => {
    const { campaign } = besiege({ infantry: 1300 }, 4);
    const siege = siegeAt(campaign.realm, theirs)!;
    expect(assaultRatio(campaign, siege)).toBeLessThan(1);
    const failed = advanceSieges(orderAssault(campaign, siege.id));
    expect(failed.realm.battles.at(-1)).toMatchObject({ kind: "assault", winner: "defender" });
    expect(siegeAt(failed.realm, theirs)).toBeDefined();
    expect(armiesIn(failed.realm, theirs).every(({ order }) => order === null)).toBe(true);
    const { campaign: strong } = besiege({ infantry: 3000, heavy: 1000 }, 2);
    const open = withRealm(strong, { ...strong.realm, sieges: strong.realm.sieges.map((entry) => ({ ...entry, breach: 85 })) });
    expect(landOf(advanceSieges(orderAssault(open, open.realm.sieges[0]!.id)).realm, theirs).occupierId).toBe(ME);
  });

  it("une garnison affamée négocie sa reddition, sans pillage", () => {
    const { campaign } = besiege();
    const [siege] = campaign.realm.sieges;
    expect(offerTerms(campaign, siege!.id)).toEqual({ ok: false, reason: "refused" });
    const hungry = withRealm(campaign, { ...campaign.realm, sieges: [{ ...siege!, stores: 40 }] });
    expect(acceptsTerms(hungry, hungry.realm.sieges[0]!)).toBe(true);
    const taken = must(offerTerms(hungry, siege!.id));
    expect(landOf(taken.realm, theirs).occupierId).toBe(ME);
    expect(landOf(taken.realm, theirs).damage).toBeLessThan(10);
  });

  it("un siège sans assiégeant est levé", () => {
    const { campaign, army } = besiege();
    const left = withRealm(campaign, editArmy(campaign.realm, army.id, { landId: mine }));
    expect(advanceSieges(left).realm.sieges).toHaveLength(0);
  });

  it("Memses prise paie une rançon et reste au joueur", () => {
    const war = must(declareWar(enrich(ready, near), near, ME, "conquest", mine));
    const [, campaign] = muster(changeLand(without(war, ME), SEAT, { garrison: 10 }), near, SEAT, { infantry: 3000 });
    const bare = { ...campaign, capital: { ...campaign.capital, buildings: campaign.capital.buildings.filter(({ type }) => type !== "walls") } };
    const after = wait(bare, 20, (campaign) => (isRansomed(campaign.realm, 0) ? campaign : advanceSieges(campaign)));
    expect(isRansomed(after.realm, 0)).toBe(true);
    expect(landOf(after.realm, SEAT)).toMatchObject({ ownerId: ME, occupierId: null });
    expect(after.stocks.gold).toBeGreaterThan(rich.stocks.gold * 0.65);
    expect(after.stocks.gold).toBeLessThan(rich.stocks.gold);
    // L'ennemi ne revient pas la semaine suivante.
    expect(advanceSieges(later(after, 1)).realm.sieges.filter(({ landId }) => landId === SEAT)).toHaveLength(0);
  });
});

describe("lassitude et paix", () => {
  const { campaign: ready, mine, theirs } = borderWith(rich, near);
  const war = must(declareWar(without(ready, near), ME, near, "conquest", theirs));
  const [first] = war.realm.wars;
  const won = withRealm(later(war, 12), { ...editLand(editKingdom(war.realm, near, { weariness: { losses: 30, duration: 10, occupation: 10, cost: 0, failures: 10 } }), theirs, { occupierId: ME }), wars: [{ ...first!, battleScore: 45 }] });

  it("la lassitude monte avec les pertes et redescend avec la paix", () => {
    const tired = tire(fresh.realm, ME, "losses", 30);
    expect(wearinessOf(tired, ME)).toBe(30);
    let realm = tired;
    for (let week = 0; week < 60; week++) realm = driftWeariness(realm);
    expect(wearinessOf(realm, ME)).toBeLessThan(5);
  });

  it("le jugement d'une offre suit la situation réelle", () => {
    const terms = [{ kind: "land", landId: theirs, to: ME }] as const;
    expect(judgePeace(war, first!, near, terms).accepts).toBe(false);
    const after = judgePeace(won, won.realm.wars[0]!, near, [{ kind: "white" }]);
    expect(after.total).toBeGreaterThan(judgePeace(war, first!, near, [{ kind: "white" }]).total);
    expect(after.accepts).toBe(true);
    // Demander plus rend l'accord plus difficile ; offrir le rend plus facile.
    const reparations = judgePeace(won, won.realm.wars[0]!, near, [{ kind: "reparations", from: near, weekly: 12, weeks: 27 }]);
    expect(reparations.total).toBeLessThan(after.total);
    expect(judgePeace(won, won.realm.wars[0]!, near, [{ kind: "reparations", from: ME, weekly: 12, weeks: 27 }]).total).toBeGreaterThan(after.total);
  });

  it("propose toutes les sortes de clauses", () => {
    const kinds = new Set(possibleTerms(won, won.realm.wars[0]!, ME).map(({ kind }) => kind));
    for (const kind of ["land", "reparations", "vassalage"] as const) expect(kinds).toContain(kind);
  });

  it("la paix donne les terres, signe la trêve, rend le reste et entre dans la chronique", () => {
    const peace = makePeace(won, first!.id, [{ kind: "reparations", from: near, weekly: 12, weeks: 27 }]);
    expect(peace.realm.wars[0]).toMatchObject({ end: 12, victor: "attacker" });
    expect(landOf(peace.realm, theirs)).toMatchObject({ ownerId: near, occupierId: null });
    expect(treatyBetween(peace.realm, ME, near, "truce")).toBeDefined();
    expect(treatyBetween(peace.realm, ME, near, "reparations")!.parties).toEqual([near, ME]);
    expect(peace.dynasty.chronicle.at(-1)!.kind).toBe("peace");
    expect(makePeace(peace, first!.id, [{ kind: "white" }])).toBe(peace);
    const taken = makePeace(won, first!.id, [{ kind: "land", landId: theirs, to: ME }]);
    expect(landOf(taken.realm, theirs)).toMatchObject({ ownerId: ME, occupierId: null });
    expect(landOf(taken.realm, theirs).integration).toBeLessThan(30);
  });

  it("une paix blanche ne change aucune frontière", () => {
    const white = makePeace(won, first!.id, [{ kind: "white" }]);
    expect(landsOf(white.realm, ME)).toHaveLength(landsOf(war.realm, ME).length);
    expect(white.realm.wars[0]!.victor).toBeNull();
    for (const army of Object.values(white.realm.armies)) expect(white.realm.lands[army.landId]!.ownerId === null || white.realm.lands[army.landId]!.occupierId === null).toBe(true);
  });

  it("la vassalité imposée par la paix tient", () => {
    const bound = makePeace(won, first!.id, [{ kind: "vassalage", overlordId: ME, vassalId: near }]);
    expect(treatyBetween(bound.realm, ME, near, "vassalage")!.parties).toEqual([ME, near]);
  });

  it("le vainqueur étranger demande ce que sa position permet", () => {
    const losing = { ...first!, battleScore: -45 };
    const campaign = withRealm(later(war, 12), { ...editLand(war.realm, mine, { occupierId: near }), wars: [losing] });
    expect(scoreFor(campaign.realm, losing, near)).toBeGreaterThan(30);
    expect(bargain(campaign, losing, near).length).toBeGreaterThan(0);
  });
});

it("les exigences des troupes renvoient à de vrais bâtiments", () => {
  for (const { id, requires } of UNITS) for (const { level } of requires) expect(level, id).toBeLessThanOrEqual(4);
  expect(unitDefinition("engineers").siege).toBeGreaterThan(5);
});
