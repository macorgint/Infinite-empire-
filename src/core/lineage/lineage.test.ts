import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { weekOf } from "@/core/calendar";
import { advanceWeek, decodeCampaign, encodeCampaign } from "@/core/campaign";
import { ageAt, childrenOf, everyone, isAdult, isAlive, openingLegitimacy, rulerOf, successionOrder } from "@/core/dynasty";
import { AGE_IDS } from "@/core/ages";
import { greatHouses, matchFactors, matchScore, matchesFor, proposeMarriage, wed } from "@/core/families";
import { foreignKingdoms, landsOf, openWars, remember, scoreBetween, sign, treatyBetween } from "@/core/realm";
import { wealthy, world } from "@/core/realm/fixtures";
import type { Affair, Campaign, Character, RealmUnion, ThroneOpening } from "@/core/types";
import {
  AFFAIR_AGE, COURT_SIZE, LEGITIMISE_COST, TERM_IDS, TITLES, acceptanceFactors, activeUnions, adoptTradition, advanceUnions, affairOf, answerParentage, areSoundTerms, backingOf, birthFactors, birthShare, claimsOf, companionsFor, compatibilityOf,
  confederationNeeds, courtInSecret, endAffair, exposeAffair, exposeChild, foundConfederation, grantHolding, grantTitle, grantableLands, hiddenParentage, holderOf, holderOfTitle, integrationNeeds, isVowKept, judgeClaim, legitimise, lifeOf,
  INTEGRATION_WEEKS, dissolveUnion, measuresOf, pressClaim, prospectOf, pursueGoals, registryFor, revokeHolding, setWill, startIntegration, supportBranch, takeMeasure, termsFor, weighVows, whisper, willOf, withLineage,
} from ".";

const save = gunzipSync(readFileSync(new URL("../campaign/saves/v13-expansionist.json.gz", import.meta.url))).toString("utf8");
/** Une vraie partie de sept ans, ouverte par la version d'aujourd'hui. */
const old = wealthy(decodeCampaign(save, world).campaign);
const week = weekOf(old.day);
const ruler = rulerOf(old.dynasty);
const again = (campaign: Campaign) => decodeCampaign(encodeCampaign(campaign), world).campaign;
const must = <T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result as Extract<T, { ok: true }>;
};
const change = (campaign: Campaign, id: string, patch: Partial<Character>): Campaign => ({ ...campaign, dynasty: { ...campaign.dynasty, characters: { ...campaign.dynasty.characters, [id]: { ...campaign.dynasty.characters[id]!, ...patch } } } });

describe("les vies", () => {
  it("chaque adulte de la maison a un nom de famille, une réputation et un but", () => {
    const next = pursueGoals(old, week);
    for (const person of everyone(next.dynasty).filter((one) => one.royal && isAlive(one) && isAdult(one, week) && one.id !== ruler.id)) {
      const life = lifeOf(next, person);
      expect(life.family.length).toBeGreaterThan(0);
      expect(life.goal, person.name).not.toBeNull();
      expect(life.standing).toBeGreaterThanOrEqual(0);
      expect(life.standing).toBeLessThanOrEqual(100);
    }
  });

  it("une vie commencée dans l'enfance reçoit son but à l'âge adulte", () => {
    const one = everyone(old.dynasty).find((person) => person.royal && isAlive(person) && isAdult(person, week) && person.id !== ruler.id)!;
    const blank = change(old, one.id, { life: { ...lifeOf(old, one), goal: null } });
    const next = pursueGoals(blank, week);
    expect(lifeOf(next, next.dynasty.characters[one.id]!).goal).not.toBeNull();
  });

  it("un titre n'a qu'un porteur, coûte son prix et se lit partout", () => {
    const [first, second] = everyone(old.dynasty).filter((one) => one.royal && isAlive(one) && isAdult(one, week) && one.id !== ruler.id);
    const given = must(grantTitle(old, first!.id, "voiceAbroad")).campaign;
    expect(given.stocks.influence).toBe(old.stocks.influence - TITLES.voiceAbroad.cost.influence!);
    expect(holderOfTitle(given, "voiceAbroad")?.id).toBe(first!.id);
    expect(grantTitle(given, first!.id, "voiceAbroad").ok).toBe(false);
    if (second) expect(holderOfTitle(must(grantTitle(given, second.id, "voiceAbroad")).campaign, "voiceAbroad")?.id).toBe(second.id);
    expect(grantTitle(old, ruler.id, "voiceAbroad").ok).toBe(false);
  });

  it("soutenir une branche pèse sur les cinq faces de son droit", () => {
    const heir = successionOrder(old.dynasty)[0]!;
    const before = measuresOf(old, heir);
    for (const value of Object.values(before)) { expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThanOrEqual(100); }
    const next = must(supportBranch(old, heir.id)).campaign;
    expect(measuresOf(next, next.dynasty.characters[heir.id]!).prestige).toBeGreaterThanOrEqual(before.prestige);
    expect(supportBranch(next, heir.id).ok).toBe(false);
  });
});

