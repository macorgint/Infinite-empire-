import { LEVELS } from "@/core/difficulty";
import { describe, expect, it } from "vitest";
import { advanceWeek } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { planWeek } from "@/core/economy";
import { rulerOf } from "@/core/dynasty";
import type { Campaign, FactionId, IntegrationApproach, KingdomId, ProvincePolicy } from "@/core/types";
import {
  APPROACHES, COUNCIL_ACTS, POLICIES, REALM_EVENTS, REVOLT_WEEKS, UNREST_WEEKS, advanceFactions, advanceLands, annex, annexTerms, answerRealmEvent, appointGovernor, checkAnnex, checkCouncil, checkWork, costOf, decree,
  declareWar, drawRealmEvent, efficiencyOf, eligibleOfficers, factionFactors, factionTarget, factionWeight, finishMissions, governorEffect, governorLoyalty, integrationPace, isPlayerSeat, landOf, landsOf, listAdvice,
  orderWork, postOf, reachCap, recallGovernor, reliefWait, sendRelief, setApproach, setPolicy, settlePosts, stabilityFactors, stabilityTarget, withRealm, workTerms, yieldOf, facilitiesOf, sign,
} from ".";
import { FREE, ME, SEAT, borderWith, changeLand, fresh, give, muster, neighbours, rich, wait, without } from "./fixtures";

const [near] = neighbours as [KingdomId];
const later = (campaign: Campaign, weeks: number): Campaign => ({ ...campaign, day: campaign.day + weeks * 10 });
const must = (result: { ok: true; campaign: Campaign } | { ok: false }): Campaign => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.campaign;
};
const conquered = give(rich, FREE, ME, "conquered");
const land = (campaign: Campaign) => landOf(campaign.realm, FREE);
const landWeek = (campaign: Campaign) => advanceLands(later(campaign, 1));

describe("ralliement d'une terre libre", () => {
  it("coûte, prend du temps, puis donne une province calme mais pas encore intégrée", () => {
    const { cost, weeks } = annexTerms(rich, ME, FREE);
    const sent = must(annex(rich, ME, FREE));
    expect(rich.stocks.gold - sent.stocks.gold).toBe(cost.gold);
    expect(rich.stocks.influence - sent.stocks.influence).toBe(cost.influence);
    expect(land(finishMissions(later(sent, weeks - 1))).ownerId).toBeNull();
    const joined = finishMissions(later(sent, weeks));
    expect(land(joined).ownerId).toBe(ME);
    expect(land(joined).integration).toBeLessThan(100);
    expect(joined.dynasty.chronicle.at(-1)!.kind).toBe("landJoined");
    expect(finishMissions(joined)).toBe(joined);
  });

  it("ne vise que les terres libres qui touchent le royaume", () => {
    const { capitalId } = rich.realm.kingdoms[near]!;
    expect(checkAnnex(rich, ME, capitalId)).toEqual({ reason: "owned" });
    const far = Object.values(rich.realm.lands).find(({ ownerId, links }) => ownerId === null && !links.some(({ id }) => id === SEAT))!;
    expect(checkAnnex(rich, ME, far.id)).toEqual({ reason: "far" });
    expect(checkAnnex(must(annex(rich, ME, FREE)), ME, FREE)).toEqual({ reason: "underway" });
    expect(checkAnnex(fresh, ME, FREE) === null || checkAnnex(fresh, ME, FREE)!.reason === "resources").toBe(true);
  });

  it("devient plus cher à mesure que le royaume grandit", () => {
    const grown = Object.values(rich.realm.lands).filter(({ ownerId, id }) => ownerId === null && id !== FREE).slice(0, 6).reduce((campaign, { id }) => give(campaign, id, ME), rich);
    expect(annexTerms(grown, ME, FREE).cost.gold).toBeGreaterThan(annexTerms(rich, ME, FREE).cost.gold!);
  });
});

