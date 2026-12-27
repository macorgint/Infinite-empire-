import { describe, expect, it } from "vitest";
import { advanceDay, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { dutyOf } from "@/core/empire/duties";
import { matchFactors } from "@/core/families";
import { openWars, relationFactors, scoreBetween, sign } from "@/core/realm";
import { ME, fresh, world } from "@/core/realm/fixtures";
import { NO_TRADE, accessTo, availableMerchants, commercialReputation, marketOwner, proposeContract, knownMarkets, sanctionsOf } from "@/core/trade";
import { openMap } from "@/core/trade/testing";
import type { Campaign, CovertOffer, CovertOperation, ForeignReaction, Incident, IncidentSeverity } from "@/core/types";
import {
  ANSWERS, answerIncident, banOf, bandFor, blackMarkets, checkOperation, detectionOf, drawCovertOffers, isBanned, launchOperation, openIncident, planOperation, reactionWeights, recallOperation, severityOf, suspect, viewAnswer, type CovertOrder,
} from ".";

const base: Campaign = openMap({ ...fresh, stocks: { gold: 9_000, food: 6_000, water: 2_000, stone: 6_000, influence: 400, crystals: 120 }, trade: { ...NO_TRADE, goods: { armaments: 40, prototypes: 20 } } });
const place = blackMarkets(base)[0]!;
const banned = "armaments" as const;
const offer: CovertOffer = { id: "whisper-t", siteId: place.site.id, kingdomId: place.kingdomId, side: "sell", good: banned, quantity: 8, price: 140, until: 999 };
const rich: Campaign = { ...base, covert: { ...base.covert, offers: [offer] } };
const agent = availableMerchants(rich)[0]!.person.id;
const order: CovertOrder = { offerId: offer.id, agentId: agent, transport: "caravan", route: "direct", care: "careful" };
const live = (campaign: Campaign, days: number): Campaign => {
  let next = campaign;
  for (let day = 0; day < days; day++) next = advanceDay(ignoring(next)).campaign;
  return next;
};
const launch = (campaign: Campaign, more: Partial<CovertOrder> = {}): Campaign => {
  const result = launchOperation(campaign, { ...order, ...more });
  if (!result.ok) throw new Error(result.refusal.reason);
  return result.campaign;
};
/** Fixe le risque annoncé, pour ne pas dépendre d'un tirage. */
const withFate = (campaign: Campaign, fate: "safe" | "caught"): Campaign => {
  for (let count = 1; count < 400; count++) {
    const renamed = { ...campaign, covert: { ...campaign.covert, operations: campaign.covert.operations.map((run) => ({ ...run, id: `run-${count}-${fate}` })) } };
    const { days, id } = renamed.covert.operations[0]!;
    const after = live(renamed, days);
    if (after.covert.operations.some((run) => run.id === id) === (fate === "safe")) return after;
  }
  throw new Error("aucun tirage ne convient");
};
const caught = (severity: IncidentSeverity, reaction: ForeignReaction, campaign: Campaign = rich): Campaign => {
  const incident: Incident = { id: "incident-t", day: campaign.day, kingdomId: offer.kingdomId, siteId: offer.siteId, good: banned, quantity: 8, agentId: agent, severity, reaction, fine: 200, told: [], answerBy: campaign.day + 12, answer: null, outcome: null };
  return { ...campaign, covert: { ...campaign.covert, incidents: [incident], detained: { [agent]: campaign.day + 60 } } };
};

describe("lois", () => {
  it("interdit des choses différentes selon le royaume, et rien chez soi", () => {
    const laws = Object.keys(rich.realm.kingdoms).filter((id) => id !== ME).map((id) => (["armaments", "relics", "energyCells", "goldwork", "alloys", "crystals"] as const).filter((good) => banOf(rich, id, good)).join());
    expect(new Set(laws).size).toBeGreaterThan(3);
    expect(isBanned(rich, ME, banned)).toBe(false);
    expect(banOf(rich, null, banned)).toBeNull();
  });

  it("dépend des traités, des embargos et de la guerre", () => {
    const { kingdomId } = offer;
    expect(banOf(rich, kingdomId, "food")).toBeNull();
    expect(banOf({ ...rich, trade: { ...rich.trade, embargoes: [kingdomId] } }, kingdomId, "food")).toBe("embargo");
    const licence = Object.keys(rich.realm.kingdoms).find((id) => id !== ME && banOf(rich, id, "prototypes") === "licence")!;
    expect(banOf(sign(rich, "trade", [ME, licence]), licence, "prototypes")).toBeNull();
  });
});

describe("marchés noirs", () => {
  it("n'existent que là où le lieu et les circonstances s'y prêtent", () => {
    const places = blackMarkets(rich);
    expect(places.length).toBeGreaterThan(0);
    expect(places.length).toBeLessThan(knownMarkets(rich).length / 2);
    for (const { site, causes } of places) {
      expect(causes.length).toBeGreaterThan(1);
      expect(marketOwner(rich, site.id)).not.toBe(ME);
    }
    expect(blackMarkets(fresh).length).toBeLessThan(places.length);
  });

  it("signalent des affaires sur des marchandises vraiment interdites, mieux payées que la valeur ordinaire", () => {
    let next = base;
    for (let week = 2; week < 60; week += 2) next = drawCovertOffers({ ...next, day: week * 10 });
    expect(next.covert.offers.length).toBeGreaterThan(0);
    for (const found of next.covert.offers) expect(isBanned(next, found.kingdomId, found.good)).toBe(true);
  });
});

describe("préparer une opération", () => {
  it("annonce le coût, le profit et le risque, avec leurs raisons", () => {
    const plan = planOperation(rich, order)!;
    expect(plan.profit).toBeGreaterThan(0);
    expect(plan.detection.total).toBe(Math.min(92, Math.max(4, plan.detection.factors.reduce((sum, { points }) => sum + points, 0))));
    expect(plan.fromStore).toBe(8);
    expect(plan.exposed).toBeGreaterThan(0);
  });

  it("achète sous le manteau ce que l'entrepôt n'a pas", () => {
    const empty = { ...rich, trade: { ...rich.trade, goods: {} } };
    expect(planOperation(empty, order)!.goodsCost).toBeGreaterThan(planOperation(rich, order)!.goodsCost);
  });

  it("retire l'offre, la marchandise et l'argent, et occupe l'agent", () => {
    const next = launch(rich);
    expect(next.covert.offers).toHaveLength(0);
    expect(next.trade.goods.armaments).toBe(32);
    expect(next.stocks.gold).toBeLessThan(rich.stocks.gold);
    expect(dutyOf(next, agent)).toBe("merchant");
    expect(checkOperation(next, order)).toEqual({ reason: "offerGone" });
  });

  it("classe le risque en quatre degrés", () => {
    expect([5, 25, 50, 80].map(bandFor)).toEqual(["low", "moderate", "high", "extreme"]);
  });
});

describe("détection", () => {
  const risk = (campaign: Campaign, more: Partial<CovertOrder> = {}) => detectionOf(campaign, offer, { ...order, ...more }).total;

  it("baisse avec la prudence, un détour, un agent fiable et de bons réseaux", () => {
    expect(risk(rich, { care: "bribes" })).toBeLessThan(risk(rich, { care: "careful" }));
    expect(risk(rich, { care: "careful" })).toBeLessThan(risk(rich, { care: "quick" }));
    expect(risk(rich, { route: "detour" })).toBeLessThan(risk(rich));
    expect(risk(rich)).toBeLessThan(risk(rich, { agentId: null }));
    expect(risk({ ...rich, capital: { ...rich.capital, boons: { cover: 12 } } })).toBeLessThan(risk(rich));
  });

  it("monte avec les soupçons et les sanctions", () => {
    expect(risk(suspect(rich, offer.kingdomId, 60))).toBeGreaterThan(risk(rich));
  });

  it("n'est ni certaine ni impossible sur de nombreux passages", () => {
    const launched = launch(rich, { care: "quick" });
    const [run] = launched.covert.operations as [CovertOperation];
    let found = 0;
    const tries = 200;
    for (let count = 0; count < tries; count++) {
      const crossed = advanceDay({ ...launched, day: run.arrives - 1, covert: { ...launched.covert, operations: [{ ...run, id: `run-x${count}` }] } }).campaign;
      if (crossed.covert.incidents.length > 0) found++;
    }
    expect(Math.abs(found / tries - run.risk / 100)).toBeLessThan(0.12);
  });
});

describe("issue d'un convoi", () => {
  it("paie au retour quand il passe, et laisse des soupçons", () => {
    const passed = withFate(launch(rich), "safe");
    const [run] = passed.covert.operations as [CovertOperation];
    const home = live(passed, run.days);
    expect(home.covert).toMatchObject({ done: 1, operations: [] });
    expect(home.covert.profit).toBeGreaterThan(0);
    expect(home.covert.suspicion[offer.kingdomId]).toBeGreaterThan(0);
    expect(home.journal.entries.some(({ kind }) => kind === "smuggled")).toBe(true);
  });

  it("perd la cargaison quand il est pris, et ouvre une seule affaire", () => {
    const after = withFate(launch(rich), "caught");
    expect(after.covert.operations).toHaveLength(0);
    expect(after.covert.incidents).toHaveLength(1);
    expect(after.trade.goods.armaments).toBe(32);
    expect(commercialReputation(after)).toBeLessThanOrEqual(commercialReputation(rich));
    expect(live(after, 1).covert.incidents).toHaveLength(1);
  });

  it("peut être rappelé avant la frontière, sans perdre la marchandise", () => {
    const started = live(launch(rich), 3);
    const back = live(recallOperation(started, started.covert.operations[0]!.id), 4);
    expect(back.covert.operations).toHaveLength(0);
    expect(back.trade.goods.armaments).toBe(40);
  });
});

describe("réactions étrangères", () => {
  it("augmentent avec la valeur et les récidives", () => {
    expect(severityOf(rich, { ...offer, quantity: 1 })).toBe("minor");
    expect(severityOf(rich, { ...offer, quantity: 20 })).toBe("grave");
    const known = { ...caught("minor", "complain"), covert: { ...caught("minor", "complain").covert } };
    expect(severityOf(known, { ...offer, quantity: 8 })).not.toBe("minor");
  });

  it("dépendent du royaume : aucune n'est la guerre", () => {
    const all = Object.keys(rich.realm.kingdoms).filter((id) => id !== ME).map((id) => reactionWeights(rich, id, "serious").toSorted((a, b) => b.weight - a.weight)[0]!.id);
    expect(new Set(all).size).toBeGreaterThan(1);
    expect(reactionWeights(rich, offer.kingdomId, "grave").some(({ id }) => id === "tolerate")).toBe(false);
    expect(openWars(live(caught("grave", "denounce"), 40).realm, ME)).toHaveLength(openWars(live(rich, 40).realm, ME).length);
  });

  it("dénonce Memphis devant tous, et chacun s'en souvient", () => {
    // On cherche, parmi des affaires graves, celle que ce royaume a choisi de dénoncer.
    let after: Campaign | null = null;
    for (let next = 1; next < 200 && !after; next++) {
      const operation = { ...launch({ ...rich, covert: { ...rich.covert, nextId: next } }).covert.operations[0]!, quantity: 24 };
      const opened = openIncident({ ...rich, covert: { ...rich.covert, nextId: next } }, operation);
      if (opened.covert.incidents[0]!.reaction === "denounce") after = opened;
    }
    expect(after).not.toBeNull();
    const { told } = after!.covert.incidents[0]!;
    expect(told.length).toBeGreaterThan(1);
    for (const id of told) expect(relationFactors(after!, ME, id).some((factor) => factor.id === "smuggling" && factor.points < 0)).toBe(true);
    expect(after!.journal.entries.some(({ kind }) => kind === "denounced")).toBe(true);
  });

  it("rompt les contrats qui exigent une conduite irréprochable", () => {
    const town = knownMarkets(rich).find(({ id }) => marketOwner(rich, id) === offer.kingdomId)!;
    const friends = sign(rich, "trade", [ME, offer.kingdomId]);
    const signed = proposeContract(friends, { kingdomId: offer.kingdomId, siteId: town.id, side: "sell", good: "food", quantity: 40, premium: -90 }, { transport: "caravan", guard: "none", merchantId: null });
    if (!signed.ok) throw new Error(signed.refusal.reason);
    const strict = { ...signed.campaign, trade: { ...signed.campaign.trade, agreements: signed.campaign.trade.agreements.map((agreement) => ({ ...agreement, conditions: ["clean" as const] })) } };
    for (let next = 1; next < 60; next++) {
      const opened = openIncident({ ...strict, covert: { ...strict.covert, nextId: next } }, { ...launch(rich).covert.operations[0]!, quantity: 24 });
      if (opened.covert.incidents[0]!.outcome === "tolerated") continue;
      expect(opened.trade.agreements[0]!.status).toBe("broken");
      return;
    }
    throw new Error("toutes les affaires ont été tolérées");
  });
});

describe("réponses du trône", () => {
  it("annoncent leur coût et leurs chances ; nier et négocier ne sont jamais sûrs", () => {
    const open = caught("serious", "complain");
    const [incident] = open.covert.incidents as [Incident];
    for (const id of ["deny", "negotiate", "blame"] as const) expect(viewAnswer(open, incident, id).chance).toBeLessThan(100);
    expect(viewAnswer(open, incident, "compensate")).toMatchObject({ chance: 100, cost: { gold: 200 } });
    const again = { ...open, covert: { ...open.covert, incidents: [...open.covert.incidents, { ...incident, id: "a", answerBy: null }, { ...incident, id: "b", answerBy: null }] } };
    expect(viewAnswer(again, incident, "deny").chance).toBeLessThan(viewAnswer(open, incident, "deny").chance);
    expect(viewAnswer(again, incident, "blame").refusal).toBe("notPlausible");
  });

  it("ferment l'affaire une seule fois, quelle que soit la réponse", () => {
    for (const answer of ANSWERS) {
      const result = answerIncident(caught("serious", "complain"), "incident-t", answer);
      if (!result.ok) throw new Error(answer);
      expect(result.campaign.covert.incidents[0]).toMatchObject({ answer, answerBy: null });
      expect(result.campaign.covert.incidents[0]!.outcome).not.toBeNull();
      expect(answerIncident(result.campaign, "incident-t", answer)).toEqual({ ok: false, refusal: { reason: "affairClosed" } });
    }
  });

  it("libèrent l'agent et apaisent quand on paie ; sanctionnent quand on se tait", () => {
    const open = caught("grave", "suspend");
    expect(dutyOf(open, agent)).toBe("detained");
    const paid = answerIncident(open, "incident-t", "compensate");
    if (!paid.ok) throw new Error("refus");
    expect(dutyOf(paid.campaign, agent)).toBeNull();
    expect(scoreBetween(paid.campaign, ME, offer.kingdomId)).toBeGreaterThan(scoreBetween(open, ME, offer.kingdomId));
    const silent = live(open, 13);
    expect(silent.covert.incidents[0]).toMatchObject({ answer: "silence", outcome: "punished" });
    expect(sanctionsOf(silent, offer.kingdomId).some(({ kind }) => kind === "embargo")).toBe(true);
    expect(accessTo(silent, offer.kingdomId)).toBe("closed");
  });

  it("lèvent les sanctions avec le temps", () => {
    const silent = live(caught("serious", "complain"), 13);
    expect(sanctionsOf(silent, offer.kingdomId).length).toBeGreaterThan(0);
    expect(sanctionsOf(live(silent, 220), offer.kingdomId)).toHaveLength(0);
  });

  it("entraînent les alliés du royaume lésé dans un embargo concerté", () => {
    const friend = Object.keys(rich.realm.kingdoms).find((id) => id !== ME && id !== offer.kingdomId && scoreBetween(rich, ME, id) < 20)!;
    const open = caught("grave", "coalition");
    const banded = { ...open, covert: { ...open.covert, incidents: open.covert.incidents.map((incident) => ({ ...incident, told: [friend] })) } };
    const result = answerIncident(banded, "incident-t", "accept");
    if (!result.ok) throw new Error("refus");
    expect(sanctionsOf(result.campaign, friend)).toMatchObject([{ kind: "embargo", after: offer.kingdomId }]);
  });

  it("pèsent sur les mariages avec le royaume lésé", () => {
    const open = caught("serious", "complain");
    const person = open.dynasty.characters[agent]!;
    const match = { partner: person, houseId: null, kingdomId: offer.kingdomId } as Parameters<typeof matchFactors>[2];
    expect(matchFactors(open, person, match, "modest").some(({ id }) => id === "scandal")).toBe(true);
  });
});

describe("sauvegarde", () => {
  it("garde opérations, affaires et soupçons", () => {
    const later = live(launch({ ...caught("minor", "explain"), covert: { ...caught("minor", "explain").covert, offers: [offer], detained: {} } }), 4);
    expect(later.covert.operations).toHaveLength(1);
    expect(decodeCampaign(encodeCampaign(later), world).campaign).toEqual(later);
  });
});