describe("la couronne qui passe", () => {
  it("un héritier soutenu et aimé commence mieux qu'un héritier rejeté, sans que la loi change", () => {
    const [heir] = successionOrder(old.dynasty);
    // Un trône disputé : la légitimité du premier jour n'est pas déjà au plafond.
    const option = { path: "contest" as const, characterId: heir!.id, regentId: null };
    const judged = (standing: number, renown: number) => change(old, heir!.id, { life: { ...lifeOf(old, heir!), standing, renown } });
    const [loved, hated] = [judged(95, 60), judged(5, 0)];
    expect(backingOf(loved, heir!.id)).toBeGreaterThan(backingOf(hated, heir!.id));
    expect(openingLegitimacy(loved, option, week)).toBeGreaterThan(openingLegitimacy(hated, option, week));
    expect(measuresOf(loved, loved.dynasty.characters[heir!.id]!).right).toBe(measuresOf(hated, hated.dynasty.characters[heir!.id]!).right);
    for (const one of [loved, hated]) expect(Math.abs(backingOf(one, heir!.id))).toBeLessThanOrEqual(8);
  });
});

describe("le foyer", () => {
  it("les mesures changent les chances sans jamais promettre un enfant", () => {
    const base = birthShare(old, ruler);
    const next = must(adoptTradition(must(takeMeasure(old, "residence")).campaign, "openHearth")).campaign;
    expect(birthShare(next, ruler)).toBeGreaterThanOrEqual(base);
    expect(birthShare(next, ruler)).toBeLessThanOrEqual(2.2);
    expect(birthFactors(next, ruler).length).toBeGreaterThan(0);
    expect(takeMeasure(next, "residence").ok).toBe(false);
  });

  it("la volonté du trône pour un mariage se garde et se relit", () => {
    const one = successionOrder(old.dynasty)[0]!;
    const next = setWill(old, one.id, "free");
    expect(willOf(next, one.id)).toBe("free");
    expect(willOf(again(next), one.id)).toBe("free");
    expect(willOf(setWill(next, one.id, "court"), one.id)).toBe("court");
  });
});