describe("occupation et intégration", () => {
  it("une terre conquise est agitée, étrangère et peu productive", () => {
    expect(land(conquered).stability).toBeLessThan(45);
    expect(land(conquered).integration).toBeLessThan(25);
    expect(efficiencyOf(conquered, land(conquered)).total).toBeLessThan(0.7);
    expect(stabilityFactors(conquered, land(conquered)).some(({ id, points }) => id === "strangers" && points < 0)).toBe(true);
  });

  it("chaque approche a son avantage et son prix", () => {
    const outcome = (approach: IntegrationApproach) => {
      const held = setApproach(conquered, FREE, approach);
      return { calm: stabilityTarget(held, land(held)), pace: integrationPace(held, land(held)), gold: yieldOf(held, land(held)).gold!, cost: costOf(held, land(held)) };
    };
    const [military, autonomy, administration, reconstruction] = (["military", "autonomy", "administration", "reconstruction"] as const).map(outcome) as [ReturnType<typeof outcome>, ReturnType<typeof outcome>, ReturnType<typeof outcome>, ReturnType<typeof outcome>];
    expect(autonomy.calm).toBeGreaterThan(military.calm);
    expect(autonomy.gold).toBeLessThan(administration.gold);
    expect(administration.pace).toBeGreaterThan(reconstruction.pace);
    expect(reconstruction.cost).toBeGreaterThan(administration.cost);
    expect(military.calm).toBeGreaterThan(administration.calm);
    expect(APPROACHES.reconstruction.recovery).toBeGreaterThan(0);
  });

  it("l'intégration avance chaque semaine, aboutit, et rapporte davantage", () => {
    const calm = changeLand(setApproach(conquered, FREE, "administration"), FREE, { stability: 70, damage: 0 });
    let campaign = calm;
    let weeks = 0;
    while (land(campaign).integration < 100 && weeks < 200) {
      campaign = changeLand(landWeek(campaign), FREE, { stability: 70 });
      weeks++;
    }
    expect(weeks).toBeGreaterThan(20);
    expect(weeks).toBeLessThan(100);
    expect(yieldOf(campaign, land(campaign)).gold).toBeGreaterThan(yieldOf(calm, land(calm)).gold! * 1.3);
    expect(campaign.realm.news.filter(({ kind }) => kind === "landIntegrated")).toHaveLength(1);
  });

  it("la révolte prévient, laisse le temps d'agir, puis seulement emporte la terre", () => {
    const angry = (campaign: Campaign) => changeLand(campaign, FREE, { stability: 5, integration: 5 });
    let campaign = landWeek(angry(conquered));
    expect(land(campaign).unrestSince).toBe(1);
    expect(campaign.realm.news.some(({ kind }) => kind === "unrest")).toBe(true);
    campaign = wait(campaign, UNREST_WEEKS, (now) => landWeek(angry(now)));
    expect(land(campaign).revoltSince).toBe(1 + UNREST_WEEKS);
    expect(yieldOf(campaign, land(campaign))).toEqual({});
    expect(land(wait(campaign, REVOLT_WEEKS - 1, (now) => landWeek(angry(now)))).ownerId).toBe(ME);
    expect(land(wait(campaign, REVOLT_WEEKS, (now) => landWeek(angry(now)))).ownerId).not.toBe(ME);
    // Trois remèdes : l'autonomie, des vivres, ou une armée.
    expect(land(setApproach(campaign, FREE, "autonomy")).revoltSince).toBeNull();
    const [, guarded] = muster(campaign, ME, FREE, { infantry: 2000 });
    const crushed = landWeek(guarded);
    expect(land(crushed).revoltSince).toBeNull();
    expect(crushed.realm.battles.at(-1)!.kind).toBe("revolt");
  });

  it("les secours apaisent, se paient, et attendent avant de recommencer", () => {
    const helped = sendRelief(conquered, FREE);
    expect(land(helped).stability).toBe(land(conquered).stability + 14);
    expect(helped.stocks.gold).toBeLessThan(conquered.stocks.gold);
    expect(reliefWait(helped, FREE)).toBe(9);
    expect(sendRelief(helped, FREE)).toBe(helped);
  });

  it("un royaume trop étendu se relâche", () => {
    const wide = Object.values(rich.realm.lands).filter(({ ownerId }) => ownerId === null).slice(0, reachCap(rich, ME) + 4).reduce((campaign, { id }) => give(campaign, id, ME), rich);
    const [one] = landsOf(wide.realm, ME).filter(({ id }) => !isPlayerSeat(wide, id));
    expect(stabilityFactors(wide, one!).find(({ id }) => id === "overreach")!.points).toBeLessThan(0);
    expect(listAdvice(wide).some(({ id }) => id === "overreach")).toBe(true);
  });
});

