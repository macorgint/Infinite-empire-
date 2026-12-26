import { describe, expect, it } from "vitest";
import type { BattleApproach, Campaign, Character, KingdomId, UnitId } from "@/core/types";
import { techForUnit } from "@/core/research";
import {
  ACTION_IDS, MILITARY_TRAITS, UNITS, armiesOf, assignCommander, careerOf, checkAction, commandBonus, dangerOf, declareWar, eligibleOfficers, embassyFrom, fameOf, findRoute, foreignKingdoms, forceOf, fight, haveContact, interestsOf,
  isRival, learningOf, menIn, negotiate, opinionsOf, previewBattle, readApproach, scoreBetween, season, supplyFactors, askHelp, checkHelp, sendAid, aggrieve, grievancesAgainst, trustBetween, verdictFor, withRealm, remember, disbandUnits, checkRecruit, orderMarch, strengthOf, relationStatus,
} from ".";
import { FREE, ME, SEAT, borderWith, enrich, fresh, muster, neighbours, rich, without } from "./fixtures";

const [near, second] = neighbours as [KingdomId, KingdomId];
const must = <T extends { ok: boolean }>(result: T): Campaign => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return (result as never as { campaign: Campaign }).campaign;
};
const PLAIN = Object.values(fresh.realm.lands).find(({ terrain, traits }) => (terrain === "goldenSand" || terrain === "fertile") && !traits.includes("naturalFortress"))!.id;
/** Essaie une démarche plusieurs semaines de suite jusqu'à la réponse voulue : la chance dépend de la semaine. */
function insist(campaign: Campaign, action: Parameters<typeof negotiate>[3]): Campaign {
  for (let week = 0; week < 40; week++) {
    const result = negotiate({ ...campaign, day: campaign.day + week * 10 }, ME, near, action);
    if (result.ok && result.outcome.success) return result.campaign;
  }
  throw new Error(`Refusé quarante fois : ${action}`);
}

describe("diplomatie approfondie", () => {
  it("des relations s'ouvrent, puis un ambassadeur, puis une ambassade, et tout peut se rompre", () => {
    expect(haveContact(rich.realm, ME, near)).toBe(false);
    const met = insist(rich, "establishRelations");
    expect(haveContact(met.realm, near, ME)).toBe(true);
    const envoy = insist(met, "sendAmbassador");
    expect(embassyFrom(envoy.realm, ME, near)?.kind).toBe("ambassador");
    // Une ambassade demande des rapports corrects : un présent aide.
    const warm = withRealm(envoy, remember(envoy.realm, ME, near, "gift", 60));
    const embassy = insist(warm, "openEmbassy");
    expect(embassyFrom(embassy.realm, ME, near)?.kind).toBe("embassy");
    expect(embassy.realm.embassies.filter(({ from, to }) => from === ME && to === near)).toHaveLength(1);
    const recalled = must(negotiate(embassy, ME, near, "recallAmbassador"));
    expect(embassyFrom(recalled.realm, ME, near)).toBeUndefined();
  });

  it("chaque refus et chaque verdict dit pourquoi", () => {
    for (const action of ACTION_IDS) {
      const verdict = verdictFor(rich, ME, near, action, FREE);
      if (verdict) expect(verdict.total).toBe(verdict.factors.reduce((sum, { points }) => sum + points, 0));
    }
    expect(checkAction({ ...rich, stocks: { ...rich.stocks, influence: 0 } }, ME, near, "alliance")).toMatchObject({ reason: "resources" });
    expect(checkAction(rich, ME, near, "recallAmbassador")).not.toBeNull();
  });

  it("l'opinion du souverain et celle de l'État composent la relation", () => {
    for (const { id } of foreignKingdoms(rich.realm)) {
      const { ruler, state } = opinionsOf(rich, id, ME);
      expect(Math.abs(ruler + state - scoreBetween(rich, id, ME))).toBeLessThanOrEqual(1);
      expect(interestsOf(rich, id).length).toBeGreaterThan(0);
    }
  });

  it("une rivalité et un tort pèsent sur la relation et sur la confiance", () => {
    const feud = must(negotiate(rich, ME, near, "declareRivalry"));
    expect(isRival(feud.realm, near, ME)).toBe(true);
    expect(scoreBetween(feud, ME, near)).toBeLessThan(scoreBetween(rich, ME, near));
    const wronged = withRealm(rich, aggrieve(rich.realm, ME, near, "threat", 20, rich.realm.week));
    expect(grievancesAgainst(wronged.realm, near, ME)).toHaveLength(1);
    expect(grievancesAgainst(wronged.realm, ME, near)).toEqual([]);
    expect(trustBetween(wronged.realm, ME, near)).toBeLessThan(trustBetween(rich.realm, ME, near));
  });
});

