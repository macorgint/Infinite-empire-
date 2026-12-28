import { LEVELS } from "@/core/difficulty";
import { describe, expect, it } from "vitest";
import { advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { STRATEGIES, ignoring, playWeek } from "@/core/campaign/bots";
import type { RealmStyle } from "@/core/campaign/realmBots";
import type { Campaign } from "@/core/types";
import {
  advanceRealm, armiesOf, areAtWar, foreignKingdoms, isSoundRealm, landsOf, linkBetween, menOf, openWars, reachCap, wearinessOf, defencesOf, landOf, judgeTreaty, armyCosts, foreignBalance, choosePriority, outlookOf,
  govern, withRealm, editKingdom,
} from ".";
import { ME, SEEDS, fresh, neighbours, worlds } from "./fixtures";

const WEEKS = 162;
type Style = "idle" | Exclude<RealmStyle, "home">;
const STYLES: readonly Style[] = ["idle", "peaceful", "diplomatic", "aggressive"];

interface Saga {
  seed: string;
  style: Style;
  campaign: Campaign;
  /** Règles qui ont été violées en route, avec la semaine. */
  broken: readonly string[];
  kinds: ReadonlySet<string>;
  most: number;
  longestWar: number;
  longestSiege: number;
  lowest: number;
  priorities: ReadonlySet<string>;
}

/** Ce qui doit rester vrai chaque semaine, quel que soit le joueur. */
function flawsOf(before: Campaign, after: Campaign): readonly string[] {
  const { realm } = after;
  const flaws: string[] = [];
  const check = (isFine: boolean, flaw: string) => isFine || flaws.push(flaw);
  check(isSoundRealm(realm, after), "royaume abîmé");
  check(landOf(realm, after.capital.provinceId).ownerId === realm.playerId, "Memses perdue");
  for (const { id, stocks } of foreignKingdoms(realm)) {
    check(landsOf(realm, id).length > 0, `${id} sans terre`);
    check(Object.values(stocks).every((amount) => amount >= 0), `${id} endetté`);
  }
  for (const army of Object.values(realm.armies)) {
    check(realm.kingdoms[army.kingdomId]!.fallenWeek === null, `${army.id} sans royaume`);
    const old = before.realm.armies[army.id];
    // Une semaine de marche passe par des provinces voisines ; seul un retour de paix rentre d'un trait.
    if (old && old.landId !== army.landId && old.route.length > 0 && old.route.includes(army.landId)) check(linkBetween(landOf(realm, old.landId), old.route[0]!) !== undefined, `${army.id} a sauté`);
  }
  for (const { attackerId, defenderId } of realm.sieges) check(areAtWar(realm, attackerId, defenderId), "siège sans guerre");
  for (const war of openWars(realm)) check(!war.attackers.some((id) => war.defenders.includes(id)), `${war.id} des deux côtés`);
  check(new Set([...realm.treaties, ...realm.wars, ...realm.battles, ...realm.news].map(({ id }) => id)).size === realm.treaties.length + realm.wars.length + realm.battles.length + realm.news.length, "identifiant double");
  return flaws;
}

function live(seed: string, style: Style): Saga {
  let campaign = startCampaign(worlds.get(seed)!);
  const broken: string[] = [];
  const kinds = new Set<string>();
  const priorities = new Set<string>();
  let [most, longestWar, longestSiege, lowest] = [0, 0, 0, Infinity];
  for (let week = 1; week <= WEEKS; week++) {
    const before = campaign;
    campaign = style === "idle" ? advanceWeek(ignoring(campaign)).campaign : playWeek(campaign, STRATEGIES[4]!, style).campaign;
    broken.push(...flawsOf(before, campaign).map((flaw) => `semaine ${week} : ${flaw}`));
    for (const { kind, week: day } of campaign.realm.news) if (day === week) kinds.add(kind);
    for (const { priority } of foreignKingdoms(campaign.realm)) priorities.add(priority);
    for (const war of campaign.realm.wars) longestWar = Math.max(longestWar, (war.end ?? week) - war.start);
    for (const siege of campaign.realm.sieges) longestSiege = Math.max(longestSiege, week - siege.start);
    most = Math.max(most, ...foreignKingdoms(campaign.realm).map(({ id }) => landsOf(campaign.realm, id).length));
    if (week > 20) lowest = Math.min(lowest, campaign.stocks.gold);
  }
  return { seed, style, campaign, broken, kinds, most, longestWar, longestSiege, lowest, priorities };
}

const sagas = SEEDS.flatMap((seed) => STYLES.map((style) => live(seed, style)));
const of = (style: Style) => sagas.filter((saga) => saga.style === style);
const labelOf = ({ seed, style }: Saga) => `${seed} ${style}`;
const total = (style: Style, measure: (saga: Saga) => number) => of(style).reduce((sum, saga) => sum + measure(saga), 0);
const heldBy = ({ campaign }: Saga) => landsOf(campaign.realm, ME).length;

describe(`${WEEKS} semaines dans trois mondes, avec quatre joueurs différents`, () => {
  it("ne violent aucune règle, aucune semaine", () => {
    for (const saga of sagas) expect(saga.broken, labelOf(saga)).toEqual([]);
  });

  it("le monde écrit sa propre histoire sans le joueur", () => {
    for (const saga of of("idle")) {
      for (const kind of ["warDeclared", "battleAbroad", "peace", "treatyAbroad"]) expect(saga.kinds, `${labelOf(saga)} ${kind}`).toContain(kind);
      expect(saga.priorities.size, labelOf(saga)).toBeGreaterThan(3);
    }
    const all = new Set(of("idle").flatMap(({ kinds }) => [...kinds]));
    for (const kind of ["landAnnexedAbroad", "landTakenAbroad", "newRuler", "successionCrisis"]) expect(all).toContain(kind);
  });

  it("tous les royaumes ne sont pas des conquérants", () => {
    for (const saga of of("idle")) {
      const aggressors = new Set(saga.campaign.realm.wars.map(({ attackerId }) => attackerId));
      expect(aggressors.size, labelOf(saga)).toBeLessThan(foreignKingdoms(saga.campaign.realm).length * 0.7);
    }
  });

  it("aucun voisin n'avale le monde", () => {
    for (const saga of sagas) {
      expect(saga.most, labelOf(saga)).toBeLessThan(Object.keys(saga.campaign.realm.lands).length * 0.3);
      expect(foreignKingdoms(saga.campaign.realm).length, labelOf(saga)).toBeGreaterThan(4);
    }
  });

  it("les guerres et les sièges finissent", () => {
    for (const saga of sagas) {
      expect(saga.longestWar, labelOf(saga)).toBeLessThan(60);
      expect(saga.longestSiege, labelOf(saga)).toBeLessThan(18);
    }
  });

  it("un joueur absent ne perd pas son royaume", () => {
    for (const saga of of("idle")) {
      expect(heldBy(saga)).toBeGreaterThanOrEqual(1);
      expect(saga.campaign.capital.population, labelOf(saga)).toBeGreaterThan(fresh.capital.population * 0.7);
      expect(saga.campaign.realm.wars.some(({ attackers, defenders }) => [...attackers, ...defenders].includes(ME)), labelOf(saga)).toBe(false);
    }
  });

  it("chaque façon de régner agrandit le royaume, sans conquérir le monde", () => {
    for (const style of ["peaceful", "diplomatic", "aggressive"] as const) {
      for (const saga of of(style)) expect(heldBy(saga), labelOf(saga)).toBeLessThan(Object.keys(saga.campaign.realm.lands).length * 0.35);
      expect(total(style, heldBy) / SEEDS.length, style).toBeGreaterThan(4);
    }
  });

  it("la paix et la guerre donnent des royaumes différents", () => {
    const wars = ({ campaign }: Saga) => campaign.realm.wars.filter(({ attackerId }) => attackerId === ME).length;
    const men = ({ campaign }: Saga) => menOf(campaign.realm, ME);
    const partners = ({ campaign }: Saga) => campaign.realm.treaties.filter(({ status, kind, parties }) => status === "active" && kind === "trade" && parties.includes(ME)).length;
    expect(total("peaceful", wars)).toBe(0);
    expect(total("aggressive", wars)).toBeGreaterThan(2);
    expect(total("aggressive", men)).toBeGreaterThan(total("peaceful", men) * 1.5);
    expect(total("peaceful", partners)).toBeGreaterThan(total("aggressive", partners));
  });

  it("personne ne finit ruiné ni épuisé sans recours", () => {
    for (const saga of sagas) {
      expect(saga.campaign.stocks.gold, labelOf(saga)).toBeGreaterThan(100);
      expect(wearinessOf(saga.campaign.realm, ME), labelOf(saga)).toBeLessThan(85);
    }
  });

  it("la chronique garde les grands moments", () => {
    const kinds = new Set(sagas.flatMap(({ campaign }) => campaign.dynasty.chronicle.map(({ kind }) => kind)));
    for (const kind of ["warDeclared", "victory", "conquest", "treaty", "governor", "peace", "landJoined"]) expect(kinds).toContain(kind);
  });

  it("relisent leur sauvegarde à l'identique, en pleine guerre comme en paix", () => {
    for (const { campaign, seed } of sagas) {
      const text = encodeCampaign(campaign);
      expect(decodeCampaign(text, worlds.get(seed)!)).toEqual({ campaign, isUpgraded: false, isAwakened: false, isEnlarged: false, isCivilized: false, isMended: false, isModernised: false, isEnlivened: false, isDeepened: false, isRevived: false });
      expect(text.length).toBeLessThan(480_000);
    }
  });

  it("reprennent après un rechargement comme si rien ne s'était passé", () => {
    for (const { campaign, seed } of of("aggressive")) {
      let [played, reloaded] = [campaign, decodeCampaign(encodeCampaign(campaign), worlds.get(seed)!).campaign];
      for (let week = 0; week < 6; week++) [played, reloaded] = [playWeek(played, STRATEGIES[4]!, "aggressive").campaign, playWeek(reloaded, STRATEGIES[4]!, "aggressive").campaign];
      expect(reloaded).toEqual(played);
    }
  });
});

describe("une semaine du monde", () => {
  it("ne passe jamais deux fois", () => {
    const { campaign } = advanceWeek(fresh);
    expect(campaign.realm.week).toBe(1);
    expect(advanceRealm(campaign)).toBe(campaign);
    expect(advanceWeek(campaign, 0).reports).toHaveLength(0);
    expect(advanceWeek(campaign, 0).campaign).toBe(campaign);
  });

  it("reste assez légère pour un appui", () => {
    const { campaign } = of("aggressive")[0]!;
    const start = performance.now();
    let next = campaign;
    for (let week = 0; week < 10; week++) next = advanceWeek(ignoring(next)).campaign;
    expect((performance.now() - start) / 10).toBeLessThan(150);
  });
});

describe("souverains étrangers", () => {
  it("ne dépensent que ce qu'ils ont", () => {
    for (const { id } of foreignKingdoms(fresh.realm)) {
      const broke = withRealm(fresh, editKingdom(fresh.realm, id, { stocks: { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0 } }));
      const after = govern({ ...broke, day: 300 }, id);
      expect(after.realm.recruits.filter(({ kingdomId }) => kingdomId === id), id).toHaveLength(0);
      expect(after.realm.missions.filter(({ kingdomId }) => kingdomId === id), id).toHaveLength(0);
      expect(landsOf(after.realm, id).every(({ work }) => work === null), id).toBe(true);
    }
  });

  it("entretiennent leurs armées avec leurs revenus, comme le joueur", () => {
    for (const { campaign, seed } of of("idle")) {
      const kingdoms = foreignKingdoms(campaign.realm).filter(({ id }) => openWars(campaign.realm, id).length === 0);
      const strained = kingdoms.filter(({ id }) => armyCosts(campaign, id).pay > foreignBalance(campaign, id).income);
      expect(strained.length, seed).toBeLessThanOrEqual(kingdoms.length * 0.2);
    }
  });

  it("restent dans la limite de ce qu'ils peuvent administrer quand ils s'étendent en paix", () => {
    for (const { campaign, seed } of of("idle")) for (const { id } of foreignKingdoms(campaign.realm)) expect(landsOf(campaign.realm, id).length, `${seed} ${id}`).toBeLessThanOrEqual(reachCap(campaign, id) + 6);
  });

  it("menacés, ils pensent à se défendre ; épuisés, à se relever", () => {
    const [id] = neighbours as [string];
    const outlook = outlookOf(fresh, id);
    expect(choosePriority(fresh, id, { ...outlook, threat: 3, atWar: true, stability: 70, weariness: 0 })).toBe("defence");
    expect(choosePriority(fresh, id, { ...outlook, threat: 0, atWar: false, stability: 70, weariness: 70 })).toBe("recovery");
    expect(choosePriority(fresh, id, { ...outlook, threat: 0, atWar: false, stability: 2, weariness: 0 })).toBe("stability");
  });

  it("laissent au joueur le temps d'apprendre, et le préviennent avant d'attaquer", () => {
    for (const { campaign, style, seed } of sagas) {
      for (const war of campaign.realm.wars.filter(({ defenderId }) => defenderId === ME)) {
        expect(war.start, `${seed} ${style}`).toBeGreaterThan(LEVELS.prince.military.grace);
        expect(campaign.realm.cooldowns[`menace:${war.attackerId}`] !== undefined || war.objective === "independence", `${seed} ${style}`).toBe(true);
      }
    }
  });

  it("ne proposent que des traités qui leur conviennent", () => {
    for (const { campaign } of sagas) for (const { from, content, week } of campaign.realm.offers) if (content.kind === "treaty" && week === campaign.realm.week) expect(judgeTreaty(campaign, ME, from, content.treaty).total).toBeGreaterThan(0);
  });

  it("gardent des garnisons et des armées à la mesure de leur taille", () => {
    for (const { id, capitalId } of foreignKingdoms(fresh.realm)) {
      expect(armiesOf(fresh.realm, id).length).toBeGreaterThan(0);
      expect(defencesOf(fresh, landOf(fresh.realm, capitalId)).garrison).toBeGreaterThan(200);
    }
  });
});
