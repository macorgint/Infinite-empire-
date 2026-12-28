import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { optionsOf, viewOption, viewOrder } from "@/components/city/options";
import { ignoring } from "@/core/campaign/bots";
import { advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { CROWN_ROLE, PEOPLE, crewFor, crewShortage, jobsOfWork, memsesId, setFocus, setPriority, staffPlan } from "@/core/cities";
import { planWeek } from "@/core/economy";
import { hasMet } from "@/core/exploration";
import {
  CRISIS_ANSWERS, MISSIONS, MISSION_IDS, answerCrisis, answerPlot, checkMission, editAgent, editIntelligence, expireCrises, exposureOf, finishMissions, recruitAgent, refreshCandidates, startMission, successOf,
} from "@/core/intelligence";
import { HINT_IDS, LESSON_IDS, finishLesson, nextLesson, restartLessons, seeHint, welcome } from "@/core/mentor/state";
import { listDevelopments } from "@/core/mentor/advice";
import { declareWar, editRelation, foreignKingdoms, scoreBetween, shiftTrust, sign, withRealm } from "@/core/realm";
import { ME, wealthy, world } from "@/core/realm/fixtures";
import {
  ACCORD_KINDS, STANDINGS, banExports, blocsOf, checkAccord, checkConcession, dependencyOf, exportBanOn, foundBloc, influenceMap, judgeBloc, leaveBloc, previewBan, signAccord, standingOf, viewAccord,
} from "@/core/statecraft";
import type { Campaign, KingdomId } from "@/core/types";

/* La version 12, éprouvée sur une vraie partie de la version 11 : sept cours connues, des villes, des routes. */

const saved = decodeCampaign(gunzipSync(readFileSync(new URL("../core/campaign/saves/v11-expansionist.json.gz", import.meta.url))).toString("utf8"), world).campaign;
const rich = wealthy(saved);
const memses = memsesId(rich);
/** Des semaines sans joueur : les questions restent sans réponse, le monde continue. */
const live = (campaign: Campaign, weeks: number): Campaign => { let next = campaign; for (let week = 0; week < weeks; week++) next = advanceWeek(ignoring(next)).campaign; return next; };
const sum = (counts: Readonly<Record<string, number>>) => Object.values(counts).reduce((all, count) => all + count, 0);
/** Des contrats clos laissent la place à de nouveaux accords. */
const idle: Campaign = { ...rich, trade: { ...rich.trade, agreements: rich.trade.agreements.map((agreement) => ({ ...agreement, status: "done" as const, ended: rich.day })) } };
const met = foreignKingdoms(rich.realm).filter(({ id, fallenWeek }) => fallenWeek === null && hasMet(rich, id)).map(({ id }) => id);
/** Une cour gagnée à la couronne, ou fâchée avec elle. */
const befriend = (campaign: Campaign, id: KingdomId, amount: number): Campaign =>
  withRealm(campaign, shiftTrust(editRelation({ ...campaign.realm, rivalries: campaign.realm.rivalries.filter(({ by, against }) => by !== id && against !== id) }, ME, id, { marks: [{ cause: "gift", amount }], grievances: [] }), ME, id, amount > 0 ? 40 : -40));
const roundTrip = (campaign: Campaign) => expect(decodeCampaign(encodeCampaign(campaign), world).campaign).toEqual(campaign);

describe("gestion unique des villes", () => {
  const colony = rich.cities.list.find(({ landId }) => rich.realm.lands[landId]!.ownerId === ME)!.id;

  it("propose le même catalogue partout, et ne montre pas deux fois à Memses ce que la couronne y tient", () => {
    const [here, there] = [optionsOf(rich, memses), optionsOf(rich, colony)];
    expect(new Set(here.map(({ category }) => category))).toEqual(new Set(there.map(({ category }) => category)));
    expect(new Set(here.map(({ type }) => type)).size).toBe(here.length);
    const held = here.filter(({ source }) => source === "work").map(({ type }) => type).filter((type) => CROWN_ROLE[type as keyof typeof CROWN_ROLE]);
    for (const type of held) expect(rich.cities.works.some((work) => work.type === type)).toBe(true);
  });

  it("une option refusée montre la condition manquante, une option prête les remplit toutes", () => {
    for (const cityId of [memses, colony]) {
      for (const option of optionsOf(rich, cityId)) {
        const order = viewOrder(rich, cityId, option);
        expect(viewOption(rich, cityId, option).name).not.toBe("");
        expect(order.needs.length).toBeGreaterThan(2);
        if (order.isReady) expect(order.needs.filter(({ met: isMet }) => !isMet), option.type).toEqual([]);
        else expect(order.needs.some(({ met: isMet }) => !isMet), `${cityId} ${option.type} ${order.refusal}`).toBe(true);
      }
    }
  });
});

describe("main-d'œuvre", () => {
  it("donne un seul poste à chaque personne, et jamais plus de postes que de bras", () => {
    for (const cityId of [memses, ...rich.cities.list.map(({ id }) => id)]) {
      const plan = staffPlan(rich, cityId);
      for (const id of PEOPLE) {
        expect(plan.assigned[id]).toBeLessThanOrEqual(plan.labour[id]);
        expect(plan.free[id]).toBeGreaterThanOrEqual(0);
      }
      expect(plan.totals.employed + plan.totals.unemployed).toBe(plan.totals.labour);
    }
  });

  it("un ouvrage prioritaire est servi avant les autres, et l'ordre se retire", () => {
    const scarce: Campaign = { ...rich, workforce: { ...rich.workforce, capital: Object.fromEntries(PEOPLE.map((id) => [id, Math.round(rich.workforce.capital[id] / 4)])) as Campaign["workforce"]["capital"] } };
    const post = staffPlan(scarce, memses).posts.find(({ rate }) => rate < 0.9)!;
    const rate = (campaign: Campaign) => staffPlan(campaign, memses).posts.find(({ id }) => id === post.id)!.rate;
    const first = setPriority(scarce, post.id, 1);
    expect(rate(first)).toBeGreaterThan(rate(scarce));
    expect(rate(setPriority(scarce, post.id, -1))).toBeLessThanOrEqual(rate(scarce));
    expect(setPriority(first, post.id, 0).workforce.priorities).toEqual(scarce.workforce.priorities);
  });

  it("un chantier attend l'équipe qui lui manque, et la dit", () => {
    const jobs = jobsOfWork("academy");
    const empty: Campaign = { ...rich, workforce: { ...rich.workforce, capital: { ...rich.workforce.capital, scholars: 0 } } };
    expect(crewShortage(empty, memses, jobs)).toMatchObject({ scholars: crewFor(jobs).scholars });
  });

  it("un métier encouragé grandit plus vite", () => {
    const later = (campaign: Campaign) => live(campaign, 6).workforce.capital;
    const [plain, pushed] = [later(rich), later(setFocus(rich, memses, "scholars"))];
    expect(pushed.scholars / sum(pushed)).toBeGreaterThan(plain.scholars / sum(plain));
  });
});

describe("positions et blocs", () => {
  it("chaque cour a une position connue, et la guerre passe avant l'humeur", () => {
    for (const { id } of foreignKingdoms(rich.realm)) expect(STANDINGS).toContain(standingOf(rich, ME, id).id);
    const [id] = met as [KingdomId];
    const loved = befriend(rich, id, 200);
    expect(["friendly", "partner", "allied", "dependent"]).toContain(standingOf(loved, ME, id).id);
    const [a, b] = foreignKingdoms(rich.realm).map((kingdom) => kingdom.id) as [KingdomId, KingdomId];
    const allied = sign(rich, "alliance", [a, b]);
    expect(standingOf(allied, a, b)).toMatchObject({ id: "allied", reason: "alliance" });
    const war = declareWar(rich, ME, id, "punish");
    if (war.ok) expect(standingOf(war.campaign, ME, id)).toMatchObject({ id: "hostile", reason: "war" });
  });

  it("une cour amie accepte plus volontiers qu'une cour fâchée", () => {
    const [id] = met as [KingdomId];
    const draft = { kind: "defensive", members: [ME], against: null, founderId: ME } as const;
    expect(judgeBloc(befriend(rich, id, 60), draft, id).total).toBeGreaterThan(judgeBloc(befriend(rich, id, -60), draft, id).total);
  });

  it("un bloc se fonde à deux, coûte de l'influence, se sauvegarde et se quitte", () => {
    const tries = met.map((id) => foundBloc(befriend(rich, id, 90), ME, "economic", id));
    const formed = tries.find((result) => result.ok && result.joined);
    if (!formed?.ok) throw new Error("aucune cour amie n'a accepté");
    const [bloc] = blocsOf(formed.campaign, ME);
    expect(bloc!.members).toHaveLength(2);
    expect(formed.campaign.stocks.influence).toBeLessThan(rich.stocks.influence);
    expect(foundBloc(formed.campaign, ME, "economic", met[1]!)).toMatchObject({ ok: false, refusal: { reason: "sameKind" } });
    roundTrip(formed.campaign);
    expect(blocsOf(leaveBloc(formed.campaign, bloc!.id, ME), ME)).toEqual([]);
  });

  it("les cours agissent seules, d'après la partie : des blocs naissent sans le joueur", () => {
    const next = live(saved, 60);
    expect(next.statecraft.blocs.length + next.statecraft.dissolved.length + next.statecraft.invitations.length).toBeGreaterThan(0);
    roundTrip(next);
  }, 30_000);

  it("l'influence d'une province se partage entre trois royaumes au plus", () => {
    for (const { shares } of influenceMap(rich).values()) {
      expect(shares.length).toBeLessThanOrEqual(3);
      expect(shares.reduce((all, { share }) => all + share, 0)).toBeLessThanOrEqual(101);
    }
  });
});

describe("diplomatie du Summat", () => {
  /** Première cour qui signerait, une fois gagnée à la couronne. */
  const deal = met.flatMap((id) => ACCORD_KINDS.map((kind) => ({ id, kind, campaign: befriend(idle, id, 80) }))).find(({ id, kind, campaign }) => checkAccord(campaign, id, kind) === null)!;

  it("un accord ouvre un vrai contrat, crée une dépendance et se sauvegarde", () => {
    const { id, kind, campaign } = deal;
    const result = signAccord(campaign, id, kind, 5);
    if (!result.ok) throw new Error(JSON.stringify(result.refusal));
    const [accord] = result.campaign.statecraft.accords;
    expect(result.campaign.trade.agreements.find((agreement) => agreement.id === accord!.agreementId)).toMatchObject({ good: "summat", side: "sell", kingdomId: id, status: "active" });
    expect(dependencyOf(result.campaign, id).score).toBeGreaterThan(dependencyOf(campaign, id).score);
    expect(checkAccord(result.campaign, id, kind)).toEqual({ reason: "hasAccord" });
    roundTrip(result.campaign);
  });

  it("dit avant la signature qu'il y a trop de contrats", () => {
    const { id, kind, campaign } = deal;
    const [any] = rich.trade.agreements;
    const full: Campaign = { ...campaign, trade: { ...campaign.trade, agreements: Array.from({ length: 4 }, (_, index) => ({ ...any!, id: `full-${index}`, status: "active" as const, good: "stone" as const })) } };
    expect(checkAccord(full, id, kind)).toEqual({ reason: "agreementLimit", max: 4 });
  });

  it("une cour hostile refuse", () => {
    const { id, kind } = deal;
    expect(viewAccord(befriend(rich, id, -90), id, kind)!.total).toBeLessThan(viewAccord(deal.campaign, id, kind)!.total);
  });

  it("suspendre les exportations coûte ce qui était annoncé et ferme la voie", () => {
    const { id, kind, campaign } = deal;
    const supplied: Campaign = { ...campaign, statecraft: { ...campaign.statecraft, supplied: { [id]: 40 } } };
    const [hurt] = previewBan(supplied, id).hurt;
    expect(hurt).toMatchObject({ id });
    const closed = banExports(supplied, id, 12);
    expect(scoreBetween(closed, ME, id)).toBeLessThan(scoreBetween(supplied, ME, id));
    expect(exportBanOn(closed, id)).toBeDefined();
    expect(checkAccord(closed, id, kind)).toEqual({ reason: "exportsClosed" });
  });

  it("une concession ne s'exige que d'un royaume dépendant", () => {
    const { id, campaign } = deal;
    expect(checkConcession({ ...campaign, statecraft: { ...campaign.statecraft, supplied: {} }, trade: { ...campaign.trade, flows: {} } }, id, "payment")).toMatchObject({ reason: "notDependent" });
    expect(checkConcession({ ...campaign, statecraft: { ...campaign.statecraft, supplied: { [id]: 400 } } }, id, "payment")).toBeNull();
  });
});

describe("renseignement", () => {
  const offered = refreshCandidates(rich);
  const hired = recruitAgent(offered, offered.intelligence.candidates[0]!.id);
  if (!hired.ok) throw new Error("personne à engager");
  const [agent] = hired.campaign.intelligence.agents;
  const [target] = met as [KingdomId];
  const covered = (campaign: Campaign): Campaign => editIntelligence(campaign, { coverage: { [target]: 100 } });

  it("un agent se paie, et une mission demande un réseau sur place", () => {
    expect(hired.campaign.stocks.gold).toBeLessThan(offered.stocks.gold);
    expect(checkMission(hired.campaign, agent!.id, "stealTechnology", target)).toMatchObject({ reason: "coverage" });
    expect(checkMission(covered(hired.campaign), agent!.id, "militaryIntel", target)).toBeNull();
    expect(MISSION_IDS.length).toBeGreaterThanOrEqual(6);
  });

  it("les chances annoncées suivent le talent, et restent entre 0 et 100", () => {
    const skilled = editAgent(covered(hired.campaign), agent!.id, { skills: { infiltration: 10, intelligence: 10, deception: 10, sabotage: 10 }, loyalty: 100 });
    for (const kind of MISSION_IDS.filter((id) => id !== "counterIntelligence")) {
      const [plain, best] = [successOf(hired.campaign, agent!, kind, target).total, successOf(skilled, skilled.intelligence.agents[0]!, kind, target).total];
      expect(best).toBeGreaterThan(plain);
      for (const odds of [plain, best, exposureOf(skilled, skilled.intelligence.agents[0]!, kind, target).total]) { expect(odds).toBeGreaterThanOrEqual(0); expect(odds).toBeLessThanOrEqual(100); }
    }
  });

  it("une mission finit par un compte rendu, et une découverte par une crise à trancher", () => {
    const outcomes = Array.from({ length: 24 }, (_, index) => {
      const started = startMission(editIntelligence(covered(hired.campaign), { nextId: 100 + index }), agent!.id, "sabotageWorks", target);
      if (!started.ok) throw new Error(started.refusal.reason);
      return finishMissions({ ...started.campaign, day: started.campaign.day + MISSIONS.sabotageWorks.days });
    });
    for (const next of outcomes) { expect(next.intelligence.reports).toHaveLength(1); expect(next.intelligence.missions).toEqual([]); }
    const caught = outcomes.find(({ intelligence }) => intelligence.crises.length > 0)!;
    const [crisis] = caught.intelligence.crises;
    roundTrip(caught);
    for (const answer of CRISIS_ANSWERS) {
      const result = answerCrisis(caught, crisis!.id, answer);
      expect(result.ok && result.campaign.intelligence.crises).toEqual([]);
    }
    // Se taire est aussi une réponse : la crise ne reste pas ouverte pour toujours.
    expect(expireCrises({ ...caught, day: caught.day + 60 }).intelligence.crises).toEqual([]);
  });

  it("un complot étranger découvert se déjoue", () => {
    let next = editIntelligence(hired.campaign, { plots: [] });
    for (let week = 0; week < 220 && !next.intelligence.plots.some(({ known }) => known); week++) next = live(next, 1);
    const plot = next.intelligence.plots.find(({ known }) => known);
    expect(plot).toBeDefined();
    expect(answerPlot(next, plot!.id, "expel")!.campaign.intelligence.plots.some(({ id }) => id === plot!.id)).toBe(false);
  }, 60_000);
});

describe("accueil et leçons", () => {
  it("une partie neuve propose les douze leçons dans l'ordre, et on peut les refuser", () => {
    const fresh = startCampaign(world);
    expect(fresh.mentor.welcomed).toBe(false);
    expect(welcome(fresh, false).mentor).toMatchObject({ welcomed: true, active: false });
    let next = welcome(fresh, true);
    for (const id of LESSON_IDS) { expect(nextLesson(next)).toBe(id); next = finishLesson(next, id); }
    expect(nextLesson(next)).toBeNull();
    expect(nextLesson(restartLessons(next))).toBe(LESSON_IDS[0]);
    // Rien d'autre que le guide ne change.
    expect({ ...next, mentor: fresh.mentor }).toEqual(fresh);
  });

  it("une aide de première visite ne se montre qu'une fois", () => {
    const seen = seeHint(saved, HINT_IDS[0]!);
    expect(seen.mentor.hints).toEqual([HINT_IDS[0]]);
    expect(seeHint(seen, HINT_IDS[0]!)).toBe(seen);
  });

  it("les conseils viennent de l'état de la partie", () => {
    const advice = listDevelopments(saved, planWeek(saved));
    expect(advice.length).toBeGreaterThan(0);
    expect(new Set(advice.map(({ key }) => key)).size).toBe(advice.length);
    const invited = planWeek(saved);
    expect(advice.some(({ id }) => id === "foodDeficit")).toBe(invited.flows.food.net < 0);
    expect(listDevelopments(startCampaign(world), planWeek(startCampaign(world))).some(({ id }) => id === "firstRoute" || id === "explore")).toBe(true);
  });
});
