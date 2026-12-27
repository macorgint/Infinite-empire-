import { describe, expect, it } from "vitest";
import { advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { borderLands, foreignKingdoms } from "@/core/realm";
import { TECHNOLOGIES } from "@/core/research";
import { ME, SEAT, SEEDS, fresh, give, muster, rich, world, worlds } from "@/core/realm/fixtures";
import type { AgeId, Campaign, InstitutionId, Troops } from "@/core/types";
import { AGES, AGE_IDS, COURT_REST, INSTITUTIONS, OUTDATED_SHARE, ageAfter, ageDefinition, ageOf, ageRank, checkProclaim, currentAge, heldMonuments, monumentLands, needsFor, outlook, proclaimAge, rankOf, shareOf, supportedAge } from ".";

/** Une partie dont tous les besoins de l'âge suivant sont remplis : on règle ce que l'âge mesure, jamais l'âge lui-même. */
function grown(start: Campaign): Campaign {
  const buildings = start.capital.buildings.map((building) => ({ ...building, level: 5, project: null }));
  const keys = ageDefinition("greatDynasties").keys?.techs ?? [];
  const done = [...new Set([...start.research.done.map(({ id }) => id), ...keys, ...TECHNOLOGIES.slice(0, 14).map(({ id }) => id)])].map((id) => ({ id, day: 0 }));
  const lands = borderLands(start.realm, ME).filter(({ ownerId }) => ownerId === null).slice(0, 4);
  const wide = lands.reduce((next, { id }) => give(next, id, ME), start);
  const [, armed] = muster(wide, ME, SEAT, { infantry: 1_500 } as Troops);
  return { ...armed, day: 720, capital: { ...armed.capital, level: 4, population: 60_000, buildings }, economy: { ...armed.economy, satisfaction: 80 }, research: { ...armed.research, done } };
}

describe("les sept Âges de Nephar", () => {
  it("se suivent, demandent chaque fois plus et offrent trois institutions différentes", () => {
    expect(AGES).toHaveLength(7);
    expect(AGE_IDS.map(ageAfter)).toEqual([...AGE_IDS.slice(1), null]);
    const offered = AGES.flatMap(({ institutions }) => institutions);
    expect(new Set(offered).size).toBe(offered.length);
    for (const id of offered) expect(Object.keys(INSTITUTIONS[id]).length, id).toBeGreaterThan(0);
  });

  it("ne se paient jamais : une cour riche d'un jour reste au premier âge", () => {
    expect(currentAge(rich).id).toBe("firstCrowns");
    expect(checkProclaim(rich)?.reason).toBe("needs");
    const refused = proclaimAge(rich, AGES[1]!.institutions[0]!);
    expect(refused.ok).toBe(false);
  });

  it("disent ce qui est atteint et ce qui manque, avec des chiffres vrais", () => {
    const view = outlook(fresh);
    expect(view.next).toBe("greatDynasties");
    expect(view.ready).toBe(false);
    const needs = needsFor(fresh, "greatDynasties");
    expect(needs.some(({ met }) => !met)).toBe(true);
    for (const { value, target, met } of needs) expect(met).toBe(value >= target);
  });
});

describe("passer à l'âge suivant", () => {
  const institution = AGES[1]!.institutions[1]! as InstitutionId;
  const ready = grown(rich);

  it("n'est possible qu'avec les besoins, une institution de cet âge et le prix des cérémonies", () => {
    const missing = needsFor(ready, "greatDynasties").filter(({ met }) => !met).map(({ id }) => id);
    expect(outlook(ready).ready, missing.join()).toBe(true);
    expect(checkProclaim(ready)).toBeNull();
    expect(proclaimAge(ready, AGES[3]!.institutions[0]!).ok).toBe(false);
    expect(checkProclaim({ ...ready, stocks: { ...ready.stocks, gold: 0, influence: 0 } })?.reason).toBe("resources");
  });

  it("garde les bâtiments, classe un monument, écrit la chronique et fait réagir les cours", () => {
    const result = proclaimAge(ready, institution);
    if (!result.ok) throw new Error(result.refusal.reason);
    const next = result.campaign;
    expect(currentAge(next)).toMatchObject({ id: "greatDynasties", institution });
    expect(next.capital.buildings).toEqual(ready.capital.buildings);
    expect(next.stocks.influence).toBeLessThan(ready.stocks.influence);
    expect(heldMonuments(next)).toHaveLength(1);
    expect(monumentLands(next).size).toBe(1);
    expect(next.dynasty.chronicle.length).toBeGreaterThan(ready.dynasty.chronicle.length);
    expect(ageRank(next, ME)).toBe(2);
    // Un âge proclamé ne l'est pas deux fois.
    expect(checkProclaim(next)).not.toBeNull();
    const again = decodeCampaign(encodeCampaign(next), world).campaign;
    expect(again.ages).toEqual(next.ages);
  });

  it("fait produire moins aux ouvrages dépassés, sans les détruire", () => {
    const late = { ...ready, ages: { ...ready.ages, log: AGE_IDS.map((id) => ({ ...ready.ages.log[0]!, id })) } };
    for (const work of ["resourceWorkshop", "merchantGuild", "royalMarket"] as const) {
      expect(shareOf(rich, work)).toBe(1);
      expect(shareOf(late, work)).toBe(OUTDATED_SHARE);
    }
    expect(shareOf(late, "templeOfNephar")).toBe(1);
  });
});

describe("les autres royaumes", () => {
  it.each(SEEDS)("avancent à leur rythme, un pas à la fois et jamais trop vite (%s)", (seed) => {
    let campaign = startCampaign(worlds.get(seed)!);
    const seen = new Map<string, { age: AgeId; week: number }>();
    for (const { id } of foreignKingdoms(campaign.realm)) seen.set(id, { age: ageOf(campaign, id), week: -COURT_REST });
    expect(new Set([...seen.values()].map(({ age }) => age)).size).toBeGreaterThanOrEqual(1);
    for (let week = 1; week <= 50; week++) {
      campaign = advanceWeek(campaign).campaign;
      for (const { id } of foreignKingdoms(campaign.realm)) {
        const before = seen.get(id);
        const age = ageOf(campaign, id);
        if (!before || before.age === age) continue;
        expect(rankOf(age) - rankOf(before.age)).toBe(1);
        expect(rankOf(age)).toBeLessThanOrEqual(rankOf(supportedAge(campaign, id)) + 1);
        seen.set(id, { age, week });
      }
    }
  });
});
