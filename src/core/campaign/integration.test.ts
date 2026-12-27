import { describe, expect, it } from "vitest";
import { AIMS, FIELD_OF, MAX_AIMS, PLAYSTYLES, advanceAims, aimProgress, chooseStyle, dropAim, possibleAims } from "@/core/aims";
import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { ANSWERS, openIncident } from "@/core/covert";
import { everyone, isAlive, reignOf } from "@/core/dynasty";
import { planWeek } from "@/core/economy";
import { refreshBoons } from "@/core/empire/boons";
import { FIELD_KIT, checkExpedition, launchExpedition, listTargets, mineralIncome, planExpedition, relicsOf, settleMystery } from "@/core/exploration";
import { MATTER_CHOICES, RICH_HOUSE, advanceMatters, answerMatter, greatHouses, wed } from "@/core/families";
import { foreignMatches } from "@/core/families/matches";
import { ME, fresh, world } from "@/core/realm/fixtures";
import { openWars, relationFactors } from "@/core/realm";
import { RELIC_INSIGHT, checkTech, completeTech, pathTo, studyRelic, TECHNOLOGIES } from "@/core/research";
import { NO_TRADE, canCraft, creditMerchant, homeValue, knownMarkets, marketOwner, planRoute, priceAt, sanction, setLine } from "@/core/trade";
import { openMap } from "@/core/trade/testing";
import type { Campaign, CovertOperation, Expedition, MysteryId } from "@/core/types";
import { LIVING_PLAYERS, liveWeek } from "./livingBots";
import { advanceDay, advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from ".";
import { ignoring } from "./bots";

const rich: Campaign = openMap({ ...fresh, stocks: { gold: 8_000, food: 6_000, water: 2_000, stone: 6_000, influence: 400, crystals: 120 } });
const taught = (campaign: Campaign, id: (typeof TECHNOLOGIES)[number]["id"]): Campaign => refreshBoons([...pathTo(campaign, id)].reduce(completeTech, campaign));
const mystery = (campaign: Campaign, id: MysteryId, stage: "investigated" | "recovered"): Campaign => ({ ...campaign, exploration: { ...campaign.exploration, mysteries: campaign.exploration.mysteries.map((other) => (other.id === id ? { ...other, stage } : other)) } });

describe("exploration et technique", () => {
  it("un ancien moteur étudié sur place ouvre une technique qu'aucun laboratoire ne remplace, et elle produit de l'énergie", () => {
    const locked = TECHNOLOGIES.find(({ mystery: needed }) => needed === "ancientEngine")!;
    const ready = locked.requires.reduce((next, id) => pathTo(next, id).reduce(completeTech, next), rich);
    expect(checkTech(ready, locked.id)).toEqual({ reason: "mystery", mystery: "ancientEngine" });
    const studied = mystery(ready, "ancientEngine", "investigated");
    expect(checkTech(studied, locked.id)).toBeNull();
    const [before, after] = [refreshBoons(studied), refreshBoons(completeTech(studied, locked.id))];
    expect(after.capital.boons).not.toEqual(before.capital.boons);
  });

  it("le choix d'étudier un mystère nourrit la recherche plus que celui de l'exploiter", () => {
    const open = mystery(rich, "sealedArchive", "recovered");
    expect(settleMystery(open, "sealedArchive", "study").research.insight).toBeGreaterThan(settleMystery(open, "sealedArchive", "exploit").research.insight);
  });

  it("une relique se vend ou s'étudie, jamais les deux", () => {
    const one: Campaign = { ...rich, trade: { ...rich.trade, goods: { relics: 1 } } };
    expect(homeValue(one, "relics", 1)).toBeGreaterThan(0);
    const read = studyRelic(one);
    expect([read.trade.goods.relics, read.research.insight]).toEqual([0, one.research.insight + RELIC_INSIGHT]);
    expect(studyRelic(read)).toBe(read);
  });

  it("l'équipement des ateliers rend une expédition plus sûre, et il est consommé", () => {
    const target = listTargets(rich, "study").at(-1)!;
    const leaderId = everyone(rich.dynasty).find((person) => checkExpedition(rich, { leaderId: person.id, role: "royalExplorer", goal: "study", tile: target.tile, escort: "guides", supplies: "ample" })?.reason !== "leader")!.id;
    const order = { leaderId, role: "royalExplorer", goal: "study", tile: target.tile, escort: "none", supplies: "equipped" } as const;
    expect(checkExpedition(rich, order)).toMatchObject({ reason: "kit" });
    const ready: Campaign = { ...rich, trade: { ...rich.trade, goods: { equipment: FIELD_KIT + 1 } } };
    expect(planExpedition(ready, order)!.risk).toBeLessThan(planExpedition(ready, { ...order, supplies: "ample" })!.risk);
    const launched = launchExpedition(ready, order);
    expect(launched.ok && launched.campaign.trade.goods.equipment).toBe(1);
  });
});

describe("exploration et commerce", () => {
  it("un gisement ouvert envoie des minéraux rares à l'entrepôt, et ils s'exportent avec profit", () => {
    const site = Object.values(rich.atlas.sites).find(({ kind, type, provinceId }) => kind === "deposit" && type === "obsidian" && provinceId)!;
    const lands = { ...rich.realm.lands, [site.provinceId]: { ...rich.realm.lands[site.provinceId]!, ownerId: ME, occupierId: null, revoltSince: null } };
    const open: Campaign = { ...rich, realm: { ...rich.realm, lands }, exploration: { ...rich.exploration, mines: [{ depositId: site.id, opened: 0 }] } };
    const weekly = mineralIncome(open);
    expect(weekly).toBeGreaterThan(0);
    const later = advanceWeek(ignoring(open)).campaign;
    expect(later.trade.goods.rareMinerals).toBeCloseTo(weekly, 5);
    const full: Campaign = { ...open, trade: { ...NO_TRADE, goods: { rareMinerals: 16 } } };
    const profits = knownMarkets(full).map(({ id }) => planRoute(full, { siteId: id, exports: { good: "rareMinerals", quantity: 16 }, imports: null, transport: "caravan", guard: "none", merchantId: null })?.profit ?? 0);
    expect(Math.max(...profits)).toBeGreaterThan(0);
  });

  it("rapporte trois reliques d'un mystère ouvert, et aucune d'un simple lac", () => {
    const report = (kind: "mystery" | "studied", detail: string): Expedition["reports"] => [{ day: 1, tile: 1, kind, detail }];
    const lake = Object.values(rich.atlas.sites).find(({ type }) => type === "lake")!;
    expect(relicsOf(rich, { reports: report("mystery", "lostRoads/recovered") })).toBe(3);
    expect(relicsOf(rich, { reports: report("studied", lake.id) })).toBe(0);
  });
});

describe("technique et commerce", () => {
  it("une technique industrielle ouvre un produit que l'étranger paie bien plus que ses matières", () => {
    expect(canCraft(rich, "alloys")).toBe(false);
    const ready = taught(rich, "ceramicAlloys");
    const working = setLine(ready, 0, "alloys");
    expect(working.trade.lines[0]).toBe("alloys");
    const made = advanceWeek(ignoring(working)).campaign;
    expect(made.trade.goods.alloys).toBeGreaterThan(0);
    expect(planWeek(working).flows.stone.net).toBeLessThan(planWeek(ready).flows.stone.net);
    const best = Math.max(...knownMarkets(made).map(({ id }) => priceAt(made, id, "alloys", "sell").price));
    expect(best * 4).toBeGreaterThan(60 * 0.9);
  });
});

describe("familles, commerce, science et politique", () => {
  const merchant = greatHouses(rich.families).find(({ kind }) => kind === "merchant")!;

  it("les voyages enrichissent une maison marchande, dont la fortune finit par diviser la cour", () => {
    let campaign = rich;
    for (let trip = 0; trip < 12; trip++) campaign = creditMerchant(campaign, merchant.headId, { fee: 90, trip: true });
    const grown = campaign.families.houses[merchant.id]!;
    expect(grown.wealth).toBeGreaterThanOrEqual(RICH_HOUSE);
    expect(grown.influence).toBeGreaterThan(merchant.influence);
    let matter;
    for (let week = 1; week < 400 && !matter; week++) {
      const later = advanceMatters({ ...campaign, day: week * DAYS_PER_WEEK, families: { ...campaign.families, matters: [] } });
      matter = later.families.matters.find(({ kind }) => kind === "merchantPower");
      if (matter) campaign = later;
    }
    expect(matter!.houses[0]).toBe(merchant.id);
    expect(MATTER_CHOICES.merchantPower.map(({ id }) => id)).toEqual(["partner", "tax", "balance", "ignore"]);
    const taxed = answerMatter(campaign, matter!.id, "tax");
    expect(taxed.ok && taxed.campaign.families.houses[merchant.id]!.stance).toBeLessThan(grown.stance);
    expect(taxed.ok && answerMatter(taxed.campaign, matter!.id, "tax").ok).toBe(false);
  });

  it("un savant de grande maison donne du poids aux siens quand sa recherche aboutit", () => {
    const team: Campaign = { ...rich, research: { ...rich.research, team: [merchant.headId] } };
    const done = completeTech(team, TECHNOLOGIES.find(({ requires, mystery: needed }) => requires.length === 0 && !needed)!.id);
    expect(done.families.houses[merchant.id]!.influence).toBeGreaterThan(merchant.influence);
  });

  it("un mariage avec une cour étrangère rapproche les royaumes et ouvre des prétentions, sans créer d'alliance", () => {
    const person = everyone(rich.dynasty).find(({ royal, deathWeek }) => royal && deathWeek === null)!;
    const single: Campaign = { ...rich, dynasty: { ...rich.dynasty, characters: { ...rich.dynasty.characters, [person.id]: { ...person, spouse: null } } } };
    const wanted = person.gender === "female" ? "male" : "female";
    const kingdomId = Object.keys(rich.realm.kingdoms).find((id) => id !== ME && foreignMatches(single, id).some(({ gender }) => gender === wanted))!;
    const partner = foreignMatches(single, kingdomId).find(({ gender }) => gender === wanted)!;
    expect(partner.gender).toBe(wanted);
    const joined = wed(single, { personId: person.id, partner, houseId: null, kingdomId });
    const total = (campaign: Campaign) => relationFactors(campaign, ME, kingdomId).reduce((sum, { points }) => sum + points, 0);
    expect(total(joined)).toBeGreaterThan(total(single));
    expect(joined.realm.treaties.filter(({ kind }) => kind !== "marriage")).toEqual(single.realm.treaties.filter(({ kind }) => kind !== "marriage"));
  });
});

describe("commerce, contrebande et diplomatie", () => {
  it("un scandale prévient d'autres royaumes, abîme les relations et n'ouvre jamais de guerre", () => {
    const site = knownMarkets(rich).find(({ id }) => marketOwner(rich, id) !== null && marketOwner(rich, id) !== ME)!;
    const kingdomId = marketOwner(rich, site.id)!;
    let shared = 0;
    for (let run = 0; run < 30; run++) {
      const operation = { id: `run-${run}`, siteId: site.id, kingdomId, side: "sell", good: "armaments", quantity: 30, price: 120, until: 99, agentId: null, transport: "caravan", route: "direct", care: "plain", risk: 60, stage: "outbound", path: [], days: 1, start: 0, arrives: 1, spent: 0, proceeds: 0 } as unknown as CovertOperation;
      const caught = openIncident({ ...rich, covert: { ...rich.covert, nextId: run + 1 } }, operation);
      expect(openWars(caught.realm, ME)).toEqual(openWars(rich.realm, ME));
      expect(caught.covert.incidents).toHaveLength(1);
      shared += caught.covert.incidents[0]!.told.length;
    }
    expect(shared).toBeGreaterThan(0);
    expect(ANSWERS).toHaveLength(8);
  });
});

describe("desseins", () => {
  const thinking = (campaign: Campaign, weeks: number): Campaign => Array.from({ length: weeks }).reduce<Campaign>((next) => advanceWeek(ignoring(next)).campaign, campaign);

  it("naissent de la situation réelle, trois au plus, chacun dans son domaine", () => {
    const later = thinking(fresh, 6);
    const { active } = later.aims;
    expect(active.length).toBeGreaterThan(0);
    expect(active.length).toBeLessThanOrEqual(MAX_AIMS);
    expect(new Set(active.map(({ kind }) => FIELD_OF[kind])).size).toBe(active.length);
    // Rien de ce que la partie ne permet pas : ni exportation sans caravane, ni ombre sans marché connu.
    const early = possibleAims(fresh).map(({ kind }) => kind);
    expect(early).not.toContain("greatExporter");
    expect(early).not.toContain("quietBusiness");
    for (const aim of active) expect(aimProgress(later, aim).value).toBeLessThanOrEqual(aimProgress(later, aim).target);
  });

  it("récompensent une seule fois, puis laissent la place", () => {
    const aim = { id: "aim-1", kind: "learnTechniques" as const, since: 0, from: 0, goal: 1, subject: null };
    const reached = completeTech({ ...rich, aims: { ...rich.aims, nextId: 2, active: [aim] } }, TECHNOLOGIES[0]!.id);
    const paid = advanceAims(reached);
    expect(paid.aims.done).toHaveLength(1);
    expect(paid.aims.active.some(({ id }) => id === aim.id)).toBe(false);
    expect(reignOf(paid.dynasty).prestige).toBeGreaterThanOrEqual(reignOf(reached.dynasty).prestige + AIMS.learnTechniques.reward.prestige);
    expect(paid.journal.entries.filter(({ kind }) => kind === "goalMet")).toHaveLength(1);
    const again = advanceAims(paid);
    expect(again.aims.done).toHaveLength(1);
  });

  it("suivent la manière de régner, et se mettent de côté", () => {
    const fields = (style: (typeof PLAYSTYLES)[number]) => new Set(possibleAims(chooseStyle(rich, style)).map(({ kind }) => FIELD_OF[kind]));
    expect(fields("peaceful").has("expansion")).toBe(false);
    expect(fields("peaceful").has("covert")).toBe(false);
    expect(fields("expansionist").has("expansion")).toBe(true);
    const warlike: Campaign = { ...rich, aims: { ...rich.aims, active: [{ id: "aim-9", kind: "growRealm", since: 0, from: 1, goal: 3, subject: null }] } };
    expect(chooseStyle(warlike, "peaceful").aims.active).toEqual([]);
    expect(dropAim(warlike, "aim-9").aims.active).toEqual([]);
    expect(dropAim(warlike, "inconnu")).toBe(warlike);
  });
});

describe("cinq règnes de vingt saisons", () => {
  const WEEKS = 180;
  const sagas = LIVING_PLAYERS.map((player) => {
    let campaign = startCampaign(world);
    let extra = 0;
    let slowest = 0;
    for (let week = 0; week < WEEKS; week++) {
      const { day } = campaign;
      const start = performance.now();
      campaign = liveWeek(campaign, player).campaign;
      slowest = Math.max(slowest, performance.now() - start);
      if (campaign.day - day > DAYS_PER_WEEK) extra++;
    }
    return { player, campaign, extra, slowest };
  });

  it("le temps n'accélère jamais : une semaine jouée ne compte qu'une semaine", () => {
    for (const { extra, campaign } of sagas) {
      expect(extra).toBe(0);
      expect(campaign.day).toBeLessThanOrEqual(WEEKS * DAYS_PER_WEEK);
      expect(weekOf(campaign.day)).toBeGreaterThan(WEEKS * 0.8);
    }
  });

  it("chaque manière de régner vit, grandit et garde des nombres sains", () => {
    for (const { campaign, player } of sagas) {
      expect(Object.values(campaign.stocks).every((value) => Number.isFinite(value) && value >= 0), player.style).toBe(true);
      expect(campaign.capital.population, player.style).toBeGreaterThan(5_000);
      expect(everyone(campaign.dynasty).some((person) => person.royal && isAlive(person))).toBe(true);
      expect(campaign.exploration.surveyed.length).toBeGreaterThan(fresh.exploration.surveyed.length);
      expect(campaign.research.done.length, player.style).toBeGreaterThan(8);
      expect(campaign.research.done.length, player.style).toBeLessThan(TECHNOLOGIES.length);
      expect(campaign.aims.done.length, player.style).toBeGreaterThan(1);
    }
  });

  it("aucune caravane, affaire ou technique n'est comptée deux fois", () => {
    for (const { campaign } of sagas) {
      for (const ids of [campaign.research.done.map(({ id }) => id), campaign.trade.routes.map(({ id }) => id), campaign.covert.incidents.map(({ id }) => id), campaign.journal.entries.map(({ id }) => id), campaign.exploration.discoveries.map(({ siteId }) => siteId)]) expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("l'ombre rapporte sans être sûre, et seul celui qui la cherche y entre", () => {
    const dark = sagas.find(({ player }) => player.smuggles)!.campaign;
    expect(dark.covert.done).toBeGreaterThan(0);
    for (const { campaign, player } of sagas) if (!player.smuggles) expect(campaign.covert.done).toBe(0);
  });

  it("se sauvegarde, se relit et continue exactement de la même façon", () => {
    for (const { campaign } of sagas) {
      const read = decodeCampaign(encodeCampaign(campaign), world).campaign;
      expect(encodeCampaign(read)).toBe(encodeCampaign(campaign));
      const [a, b] = [advanceDay(ignoring(campaign)).campaign, advanceDay(ignoring(read)).campaign];
      expect(encodeCampaign(a)).toBe(encodeCampaign(b));
    }
  });

  it("reste léger : une semaine de jeu se calcule bien avant le jour suivant, et la partie tient dans le navigateur", () => {
    for (const { campaign, slowest } of sagas) {
      expect(slowest).toBeLessThan(400);
      expect(encodeCampaign(campaign).length).toBeLessThan(600_000);
    }
  });
});

describe("sanctions et prix", () => {
  it("un royaume qui sanctionne Memses la paie moins ou lui ferme sa porte", () => {
    const site = knownMarkets(rich).find(({ id }) => { const owner = marketOwner(rich, id); return owner !== null && owner !== ME; })!;
    const owner = marketOwner(rich, site.id)!;
    const punished = sanction(rich, owner, "tariff", 60);
    const plan = (campaign: Campaign) => planRoute(campaign, { siteId: site.id, exports: { good: "goldwork", quantity: 8 }, imports: null, transport: "caravan", guard: "none", merchantId: null })!.profit;
    expect(plan(punished)).toBeLessThan(plan(rich));
  });
});