describe("politiques et travaux", () => {
  it("chaque politique donne d'une main et reprend de l'autre", () => {
    for (const [id, effects] of Object.entries(POLICIES)) {
      if (id === "balanced") continue;
      const gains = [effects.income > 0, effects.stability > 0, effects.integration > 0, effects.cost < 0];
      const losses = [effects.income < 0, effects.stability < 0, effects.integration < 0, effects.cost > 0];
      expect(gains.some(Boolean) && losses.some(Boolean), id).toBe(true);
    }
    const calm = changeLand(conquered, FREE, { integration: 100, stability: 60 });
    const gold = (policy: ProvincePolicy) => {
      const set = setPolicy(calm, FREE, policy);
      return yieldOf(set, land(set)).gold!;
    };
    expect(gold("taxation")).toBeGreaterThan(gold("balanced"));
    expect(gold("autonomy")).toBeLessThan(gold("balanced"));
    expect(setPolicy(setPolicy(calm, FREE, "taxation"), FREE, "economic")).toEqual(setPolicy(calm, FREE, "taxation"));
  });

  it("les travaux se paient, durent et améliorent la province une seule fois", () => {
    const { cost, weeks } = workTerms(conquered, land(conquered), "develop");
    const started = must(orderWork(conquered, ME, FREE, "develop"));
    expect(conquered.stocks.gold - started.stocks.gold).toBe(cost.gold);
    expect(checkWork(started, ME, FREE, "roads")).toEqual({ reason: "busy" });
    const calm = (campaign: Campaign) => changeLand(landWeek(campaign), FREE, { stability: 60 });
    expect(land(wait(started, weeks - 1, calm)).development).toBe(land(conquered).development);
    const done = wait(started, weeks, calm);
    expect(land(done).development).toBe(land(conquered).development + 1);
    expect(land(calm(done)).development).toBe(land(done).development);
    expect(checkWork(rich, ME, SEAT, "develop")).toEqual({ reason: "notYours" });
  });
});

describe("gouverneurs", () => {
  const [best] = eligibleOfficers(conquered, "governor");
  const named = must(appointGovernor(conquered, FREE, best!.id));

  it("viennent des personnages de la cour, un poste chacun", () => {
    expect(land(named).governorId).toBe(best!.id);
    expect(named.dynasty.characters[best!.id]).toBeDefined();
    expect(postOf(named.realm, best!.id)).toEqual({ kind: "governor", landId: FREE });
    expect(eligibleOfficers(named, "governor").some(({ id }) => id === best!.id)).toBe(false);
    expect(appointGovernor(named, FREE, best!.id).ok).toBe(false);
    expect(appointGovernor(conquered, FREE, rulerOf(conquered.dynasty).id).ok).toBe(false);
    expect(appointGovernor(conquered, SEAT, best!.id).ok).toBe(false);
    expect(named.dynasty.chronicle.at(-1)!.kind).toBe("governor");
  });

  const skilled = (administration: number, opinion: number): Campaign => ({
    ...named, dynasty: { ...named.dynasty, characters: { ...named.dynasty.characters, [best!.id]: { ...best!, opinion, attributes: { ...best!.attributes, administration } } } },
  });

  it("le talent aide la province, l'incompétence lui nuit", () => {
    const [able, poor] = [skilled(9, 40), skilled(1, 40)];
    expect(governorEffect(able, land(able))!.income).toBeGreaterThan(0);
    expect(governorEffect(poor, land(poor))!.income).toBeLessThan(0);
    expect(yieldOf(able, land(able)).gold).toBeGreaterThan(yieldOf(poor, land(poor)).gold!);
    expect(integrationPace(able, land(able))).toBeGreaterThan(integrationPace(conquered, land(conquered)));
    expect(workTerms(able, land(able), "develop").weeks).toBeLessThanOrEqual(workTerms(poor, land(poor), "develop").weeks);
  });

  it("un grand talent sans loyauté coûte plus qu'il ne rapporte, et se signale", () => {
    const [loyal, traitor] = [skilled(9, 60), skilled(9, -90)];
    expect(governorLoyalty(traitor, land(traitor))!).toBeLessThan(governorLoyalty(loyal, land(loyal))!);
    expect(governorEffect(traitor, land(traitor))!.income).toBeLessThan(governorEffect(loyal, land(loyal))!.income);
    expect(listAdvice(traitor).some(({ id }) => id === "disloyalGovernor")).toBe(governorLoyalty(traitor, land(traitor))! < 38);
  });

  it("un rappel les blesse et libère le poste ; la mort le libère aussi", () => {
    const recalled = recallGovernor(named, FREE);
    expect(land(recalled).governorId).toBeNull();
    expect(recalled.dynasty.characters[best!.id]!.opinion).toBeLessThan(named.dynasty.characters[best!.id]!.opinion);
    expect(eligibleOfficers(recalled, "governor").some(({ id }) => id === best!.id)).toBe(true);
    const buried = { ...named, dynasty: { ...named.dynasty, characters: { ...named.dynasty.characters, [best!.id]: { ...best!, deathWeek: 0 } } } };
    expect(land(settlePosts(buried)).governorId).toBeNull();
  });
});