describe("les secrets", () => {
  // Une souveraine de trente ans et un homme de la cour du même âge : tout le reste vient de la partie.
  const stage = (() => {
    const mate = everyone(old.dynasty).find((one) => !one.royal && isAlive(one) && isAdult(one, week) && !one.parents.some((id) => ruler.parents.includes(id)))!;
    return { mate, campaign: change(change(old, ruler.id, { birthWeek: week - 30 * 9, gender: "female" }), mate.id, { birthWeek: week - 31 * 9, gender: "male" }) };
  })();
  const affair: Affair = { id: "affair-90", a: ruler.id, b: stage.mate.id, since: week, ended: null, rumour: 4, known: null };
  const begun = withLineage(stage.campaign, { nextId: 91, affairs: [affair] });
  /** Laisse passer les saisons jusqu'à ce qu'un enfant naisse. */
  const born = (() => {
    let next: Campaign = begun;
    for (let turn = week + 9; turn < week + 200 && next.lineage.hidden.length === 0; turn += 9) next = whisper(withLineage({ ...next, day: turn * 10 }, { affairs: next.lineage.affairs.map((one) => ({ ...one, rumour: 0 })) }), turn);
    return next;
  })();
  const child = born.dynasty.characters[born.lineage.hidden[0]!.childId]!;

  it("ne concernent que des adultes de vingt ans et plus, jamais des proches parents", () => {
    for (const person of everyone(old.dynasty)) {
      const age = ageAt(person, week);
      const others = companionsFor(old, person.id);
      if (age < AFFAIR_AGE) expect(others).toEqual([]);
      for (const other of others) { expect(ageAt(other, week)).toBeGreaterThanOrEqual(AFFAIR_AGE); expect(other.id).not.toBe(person.spouse); expect(other.royal).toBe(false); }
    }
    const youth = everyone(old.dynasty).find((one) => isAlive(one) && ageAt(one, week) < AFFAIR_AGE)!;
    expect(courtInSecret(old, youth.id, ruler.id).ok).toBe(false);
  });

  it("commencent par un accord, finissent par un choix et se paient", () => {
    const [other] = companionsFor(stage.campaign, ruler.id);
    const result = must(courtInSecret(stage.campaign, ruler.id, other!.id));
    expect(result.campaign.stocks.influence).toBeLessThan(stage.campaign.stocks.influence);
    expect(affairOf(result.campaign, ruler.id) !== null).toBe(result.accepted);
    expect(affairOf(endAffair(begun, affair.id), ruler.id)).toBeNull();
  });

  it("un enfant peut naître ; le monde ignore d'abord son autre parent", () => {
    const entry = hiddenParentage(born, child.id)!;
    expect(entry).toMatchObject({ parentId: ruler.id, otherId: stage.mate.id, known: null });
    expect(child.parents).not.toContain(stage.mate.id);
    expect(again(born).lineage.hidden).toEqual(born.lineage.hidden);
  });

  it("la découverte abîme la réputation, plus qu'un aveu, et une seule fois", () => {
    const now = weekOf(born.day);
    const standing = (campaign: Campaign) => lifeOf(campaign, campaign.dynasty.characters[ruler.id]!).standing;
    const found = exposeChild(born, child.id, now);
    const told = exposeChild(born, child.id, now, true);
    expect(standing(found)).toBeLessThan(standing(told));
    expect(standing(told)).toBeLessThan(standing(born));
    expect(exposeChild(found, child.id, now)).toBe(found);
    expect(found.families.matters.some(({ kind, cast }) => kind === "secretChild" && cast.child === child.id)).toBe(true);
    expect(lifeOf(found, found.dynasty.characters[child.id]!).birth).toBe("natural");
    const affairOnly = exposeAffair(begun, affair.id, week);
    expect(standing(affairOnly)).toBeLessThan(standing(begun));
    // La même nouvelle n'est écrite qu'une fois.
    expect(exposeAffair(affairOnly, affair.id, week)).toBe(affairOnly);
  });

  it("un enfant naturel n'hérite pas, sauf si le trône paie pour le légitimer", () => {
    const found = wealthy(exposeChild(born, child.id, weekOf(born.day)));
    const inLine = (campaign: Campaign) => successionOrder(campaign.dynasty).some(({ id }) => id === child.id);
    expect(inLine(found)).toBe(false);
    expect(inLine(answerParentage(found, child.id, "acknowledged"))).toBe(false);
    expect(legitimise({ ...found, stocks: { ...found.stocks, influence: 0 } }, child.id).ok).toBe(false);
    const { campaign } = must(legitimise(found, child.id));
    expect(inLine(campaign)).toBe(true);
    expect(campaign.stocks.influence).toBe(found.stocks.influence - LEGITIMISE_COST.influence!);
    expect(campaign.families.matters.some(({ cast }) => cast.child === child.id)).toBe(false);
    expect(childrenOf(campaign.dynasty, stage.mate.id).map(({ id }) => id)).toContain(child.id);
  });
});

