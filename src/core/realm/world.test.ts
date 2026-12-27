import { describe, expect, it } from "vitest";
import { startCampaign } from "@/core/campaign";
import { createWorldIndex } from "@/core/world/worldIndex";
import {
  GOVERNMENTS, areNeighbours, chanceFrom, checkAction, foreignKingdoms, breakTreaty, activeTreaties, alliesOf, answerOffer, declareWar, expireTreaties, judgeTreaty, landOf, landsOf, mayEnter, mustDefend,
  negotiate, overlordOf, relationFactors, relationStatus, remember, scoreBetween, sendOffer, sign, statusOf, treatyBetween, tributeOf, vassalsOf, withRealm, editLand, DIPLOMATIC_ACTIONS, ACTION_IDS,
  joinWar, hopsIn, populationOfLand, reparationsOf, fadeRelations, verdictFor, disputesBetween, VASSAL_PATIENCE, previewWar, provinceIncome,
} from ".";
import type { Campaign, KingdomId } from "@/core/types";
import { FREE, ME, SEAT, SEEDS, borderWith, enrich, fresh, give, muster, neighbours, rich, world, worlds } from "./fixtures";

const [near, second] = neighbours as [KingdomId, KingdomId];
const later = (campaign: Campaign, weeks: number): Campaign => ({ ...campaign, day: campaign.day + weeks * 10 });
const liked = (campaign: Campaign, id: KingdomId, amount = 60): Campaign => withRealm(campaign, { ...campaign.realm, relations: { ...campaign.realm.relations, [id < ME ? `${id}|${ME}` : `${ME}|${id}`]: { marks: [{ cause: "aid", amount }], trust: 50, grievances: [] } } });