describe("factions", () => {
  it("leur humeur s'explique par la situation réelle", () => {
    for (const id of Object.keys(fresh.realm.factions) as FactionId[]) for (const { points } of factionFactors(fresh, id)) expect(Number.isInteger(points) && points !== 0).toBe(true);
    const taxed = { ...rich, economy: { ...rich.economy, tax: "high" as const } };
    expect(factionTarget(taxed, "merchants")).toBeLessThan(factionTarget(rich, "merchants"));
    const temple = { ...rich, capital: { ...rich.capital, buildings: [...rich.capital.buildings, { id: "t", type: "temple" as const, level: 3, project: null } as never] } };
    expect(factionTarget(temple, "priesthood")).toBeGreaterThan(factionTarget(rich, "priesthood"));
    expect(factionTarget(must(declareWar(rich, ME, near, "vassalize")), "merchants")).toBeLessThan(factionTarget(rich, "merchants"));
    expect(factionTarget(sign(rich, "trade", [ME, near]), "merchants")).toBeGreaterThan(factionTarget(rich, "merchants"));
  });

  it("chaque décision contente quelqu'un et déplaît à quelqu'un, une fois par saison", () => {
    for (const { id, factions } of COUNCIL_ACTS) {
      const changes = Object.values(factions);
      if (id !== "levy") expect(changes.some((amount) => amount > 0), id).toBe(true);
      expect(changes.some((amount) => amount < 0), id).toBe(true);
      const done = must(decree(rich, id));
      expect(checkCouncil(done, id)).toEqual({ reason: "cooldown", weeks: 12 });
      for (const [faction, amount] of Object.entries(factions) as [FactionId, number][]) {
        expect(Math.sign(done.realm.factions[faction].satisfaction - rich.realm.factions[faction].satisfaction), `${id} ${faction}`).toBe(Math.sign(amount));
      }
    }
    expect(checkCouncil({ ...fresh, stocks: { ...fresh.stocks, gold: 0 } }, "privileges")).toMatchObject({ reason: "resources" });
  });

  it("l'influence d'un groupe suit les choix du règne", () => {
    const soldiers = wait(muster(rich, ME, SEAT, { infantry: 3000 })[1], 20, (campaign) => advanceFactions(later(campaign, 1)));
    const quiet = wait(rich, 20, (campaign) => advanceFactions(later(campaign, 1)));
    expect(soldiers.realm.factions.army.influence).toBeGreaterThan(quiet.realm.factions.army.influence + 5);
  });

  const furious = (campaign: Campaign) => withRealm(campaign, { ...campaign.realm, factions: { ...campaign.realm.factions, nobility: { ...campaign.realm.factions.nobility, satisfaction: 10, marks: [{ cause: "event", amount: -35 }] } } });

  it("une crise prévient d'abord, pèse ensuite, et se règle", () => {
    const warned = advanceFactions(later(furious(rich), 1));
    expect(warned.realm.factions.nobility).toMatchObject({ warnedSince: 1, crisisSince: null });
    expect(warned.realm.news.some(({ kind }) => kind === "factionWarning")).toBe(true);
    const crisis = wait(warned, LEVELS.prince.politics.crisisAfter, (campaign) => advanceFactions(later(furious(campaign), 1)));
    expect(crisis.realm.factions.nobility.crisisSince).toBe(1 + LEVELS.prince.politics.crisisAfter);
    expect(factionWeight(crisis).influence).toBeLessThan(factionWeight(rich).influence);
    const content = withRealm(crisis, { ...crisis.realm, factions: { ...crisis.realm.factions, nobility: { ...crisis.realm.factions.nobility, satisfaction: 60, marks: [{ cause: "privileges", amount: 35 }] } } });
    const calm = advanceFactions(later(content, 1));
    expect(calm.realm.factions.nobility.crisisSince).toBeNull();
    expect(calm.dynasty.chronicle.at(-1)!.kind).toBe("factionCalm");
  });

  it("une demande satisfaite apaise plus qu'un cadeau", () => {
    const asking = withRealm(rich, { ...rich.realm, factions: { ...rich.realm.factions, nobility: { ...rich.realm.factions.nobility, satisfaction: 35, demand: { id: "privileges", until: 9 } } } });
    const gift = withRealm(rich, { ...rich.realm, factions: { ...rich.realm.factions, nobility: { ...rich.realm.factions.nobility, satisfaction: 35 } } });
    const [granted, given] = [must(decree(asking, "privileges")), must(decree(gift, "privileges"))];
    expect(granted.realm.factions.nobility.demand).toBeNull();
    expect(granted.realm.factions.nobility.satisfaction).toBeGreaterThan(given.realm.factions.nobility.satisfaction);
  });
});