describe("le registre et les négociations", () => {
  const single = everyone(old.dynasty).find((one) => one.royal && isAlive(one) && matchesFor(old, one.id).length > 0) ?? null;
  const free = single ? old : change(old, ruler.id, { spouse: null, birthWeek: week - 30 * 9 });
  const person = free.dynasty.characters[single?.id ?? ruler.id]!;
  const entries = registryFor(free, person.id);

  it("ne montre que de vraies personnes, avec des avantages et des ennuis", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const { partner, kingdomId, compatibility, value, prestige, rank, age } of entries) {
      const isReal = kingdomId ? [...free.lineage.courts[kingdomId]!.royals, ...free.lineage.courts[kingdomId]!.nobles].some(({ id }) => id === partner.id) : free.dynasty.characters[partner.id] !== undefined;
      expect(isReal).toBe(true);
      expect(age).toBeGreaterThanOrEqual(16);
      for (const share of [compatibility, value, prestige]) { expect(share).toBeGreaterThanOrEqual(0); expect(share).toBeLessThanOrEqual(100); }
      expect(rank).toBeGreaterThanOrEqual(1);
      expect(rank).toBeLessThanOrEqual(5);
    }
    expect(compatibilityOf(free, person, entries[0]!.partner)).toBe(entries[0]!.compatibility);
  });

  it("les familles royales étrangères restent petites", () => {
    for (const { id } of foreignKingdoms(old.realm)) expect(old.lineage.courts[id]!.royals.length).toBeLessThanOrEqual(COURT_SIZE + 3);
  });

  it("refuse les contrats qui se contredisent ou qui ne vont pas à cette famille", () => {
    expect(areSoundTerms(["renounceClaims", "childrenRights"], true)).toBe(false);
    expect(areSoundTerms(["landGrant"], true)).toBe(false);
    expect(areSoundTerms(["courtPost", "privileges", "support", "pension"], false)).toBe(false);
    expect(new Set([...termsFor(true), ...termsFor(false)])).toEqual(new Set(TERM_IDS));
  });

  it("une promesse aide à convaincre, puis se tient ou se paie", () => {
    const entry = entries.find(({ houseId }) => houseId !== null);
    if (!entry) return;
    expect(matchScore(free, person, entry, "fair", ["courtPost"])).toBeGreaterThan(matchScore(free, person, entry, "fair"));
    expect(matchFactors(free, person, entry, "fair", ["courtPost"]).some(({ id }) => id === "terms")).toBe(true);
    const sent = must(proposeMarriage(free, person.id, entry.partner.id, "fair", ["courtPost"])).campaign;
    expect(sent.families.proposals.at(-1)).toMatchObject({ personId: person.id, terms: ["courtPost"] });
    expect(proposeMarriage(sent, person.id, entry.partner.id, "fair").ok).toBe(false);
    const married = wed(free, { personId: person.id, partner: entry.partner, houseId: entry.houseId, kingdomId: null, terms: ["courtPost"] });
    const vow = married.lineage.vows.at(-1)!;
    const stance = (campaign: Campaign) => campaign.families.houses[vow.houseId!]!.stance;
    if (isVowKept(married, vow)) return;
    const late = weighVows(married, vow.until);
    expect(late.lineage.vows).not.toContain(vow);
    expect(stance(late)).toBeLessThan(stance(married));
  });
});