describe("façons de combattre", () => {
  const land = fresh.realm.lands[PLAIN]!;
  const read = (approach: BattleApproach, troops: Partial<Record<UnitId, number>>, enemy: BattleApproach = "balanced") => readApproach(approach, { troops, morale: 60 }, { approach: enemy, troops: { infantry: 1000 } }, land, "attacker");
  const worth = (reading: ReturnType<typeof read>) => reading.parts.reduce((sum, { points }) => sum + points, 0);

  it("aucune n'est la meilleure pour toutes les armées", () => {
    const best = (troops: Partial<Record<UnitId, number>>) => (["assault", "balanced", "defensive", "flank", "ranged"] as const).toSorted((a, b) => worth(read(b, troops)) - worth(read(a, troops)))[0];
    expect(new Set([best({ archers: 1000 }), best({ cavalry: 1000 }), best({ infantry: 400, archers: 300, cavalry: 300 })]).size).toBeGreaterThan(1);
  });

  it("l'aperçu annonce les forces, les pertes promises seulement à qui sait les prévoir, et rien n'est décidé d'avance", () => {
    const { campaign: bordered, theirs, mine } = borderWith(without(rich, near), near);
    const atWar = must(declareWar(bordered, ME, near, "conquest", theirs));
    const [army, armed] = muster(atWar, ME, mine, { infantry: 1500, archers: 500 });
    const [, both] = muster(armed, near, theirs, { infantry: 900 });
    const preview = previewBattle(both, both.realm.armies[army.id]!, theirs)!;
    expect(preview.ratio).toBeGreaterThan(1);
    expect(preview.approaches.map(({ id }) => id)).toHaveLength(6);
    expect(preview.losses).toBeNull();
  });

  it("une retraite en ordre sauve l'armée, et aucune bataille n'efface une armée d'un coup", () => {
    const run = (approach: BattleApproach) => {
      const [one, first] = muster(fresh, ME, PLAIN, { infantry: 600 }, { approach });
      const [two, last] = muster(first, near, PLAIN, { infantry: 2400 });
      const { battle } = fight(last, { kind: "field", landId: PLAIN, warId: null, attacker: forceOf(last, ME, [last.realm.armies[one.id]!]), defender: forceOf(last, near, [last.realm.armies[two.id]!]) });
      return battle;
    };
    const [stood, left] = [run("assault"), run("withdraw")];
    const lost = ({ attacker }: typeof stood) => menIn(attacker.lost);
    expect(stood.winner).toBe("defender");
    expect(lost(stood)).toBeLessThan(600);
    expect(lost(left)).toBeLessThan(lost(stood));
    expect(stood.phases.map(({ id }) => id)).toEqual(["opening", "clash", "turn", "outcome"]);
    expect(stood.factors.length).toBeGreaterThan(0);
  });
});

