import { describe, expect, it } from "vitest";
import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { advanceDay, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { STRATEGIES, ignoring, playWeek } from "@/core/campaign/bots";
import { advanceWeek } from "@/core/campaign/advance";
import { addCharacters, appoint, characterOf, designateHeir, editCharacter, editReign, everyone, isAlive, isSoundDynasty, reignOf, rulerOf } from "@/core/dynasty";
import { createAdult, createChild, dynastyRandom } from "@/core/dynasty/generation";
import { refreshBoons } from "@/core/empire/boons";
import { scoreBetween } from "@/core/realm";
import type { Campaign, Character, Education, House, Plot } from "@/core/types";
import { generateWorld } from "@/core/world";
import {
  ANSWER_DAYS, DOWRY, EDUCATION_PATHS, MATTER_CHOICES, PATHS, ROYAL_HOUSE, answerMarriage, answerMatter, answerPlot, availableMentors, bondBetween, changeFeud, changeLaw, changeStance, checkLaw, editHouse, educate, foreignClaims,
  greatHouses, honourHouse, houseOfPerson, investigateHouse, isCloseKin, isSoundFamilies, kinBetween, livingMembers, matchFactors, matchScore, matchesFor, membersOf, proposeMarriage, relativesOf, rememberBond, schoolYear,
  stageAt, supportOf, trackUnions, wed,
} from ".";

const world = generateWorld("KARU");
const start = startCampaign(world);
const rich = (campaign: Campaign): Campaign => ({ ...campaign, stocks: { ...campaign.stocks, gold: 9_000, influence: 900 } });

/** Ajoute à la famille des personnes choisies, sans passer par les années. */
function family(): { campaign: Campaign; ids: Record<string, string> } {
  const random = dynastyRandom("famille", "essai");
  let { dynasty } = start;
  const ids: Record<string, string> = {};
  const adult = (key: string, outline: Partial<Parameters<typeof createAdult>[3]>, change: Partial<Character> = {}) => {
    const [person, counted] = createAdult(dynasty, random, 0, { age: 30, origin: "royalBirth", royal: true, ...outline });
    dynasty = addCharacters(counted, { ...person, ...change });
    ids[key] = person.id;
  };
  const child = (key: string, a: string, b: string, age: number) => {
    const [person, counted] = createChild(dynasty, random, -age * 9 - 1, dynasty.characters[ids[a]!]!, dynasty.characters[ids[b]!]!);
    dynasty = addCharacters(counted, person);
    ids[key] = person.id;
  };
  ids.ruler = "founder";
  ids.mother = characterOf(dynasty, "founder").parents[0]!;
  ids.brother = everyone(dynasty).find(({ id, parents }) => id !== "founder" && parents.includes(ids.mother!))!.id;
  adult("consort", { gender: "male", age: 35, royal: false }, { spouse: "founder" });
  dynasty = editCharacter(dynasty, "founder", { spouse: ids.consort! });
  adult("firstLove", { gender: "male", age: 40, royal: false }, { deathWeek: -10, spouse: "founder" });
  adult("aunt", { gender: "female", age: 29, royal: false }, { spouse: ids.brother! });
  dynasty = editCharacter(dynasty, ids.brother, { spouse: ids.aunt! });
  child("elder", "ruler", "firstLove", 14);
  child("younger", "ruler", "consort", 9);
  child("little", "ruler", "consort", 6);
  child("cousin", "brother", "aunt", 8);
  return { campaign: { ...start, dynasty }, ids };
}

describe("maisons", () => {
  it("fonde sept grandes maisons et reconnaît la maison royale sans copier personne", () => {
    const houses = greatHouses(start.families);
    expect(houses.map(({ kind }) => kind).toSorted()).toEqual(["merchant", "military", "noble", "political", "provincial", "religious", "scholarly"]);
    expect(new Set(houses.map(({ name }) => name)).size).toBe(7);
    for (const house of houses) {
      expect(livingMembers(start, house).length).toBeGreaterThanOrEqual(5);
      expect(characterOf(start.dynasty, house.headId).deathWeek).toBeNull();
      expect(isAlive(characterOf(start.dynasty, house.founderId))).toBe(false);
      // Les membres sont des identifiants de la dynastie, chacun dans une seule maison.
      for (const id of house.members) expect(houses.filter(({ members }) => members.includes(id))).toHaveLength(1);
    }
    const royal = start.families.houses[ROYAL_HOUSE]!;
    expect(royal.members).toEqual([]);
    expect(membersOf(start, royal).map(({ id }) => id)).toContain("founder");
    expect(houseOfPerson(start, "founder")?.id).toBe(ROYAL_HOUSE);
  });

  it("garde le même monde pour la même graine", () => {
    expect(startCampaign(world).families).toEqual(start.families);
  });

  it("laisse les grandes maisons servir à la cour, et s'en souvient", () => {
    const [house] = greatHouses(start.families);
    const seated = appoint(rich(start), "treasurer", house!.headId);
    if (!seated.ok) throw new Error(seated.refusal.reason);
    expect(seated.campaign.dynasty.court.treasurer).toBe(house!.headId);
    expect(appoint(seated.campaign, "scholar", house!.headId).ok).toBe(false);
  });

  it("ne donne son appui que si elle est bien disposée", () => {
    const [house] = greatHouses(start.families);
    expect(supportOf(house!)).toEqual({});
    const loyal = refreshBoons({ ...start, families: changeStance(start.families, house!.id, 60) });
    expect(Object.keys(loyal.capital.boons)).toHaveLength(1);
    expect(refreshBoons({ ...loyal, families: start.families }).capital.boons).toEqual({});
  });

  it("se laisse honorer, de moins en moins", () => {
    const [house] = greatHouses(start.families);
    expect(honourHouse({ ...start, stocks: { ...start.stocks, gold: 0 } }, house!.id)).toMatchObject({ ok: false, refusal: { reason: "resources" } });
    const once = honourHouse(rich(start), house!.id);
    if (!once.ok) throw new Error("refus");
    const twice = honourHouse(once.campaign, house!.id);
    if (!twice.ok) throw new Error("refus");
    const stance = (campaign: Campaign) => campaign.families.houses[house!.id]!.stance;
    expect(stance(once.campaign)).toBeGreaterThan(stance(start));
    expect(stance(twice.campaign) - stance(once.campaign)).toBeLessThanOrEqual(stance(once.campaign) - stance(start));
  });
});

describe("parenté", () => {
  const { campaign, ids } = family();
  const { dynasty } = campaign;
  const families = trackUnions({ ...campaign.families, unions: [{ a: "founder", b: ids.firstLove!, start: -200, end: -10 }] }, dynasty, 0);
  const kin = (a: string, b: string) => kinBetween(dynasty, families.unions, characterOf(dynasty, ids[a]!), characterOf(dynasty, ids[b]!));

  it("nomme chaque lien, dans les deux sens", () => {
    expect(kin("ruler", "consort")).toBe("spouse");
    expect(kin("ruler", "firstLove")).toBe("formerSpouse");
    expect(kin("elder", "ruler")).toBe("parent");
    expect(kin("ruler", "elder")).toBe("child");
    expect(kin("younger", "little")).toBe("sibling");
    expect(kin("elder", "younger")).toBe("halfSibling");
    expect(kin("elder", "mother")).toBe("grandparent");
    expect(kin("mother", "elder")).toBe("grandchild");
    expect(kin("elder", "brother")).toBe("auntUncle");
    expect(kin("brother", "elder")).toBe("nieceNephew");
    expect(kin("cousin", "younger")).toBe("cousin");
    expect(kin("cousin", "consort")).toBeNull();
  });

  it("distingue l'adoption du sang", () => {
    const adopted = editCharacter(dynasty, ids.little!, { adopted: true });
    expect(kinBetween(adopted, [], characterOf(adopted, ids.little!), characterOf(adopted, "founder"))).toBe("adoptiveParent");
    expect(kinBetween(adopted, [], characterOf(adopted, "founder"), characterOf(adopted, ids.little!))).toBe("adoptiveChild");
  });

  it("range toute la parenté d'une personne, une seule fois chacun", () => {
    const groups = relativesOf(dynasty, families.unions, characterOf(dynasty, ids.elder!));
    const all = groups.flatMap(({ people }) => people.map(({ id }) => id));
    expect(new Set(all).size).toBe(all.length);
    expect(groups.map(({ kin: name }) => name)).toEqual(["parent", "halfSibling", "grandparent", "auntUncle", "cousin"]);
  });

  it("ouvre et ferme les unions avec la vie", () => {
    const [open] = families.unions.filter(({ a, b }) => [a, b].includes(ids.consort!));
    expect(open).toMatchObject({ end: null });
    const widowed = editCharacter(editCharacter(dynasty, ids.consort!, { deathWeek: 5 }), "founder", { spouse: null });
    expect(trackUnions(families, widowed, 5).unions.find(({ a, b }) => [a, b].includes(ids.consort!))?.end).toBe(5);
  });

  it("nomme les âges de la vie", () => {
    expect([0, 3, 4, 9, 10, 15, 16, 59, 60].map(stageAt)).toEqual(["infant", "infant", "child", "child", "adolescent", "adolescent", "adult", "adult", "elderly"]);
  });
});

describe("liens", () => {
  const { campaign, ids } = family();

  it("naissent de la parenté, des caractères et de ce qui s'est passé", () => {
    const { younger, little } = ids as { younger: string; little: string };
    const plain = bondBetween(campaign, younger, little);
    expect(plain.factors[0]).toEqual({ id: "kin", points: 14 });
    const quarrel = rememberBond(campaign, younger, little, "quarrel", -70);
    const after = bondBetween(quarrel, little, younger);
    expect(after.value).toBe(plain.value - 70);
    expect(["hostile", "resentful"]).toContain(after.kind);
    expect(after.factors.some(({ id }) => id === "quarrel")).toBe(true);
  });

  it("s'apaisent avec le temps, plus lentement chez les vengeurs", () => {
    const { younger, little } = ids as { younger: string; little: string };
    const hurt = rememberBond(campaign, younger, little, "quarrel", -40);
    const later = { ...hurt, day: 60 * DAYS_PER_WEEK };
    expect(bondBetween(later, younger, little).value).toBeGreaterThan(bondBetween(hurt, younger, little).value);
    const bitter = { ...later, dynasty: editCharacter(later.dynasty, younger, { traits: ["vengeful"] }) };
    const pointsOf = (view: ReturnType<typeof bondBetween>) => view.factors.find(({ id }) => id === "quarrel")!.points;
    expect(pointsOf(bondBetween(bitter, younger, little))).toBeLessThan(pointsOf(bondBetween(later, younger, little)));
  });

  it("changent l'avis sur le souverain au lieu de le doubler", () => {
    const next = rememberBond(campaign, "founder", ids.brother!, "favour", 10);
    expect(next.families).toBe(campaign.families);
    expect(characterOf(next.dynasty, ids.brother!).opinion).toBe(characterOf(campaign.dynasty, ids.brother!).opinion + 10);
  });

  it("un aîné écarté en veut à l'héritier désigné", () => {
    const named = { ...campaign, day: 0, dynasty: designateHeir(editReign(campaign.dynasty, { legitimacy: 80 }), ids.younger!, 0) };
    const before = bondBetween(named, ids.elder!, ids.younger!).value;
    const after = advanceWeek(ignoring(named)).campaign;
    const bond = bondBetween(after, ids.elder!, ids.younger!);
    expect(bond.factors.some(({ id }) => id === "passedOver")).toBe(true);
    expect(bond.value).toBeLessThan(before);
  });
});

describe("éducation", () => {
  const { campaign, ids } = family();
  const pupil = ids.little!;

  it("propose neuf voies et n'accepte que les enfants de la maison", () => {
    expect(EDUCATION_PATHS).toHaveLength(9);
    expect(educate(campaign, ids.brother!, "military", null)).toEqual({ ok: false, refusal: { reason: "notPupil" } });
    expect(educate(campaign, pupil, "military", "personne")).toEqual({ ok: false, refusal: { reason: "mentor" } });
    const [mentor] = availableMentors(campaign, pupil);
    const taught = educate(campaign, pupil, "scientific", mentor!.id);
    if (!taught.ok) throw new Error("refus");
    expect(taught.campaign.families.education[pupil]).toMatchObject({ path: "scientific", mentorId: mentor!.id, grade: null });
    expect(characterOf(taught.campaign.dynasty, pupil).study).toBe("scholarship");
  });

  it("un bon maître et un élève doué réussissent mieux, sans certitude", () => {
    const grown = (quality: number, seed: string): Campaign => {
      const education: Education = { path: "military", mentorId: null, quality, grade: null };
      return schoolYear({ ...campaign, worldSeed: seed, dynasty: editCharacter(campaign.dynasty, pupil, { birthWeek: -16 * 9 }), families: { ...campaign.families, education: { [pupil]: education } } }, pupil);
    };
    const grades = (quality: number) => Array.from({ length: 40 }, (_, seed) => grown(quality, `g${seed}`).families.education[pupil]!.grade);
    expect(new Set(grades(90))).toContain("brilliant");
    expect(grades(20).some((grade) => grade === "good" || grade === "brilliant")).toBe(false);
    // Même une très bonne école ne garantit pas la perfection.
    expect(grades(80).every((grade) => grade === "brilliant")).toBe(false);
    const best = grown(100, "g1");
    expect(characterOf(best.dynasty, pupil).attributes[PATHS.military.main]).toBeGreaterThan(characterOf(campaign.dynasty, pupil).attributes.military);
    expect(characterOf(best.dynasty, pupil).traits.length).toBeLessThanOrEqual(4);
    expect(best.journal.entries.at(-1)?.kind).toBe("educationDone");
  });
});

describe("mariages arrangés", () => {
  const single = { ...rich(start), dynasty: editCharacter(start.dynasty, characterOf(start.dynasty, "founder").parents[0]!, {}) };
  const relative = everyone(single.dynasty).find(({ royal, id }) => royal && id !== "founder")!;

  it("ne propose que des partis libres, adultes et sans parenté proche", () => {
    const matches = matchesFor(single, relative.id);
    expect(matches.length).toBeGreaterThan(0);
    for (const { partner } of matches) {
      expect(partner.spouse).toBeNull();
      expect(isCloseKin(single.dynasty, relative, partner)).toBe(false);
    }
    const { campaign, ids } = family();
    expect(isCloseKin(campaign.dynasty, characterOf(campaign.dynasty, ids.elder!), characterOf(campaign.dynasty, ids.brother!))).toBe(true);
  });

  it("explique sa note, et une dot plus belle aide", () => {
    const [match] = matchesFor(single, relative.id);
    const score = matchScore(single, relative, match!, "fair");
    expect(score).toBe(matchFactors(single, relative, match!, "fair").reduce((sum, { points }) => sum + points, 0));
    expect(matchScore(single, relative, match!, "rich") - matchScore(single, relative, match!, "modest")).toBe(DOWRY.rich.points - DOWRY.modest.points);
  });

  it("répond après le délai : accord, contre-offre ou refus, et rien n'est payé avant", () => {
    const [match] = matchesFor(single, relative.id).filter(({ houseId }) => houseId !== null);
    const ask = (stance: number, offer: "modest" | "rich") => {
      const willing = { ...single, families: editHouse(single.families, match!.houseId!, { stance }) };
      const asked = proposeMarriage(willing, relative.id, match!.partner.id, offer);
      if (!asked.ok) throw new Error(asked.refusal.reason);
      expect(asked.campaign.stocks.gold).toBe(willing.stocks.gold);
      expect(proposeMarriage(asked.campaign, relative.id, match!.partner.id, offer).ok).toBe(false);
      let next = asked.campaign;
      for (let day = 0; day < ANSWER_DAYS; day++) next = advanceDay(ignoring(next)).campaign;
      return next;
    };
    const wedded = ask(95, "rich");
    expect(characterOf(wedded.dynasty, relative.id).spouse).toBe(match!.partner.id);
    expect(wedded.families.proposals).toHaveLength(0);
    // Une alliance ne découle pas du mariage.
    expect(Object.values(wedded.realm.treaties).filter(({ parties }) => parties.includes(wedded.realm.playerId))).toEqual([]);
    const refused = ask(-100, "modest");
    expect(characterOf(refused.dynasty, relative.id).spouse).toBeNull();
    expect(refused.families.proposals).toHaveLength(0);
  });

  it("une demande reçue s'accepte, se refuse ou se négocie", () => {
    const [match] = matchesFor(single, relative.id).filter(({ houseId }) => houseId !== null);
    const proposal = { id: "match-9", personId: relative.id, ...match!, offer: "modest" as const, from: "partner" as const, payer: "partner" as const, day: 0, answerDay: 30 };
    const asked = { ...single, families: { ...single.families, proposals: [proposal] } };
    const accepted = answerMarriage(asked, "match-9", "accept");
    if (!accepted.ok) throw new Error("refus");
    expect(accepted.campaign.stocks.gold).toBe(asked.stocks.gold + DOWRY.modest.house.gold!);
    const refused = answerMarriage(asked, "match-9", "refuse");
    if (!refused.ok) throw new Error("refus");
    expect(refused.campaign.families.houses[match!.houseId!]!.stance).toBeLessThan(asked.families.houses[match!.houseId!]!.stance);
    const skilled = { ...asked, families: editHouse(asked.families, match!.houseId!, { stance: 100 }) };
    const haggled = answerMarriage(skilled, "match-9", "negotiate");
    if (!haggled.ok) throw new Error("refus");
    expect(haggled.campaign.families.proposals[0]?.offer).toBe("fair");
  });

  it("une union étrangère rapproche les cours et ouvre une prétention aux enfants", () => {
    const kingdom = Object.values(single.realm.kingdoms).find(({ id }) => id !== single.realm.playerId)!;
    const partner: Character = { ...characterOf(single.dynasty, relative.id), id: "match-x", name: "Oshan", gender: relative.gender === "female" ? "male" : "female", royal: false, parents: [], origin: "royalBirth", homeland: kingdom.id };
    const next = wed(single, { personId: relative.id, partner, houseId: null, kingdomId: kingdom.id });
    const spouse = characterOf(next.dynasty, characterOf(next.dynasty, relative.id).spouse!);
    expect(spouse).toMatchObject({ name: "Oshan", homeland: kingdom.id });
    expect(scoreBetween(next, next.realm.playerId, kingdom.id)).toBeGreaterThan(scoreBetween(single, single.realm.playerId, kingdom.id));
    const [child, dynasty] = createChild(next.dynasty, dynastyRandom("a", "b"), 0, characterOf(next.dynasty, relative.id), spouse);
    expect(foreignClaims({ ...next, dynasty: addCharacters(dynasty, child) }, child)).toEqual([kingdom.id]);
  });
});

describe("succession", () => {
  it("change de loi avec de l'autorité, un prix et un délai", () => {
    const strong = { ...rich(start), dynasty: editReign(start.dynasty, { legitimacy: 70 }) };
    expect(checkLaw(strong, "eldestChild")).toEqual({ reason: "sameLaw" });
    expect(checkLaw({ ...strong, dynasty: editReign(start.dynasty, { legitimacy: 30 }) }, "seniority")).toEqual({ reason: "legitimacy" });
    const changed = changeLaw(strong, "chosenHeir");
    if (!changed.ok) throw new Error("refus");
    expect(changed.campaign.dynasty.law).toBe("chosenHeir");
    const noble = (campaign: Campaign) => greatHouses(campaign.families).find(({ kind }) => kind === "noble")!.stance;
    expect(noble(changed.campaign)).toBeLessThan(noble(strong));
    expect(checkLaw({ ...changed.campaign, dynasty: editReign(changed.campaign.dynasty, { legitimacy: 90 }) }, "seniority")).toEqual({ reason: "lawRest" });
  });
});

describe("intrigues", () => {
  const [house] = greatHouses(start.families) as [House];
  const plot: Plot = { id: "plot-1", kind: "rumours", houseId: house.id, instigatorId: house.headId, targetId: "founder", start: 0, progress: 60, known: false, searched: null };
  const hidden: Campaign = { ...rich(start), families: { ...editHouse(start.families, house.id, { stance: -40 }), plots: [plot] } };
  const known: Campaign = { ...hidden, families: { ...hidden.families, plots: [{ ...plot, known: true }] } };

  it("se découvrent par une enquête, qui peut échouer", () => {
    const results = Array.from({ length: 30 }, (_, seed) => investigateHouse({ ...hidden, worldSeed: `e${seed}` }, house.id));
    const found = results.filter((result) => result.ok && result.campaign.families.plots[0]?.known);
    expect(found.length).toBeGreaterThan(5);
    expect(found.length).toBeLessThan(30);
    const [first] = results;
    if (!first?.ok) throw new Error("refus");
    expect(investigateHouse(first.campaign, house.id)).toEqual({ ok: false, refusal: { reason: "searched" } });
  });

  it("se règlent de plusieurs façons, chacune avec son prix", () => {
    const run = (answer: Parameters<typeof answerPlot>[2]) => {
      const result = answerPlot(known, "plot-1", answer);
      if (!result.ok) throw new Error(result.refusal.reason);
      return result.campaign;
    };
    expect(answerPlot(hidden, "plot-1", "punish").ok).toBe(false);
    expect(run("reward").families.plots).toHaveLength(0);
    expect(run("reward").stocks.gold).toBeLessThan(known.stocks.gold);
    const punished = run("punish");
    expect(punished.families.houses[house.id]!.influence).toBeLessThan(known.families.houses[house.id]!.influence);
    expect(reignOf(punished.dynasty).reputation).toBeLessThan(reignOf(known.dynasty).reputation);
    expect(run("ignore").families.plots).toHaveLength(1);
  });

  it("aboutissent quand personne ne les arrête, une seule fois", () => {
    let next: Campaign = hidden;
    for (let week = 0; week < 14 && next.families.plots.length > 0; week++) next = advanceWeek(ignoring(next)).campaign;
    expect(next.families.plots.some(({ id }) => id === "plot-1")).toBe(false);
    expect(next.journal.entries.filter(({ kind }) => kind === "plotDone")).toHaveLength(1);
  });
});

describe("affaires de famille", () => {
  it("chaque affaire laisse au moins trois réponses, dont une issue par défaut sans prix", () => {
    for (const [kind, choices] of Object.entries(MATTER_CHOICES)) {
      expect(choices.length, kind).toBeGreaterThanOrEqual(3);
      expect(choices.at(-1), kind).toMatchObject({ id: "ignore" });
      expect(choices.at(-1)!.cost, kind).toBeUndefined();
    }
  });

  it("une querelle de maisons naît d'une vraie rancune et se règle", () => {
    const [a, b] = greatHouses(start.families) as [House, House];
    let next: Campaign = { ...rich(start), families: changeFeud(start.families, a.id, b.id, -90) };
    for (let week = 0; week < 30 && !next.families.matters.some(({ kind }) => kind === "houseFeud"); week++) next = advanceWeek(rich(ignoring(next))).campaign;
    const matter = next.families.matters.find(({ kind }) => kind === "houseFeud")!;
    expect(matter.houses).toEqual([a.id, b.id]);
    const settled = answerMatter(next, matter.id, "mediate");
    if (!settled.ok) throw new Error("refus");
    expect(settled.campaign.families.houses[a.id]!.relations[b.id]).toBe(next.families.houses[a.id]!.relations[b.id]! + 34);
    // Une affaire réglée ne se règle pas deux fois.
    expect(answerMatter(settled.campaign, matter.id, "mediate")).toEqual({ ok: false, refusal: { reason: "settled" } });
  });
});

describe("longue vie des familles", () => {
  it("reste saine, lisible et légère pendant soixante ans de jeu, joueur actif ou absent", () => {
    for (const isActive of [true, false]) {
      let campaign = start;
      for (let week = 0; week < 540; week++) {
        campaign = isActive ? playWeek(campaign, STRATEGIES[4]!).campaign : advanceWeek(ignoring(campaign)).campaign;
        if (week % 27 !== 0) continue;
        expect(isSoundDynasty(campaign.dynasty)).toBe(true);
        expect(isSoundFamilies(campaign.families, campaign)).toBe(true);
        for (const { traits } of everyone(campaign.dynasty)) expect(traits.length).toBeLessThanOrEqual(4);
      }
      for (const house of greatHouses(campaign.families)) expect(livingMembers(campaign, house).length).toBeGreaterThan(0);
      expect(campaign.families.plots.length).toBeLessThanOrEqual(2);
      expect(campaign.families.matters.length).toBeLessThanOrEqual(2);
      const text = encodeCampaign(campaign);
      // La version 11 ajoute les villes, leurs ouvrages et les routes de tous les royaumes ; la version 13, une histoire que rien n'efface.
      expect(text.length).toBeLessThan(700_000);
      expect(decodeCampaign(text, world).campaign.families).toEqual(campaign.families);
      expect(weekOf(campaign.day)).toBeGreaterThan(400);
      expect(rulerOf(campaign.dynasty).id).toBe(campaign.families.houses[ROYAL_HOUSE]!.headId);
    }
  }, 60_000);
});
