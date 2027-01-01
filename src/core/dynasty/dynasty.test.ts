import { describe, expect, it } from "vitest";
import { weekOf } from "@/core/calendar";
import { advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { STRATEGIES, holdCourt, ignoring, playWeek } from "@/core/campaign/bots";
import { orderConstruction, priceOfLevel } from "@/core/capital";
import { planWeek } from "@/core/economy";
import type { AttributeId, Campaign, Character, Dynasty, Reign, Stocks } from "@/core/types";
import { generateWorld } from "@/core/world";
import {
  ABILITIES, ADULT_AGE, ATTRIBUTES, COURT_ROLES, DECISIONS, DECISION_GAP, DYNASTY_OBJECTIVES, FAVOUR_COST, MAX_ABILITIES, MAX_LEVEL, SALARY, TRAITS,
  WEEKS_PER_LIFE_YEAR, abdicate, activeDynastyObjectives, addCharacters, ageAt, answerDecision, appoint, areOpposed, canInherit, characterOf, checkChoice,
  checkDesignation, checkImprovement, childrenOf, claimDynastyObjectives, courtiersOf, createBriefing, createChild, decisionRule, declineSuitors, designateHeir,
  directLine, dismiss, drawDecision, dynastyRandom, editCharacter, editReign, epithetOf, everyone, familyTree, gainExperience, grantFavour, heirOf,
  improveRuler, inviteSuitors, isAlive, isRelative, isSoundDynasty, kinshipOf, layoutTree, legitimacyTarget, listMatters, loyaltyOf, marry, openDecision,
  openSuccession, opinionFactors, regnalNumber, reignOf, relationshipFor, resolveSuccession, roleOf, rulerBonus, rulerOf, seesFurther, setStudy,
  successionOrder, traitDefinition, withDynasty,
} from ".";

const SEEDS = ["KARU", "ALPHA", "Z", "D4"];
const worlds = new Map(SEEDS.map((seed) => [seed, generateWorld(seed)]));
const world = worlds.get("KARU")!;
const fresh = startCampaign(world);
const RICH: Stocks = { gold: 1e5, food: 1e5, water: 1e5, stone: 1e5, influence: 1e5, crystals: 1e5 };
const rich: Campaign = { ...fresh, stocks: RICH };

const accept = (result: { ok: true; campaign: Campaign } | { ok: false }): Campaign => {
  if (!result.ok) throw new Error(`Refusé : ${JSON.stringify(result)}`);
  return result.campaign;
};
const wait = (start: Campaign, weeks: number) => {
  let campaign = start;
  for (let week = 0; week < weeks; week++) campaign = advanceWeek(ignoring(campaign)).campaign;
  return campaign;
};
const at = (campaign: Campaign, week: number): Campaign => ({ ...campaign, day: week * 10 });
const change = (campaign: Campaign, edit: (dynasty: Dynasty) => Dynasty) => withDynasty(campaign, edit(campaign.dynasty));
/** Ajoute un enfant du souverain, de l'âge voulu. */
function withChild(campaign: Campaign, age: number, patch: Partial<Character> = {}): [Campaign, string] {
  const { dynasty } = campaign;
  const week = weekOf(campaign.day);
  const [born, counted] = createChild(dynasty, dynastyRandom("test", `${dynasty.nextId}`), week, rulerOf(dynasty), rulerOf(dynasty));
  const child = { ...born, birthWeek: week - age * WEEKS_PER_LIFE_YEAR, parents: [rulerOf(dynasty).id], ...patch };
  return [withDynasty(campaign, addCharacters(counted, child)), child.id];
}
const withoutKin = (campaign: Campaign) =>
  change(campaign, (dynasty) => everyone(dynasty).filter((person) => person.royal && person.id !== "founder").reduce((next, { id }) => editCharacter(next, id, { deathWeek: 0, health: 0 }), dynasty));
const dying = (campaign: Campaign, cause: "death" | "abdication" = "death") =>
  change(campaign, (dynasty) => openSuccession(editCharacter(dynasty, rulerOf(dynasty).id, cause === "death" ? { deathWeek: weekOf(campaign.day), health: 0 } : {}), cause, campaign.worldSeed, weekOf(campaign.day)));

/* Longues parties, jouées une fois et relues par plusieurs tests. */
const sagas = SEEDS.map((seed, index) => {
  let campaign = startCampaign(worlds.get(seed)!);
  let blocked = 0;
  for (let week = 0; week < 700; week++) {
    const { campaign: next, reports } = playWeek(campaign, STRATEGIES[index]!, "home");
    if (reports.length === 0) blocked++;
    campaign = next;
  }
  return { seed, campaign, blocked };
});

describe("personnages", () => {
  it("la fondatrice a un nom, un âge, un caractère et une histoire", () => {
    const ruler = rulerOf(fresh.dynasty);
    expect(ruler).toMatchObject({ name: "Kherune", origin: "wellSurveyor", royal: true });
    expect(ageAt(ruler, 0)).toBe(34);
    expect(ruler.traits).toHaveLength(3);
    expect(reignOf(fresh.dynasty)).toMatchObject({ startWeek: 0, legitimacy: 58, level: 1, points: 1 });
  });

  it("chaque attribut agit sur le royaume ou sur les décisions", () => {
    const withAttribute = (id: AttributeId, value: number) => change(fresh, (dynasty) => editCharacter(dynasty, "founder", { attributes: { ...rulerOf(dynasty).attributes, [id]: value } }));
    const [low, high] = [2, 9].map((value) => (id: AttributeId) => rulerBonus(withAttribute(id, value).dynasty)) as [(id: AttributeId) => ReturnType<typeof rulerBonus>, (id: AttributeId) => ReturnType<typeof rulerBonus>];
    expect(high("administration").revenue).toBeGreaterThan(low("administration").revenue);
    expect(high("administration").upkeep).toBeLessThan(low("administration").upkeep);
    expect(high("diplomacy").influence).toBeGreaterThan(low("diplomacy").influence);
    expect(high("scholarship").craft).toBeGreaterThan(low("scholarship").craft);
    expect(high("charisma").satisfaction).toBeGreaterThan(low("charisma").satisfaction);
    expect(DECISIONS.some(({ choices }) => choices.some(({ gamble }) => gamble?.attribute === "military"))).toBe(true);
    // Et l'effet arrive jusqu'aux comptes.
    expect(planWeek(withAttribute("administration", 9)).flows.gold.net).toBeGreaterThan(planWeek(withAttribute("administration", 2)).flows.gold.net);
  });

  it("chaque trait compte quelque part, et a un revers", () => {
    expect(TRAITS).toHaveLength(26);
    for (const { id } of TRAITS) {
      const touches = DECISIONS.flatMap(({ choices }) => choices).filter(({ suits = [], offends = [] }) => suits.includes(id) || offends.includes(id));
      expect(touches.length, id).toBeGreaterThan(2);
    }
  });

  it("personne ne porte deux traits opposés", () => {
    for (const { campaign } of sagas) {
      for (const { traits } of everyone(campaign.dynasty)) {
        expect(new Set(traits).size).toBe(traits.length);
        for (const a of traits) for (const b of traits) if (a !== b) expect(areOpposed(a, b), `${a}/${b}`).toBe(false);
      }
    }
  });

  it("garde des attributs entre 1 et 10 et une santé entre 0 et 100", () => {
    for (const { campaign } of sagas) {
      for (const { attributes, health, opinion } of everyone(campaign.dynasty)) {
        for (const id of ATTRIBUTES) {
          expect(attributes[id]).toBeGreaterThanOrEqual(1);
          expect(attributes[id]).toBeLessThanOrEqual(10);
          expect(Number.isInteger(attributes[id])).toBe(true);
        }
        expect(health).toBeGreaterThanOrEqual(0);
        expect(health).toBeLessThanOrEqual(100);
        expect(Math.abs(opinion)).toBeLessThanOrEqual(100);
      }
    }
  });

  it("vieillit d'un an par saison", () => {
    const ruler = rulerOf(fresh.dynasty);
    expect(ageAt(rulerOf(wait(fresh, 45).dynasty), 45)).toBe(ageAt(ruler, 0) + 5);
  });

  it("ne meurt jamais sans prévenir", () => {
    for (const { campaign } of sagas) {
      const { reigns, chronicle } = campaign.dynasty;
      for (const { rulerId, end, endWeek } of reigns.filter((reign) => reign.end === "death")) {
        const warnings = chronicle.filter(({ kind, who, week }) => kind === "ailing" && who.includes(rulerId) && week < endWeek!);
        expect(warnings.length, `${rulerId} ${end}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("progression", () => {
  it("donne un progrès par niveau, puis s'arrête au sommet", () => {
    const grown = gainExperience(fresh.dynasty, 100_000, 3);
    expect(reignOf(grown)).toMatchObject({ level: MAX_LEVEL, points: MAX_LEVEL, experience: 0 });
  });

  it("un progrès ne s'attribue qu'une fois", () => {
    const once = improveRuler(fresh, { kind: "attribute", id: "charisma" });
    expect(rulerOf(once.dynasty).attributes.charisma).toBe(6);
    expect(improveRuler(once, { kind: "attribute", id: "charisma" })).toBe(once);
  });

  it("limite les talents, qui demandent un attribut", () => {
    let campaign = change(fresh, (dynasty) => editReign(editCharacter(dynasty, "founder", { attributes: { administration: 9, diplomacy: 9, military: 9, scholarship: 9, charisma: 9 } }), { points: 20 }));
    for (const { id } of ABILITIES) campaign = improveRuler(campaign, { kind: "ability", id });
    expect(reignOf(campaign.dynasty).abilities).toHaveLength(MAX_ABILITIES);
    const weak = editCharacter(fresh.dynasty, "founder", { attributes: { administration: 1, diplomacy: 1, military: 1, scholarship: 1, charisma: 1 } });
    for (const { id } of ABILITIES) expect(checkImprovement(weak, { kind: "ability", id })).toBe("attribute");
  });

  it("aide l'économie sans la remplacer, même au plus haut", () => {
    const best = change(fresh, (dynasty) => editReign(editCharacter(dynasty, "founder", { attributes: { administration: 10, diplomacy: 10, military: 10, scholarship: 10, charisma: 10 } }), { abilities: ["masterAdministrator", "keeperOfTheTreasury", "patronOfAgriculture"] }));
    const [normal, great] = [planWeek(fresh).flows.gold.income, planWeek(best).flows.gold.income];
    expect(great).toBeGreaterThan(normal);
    expect(great).toBeLessThan(normal * 1.3);
  });
});

describe("famille", () => {
  const courted = accept(inviteSuitors(rich));

  it("propose quelques prétendants, sans obligation", () => {
    expect(courted.dynasty.suitors).toHaveLength(3);
    expect(declineSuitors(courted).dynasty.suitors).toEqual([]);
    expect(inviteSuitors(courted).ok).toBe(false);
  });

  it("marie deux personnes dans les deux sens, une seule fois", () => {
    const [suitor, other] = courted.dynasty.suitors as [string, string];
    const married = marry(courted, suitor);
    expect(rulerOf(married.dynasty).spouse).toBe(suitor);
    expect(characterOf(married.dynasty, suitor).spouse).toBe("founder");
    expect(marry(married, other)).toBe(married);
    expect(inviteSuitors(married).ok).toBe(false);
  });

  it("donne des enfants qui héritent de leurs parents", () => {
    for (const { campaign } of sagas) {
      const { dynasty } = campaign;
      const children = everyone(dynasty).filter(({ parents, adopted, royal }) => royal && parents.length === 2 && !adopted);
      expect(children.length).toBeGreaterThan(3);
      for (const child of children) {
        const parents = child.parents.map((id) => characterOf(dynasty, id));
        expect(new Set(parents.map(({ gender }) => gender)).size).toBe(2);
        for (const parent of parents) expect(ageAt(parent, child.birthWeek)).toBeGreaterThanOrEqual(ADULT_AGE);
        expect(parents.some(({ royal }) => royal)).toBe(true);
      }
    }
  });

  it("fait grandir un enfant et révèle ses traits jusqu'à l'âge adulte", () => {
    const [start, id] = withChild(rich, 3);
    const grown = wait(start, 14 * WEEKS_PER_LIFE_YEAR);
    const [child, adult] = [characterOf(start.dynasty, id), characterOf(grown.dynasty, id)];
    expect(child.traits).toEqual([]);
    expect(adult.traits.length).toBeGreaterThanOrEqual(2);
    for (const attribute of ATTRIBUTES) expect(adult.attributes[attribute]).toBeGreaterThanOrEqual(child.attributes[attribute]);
    expect(grown.dynasty.chronicle.some(({ kind, who }) => kind === "majority" && who.includes(id))).toBe(true);
  });

  it("l'étude choisie porte ses fruits", () => {
    const totals = [null, "scholarship"].map((study) =>
      Array.from({ length: 6 }, (_, index) => {
        const [start, id] = withChild(rich, 5, { id: `pupil-${index}` });
        return characterOf(wait(setStudy(start, id, study as AttributeId | null), 11 * WEEKS_PER_LIFE_YEAR).dynasty, id).attributes.scholarship;
      }).reduce((sum, value) => sum + value, 0));
    expect(totals[1]).toBeGreaterThan(totals[0]!);
  }, 60_000);

  it("ne marie jamais deux proches parents", () => {
    for (const { campaign } of sagas) {
      const { dynasty } = campaign;
      for (const person of everyone(dynasty)) {
        if (!person.spouse) continue;
        const partner = characterOf(dynasty, person.spouse);
        // Un veuf redevient libre ; le disparu garde la trace de son mariage.
        if (isAlive(person)) expect(partner.spouse).toBe(person.id);
        expect(partner.parents.some((id) => person.parents.includes(id))).toBe(false);
        expect(person.parents).not.toContain(partner.id);
      }
    }
  });

  it("ne fait référence qu'à des personnes connues, sans doublon", () => {
    for (const { campaign } of sagas) {
      expect(isSoundDynasty(campaign.dynasty)).toBe(true);
      const { court } = campaign.dynasty;
      const holders = COURT_ROLES.flatMap((role) => court[role] ?? []);
      expect(new Set(holders).size).toBe(holders.length);
      expect(holders).not.toContain(rulerOf(campaign.dynasty).id);
    }
  });

  it("dessine un arbre sans superposer personne", () => {
    for (const { campaign } of sagas) {
      for (const scope of ["near", "whole"] as const) {
        const { people, width } = layoutTree(familyTree(campaign.dynasty, scope));
        expect(people.some(({ person }) => person.id === rulerOf(campaign.dynasty).id)).toBe(true);
        expect(new Set(people.map(({ person }) => person.id)).size).toBe(people.length);
        for (const y of new Set(people.map((place) => place.y))) {
          const row = people.filter((place) => place.y === y).map(({ x }) => x).sort((a, b) => a - b);
          row.forEach((x, index) => index > 0 && expect(x - row[index - 1]!).toBeGreaterThanOrEqual(0.999));
          expect(row.at(-1)!).toBeLessThanOrEqual(width);
        }
      }
    }
  });
});

describe("succession", () => {
  const [one, elder] = withChild(at(rich, 200), 20);
  const [family, younger] = withChild(one, 17);

  it("suit l'aîné, puis ses enfants, puis le cadet, puis la famille", () => {
    expect(successionOrder(family.dynasty).slice(0, 2).map(({ id }) => id)).toEqual([elder, younger]);
    const [nephew, counted] = createChild(family.dynasty, dynastyRandom("t", "n"), 200, characterOf(family.dynasty, elder), characterOf(family.dynasty, elder));
    const extended = addCharacters(counted, { ...nephew, parents: [elder] });
    expect(successionOrder(extended).slice(0, 3).map(({ id }) => id)).toEqual([elder, nephew.id, younger]);
    expect(successionOrder(extended).length).toBeGreaterThan(3);
  });

  it("n'admet que les vivants de la maison qui n'ont pas régné", () => {
    const { dynasty } = family;
    expect(canInherit(dynasty, rulerOf(dynasty))).toBe(false);
    expect(canInherit(editCharacter(dynasty, elder, { deathWeek: 190 }), characterOf(editCharacter(dynasty, elder, { deathWeek: 190 }), elder))).toBe(false);
    for (const person of courtiersOf(dynasty)) expect(checkDesignation(dynasty, person.id, 200)).toBe("ineligible");
    expect(checkDesignation(withChild(family, 2)[0].dynasty, withChild(family, 2)[1], 200)).toBe("young");
  });

  it("la désignation change l'ordre et a un prix", () => {
    const named = designateHeir(family.dynasty, younger, 200);
    expect(heirOf(named)?.id).toBe(younger);
    expect(characterOf(named, elder).opinion).toBeLessThan(characterOf(family.dynasty, elder).opinion);
    expect(reignOf(named).legitimacy).toBeLessThan(reignOf(family.dynasty).legitimacy);
    expect(designateHeir(named, younger, 200)).toBe(named);
  });

  it("couronne l'héritier et garde le règne passé", () => {
    const ended = dying(family);
    expect(ended.dynasty.succession).toMatchObject({ crisis: false, options: [{ path: "heir", characterId: elder }] });
    expect(advanceWeek(ended).campaign).toBe(ended);
    const crowned = resolveSuccession(ended, elder);
    expect(rulerOf(crowned.dynasty).id).toBe(elder);
    expect(crowned.dynasty.reigns).toHaveLength(2);
    expect(crowned.dynasty.reigns[0]).toMatchObject({ rulerId: "founder", end: "death", endWeek: 200 });
    expect(crowned.dynasty.reigns[0]!.epithet).not.toBeNull();
    expect(crowned.stocks).toEqual(ended.stocks);
    expect(crowned.capital).toEqual(ended.capital);
    expect(resolveSuccession(crowned, elder)).toBe(crowned);
    expect(advanceWeek(crowned).reports).toHaveLength(1);
  });

  it("confie l'enfant héritier à un régent jusqu'à sa majorité", () => {
    const [start, child] = withChild(at(rich, 200), 8);
    const ended = dying(start);
    const option = ended.dynasty.succession!.options.find(({ path }) => path === "regency")!;
    expect(option.characterId).toBe(child);
    const crowned = resolveSuccession(ended, child);
    expect(crowned.dynasty.regentId).toBe(option.regentId);
    expect(wait(crowned, 9 * WEEKS_PER_LIFE_YEAR).dynasty.regentId).toBeNull();
  });

  it("trouve toujours une issue, même sans famille, sans jamais finir la partie", () => {
    const ended = dying(withoutKin(at(rich, 200)));
    const { crisis, options } = ended.dynasty.succession!;
    expect(crisis).toBe(true);
    expect(options.length).toBeGreaterThanOrEqual(2);
    for (const { characterId } of options) {
      const crowned = resolveSuccession(ended, characterId);
      expect(rulerOf(crowned.dynasty).id).toBe(characterId);
      expect(isSoundDynasty(crowned.dynasty)).toBe(true);
      expect(crowned.capital.buildings).toEqual(rich.capital.buildings);
      expect(advanceWeek(crowned).reports).toHaveLength(1);
    }
    // Même la cour vidée, il reste des prétendants.
    const alone = dying(change(withoutKin(at(rich, 200)), (dynasty) => ({ ...dynasty, court: { vizier: null, priest: null, treasurer: null, architect: null, commander: null, scholar: null } })));
    expect(alone.dynasty.succession!.options.length).toBeGreaterThanOrEqual(2);
  });

  it("permet d'abdiquer tard, pour un héritier adulte", () => {
    expect(abdicate(family)).not.toBe(family); // 56 ans et une fille de vingt ans
    expect(abdicate(fresh)).toBe(fresh);
    const left = resolveSuccession(abdicate(family), elder);
    expect(left.dynasty.reigns[0]!.end).toBe("abdication");
    expect(isAlive(characterOf(left.dynasty, "founder"))).toBe(true);
    expect(canInherit(left.dynasty, characterOf(left.dynasty, "founder"))).toBe(false);
  });
});

describe("cour", () => {
  const [candidate, second] = fresh.dynasty.candidates as [string, string];

  it("commence avec deux ministres et quelques candidats", () => {
    expect(courtiersOf(fresh.dynasty)).toHaveLength(2);
    expect(fresh.dynasty.candidates).toHaveLength(4);
  });

  it("nomme contre de l'influence, une personne par charge", () => {
    const seated = accept(appoint(fresh, "treasurer", candidate));
    expect(roleOf(seated.dynasty, candidate)).toBe("treasurer");
    expect(seated.stocks.influence).toBe(fresh.stocks.influence - 10);
    expect(appoint(seated, "treasurer", second).ok).toBe(false);
    expect(appoint(seated, "scholar", candidate).ok).toBe(false);
    expect(appoint({ ...fresh, stocks: { ...fresh.stocks, influence: 3 } }, "treasurer", candidate).ok).toBe(false);
  });

  it("change les comptes : un traitement contre un talent", () => {
    const seated = accept(appoint(fresh, "treasurer", candidate));
    const salaries = (campaign: Campaign) => planWeek(campaign).lines.find(({ source }) => source === "salaries")!.amount;
    expect(salaries(fresh)).toBe(-2 * SALARY);
    expect(salaries(seated)).toBe(-3 * SALARY);
    expect(planWeek(seated).lines.some(({ source, resource, amount }) => source === "court" && resource === "gold" && amount > 0)).toBe(true);
  });

  it("l'architecte fait baisser le prix affiché et payé", () => {
    const seated = accept(appoint(rich, "architect", candidate));
    const price = priceOfLevel(seated, "market", 1);
    expect(price.gold!).toBeLessThan(priceOfLevel(rich, "market", 1).gold!);
    const ordered = accept(orderConstruction(seated, seated.capital.provinceId, "market"));
    expect(seated.stocks.gold - ordered.stocks.gold).toBe(price.gold);
  });

  it("renvoyer libère la charge et laisse des traces", () => {
    const vizier = fresh.dynasty.court.vizier!;
    const sent = dismiss(fresh, "vizier");
    expect(sent.dynasty.court.vizier).toBeNull();
    expect(characterOf(sent.dynasty, vizier).opinion).toBeLessThan(characterOf(fresh.dynasty, vizier).opinion);
    expect(dismiss(sent, "vizier")).toBe(sent);
  });

  it("une marque d'estime rapproche, sans être sans fin", () => {
    let campaign = rich;
    const vizier = rich.dynasty.court.vizier!;
    const once = accept(grantFavour(campaign, vizier));
    expect(loyaltyOf(once.dynasty, characterOf(once.dynasty, vizier))).toBeGreaterThan(loyaltyOf(rich.dynasty, characterOf(rich.dynasty, vizier)));
    expect(once.stocks.gold).toBe(rich.stocks.gold - FAVOUR_COST.gold!);
    for (let index = 0; index < 40; index++) {
      const result = grantFavour(campaign, vizier);
      if (!result.ok) break;
      campaign = result.campaign;
    }
    expect(grantFavour(campaign, vizier)).toMatchObject({ ok: false, refusal: { reason: "devoted" } });
  });

  it("explique chaque relation par des causes", () => {
    const { dynasty } = fresh;
    for (const person of courtiersOf(dynasty)) expect(opinionFactors(dynasty, person).length).toBeGreaterThan(0);
    expect(relationshipFor(90)).toBe("loyal");
    expect(relationshipFor(0)).toBe("neutral");
    expect(relationshipFor(-95)).toBe("hostile");
  });
});

describe("décisions", () => {
  const everyDecision = () =>
    DECISIONS.map(({ id }) => {
      // Une cour complète, un conjoint, deux enfants adultes et un petit : tous les rôles existent.
      const [a] = withChild(at(rich, 200), 20);
      const [b] = withChild(a, 18);
      const [c] = withChild(b, 8);
      let campaign = marry(accept(inviteSuitors(c)), accept(inviteSuitors(c)).dynasty.suitors[0]!);
      for (const role of ["treasurer", "architect", "scholar", "commander"] as const) campaign = accept(appoint(campaign, role, campaign.dynasty.candidates[0]!));
      const { dynasty } = campaign;
      const people = everyone(dynasty).filter((person) => person.id !== "founder");
      const cast = new Proxy({}, { get: () => people[0]!.id });
      return { id, campaign, cast };
    });

  it("gardent toujours un choix gratuit et sans condition", () => {
    for (const { id, choices } of DECISIONS) {
      expect(choices.length, id).toBeGreaterThanOrEqual(3);
      expect(choices.some(({ cost, requires }) => !cost && !requires), id).toBe(true);
      expect(new Set(choices.map((choice) => choice.id)).size).toBe(choices.length);
    }
    const poor = { ...fresh, stocks: { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0 } };
    for (const { choices } of DECISIONS) expect(choices.some((choice) => checkChoice(poor, choice) === null)).toBe(true);
  });

  it("appliquent chaque choix sans casser la partie, une seule fois", () => {
    for (const { id, campaign } of everyDecision()) {
      const { dynasty } = campaign;
      const heir = successionOrder(dynasty).filter((person) => ageAt(person, 200) >= ADULT_AGE);
      const child = successionOrder(dynasty).find((person) => ageAt(person, 200) < ADULT_AGE)!;
      const court = courtiersOf(dynasty);
      const cast: Record<string, string> = {
        noble: dynasty.candidates[0]!, merchant: dynasty.candidates[0]!, friend: dynasty.candidates[0]!, architect: dynasty.court.architect!, priest: dynasty.court.priest!,
        treasurer: dynasty.court.treasurer!, scholar: dynasty.court.scholar!, commander: dynasty.court.commander!, courtier: court[0]!.id, plotter: court[1]!.id,
        first: heir[0]!.id, second: heir[1]!.id, elder: heir[0]!.id, younger: heir[1]!.id, rival: heir[1]!.id, sibling: heir[1]!.id, consort: rulerOf(dynasty).spouse!,
      };
      const own: Record<string, string> = id === "giftedHeir" ? { child: child.id } : id === "heirMistake" || id === "heirMarriage" ? { heir: heir[0]!.id } : cast;
      const asked = withDynasty(campaign, { ...dynasty, decision: { id, week: 200, cast: own }, decisionLog: [{ id, week: 200, choice: null }] });
      for (const choice of decisionRule(id).choices) {
        if (checkChoice(asked, choice)) continue;
        const text = encodeCampaign(asked);
        const result = answerDecision(asked, id, choice.id);
        const next = accept(result);
        expect(encodeCampaign(asked)).toBe(text);
        expect(next.dynasty.decision, `${id}/${choice.id}`).toBeNull();
        expect(next.dynasty.decisionLog.at(-1)!.choice).toBe(choice.id);
        expect(isSoundDynasty(next.dynasty), `${id}/${choice.id}`).toBe(true);
        expect(next.dynasty.chronicle.at(-1)).toMatchObject({ kind: "decision" });
        expect(rulerOf(next.dynasty).health).toBeGreaterThanOrEqual(5);
        for (const value of Object.values(next.stocks)) expect(value).toBeGreaterThanOrEqual(0);
        // Un double appui ne rejoue rien.
        const again = answerDecision(next, id, choice.id);
        expect(again.ok && again.campaign).toBe(next);
      }
    }
  });

  it("dépendent du souverain et de l'état de l'empire", () => {
    const { candidates } = fresh.dynasty;
    expect(candidates.length).toBeGreaterThan(0);
    const idsWith = (campaign: Campaign) => new Set(Array.from({ length: 500 }, (_, index) => drawDecision(at(campaign, 10 + index))?.id));
    const calm = idsWith(fresh);
    const angry = idsWith({ ...fresh, economy: { ...fresh.economy, satisfaction: 25 } });
    expect(angry.has("hungryQuarter")).toBe(true);
    expect(calm.has("hungryQuarter")).toBe(false);
    expect(calm.has("consortCause")).toBe(false);
    const count = (trait: "impulsive" | "cautious") => {
      const campaign = change(fresh, (dynasty) => editCharacter(dynasty, "founder", { traits: [trait] }));
      return Array.from({ length: 600 }, (_, index) => drawDecision(at(campaign, 10 + index))?.id).filter((id) => id === "riskyVenture").length;
    };
    expect(count("impulsive")).toBeGreaterThan(count("cautious"));
  });

  it("ne se répètent pas trop tôt et laissent respirer", () => {
    for (const { campaign } of sagas) {
      const log = campaign.dynasty.decisionLog;
      expect(log.length).toBeGreaterThan(80);
      expect(new Set(log.map(({ id }) => id)).size).toBeGreaterThan(20);
      log.forEach(({ id, week }, index) => {
        const rule = decisionRule(id);
        const previous = log.slice(0, index).findLast((entry) => entry.id === id);
        if (previous && rule.weight > 0 && !rule.once) expect(week - previous.week, id).toBeGreaterThanOrEqual(rule.cooldown ?? 45);
        // Les suites arrivent à leur heure ; les nouvelles attendent.
        if (index > 0 && rule.weight > 0) expect(week - log[index - 1]!.week).toBeGreaterThanOrEqual(DECISION_GAP);
      });
    }
  });

  it("ne s'ouvrent jamais deux fois et arrêtent le temps", () => {
    const decided = Array.from({ length: 60 }, (_, index) => openDecision(at(fresh, 5 + index))).find(({ dynasty }) => dynasty.decision)!;
    expect(openDecision(decided).dynasty.decision).toBe(decided.dynasty.decision);
    expect(advanceWeek(decided).campaign).toBe(decided);
    expect(decided.dynasty.decisionLog).toHaveLength(1);
  });

  it("ont des suites : un refus revient plus tard", () => {
    const { dynasty } = rich;
    const cast = { noble: dynasty.candidates[0]! };
    const asked = withDynasty(at(rich, 10), { ...dynasty, decision: { id: "noblePrivileges", week: 10, cast }, decisionLog: [{ id: "noblePrivileges", week: 10, choice: null }] });
    const refused = accept(answerDecision(asked, "noblePrivileges", "refuse"));
    expect(refused.dynasty.followUps).toMatchObject([{ id: "nobleAnger", week: 18 }]);
    let campaign = refused;
    for (let week = 0; week < 12 && campaign.dynasty.decision?.id !== "nobleAnger"; week++) campaign = advanceWeek(ignoring(campaign)).campaign;
    expect(campaign.dynasty.decision?.id).toBe("nobleAnger");
    expect(campaign.dynasty.followUps).toEqual([]);
  });

  it("révèlent leurs suites cachées aux plus sages", () => {
    expect(seesFurther(fresh.dynasty)).toBe(false);
    expect(seesFurther(editCharacter(fresh.dynasty, "founder", { traits: ["wise"] }))).toBe(true);
  });
});

describe("légitimité, prestige et histoire", () => {
  const reign: Reign = reignOf(fresh.dynasty);

  it("donne un surnom fondé sur les actes, jamais inventé", () => {
    expect(epithetOf(reign, 20)).toBe("forgotten");
    expect(epithetOf({ ...reign, deeds: { ...reign.deeds, building: 60 } }, 90)).toBe("builder");
    expect(epithetOf({ ...reign, deeds: { ...reign.deeds, tyranny: 14 }, reputation: 15 }, 90)).toBe("tyrant");
    expect(epithetOf({ ...reign, prestige: 500, legitimacy: 70 }, 90)).toBe("great");
    expect(epithetOf(reign, 9 * 40)).toBe("steadfast");
    for (const { campaign } of sagas) for (const past of campaign.dynasty.reigns) expect(past.epithet).not.toBe("conqueror");
  });

  it("varie d'un règne à l'autre", () => {
    const names = sagas.flatMap(({ campaign }) => campaign.dynasty.reigns.flatMap(({ epithet }) => epithet ?? []));
    expect(new Set(names).size).toBeGreaterThan(2);
  });

  it("un prêtre aimé soutient la légitimité", () => {
    expect(legitimacyTarget(fresh.dynasty)).toBeGreaterThan(legitimacyTarget(dismiss(fresh, "priest").dynasty));
  });

  it("raconte la vie de la maison dans l'ordre, sans doublon", () => {
    for (const { campaign } of sagas) {
      const { chronicle, reigns } = campaign.dynasty;
      expect(new Set(chronicle.map(({ id }) => id)).size).toBe(chronicle.length);
      chronicle.forEach(({ week }, index) => index > 0 && expect(week).toBeGreaterThanOrEqual(chronicle[index - 1]!.week));
      expect(chronicle.filter(({ kind }) => kind === "accession")).toHaveLength(reigns.length);
      for (const { who } of chronicle) for (const id of who) expect(campaign.dynasty.characters[id]).toBeDefined();
    }
  });
});

describe("objectifs et rapport royal", () => {
  it("montre un objectif par horizon et ne paie qu'une fois", () => {
    expect(activeDynastyObjectives(fresh).map(({ tier }) => tier)).toEqual(["now", "reign", "dynasty", "generations"]);
    const ready = change(fresh, (dynasty) => editReign(dynasty, { level: 2 }));
    const paid = claimDynastyObjectives(ready);
    expect(paid.dynasty.completed).toEqual(["growIntoTheCrown@reign-1"]);
    expect(claimDynastyObjectives(paid)).toBe(paid);
    expect(new Set(DYNASTY_OBJECTIVES.map(({ id }) => id)).size).toBe(DYNASTY_OBJECTIVES.length);
  });

  it("résume l'essentiel, jamais plus de trois sujets et quatre nouvelles", () => {
    for (const { campaign } of sagas) {
      const { matters, news } = createBriefing(campaign);
      expect(matters.length).toBeLessThanOrEqual(3);
      expect(news.length).toBeLessThanOrEqual(4);
      expect(new Set(listMatters(campaign).map(({ key }) => key)).size).toBe(listMatters(campaign).length);
    }
  });
});

describe("longues parties", () => {
  it("ne se bloquent jamais et enchaînent les règnes", () => {
    for (const { seed, campaign, blocked } of sagas) {
      expect(blocked, seed).toBe(0);
      expect(campaign.dynasty.reigns.length, seed).toBeGreaterThanOrEqual(3);
      for (const { startWeek, endWeek } of campaign.dynasty.reigns) if (endWeek) expect(endWeek - startWeek, seed).toBeGreaterThan(60);
    }
  });

  it("diffèrent d'un monde à l'autre", () => {
    expect(new Set(sagas.map(({ campaign }) => JSON.stringify(campaign.dynasty.reigns.map(({ rulerId, endWeek }) => [characterOf(campaign.dynasty, rulerId).name, endWeek])))).size).toBe(SEEDS.length);
  });

  it("survivent à un joueur qui ne répond jamais", () => {
    for (const seed of SEEDS) {
      const { dynasty } = wait(startCampaign(worlds.get(seed)!), 900);
      expect(dynasty.reigns.length).toBeGreaterThanOrEqual(3);
      expect(isSoundDynasty(dynasty)).toBe(true);
    }
  }, 240_000);

  it("numérote les noms qui reviennent", () => {
    const { dynasty } = fresh;
    const twice: Dynasty = { ...addCharacters(dynasty, { ...rulerOf(dynasty), id: "second" }), reigns: [reignOf(dynasty), { ...reignOf(dynasty), id: "reign-2", rulerId: "second" }] };
    expect(twice.reigns.map((reign) => regnalNumber(twice, reign))).toEqual([1, 2]);
  });

  it("reste raisonnable en taille", () => {
    for (const { campaign } of sagas) expect(encodeCampaign(campaign).length).toBeLessThan(700_000);
  });
});

describe("sauvegarde", () => {
  it("relit exactement la dynastie, même au milieu d'une décision ou d'une succession", () => {
    for (const [index, seed] of SEEDS.entries()) {
      const home = worlds.get(seed)!;
      expect(decodeCampaign(encodeCampaign(sagas[index]!.campaign), home)).toEqual({ campaign: sagas[index]!.campaign, isUpgraded: false, isAwakened: false, isEnlarged: false, isCivilized: false, isMended: false, isModernised: false, isEnlivened: false, isDeepened: false, isRevived: false });
    }
    const ended = dying(fresh);
    expect(decodeCampaign(encodeCampaign(ended), world).campaign).toEqual(ended);
  });

  it("donne une dynastie aux anciennes parties sans toucher au reste", () => {
    const grown = wait(accept(orderConstruction(rich, rich.capital.provinceId, "market")), 30);
    const { worldSeed, day, nextId, stocks, capital, economy } = grown;
    const old = { worldSeed, day, nextId, stocks, capital, economy };
    const { campaign, isUpgraded } = decodeCampaign(JSON.stringify({ ...old, format: 2 }), world);
    expect(isUpgraded).toBe(true);
    const { dynasty, realm } = campaign;
    expect(campaign).toMatchObject(old);
    expect(realm.week).toBe(30);
    expect(rulerOf(dynasty).name).toBe("Kherune");
    expect(ageAt(rulerOf(dynasty), 30)).toBe(34);
    expect(reignOf(dynasty).deeds.building).toBe(1);
    expect(advanceWeek(campaign).reports).toHaveLength(1);
  });

  it("refuse une dynastie abîmée", () => {
    const broken = [
      change(fresh, (dynasty) => ({ ...dynasty, court: { ...dynasty.court, vizier: "nobody" } })),
      change(fresh, (dynasty) => editCharacter(dynasty, "founder", { spouse: "nobody" })),
      change(fresh, (dynasty) => editCharacter(dynasty, "founder", { health: Number.NaN })),
      { ...fresh, dynasty: undefined },
    ];
    for (const campaign of broken) expect(() => decodeCampaign(JSON.stringify(campaign), world)).toThrow("abîmée");
  });

  it("rejoue la même histoire avec la même graine", () => {
    const play = () => {
      let campaign = fresh;
      for (let week = 0; week < 120; week++) campaign = advanceWeek(holdCourt(ignoringEvents(campaign))).campaign;
      return campaign;
    };
    expect(play()).toEqual(play());
  });
});

const ignoringEvents = (campaign: Campaign): Campaign => ({ ...campaign, economy: { ...campaign.economy, event: null } });

describe("liens", () => {
  it("nomme la parenté vue du trône", () => {
    const [campaign, child] = withChild(fresh, 4);
    const { dynasty } = campaign;
    expect(kinshipOf(dynasty, characterOf(dynasty, child))).toBe("child");
    expect(childrenOf(dynasty, "founder")).toHaveLength(1);
    expect(directLine(dynasty).map(({ id }) => id)).toEqual([child]);
    expect(everyone(dynasty).filter((person) => isRelative(dynasty, person)).length).toBeGreaterThanOrEqual(3);
    expect(traitDefinition("wise").id).toBe("wise");
  });
});