describe("chefs de guerre", () => {
  const person = eligibleOfficers(rich, "commander")[0]!;

  it("chaque caractère a un avantage et un prix", () => {
    for (const rule of Object.values(MILITARY_TRAITS)) expect(Object.keys(rule).length).toBeGreaterThan(1);
    expect(careerOf(person).traits.length).toBeGreaterThan(0);
    expect(careerOf(person)).toEqual(careerOf(structuredClone(person)));
  });

  it("les campagnes les font grandir, et une grande victoire les fait connaître", () => {
    let veteran: Character = person;
    for (let battle = 0; battle < 9; battle++) veteran = season(veteran, true, 1, true).person;
    expect(careerOf(veteran)).toMatchObject({ battles: careerOf(person).battles + 9 });
    expect(careerOf(veteran).experience).toBeGreaterThan(careerOf(person).experience);
    expect(commandBonus(veteran)).toBeGreaterThan(commandBonus(person));
    expect(["famous", "legend"]).toContain(fameOf(veteran));
    expect(careerOf(season(veteran, false, 1, true).person).renown).toBeLessThan(careerOf(veteran).renown);
  });

  it("un chef n'est dangereux qu'avec un nom, des hommes et des griefs", () => {
    expect(dangerOf(rich, person).level).toBe("none");
    const [army] = armiesOf(rich.realm, ME);
    const led = must(assignCommander(rich, army!.id, person.id));
    const strong = withRealm(led, { ...led.realm, armies: { ...led.realm.armies, [army!.id]: { ...led.realm.armies[army!.id]!, troops: { infantry: 2000 } } } });
    const bitter: Character = { ...person, opinion: -90, traits: ["ambitious"], career: { ...careerOf(person), renown: 70 } };
    expect(dangerOf({ ...strong, dynasty: { ...strong.dynasty, characters: { ...strong.dynasty.characters, [person.id]: bitter } } }, bitter).level).not.toBe("none");
    // Le genre n'entre dans aucun calcul.
    for (const gender of ["male", "female"] as const) expect(commandBonus({ ...person, gender })).toBe(commandBonus(person));
  });
});

describe("armées et alliances", () => {
  it("renvoyer des soldats les rend au royaume", () => {
    const [army] = armiesOf(rich.realm, ME);
    const sent = disbandUnits(rich, army!.id, { infantry: 100 });
    expect(armiesOf(sent.realm, ME).reduce((sum, { troops }) => sum + menIn(troops), 0)).toBeLessThan(menIn(army!.troops));
    expect(sent.realm.kingdoms[ME]!.manpower).toBeGreaterThan(rich.realm.kingdoms[ME]!.manpower);
  });

  it("une unité avancée attend sa technique, et une marche suit un chemin de provinces voisines", () => {
    const advanced = UNITS.filter(({ id }) => techForUnit(id) !== null);
    expect(advanced.length).toBeGreaterThan(3);
    for (const { id } of advanced) expect(checkRecruit(rich, ME, SEAT, id, 100)).not.toBeNull();
    const [army] = armiesOf(rich.realm, ME);
    const path = findRoute(rich.realm, army!, FREE)!.path;
    path.reduce((from, to) => { expect(rich.realm.lands[from]!.links.map(({ id }) => id)).toContain(to); return to; }, army!.landId);
    expect(orderMarch(rich, army!.id, FREE).ok).toBe(true);
    expect(supplyFactors(rich, army!).length).toBeGreaterThan(0);
  });

  it("un ami peut rejoindre une guerre, un autre l'aider sans se battre", () => {
    const { campaign: bordered, theirs } = borderWith(rich, near);
    const atWar = must(declareWar(bordered, ME, near, "conquest", theirs));
    const war = atWar.realm.wars.find(({ end }) => end === null)!;
    expect(checkHelp(atWar, war.id, ME, near)).toEqual({ reason: "involved" });
    const asked = askHelp(atWar, war.id, ME, second);
    if (!asked.ok) throw new Error(asked.refusal.reason);
    expect(asked.campaign.realm.wars.find(({ id }) => id === war.id)!.attackers.includes(second)).toBe(asked.joined);
    expect(checkHelp(asked.campaign, war.id, ME, second)).not.toBeNull();
    const helped = must(sendAid(enrich(atWar, second), second, near));
    expect(scoreBetween(helped, second, near)).toBeGreaterThan(scoreBetween(atWar, second, near));
    expect(sendAid(rich, ME, second)).toMatchObject({ ok: false, refusal: { reason: "noWar" } });
    expect(relationStatus(atWar, ME, near)).toBe("atWar");
  });

  it("les autres royaumes apprennent selon leurs savants et leurs villes", () => {
    for (const { id, techs } of foreignKingdoms(fresh.realm)) {
      expect(learningOf(fresh, id).weekly).toBeGreaterThan(0);
      expect(new Set(techs).size).toBe(techs.length);
      expect(strengthOf(fresh, id)).toBeGreaterThan(0);
    }
    expect(new Set(foreignKingdoms(fresh.realm).map(({ techs }) => [...techs].sort().join())).size).toBeGreaterThan(3);
  });
});