describe("monde politique", () => {
  it("chaque puissance de la carte devient un royaume complet", () => {
    for (const seed of SEEDS) {
      const { realm } = startCampaign(worlds.get(seed)!);
      expect(Object.keys(realm.kingdoms).sort()).toEqual(worlds.get(seed)!.powers.map(({ id }) => id).sort());
      for (const kingdom of foreignKingdoms(realm)) {
        expect(kingdom.name).not.toBe("");
        expect(kingdom.house).not.toBe("");
        expect(GOVERNMENTS[kingdom.government]).toBeDefined();
        expect(landOf(realm, kingdom.capitalId).ownerId).toBe(kingdom.id);
      }
      expect(new Set(foreignKingdoms(realm).map(({ government }) => government)).size, seed).toBeGreaterThan(2);
      expect(new Set(foreignKingdoms(realm).map(({ behaviour }) => behaviour)).size, seed).toBeGreaterThan(2);
    }
  });

  it("chaque souverain étranger est un vrai personnage", () => {
    for (const { id, ruler, heir, officers } of foreignKingdoms(fresh.realm)) {
      expect(ruler!.name).toBe(world.powers.find((power) => power.id === id)!.rulerName);
      expect(ruler!.traits.length).toBeGreaterThan(0);
      for (const value of Object.values(ruler!.attributes)) expect(value).toBeGreaterThanOrEqual(1);
      expect(ruler!.deathWeek).toBeNull();
      if (heir) expect(heir.birthWeek).toBeGreaterThan(ruler!.birthWeek);
      expect(officers.length).toBeGreaterThan(0);
    }
    const ids = foreignKingdoms(fresh.realm).flatMap(({ ruler, heir, officers }) => [ruler, heir, ...officers].flatMap((person) => person?.id ?? []));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("la partie commence avec Memphis pour seule province, loin des grands empires", () => {
    for (const seed of SEEDS) {
      const campaign = startCampaign(worlds.get(seed)!);
      const { realm, capital } = campaign;
      expect(landsOf(realm, realm.playerId).map(({ id }) => id)).toEqual([capital.provinceId]);
      const hops = hopsIn(realm, capital.provinceId);
      for (const { id, capitalId } of foreignKingdoms(realm)) if (landsOf(realm, id).length > 3) expect(hops.get(capitalId), `${seed} ${id}`).toBeGreaterThan(2);
    }
  });

  it("reprend les propriétaires, les voisins et les ressources de la carte sans la modifier", () => {
    for (const province of world.provinces) {
      const land = landOf(fresh.realm, province.id);
      expect(land).toMatchObject({ name: province.name, terrain: province.terrain, ownerId: province.ownership.powerId, mainResource: province.mainResource });
      expect(land.links.map(({ id }) => id)).toEqual(province.neighbors.map(({ id }) => id));
      for (const { id } of land.links) expect(landOf(fresh.realm, id).links.some((link) => link.id === land.id)).toBe(true);
    }
    expect(populationOfLand(fresh, landOf(fresh.realm, SEAT))).toBeGreaterThanOrEqual(fresh.capital.population);
  });

  it("donne à chaque terre le statut que sa situation impose", () => {
    const { realm } = fresh;
    expect(statusOf(realm, SEAT)).toBe("imperial");
    expect(statusOf(realm, FREE)).toBe("neutral");
    const theirs = realm.kingdoms[near]!.capitalId;
    expect(["foreign", "independent"]).toContain(statusOf(realm, theirs));
    const own = give(fresh, FREE, ME);
    expect(statusOf(editLand(own.realm, FREE, { integration: 100 }), FREE)).toBe("imperial");
    expect(statusOf(editLand(own.realm, FREE, { approach: "autonomy" }), FREE)).toBe("autonomous");
    expect(statusOf(editLand(own.realm, FREE, { occupierId: near }), FREE)).toBe("occupied");
    expect(statusOf(editLand(own.realm, FREE, { revoltSince: 3 }), FREE)).toBe("rebellious");
  });

  it("recompte les territoires quand une terre change de mains, et elle ne compte qu'une fois", () => {
    const own = give(fresh, FREE, ME);
    expect(landsOf(own.realm, ME)).toHaveLength(2);
    const total = (campaign: Campaign) => Object.values(campaign.realm.kingdoms).reduce((sum, { id }) => sum + landsOf(campaign.realm, id).length, 0);
    expect(total(own)).toBe(total(fresh) + 1);
    expect(landOf(fresh.realm, FREE).ownerId).toBeNull();
  });

  it("Memphis ne change jamais de mains", () => {
    expect(give(fresh, SEAT, near, "conquered")).toBe(fresh);
  });

  it("un royaume qui perd sa dernière terre tombe, et ses traités avec lui", () => {
    const small = foreignKingdoms(fresh.realm).find(({ id }) => landsOf(fresh.realm, id).length === 1)!;
    const allied = sign(fresh, "trade", [ME, small.id]);
    const fallen = give(allied, small.capitalId, second === small.id ? near : second, "conquered");
    expect(fallen.realm.kingdoms[small.id]!.fallenWeek).toBe(0);
    expect(activeTreaties(fallen.realm, small.id)).toHaveLength(0);
    expect(Object.values(fallen.realm.armies).some(({ kingdomId }) => kingdomId === small.id)).toBe(false);
    expect(fallen.economy.routes).toHaveLength(fresh.economy.routes.length);
  });

  it("un royaume qui perd sa capitale déplace sa cour", () => {
    const large = foreignKingdoms(fresh.realm).find(({ id }) => landsOf(fresh.realm, id).length > 2)!;
    const after = give(fresh, large.capitalId, ME, "conquered").realm.kingdoms[large.id]!;
    expect(after.fallenWeek).toBeNull();
    expect(after.capitalId).not.toBe(large.capitalId);
  });

  it("garde les villes de chaque royaume sur la carte du monde", () => {
    const index = createWorldIndex(world);
    for (const { seatId, capitalId } of Object.values(fresh.realm.kingdoms)) expect(index.settlement(seatId)!.provinceId).toBe(capitalId);
  });
});

describe("relations", () => {
  it("sont la somme de raisons lisibles et la même des deux côtés", () => {
    for (const { id } of foreignKingdoms(fresh.realm)) {
      const factors = relationFactors(fresh, ME, id);
      expect(factors.every(({ points }) => Number.isFinite(points) && points !== 0)).toBe(true);
      expect(scoreBetween(fresh, ME, id)).toBe(scoreBetween(fresh, id, ME));
    }
  });

  it("bougent avec les actes, puis s'effacent avec le temps", () => {
    const before = scoreBetween(fresh, ME, near);
    const angry = withRealm(fresh, remember(fresh.realm, ME, near, "threat", -20));
    expect(scoreBetween(angry, ME, near)).toBeLessThan(before - 15);
    let { realm } = angry;
    for (let week = 0; week < 100; week++) realm = fadeRelations(realm);
    expect(scoreBetween(withRealm(angry, realm), ME, near)).toBe(before);
  });

  it("une terre disputée et un mariage pèsent chacun de leur côté", () => {
    const { capitalId } = fresh.realm.kingdoms[near]!;
    const before = scoreBetween(fresh, ME, near);
    expect(scoreBetween(withRealm(fresh, editLand(fresh.realm, capitalId, { claims: [ME] })), ME, near)).toBeLessThan(before);
    const married = sign(fresh, "marriage", [ME, near]);
    expect(scoreBetween(married, ME, near)).toBeGreaterThan(before);
    // Un mariage ne suffit pas à faire des amis.
    expect(scoreBetween(married, ME, near)).toBeLessThan(before + 25);
  });

  it("passent en guerre dès la première déclaration", () => {
    const war = declareWar(rich, ME, near, "vassalize");
    expect(war.ok && relationStatus(war.campaign, ME, near)).toBe("atWar");
  });
});

describe("démarches diplomatiques", () => {
  it("coûtent ce qu'elles annoncent, laissent une trace et ne se répètent pas aussitôt", () => {
    const sent = negotiate(rich, ME, near, "envoy");
    if (!sent.ok) throw new Error("refusé");
    const { cost } = DIPLOMATIC_ACTIONS.envoy;
    expect(rich.stocks.influence - sent.campaign.stocks.influence).toBe(cost.influence);
    expect(rich.stocks.gold - sent.campaign.stocks.gold).toBe(cost.gold);
    expect(sent.outcome.change).toBeGreaterThan(0);
    expect(relationFactors(sent.campaign, ME, near).some(({ id }) => id === "envoy")).toBe(true);
    expect(checkAction(sent.campaign, ME, near, "envoy")).toEqual({ reason: "cooldown", weeks: 6 });
    expect(checkAction(later(sent.campaign, 6), ME, near, "envoy")).toBeNull();
  });

  it("refusent ce que la situation interdit", () => {
    const poor = { ...fresh, stocks: { ...fresh.stocks, influence: 0, gold: 0 } };
    expect(checkAction(poor, ME, near, "envoy")).toMatchObject({ reason: "resources" });
    expect(checkAction(rich, ME, near, "breakTreaty")).toEqual({ reason: "noTreaty" });
    expect(checkAction(rich, ME, near, "integrateVassal")).toEqual({ reason: "notVassal" });
    expect(checkAction(rich, ME, near, "demandLand")).toEqual({ reason: "noLand" });
    const war = declareWar(rich, ME, near, "vassalize");
    if (!war.ok) throw new Error("refusé");
    for (const action of ACTION_IDS.filter((id) => id !== "inquire")) expect(checkAction(war.campaign, ME, near, action)).toEqual({ reason: "atWar" });
    const allied = sign(rich, "alliance", [ME, near]);
    expect(checkAction(allied, ME, near, "nonAggression")).toEqual({ reason: "already" });
    expect(checkAction(allied, ME, near, "threaten")).toEqual({ reason: "bound" });
  });

  it("une réponse claire ne doit rien au hasard", () => {
    const friend = liked(rich, near, 90);
    const enemy = liked(rich, near, -60);
    expect(chanceFrom(judgeTreaty(friend, ME, near, "trade"))).toBe(100);
    expect(chanceFrom(judgeTreaty(enemy, ME, near, "alliance"))).toBe(0);
    const yes = negotiate(friend, ME, near, "trade");
    expect(yes.ok && yes.outcome.success).toBe(true);
    const no = negotiate(enemy, ME, near, "alliance");
    expect(no.ok && no.outcome.success).toBe(false);
  });

  it("un royaume fort refuse l'exigence d'un faible, un faible cède devant un fort", () => {
    const { campaign, theirs } = borderWith(rich, near);
    const weak = verdictFor(campaign, ME, near, "threaten")!;
    const [, strong] = muster(campaign, ME, SEAT, { infantry: 3000, heavy: 1500, archers: 1500 });
    expect(verdictFor(strong, ME, near, "threaten")!.total).toBeGreaterThan(weak.total);
    expect(verdictFor(strong, ME, near, "demandLand", theirs)!.total).toBeLessThan(verdictFor(strong, ME, near, "threaten")!.total);
  });

  it("un ultimatum refusé donne une raison de guerre", () => {
    const { campaign, theirs } = borderWith(rich, near);
    const result = negotiate(campaign, ME, near, "ultimatum", theirs);
    if (!result.ok) throw new Error("refusé");
    if (result.outcome.answer === "defiant") expect(landOf(result.campaign.realm, theirs).claims).toContain(ME);
    else expect(landOf(result.campaign.realm, theirs).ownerId).toBe(ME);
  });

  it("régler les prétentions efface la dispute", () => {
    const { capitalId } = rich.realm.kingdoms[near]!;
    const disputed = liked(withRealm(rich, editLand(rich.realm, capitalId, { claims: [ME] })), near, 90);
    const result = negotiate(disputed, ME, near, "settleClaims");
    expect(result.ok && result.outcome.success && disputesBetween(result.campaign.realm, ME, near)).toEqual([]);
  });

  it("des nouvelles d'un royaume restent connues un moment", () => {
    const result = negotiate(rich, ME, near, "inquire");
    expect(result.ok && result.campaign.realm.kingdoms[near]!.knownUntil).toBe(18);
  });
});

describe("traités", () => {
  it("portent leurs parties, leurs dates et leurs effets", () => {
    const signed = sign(fresh, "trade", [ME, near]);
    const treaty = treatyBetween(signed.realm, ME, near, "trade")!;
    expect(treaty).toMatchObject({ kind: "trade", parties: [ME, near], start: 0, end: 60, status: "active" });
    // Un accord ouvre les marchés, mais aucune route ne naît sans que le joueur la trace.
    expect(treaty.weekly).toBe(0);
    expect(signed.economy.routes).toEqual([]);
    expect(signed.trade.routes).toEqual([]);
    expect(sign(signed, "trade", [ME, near])).toBe(signed);
  });

  it("expirent à leur terme, une seule fois", () => {
    const signed = sign(fresh, "trade", [ME, near]);
    expect(treatyBetween(expireTreaties(later(signed, 59)).realm, ME, near, "trade")).toBeDefined();
    const ended = expireTreaties(later(signed, 60));
    expect(treatyBetween(ended.realm, ME, near, "trade")).toBeUndefined();
    expect(ended.realm.treaties[0]).toMatchObject({ status: "expired", brokenBy: null });
    expect(ended.economy.routes).toHaveLength(fresh.economy.routes.length);
    expect(ended.realm.news.filter(({ kind }) => kind === "treatyEnded")).toHaveLength(1);
    expect(expireTreaties(ended).realm.news.filter(({ kind }) => kind === "treatyEnded")).toHaveLength(1);
  });

  it("une parole reprise se paie auprès de tous", () => {
    const signed = sign(fresh, "alliance", [ME, near]);
    const broken = breakTreaty(signed, treatyBetween(signed.realm, ME, near, "alliance")!, ME);
    expect(broken.realm.treaties.at(-1)).toMatchObject({ status: "broken", brokenBy: ME });
    expect(scoreBetween(broken, ME, near)).toBeLessThan(scoreBetween(fresh, ME, near) - 15);
    expect(scoreBetween(broken, ME, second)).toBeLessThanOrEqual(scoreBetween(signed, ME, second));
    expect(broken.dynasty.reigns.at(-1)!.reputation).toBeLessThan(signed.dynasty.reigns.at(-1)!.reputation);
    expect(broken.dynasty.chronicle.at(-1)!.kind).toBe("treatyBroken");
  });

  it("l'accès militaire ouvre une frontière fermée", () => {
    const { capitalId } = fresh.realm.kingdoms[near]!;
    expect(mayEnter(fresh.realm, ME, capitalId)).toBe(false);
    expect(mayEnter(sign(fresh, "militaryAccess", [ME, near]).realm, ME, capitalId)).toBe(true);
    // Une guerre ouvre aussi la route, mais pas de la même façon.
    const war = declareWar(rich, ME, near, "vassalize");
    expect(war.ok && mayEnter(war.campaign.realm, ME, capitalId)).toBe(true);
  });

  it("un allié attaqué est défendu, et l'agresseur en est prévenu", () => {
    const pact = liked(sign(rich, "alliance", [near, second]), second, 0);
    expect(mustDefend(pact.realm, second, near)).toBe(true);
    expect(alliesOf(pact.realm, near)).toContain(second);
    const { foes } = previewWar(pact, ME, near, "vassalize", null);
    const war = declareWar(pact, ME, near, "vassalize");
    if (!war.ok) throw new Error("refusé");
    expect(war.campaign.realm.wars.at(-1)!.defenders).toEqual([near, ...foes]);
    // Celui qui ne vient pas a rompu sa parole.
    if (!foes.includes(second)) expect(treatyBetween(war.campaign.realm, near, second, "alliance")).toBeUndefined();
  });

  it("le joueur choisit d'honorer ou non l'appel d'un allié", () => {
    const allied = sign(rich, "alliance", [ME, near]);
    const war = declareWar(enrich(allied, second), second, near, "vassalize");
    if (!war.ok) throw new Error(JSON.stringify(war.refusal));
    const [call] = war.campaign.realm.offers;
    expect(call!.content.kind).toBe("callToArms");
    expect(war.campaign.realm.wars.at(-1)!.defenders).not.toContain(ME);
    expect(answerOffer(war.campaign, call!.id, true).realm.wars.at(-1)!.defenders).toContain(ME);
    const refused = answerOffer(war.campaign, call!.id, false);
    expect(treatyBetween(refused.realm, ME, near, "alliance")).toBeUndefined();
    expect(answerOffer(refused, call!.id, true)).toBe(refused);
  });

  it("entrer dans une guerre deux fois n'a pas d'effet", () => {
    const war = declareWar(enrich(fresh, near), near, second, "vassalize");
    if (!war.ok) throw new Error(JSON.stringify(war.refusal));
    const { campaign } = war;
    const joined = joinWar(campaign, campaign.realm.wars[0]!.id, ME, "defender");
    expect(joined.realm.wars[0]!.defenders.filter((id) => id === ME)).toHaveLength(1);
    expect(joinWar(joined, joined.realm.wars[0]!.id, ME, "defender")).toBe(joined);
  });

  it("un vassal paie un tribut, est défendu, et peut rejoindre l'empire avec le temps", () => {
    const bound = sign(rich, "vassalage", [ME, near]);
    expect(overlordOf(bound.realm, near)).toBe(ME);
    expect(vassalsOf(bound.realm, ME)).toEqual([near]);
    expect(tributeOf(bound, near)).toBeGreaterThan(0);
    expect(checkAction(bound, ME, second, "offerVassal")).toBeNull();
    expect(checkAction(bound, ME, near, "integrateVassal")).toEqual({ reason: "rushed" });
    const patient = liked(later(bound, VASSAL_PATIENCE), near, 90);
    const joined = negotiate(patient, ME, near, "integrateVassal");
    if (!joined.ok) throw new Error(JSON.stringify(joined.refusal));
    expect(joined.campaign.realm.kingdoms[near]!.fallenWeek).not.toBeNull();
    expect(landsOf(joined.campaign.realm, ME)).toHaveLength(1 + landsOf(fresh.realm, near).length);
  });

  it("un royaume libre ne s'offre pas à un inconnu", () => {
    expect(judgeTreaty(fresh, ME, near, "vassalage").total).toBeLessThan(0);
  });

  it("les réparations passent d'une caisse à l'autre", () => {
    const signed = sign(fresh, "reparations", [near, ME], { weekly: 12, weeks: 27 });
    expect(reparationsOf(signed, ME)).toBe(12);
    expect(reparationsOf(signed, near)).toBe(-12);
  });

  it("une proposition reçue s'accepte une seule fois", () => {
    const offered = sendOffer(fresh, near, { kind: "treaty", treaty: "nonAggression" });
    const [offer] = offered.realm.offers;
    const accepted = answerOffer(offered, offer!.id, true);
    expect(treatyBetween(accepted.realm, ME, near, "nonAggression")).toBeDefined();
    expect(accepted.realm.offers).toHaveLength(0);
    expect(answerOffer(accepted, offer!.id, true)).toBe(accepted);
  });

  it("céder à une exigence donne la terre et calme le voisin", () => {
    const own = give(fresh, FREE, ME);
    const asked = sendOffer(own, near, { kind: "demand", landId: FREE, ultimatum: false });
    const yielded = answerOffer(asked, asked.realm.offers[0]!.id, true);
    expect(landOf(yielded.realm, FREE).ownerId).toBe(near);
    expect(areNeighbours(yielded.realm, ME, near)).toBe(true);
    expect(provinceIncome(yielded, ME).gold ?? 0).toBeLessThanOrEqual(provinceIncome(own, ME).gold ?? 0);
  });
});