describe("les couronnes étrangères", () => {
  const kingdom = foreignKingdoms(old.realm).find(({ id, ruler: king }) => king && old.lineage.courts[id])!;
  const partner = [...old.lineage.courts[kingdom.id]!.royals].toSorted((a, b) => a.birthWeek - b.birthWeek)[0]!;
  const alone = change(old, ruler.id, { spouse: null });
  const lands = (campaign: Campaign) => landsOf(campaign.realm, campaign.realm.playerId).length;
  const married = wed(alone, { personId: ruler.id, partner, houseId: null, kingdomId: kingdom.id, terms: [] });
  const claimant = married.lineage.marriages.at(-1)!.partnerId;
  const opening: ThroneOpening = { id: "opening-90", kingdomId: kingdom.id, week, until: week + 12, reason: "noHeir", claimants: [claimant], rivalId: null };
  const open = withLineage(married, { nextId: 95, openings: [opening] });

  it("un mariage donne un droit, jamais une terre ni une union", () => {
    expect(lands(married)).toBe(lands(alone));
    expect(activeUnions(married)).toEqual([]);
    expect(claimsOf(married).some(({ person, claim }) => person.id === claimant && claim.kingdomId === kingdom.id)).toBe(true);
    // La personne quitte sa cour : elle n'existe pas deux fois.
    expect(married.lineage.courts[kingdom.id]!.royals.some(({ id }) => id === partner.id)).toBe(false);
    expect(married.lineage.marriages.at(-1)).toMatchObject({ kingdomId: kingdom.id, isRoyal: true });
  });

  it("un droit ne se plaide que devant un trône ouvert, par qui le porte", () => {
    expect(pressClaim(married, "opening-90", claimant).ok).toBe(false);
    expect(pressClaim(open, "opening-90", ruler.id).ok).toBe(false);
    const { score, factors } = judgeClaim(open, opening, claimant);
    expect(factors.reduce((sum, { points }) => sum + points, 0)).toBe(score);
    const { campaign, outcome } = must(pressClaim(open, "opening-90", claimant));
    expect(campaign.lineage.openings).toEqual([]);
    if (outcome === "crowned" || outcome === "contested") expect(activeUnions(campaign)[0]).toMatchObject({ kind: "kinThrone", holderId: claimant });
    else expect(activeUnions(campaign)).toEqual([]);
    expect(prospectOf(80)).toBe("welcomed");
    expect(prospectOf(0)).toBe("rejected");
    expect(lands(campaign)).toBe(lands(open));
    expect(again(campaign).lineage).toEqual(campaign.lineage);
  });

  it("une confédération ou une intégration demande bien plus qu'un mariage", () => {
    expect(confederationNeeds(married, kingdom.id).some(({ isMet }) => !isMet)).toBe(true);
    expect(foundConfederation(married, kingdom.id).ok).toBe(false);
    const union: RealmUnion = { id: "union-90", kingdomId: kingdom.id, kind: "personal", since: week, holderId: ruler.id, acceptance: 50, integration: null, tended: null, ended: null };
    const bound = withLineage(married, { nextId: 95, unions: [union] });
    expect(integrationNeeds(bound, union).some(({ isMet }) => !isMet)).toBe(true);
    expect(startIntegration(bound, union.id).ok).toBe(false);
    expect(acceptanceFactors(bound, union).length).toBeGreaterThan(0);
  });

  /* Les conditions rares, réunies à la main : un âge avancé, la paix, une vraie amitié et un trône respecté. */
  const { playerId } = old.realm;
  const ripe = ((): Campaign => {
    let next: Campaign = { ...married, ages: { ...married.ages, log: AGE_IDS.map((id) => ({ ...married.ages.log[0]!, id })) } };
    for (const cause of ["aid", "gift", "wedding"] as const) next = { ...next, realm: remember(next.realm, playerId, kingdom.id, cause, 60) };
    next = sign(next, "alliance", [playerId, kingdom.id]);
    const { dynasty } = next;
    return { ...next, realm: { ...next.realm, wars: [] }, dynasty: { ...dynasty, reigns: dynasty.reigns.map((reign, index) => (index === dynasty.reigns.length - 1 ? { ...reign, legitimacy: 90 } : reign)) } };
  })();
  const unionOf = (campaign: Campaign) => activeUnions(campaign)[0]!;
  const crowned = (acceptance: number): Campaign => withLineage(ripe, { nextId: 95, unions: [{ id: "union-90", kingdomId: kingdom.id, kind: "personal", since: week - 60, holderId: ruler.id, acceptance, integration: null, tended: null, ended: null }] });

  it("un souverain qui porte le droit réunit deux couronnes, et les pays restent deux", () => {
    const blooded = change(ripe, ruler.id, { life: { ...lifeOf(ripe, ruler), blood: { kingdomId: kingdom.id, degree: 1, renounced: false } } });
    const throne: ThroneOpening = { ...opening, claimants: [ruler.id] };
    const { campaign, outcome } = must(pressClaim(withLineage(blooded, { nextId: 95, openings: [throne] }), throne.id, ruler.id));
    expect(outcome).toBe("crowned");
    expect(unionOf(campaign)).toMatchObject({ kind: "personal", holderId: ruler.id });
    expect(lands(campaign)).toBe(lands(blooded));
    expect(landsOf(campaign.realm, kingdom.id).length).toBeGreaterThan(0);
    // Le successeur garde la seconde couronne s'il est l'enfant du souverain ; un autre la perd.
    const stranger = everyone(campaign.dynasty).find((person) => isAlive(person) && person.id !== ruler.id && !person.parents.includes(ruler.id) && !lifeOf(campaign, person).blood)!;
    const passed: Campaign = { ...campaign, dynasty: { ...campaign.dynasty, reigns: [...campaign.dynasty.reigns.slice(0, -1), { ...campaign.dynasty.reigns.at(-1)!, rulerId: stranger.id }] } };
    expect(rulerOf(passed.dynasty).id).toBe(stranger.id);
    expect(activeUnions(advanceUnions(passed, week + 1))).toEqual([]);
  });

  it("une confédération se fonde quand tout est réuni, garde deux pays et tombe avec l'alliance", () => {
    expect(confederationNeeds(ripe, kingdom.id).filter(({ isMet }) => !isMet)).toEqual([]);
    const founded = must(foundConfederation(ripe, kingdom.id)).campaign;
    expect(unionOf(founded).kind).toBe("confederation");
    expect(lands(founded)).toBe(lands(ripe));
    expect(treatyBetween(founded.realm, playerId, kingdom.id, "alliance")).toBeTruthy();
    expect(foundConfederation(founded, kingdom.id).ok).toBe(false);
    expect(again(founded).lineage).toEqual(founded.lineage);
    const broken: Campaign = { ...founded, realm: { ...founded.realm, treaties: founded.realm.treaties.filter(({ kind }) => kind !== "alliance") } };
    expect(activeUnions(advanceUnions(broken, week + 1))).toEqual([]);
    const left = dissolveUnion(founded, unionOf(founded).id);
    expect(activeUnions(left)).toEqual([]);
    expect(lands(left)).toBe(lands(ripe));
  });

  it("une intégration va à son terme si l'autre pays l'accepte, et s'arrête sinon", () => {
    const ready = crowned(90);
    expect(openWars(ready.realm, playerId)).toEqual([]);
    expect(scoreBetween(ready, playerId, kingdom.id)).toBeGreaterThanOrEqual(50);
    expect(integrationNeeds(ready, unionOf(ready)).filter(({ isMet }) => !isMet)).toEqual([]);
    const begun = must(startIntegration(ready, "union-90")).campaign;
    expect(lands(begun)).toBe(lands(ready));
    expect(activeUnions(advanceUnions(begun, week + INTEGRATION_WEEKS - 1))).toHaveLength(1);
    const theirs = landsOf(begun.realm, kingdom.id).length;
    const joined = advanceUnions(begun, week + INTEGRATION_WEEKS);
    expect(lands(joined)).toBe(lands(begun) + theirs);
    expect(joined.lineage.unions.find(({ id }) => id === "union-90")!.ended).toMatchObject({ how: "integrated" });
    const season = Math.ceil((week + 1) / 9) * 9;
    const doubted = withLineage(begun, { unions: begun.lineage.unions.map((union) => ({ ...union, acceptance: 30 })) });
    expect(unionOf(advanceUnions(doubted, season)).integration).toBeNull();
  });

  it("une union rejetée finit en révolte, sans prendre de terre", () => {
    const hated = remember(remember(crowned(1).realm, playerId, kingdom.id, "expansion", -90), playerId, kingdom.id, "aid", -90);
    const over = advanceUnions({ ...crowned(1), realm: hated }, Math.ceil((week + 1) / 9) * 9);
    expect(over.lineage.unions.find(({ id }) => id === "union-90")!.ended).toMatchObject({ how: "rebellion" });
    expect(lands(over)).toBe(lands(ripe));
  });
});