describe("événements politiques", () => {
  it("n'ont pas de distribution sans raison dans un royaume neuf", () => {
    for (const { id, cast } of REALM_EVENTS) {
      const actors = cast(fresh);
      if (!actors) continue;
      expect(["proudGovernor", "autonomyPlea", "generalTriumph", "rivalPeace", "vassalPlea", "landReturn"], id).not.toContain(id);
    }
  });

  it("offrent toujours une réponse gratuite, et des choix qui diffèrent", () => {
    for (const { id, choices } of REALM_EVENTS) {
      expect(choices.length, id).toBeGreaterThan(1);
      expect(choices.some(({ cost }) => !cost), id).toBe(true);
      expect(new Set(choices.map((choice) => JSON.stringify({ ...choice, id: "" }))).size, id).toBe(choices.length);
    }
  });

  it("une réponse agit une seule fois et entre dans la chronique", () => {
    const { campaign, mine } = borderWith(rich, near);
    const asked = withRealm(campaign, { ...campaign.realm, event: { id: "landReturn", week: 0, kingdomId: near, landId: mine, characterId: null } });
    const returned = must(answerRealmEvent(asked, "landReturn", "return"));
    expect(landOf(returned.realm, mine).ownerId).toBe(near);
    expect(returned.realm.event).toBeNull();
    expect(returned.dynasty.chronicle.some(({ kind }) => kind === "realmEvent")).toBe(true);
    expect(answerRealmEvent(returned, "landReturn", "return")).toEqual({ ok: true, campaign: returned });
  });

  it("ne se superposent jamais aux décisions en attente", () => {
    for (let week = 0; week < 200; week++) {
      const busy = later({ ...rich, economy: { ...rich.economy, event: "caravan" as never } }, week);
      expect(drawRealmEvent(busy)).toBe(busy);
    }
  });
});

describe("économie, bâtiments et dynastie", () => {
  it("la province paraît au bilan, avec ses revenus et ses frais", () => {
    const calm = changeLand(conquered, FREE, { integration: 100, stability: 80, development: 3 });
    const before = planWeek(rich).flows.gold;
    const after = planWeek(calm).flows.gold;
    expect(after.net - before.net).not.toBe(0);
    expect(after.net - before.net).toBeGreaterThan(yieldOf(calm, land(calm)).gold! - costOf(calm, land(calm)) - 12);
    expect(advanceWeek(ignoring(calm)).reports[0]!.book).toBeDefined();
  });

  it("le terrain d'exercice de Memphis ouvre de nouvelles armes", () => {
    const before = facilitiesOf(rich, ME).training;
    const built = { ...rich, capital: { ...rich.capital, buildings: [...rich.capital.buildings.filter(({ type }) => type !== "training"), { ...rich.capital.buildings[0]!, id: "x", type: "training" as const, level: 3 }] } };
    expect(facilitiesOf(built as Campaign, ME).training).toBeGreaterThan(before);
  });

  it("les conseils ne parlent que de ce qui existe", () => {
    const ids = listAdvice(without(fresh, ME)).map(({ id }) => id);
    for (const id of ["siegeHome", "occupied", "weary", "peacePossible", "revolt", "factionCrisis", "vassalReady"] as const) expect(ids).not.toContain(id);
  });
});
