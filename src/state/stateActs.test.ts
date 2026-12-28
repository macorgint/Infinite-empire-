import { describe, expect, it } from "vitest";
import { advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { STRATEGIES, ignoring, playWeek } from "@/core/campaign/bots";
import {
  ACTION_IDS, COUNCIL_ACTS, REALM_EVENTS, UNIT_IDS, activeTreaties, armiesOf, eligibleOfficers, factionFactors, foreignKingdoms, landOf, listAdvice, menOf, possibleTerms, relationFactors, sendOffer,
  stabilityFactors, supplyFactors, verdictFor, warObjectives, withRealm,
} from "@/core/realm";
import { FREE, ME, SEAT, borderWith, fresh, give, neighbours, rich, world } from "@/core/realm/fixtures";
import type { Campaign, KingdomId } from "@/core/types";
import { createWorldIndex } from "@/core/world";
import { MAP_MODES, createMapPlan } from "@/game/map/mapPlan";
import { t } from "@/i18n";
import { describeEntry } from "@/i18n/describeAnnals";
import { describeAdvice, describeNews, describeOffer, describeRealmChoice, describeRealmEvent, describeTermFor, describeTreaty, sovereignName, unitRequirements } from "@/i18n/describeRealm";
import { describeStateAct, describeStateRefusal } from "@/i18n/describeStateActs";
import { isMinor, reduceCampaign, type CampaignState } from "./campaignReducer";
import type { StateAct } from "./stateActs";

const [near] = neighbours as [KingdomId];
const stateOf = (campaign: Campaign): CampaignState => ({ campaign, notices: [], nextNotice: 1 });
const press = (state: CampaignState, act: StateAct) => reduceCampaign(state, { type: "state", act });
const readable = (text: string, where = "") => {
  expect(text.trim(), where).not.toBe("");
  expect(text, where).not.toMatch(/[{}]|undefined|NaN|null|\[object/);
};
/** Chaque annonce d'un état se lit sans trou. */
function readNotices({ notices }: CampaignState): void {
  for (const { content } of notices) {
    if (content.kind === "state") {
      const notice = describeStateAct(content.before, content.act, content.outcome);
      if (notice) readable(notice.text, content.act.kind);
    }
    if (content.kind === "stateRefused") readable(describeStateRefusal(content.campaign, content.refusal), content.refusal.about);
    if (content.kind === "realmNews") readable(describeNews(content.campaign, content.item), content.item.kind);
  }
}

/* Deux longues parties, regardées semaine après semaine. */
const weeks: Campaign[] = [];
for (const style of ["aggressive", "diplomatic"] as const) {
  for (let campaign = fresh, week = 0; week < 130; week++) {
    campaign = playWeek(campaign, STRATEGIES[4]!, style).campaign;
    weeks.push(campaign);
  }
}

describe("ordres d'État", () => {
  const { campaign: bordered, mine, theirs } = borderWith(rich, near);
  const guard = armiesOf(rich.realm, ME)[0]!.id;

  it("un double appui n'agit et ne se paie qu'une fois", () => {
    const [governor] = eligibleOfficers(bordered, "governor");
    const single: readonly [Campaign, StateAct][] = [
      [rich, { kind: "annex", landId: FREE }],
      [bordered, { kind: "governor", landId: mine, id: governor!.id }],
      [bordered, { kind: "policy", landId: mine, policy: "economic" }],
      [bordered, { kind: "approach", landId: mine, approach: "reconstruction" }],
      [bordered, { kind: "relief", landId: mine }],
      [bordered, { kind: "work", landId: mine, work: "roads" }],
      [rich, { kind: "negotiate", to: near, action: "envoy", landId: null, treatyId: null }],
      [rich, { kind: "negotiate", to: near, action: "gift", landId: null, treatyId: null }],
      [rich, { kind: "march", armyId: guard, landId: FREE, order: null }],
      [rich, { kind: "disband", armyId: guard }],
      [bordered, { kind: "war", on: near, objective: "conquest", landId: theirs }],
      [rich, { kind: "council", id: "privileges" }],
    ];
    for (const [campaign, act] of single) {
      const once = press(stateOf(campaign), act);
      expect(once.campaign, act.kind).not.toBe(campaign);
      const twice = press(once, act);
      // Le second appui est refusé ou sans effet : la partie ne bouge plus.
      expect(twice.campaign, act.kind).toEqual(once.campaign);
      readNotices(twice);
    }
  });

  it("refusent d'agir sur ce qui n'est pas au joueur", () => {
    const foreign = armiesOf(rich.realm, near)[0]!.id;
    const siege = { id: "s", landId: SEAT, warId: "w", attackerId: near, defenderId: ME, start: 0, breach: 0, stores: 50, tactic: "blockade" as const, defence: "hold" as const, resolve: 80 };
    const besieged = withRealm(rich, { ...rich.realm, sieges: [siege] });
    const acts: readonly [Campaign, StateAct][] = [
      [rich, { kind: "march", armyId: foreign, landId: FREE, order: null }],
      [rich, { kind: "disband", armyId: foreign }],
      [rich, { kind: "split", armyId: foreign }],
      [rich, { kind: "commander", armyId: foreign, id: null }],
      [rich, { kind: "policy", landId: rich.realm.kingdoms[near]!.capitalId, policy: "taxation" }],
      [rich, { kind: "recallGovernor", landId: SEAT }],
      [besieged, { kind: "assault", siegeId: "s", armyId: guard, start: true }],
      [besieged, { kind: "siegeTactic", siegeId: "s", tactic: "engines" }],
      [besieged, { kind: "surrender", siegeId: "s", landId: SEAT }],
    ];
    for (const [campaign, act] of acts) expect(press(stateOf(campaign), act).campaign, act.kind).toBe(campaign);
    expect(press(stateOf(besieged), { kind: "siegeDefence", siegeId: "s", defence: "ration" }).campaign.realm.sieges[0]!.defence).toBe("ration");
  });

  it("une proposition et un événement ne se règlent qu'une fois", () => {
    const offered = sendOffer(rich, near, { kind: "treaty", treaty: "trade" });
    const act: StateAct = { kind: "offer", id: offered.realm.offers[0]!.id, accept: true };
    const once = press(stateOf(offered), act);
    expect(activeTreaties(once.campaign.realm, ME)).toHaveLength(1);
    expect(press(once, act)).toBe(once);
    const asked = withRealm(rich, { ...rich.realm, event: { id: "militaryFunding", week: 0, kingdomId: null, landId: null, characterId: null } });
    const answer: StateAct = { kind: "event", id: "militaryFunding", choice: "fund" };
    const answered = press(stateOf(asked), answer);
    expect(answered.campaign.stocks.gold).toBe(rich.stocks.gold - 150);
    expect(press(answered, answer)).toBe(answered);
  });

  it("une paix refusée ne change rien et le dit", () => {
    const war = press(stateOf(bordered), { kind: "war", on: near, objective: "conquest", landId: theirs });
    const { id } = war.campaign.realm.wars[0]!;
    const refused = press(war, { kind: "peace", warId: id, terms: [{ kind: "land", landId: theirs, to: ME }] });
    expect(refused.campaign).toBe(war.campaign);
    expect(refused.notices.at(-1)!.content.kind).toBe("stateRefused");
    readNotices(refused);
  });

  it("chaque refus se lit", () => {
    const poor = { ...bordered, stocks: { ...bordered.stocks, gold: 0, influence: 0, stone: 0, food: 0 } };
    const acts: StateAct[] = [
      { kind: "annex", landId: FREE }, { kind: "annex", landId: theirs }, { kind: "relief", landId: mine }, { kind: "work", landId: mine, work: "develop" }, { kind: "work", landId: theirs, work: "develop" },
      { kind: "war", on: near, objective: "conquest", landId: theirs }, { kind: "council", id: "privileges" }, { kind: "march", armyId: guard, landId: theirs, order: null }, { kind: "march", armyId: guard, landId: SEAT, order: null },
      ...UNIT_IDS.map((unit) => ({ kind: "recruit" as const, landId: SEAT, unit, men: 100 })),
      ...ACTION_IDS.map((action) => ({ kind: "negotiate" as const, to: near, action, landId: null, treatyId: null })),
    ];
    for (const act of acts) readNotices(press(stateOf(poor), act));
  });
});

describe("textes", () => {
  it("toutes les nouvelles, offres, conseils et souvenirs de longues parties se lisent", () => {
    const seen = new Set<string>();
    for (const campaign of weeks) {
      const { realm } = campaign;
      for (const item of realm.news.filter(({ week }) => week === realm.week)) {
        readable(describeNews(campaign, item), item.kind);
        seen.add(item.kind);
      }
      for (const offer of realm.offers) {
        const { title, lines } = describeOffer(campaign, offer);
        for (const text of [title, ...lines]) readable(text, offer.content.kind);
      }
      for (const advice of listAdvice(campaign)) {
        const { title, text } = describeAdvice(campaign, advice);
        readable(title, advice.id);
        readable(text, advice.id);
      }
      if (realm.event) {
        const { title, text, values } = describeRealmEvent(campaign, realm.event);
        readable(title, realm.event.id);
        readable(text, realm.event.id);
        const { choices } = REALM_EVENTS.find(({ id }) => id === realm.event!.id)!;
        for (const choice of choices) for (const line of describeRealmChoice(choice, values)) readable(line, realm.event.id);
      }
      for (const war of realm.wars) for (const term of war.end === null ? possibleTerms(campaign, war, war.attackerId) : (war.outcome ?? [])) readable(describeTermFor(realm, term, ME), term.kind);
    }
    const last = [weeks[129]!, weeks[259]!];
    for (const campaign of last) {
      for (const entry of campaign.dynasty.chronicle) readable(describeEntry(campaign, entry).title, entry.kind);
      for (const treaty of campaign.realm.treaties.filter(({ parties }) => parties.includes(ME))) for (const text of Object.values(describeTreaty(campaign.realm, treaty, ME))) readable(text, treaty.kind);
      for (const { id } of foreignKingdoms(campaign.realm)) readable(sovereignName(campaign, id));
    }
    expect(seen.size).toBeGreaterThan(18);
  });

  it("chaque raison affichée a un nom", () => {
    const campaign = weeks[129]!;
    const { realm } = t;
    for (const { id } of foreignKingdoms(campaign.realm)) {
      for (const factor of relationFactors(campaign, ME, id)) readable(realm.relationCauses[factor.id], factor.id);
      for (const action of ACTION_IDS) for (const factor of verdictFor(campaign, ME, id, action, campaign.realm.kingdoms[id]!.capitalId)?.factors ?? []) readable(realm.verdicts[factor.id], factor.id);
      for (const { objective } of warObjectives(campaign.realm, ME, id)) readable(realm.objectives[objective].name, objective);
    }
    for (const land of Object.values(campaign.realm.lands)) if (land.ownerId) for (const factor of stabilityFactors(campaign, land)) readable(realm.stability[factor.id], factor.id);
    for (const army of Object.values(campaign.realm.armies)) for (const factor of supplyFactors(campaign, army)) readable(realm.supply[factor.id], factor.id);
    for (const faction of Object.keys(campaign.realm.factions) as (keyof typeof campaign.realm.factions)[]) for (const factor of factionFactors(campaign, faction)) readable(realm.factionCauses[factor.id], factor.id);
    for (const { id } of COUNCIL_ACTS) readable(realm.acts[id].name);
    for (const id of UNIT_IDS) readable(unitRequirements(id));
  });
});

describe("carte politique", () => {
  const index = createWorldIndex(world);

  it("montre chaque royaume debout avec ses terres exactes, dans tous les plans", () => {
    for (const campaign of [fresh, weeks[60]!, weeks[129]!]) {
      for (const mode of MAP_MODES) {
        const plan = createMapPlan(campaign, index, mode);
        expect(plan.realms.map(({ id }) => id).sort()).toEqual([ME, ...foreignKingdoms(campaign.realm).map(({ id }) => id)].sort());
        for (const { id, lands, color, name } of plan.realms) {
          for (const land of lands) expect(landOf(campaign.realm, land).ownerId).toBe(id);
          expect(color).toMatch(/^#[0-9a-f]{6}$/i);
          readable(name);
        }
        for (const { color, alpha } of Object.values(plan.washes)) {
          expect(color).toMatch(/^#[0-9a-f]{6}$/i);
          expect(alpha).toBeGreaterThan(0);
          expect(alpha).toBeLessThan(0.8);
        }
        // Le plan économique pose sa lecture case par case.
        expect(Object.keys(plan.washes).length > 0).toBe(!["political", "terrain", "economic"].includes(mode));
        expect(plan.lens).toBe(mode === "economic" ? "production" : null);
        expect(plan.armies.filter(({ isOwn }) => isOwn)).toHaveLength(armiesOf(campaign.realm, ME).length);
      }
    }
  });

  it("cache les armées lointaines et montre l'exacte force des siennes", () => {
    const plan = createMapPlan(fresh, index, "military");
    expect(plan.armies.length).toBeLessThan(Object.keys(fresh.realm.armies).length);
    expect(plan.armies.find(({ isOwn }) => isOwn)!.men).toContain(String(menOf(fresh.realm, ME)));
  });

  it("change dès qu'une terre change de mains", () => {
    const plan = createMapPlan(give(fresh, FREE, ME), index, "political");
    expect(plan.realms.find(({ id }) => id === ME)!.lands).toContain(FREE);
    expect(plan.flags[FREE]).toBe(plan.flags[SEAT]);
  });
});

describe("anciennes sauvegardes", () => {
  it("une partie de la dynastie (format 3) garde tout, et le monde s'éveille autour d'elle", () => {
    let campaign = fresh;
    for (let week = 0; week < 40; week++) campaign = playWeek(campaign, STRATEGIES[4]!, "home").campaign;
    const { economy } = campaign;
    const drop = (record: object, key: string) => Object.fromEntries(Object.entries(record).filter(([id]) => id !== key));
    const old = {
      ...drop(campaign, "realm"), format: 3,
      economy: { ...economy, routes: economy.routes.filter(({ id }) => !id.startsWith("treaty")), book: drop(economy.book, "realm"), report: { ...economy.report, book: drop(economy.report!.book, "realm") } },
    };
    const { campaign: raised, isUpgraded } = decodeCampaign(JSON.stringify(old), world);
    expect(isUpgraded).toBe(true);
    // Tout ce qui existait est gardé ; seules les grandes maisons s'y ajoutent.
    expect({ ...raised.dynasty, characters: null, nextId: 0 }).toEqual({ ...campaign.dynasty, characters: null, nextId: 0 });
    expect(raised.dynasty.characters).toMatchObject(campaign.dynasty.characters);
    expect(raised.capital).toEqual(campaign.capital);
    expect(raised.stocks).toEqual(campaign.stocks);
    expect(raised.economy.history).toEqual(economy.history);
    expect(raised.realm.week).toBe(40);
    expect(Object.values(raised.realm.lands).filter(({ ownerId }) => ownerId === ME).map(({ id }) => id)).toEqual([SEAT]);
    expect(decodeCampaign(encodeCampaign(raised), world)).toEqual({ campaign: raised, isUpgraded: false, isAwakened: false, isEnlarged: false, isCivilized: false, isMended: false, isModernised: false, isEnlivened: false, isDeepened: false, isRevived: false });
    let next = raised;
    for (let week = 0; week < 20; week++) next = advanceWeek(ignoring(next)).campaign;
    expect(next.realm.week).toBe(60);
    // Personne n’attaque une maison qui ne tient encore que Memses.
    expect(next.realm.wars.filter(({ defenderId }) => defenderId === ME)).toHaveLength(0);
  });

  it("refuse un royaume abîmé", () => {
    const { realm } = fresh;
    const broken = [
      { ...realm, playerId: "nobody" },
      { ...realm, lands: { ...realm.lands, [FREE]: { ...landOf(realm, FREE), ownerId: "nobody" } } },
      { ...realm, lands: { ...realm.lands, [FREE]: { ...landOf(realm, FREE), stability: null } } },
      { ...realm, factions: {} },
    ];
    for (const entry of broken) expect(() => decodeCampaign(JSON.stringify({ ...fresh, realm: entry }), world)).toThrow("abîmée");
  });
});

describe("ordres de la version 10", () => {
  const { campaign: bordered, theirs } = borderWith(rich, near);
  const [army] = armiesOf(rich.realm, ME);
  const [second] = neighbours.slice(1) as [KingdomId];
  const [foreign] = armiesOf(rich.realm, near);

  it("nomment une armée, choisissent sa façon de combattre et renvoient une partie de ses hommes", () => {
    const named = press(stateOf(rich), { kind: "renameArmy", armyId: army!.id, name: "  Lions   of Memses " });
    expect(named.campaign.realm.armies[army!.id]!.name).toBe("Lions of Memses");
    const ready = press(named, { kind: "battleApproach", armyId: army!.id, approach: "flank" });
    expect(ready.campaign.realm.armies[army!.id]!.approach).toBe("flank");
    const fewer = press(ready, { kind: "disbandUnits", armyId: army!.id, troops: { infantry: 100 } });
    expect(menOf(fewer.campaign.realm, ME)).toBe(menOf(rich.realm, ME) - 100);
    readNotices(fewer);
    const acts: readonly StateAct[] = [
      { kind: "renameArmy", armyId: foreign!.id, name: "Ours" }, { kind: "battleApproach", armyId: foreign!.id, approach: "withdraw" }, { kind: "disbandUnits", armyId: foreign!.id, troops: { infantry: 100 } },
    ];
    for (const act of acts) expect(press(stateOf(rich), act).campaign, act.kind).toBe(rich);
  });

  it("appellent à l'aide et envoient du secours, une fois payé", () => {
    const war = press(stateOf(bordered), { kind: "war", on: near, objective: "conquest", landId: theirs });
    const act: StateAct = { kind: "askHelp", warId: war.campaign.realm.wars.at(-1)!.id, friend: second };
    const asked = press(war, act);
    expect(asked.campaign.stocks.influence).toBeLessThan(war.campaign.stocks.influence);
    readNotices(asked);
    expect(press(asked, act).campaign).toBe(asked.campaign);
    const useless = press(stateOf(rich), { kind: "sendAid", to: second });
    expect(useless.campaign).toBe(rich);
    readNotices(useless);
  });

  it("portent une plainte, la réunion d'un sommet et leurs refus, toujours en clair", () => {
    for (const act of [{ kind: "complaint", on: near, measure: "sanctions" }, { kind: "summit", topic: "peace" }, { kind: "stance", caseId: "?", stance: "for" }] as unknown as StateAct[]) readNotices(press(stateOf(rich), act));
  });
});

describe("annonces", () => {
  it("les petites nouvelles se rangent à part et ne chassent jamais les grandes", () => {
    let state = stateOf(fresh);
    for (let week = 0; week < 12; week++) {
      state = reduceCampaign({ ...state, campaign: ignoring(state.campaign) }, { type: "endWeek", week: Math.floor(state.campaign.day / 10) });
      expect(state.notices.filter(({ content }) => !isMinor(content)).length).toBeLessThanOrEqual(4);
      expect(state.notices.filter(({ content }) => isMinor(content)).length).toBeLessThanOrEqual(12);
    }
    expect(state.notices.length).toBeGreaterThan(0);
  });

  it("le guide peut recommencer depuis le début", () => {
    const stopped = reduceCampaign(stateOf(fresh), { type: "stopRealmGuide" });
    expect(stopped.campaign!.realm.guide.hidden).toBe(true);
    const again = reduceCampaign(stopped, { type: "restartGuides" });
    expect(again.campaign!.realm.guide).toEqual({ seen: [], hidden: false });
  });
});