describe("les terres des maisons", () => {
  it("se confient, se voient et se reprennent", () => {
    const house = greatHouses(old.families).find(({ id }) => grantableLands(old, id).length > 0);
    if (!house) return;
    const [land] = grantableLands(old, house.id);
    const given = must(grantHolding(old, house.id, land!.id)).campaign;
    expect(holderOf(given, land!.id)?.id).toBe(house.id);
    expect(grantHolding(given, house.id, land!.id).ok).toBe(false);
    const back = revokeHolding(given, house.id, land!.id);
    expect(holderOf(back, land!.id)).toBeNull();
    expect(back.families.houses[house.id]!.stance).toBeLessThan(given.families.houses[house.id]!.stance);
  });
});

describe("la suite des saisons", () => {
  it("garde un monde petit, sans personne en double, et se sauvegarde entière", () => {
    let next = old;
    for (let turn = 0; turn < 45; turn++) next = advanceWeek(next).campaign;
    const abroad = Object.values(next.lineage.courts).flatMap(({ royals, nobles }) => [...royals, ...nobles]);
    expect(new Set(abroad.map(({ id }) => id)).size).toBe(abroad.length);
    for (const { id } of abroad) expect(next.dynasty.characters[id], id).toBeUndefined();
    expect(Object.keys(next.dynasty.characters).length).toBeLessThan(400);
    expect(again(next)).toEqual(next);
  });
});
