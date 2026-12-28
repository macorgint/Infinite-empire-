import { WEEKS_PER_SEASON } from "@/core/calendar";
import { drawAdult } from "@/core/dynasty/generation";
import { ageHealth } from "@/core/dynasty/health";
import { ADULT_AGE, ageAt } from "@/core/dynasty/time";
import { decideIn } from "@/core/realm/decisions";
import { editKingdom, report } from "@/core/realm/edit";
import type { BloodClaim, Campaign, Character, ForeignCourt, Kingdom, KingdomId, Life, NewsKind, Realm } from "@/core/types";
import { NameSmith } from "@/core/world/names";
import { randomFor } from "@/core/world/seed";
import type { Random } from "@/core/world/random";

/*
 * Les familles royales étrangères. Ce sont de vraies personnes, en petit nombre : elles vieillissent, se marient dans
 * leur pays, héritent et meurent. Un mariage avec une couronne étrangère est donc rare parce que ces familles sont
 * petites, et non parce qu'un tirage l'interdit.
 */

export const COURT_SIZE = 5;
const NOBLES = 2;
/** Âge auquel un enfant peut être présenté comme héritier. */
const HEIR_AGE = 14;
/** Mention d'un conjoint resté dans son pays : cette personne n'est plus libre. */
export const WED_ABROAD = "abroad";

const rootOf = (seed: string, topic: string): Random => randomFor(seed, `court-${topic}`);
const tongue = (culture: Kingdom["culture"]) => (culture === "ashforged" || culture === "stormwalkers" || culture === "riftclans" ? "outland" as const : "nepharian" as const);

function draw(random: Random, week: number, kingdom: Kingdom, id: string, age: number, blood: BloodClaim | null, family: string, taken: readonly string[]): Character {
  const smith = new NameSmith(random, taken);
  const named = () => { for (;;) { const name = smith.create(tongue(kingdom.culture)); if (name.length <= 8) return name; } };
  const person = drawAdult(id, random, week, { age, strength: blood ? 1 : 0, origin: blood ? "royalBirth" : "oldQuarter", homeland: kingdom.id, opinion: 0 }, named);
  const life: Life = { family, standing: 50 + random.int(-8, 14), renown: 0, goal: null, title: null, birth: "lawful", blood, marks: [] };
  return { ...person, look: { ...person.look, skin: kingdom.ruler?.look.skin ?? person.look.skin }, life };
}

const namesOf = ({ ruler, heir }: Kingdom, people: readonly Character[]) => [...people, ...(ruler ? [ruler] : []), ...(heir ? [heir] : [])].map(({ name }) => name);

/** Compose la famille d'un trône : frères et sœurs du souverain, un enfant de plus parfois, un cousin, et deux nobles du pays. */
export function createCourt(seed: string, kingdom: Kingdom, week: number): ForeignCourt {
  const random = rootOf(seed, `${kingdom.id}-first`);
  const claim = (degree: BloodClaim["degree"]): BloodClaim => ({ kingdomId: kingdom.id, degree, renounced: false });
  const reigning = kingdom.ruler ? ageAt(kingdom.ruler, week) : 40;
  const royals: Character[] = [];
  const add = (age: number, degree: BloodClaim["degree"]) => {
    const person = draw(random, week, kingdom, `court-${kingdom.id}-${royals.length}`, Math.max(2, Math.min(62, age)), claim(degree), kingdom.house, namesOf(kingdom, royals));
    royals.push(ageAt(person, week) >= 24 && random.chance(0.6) ? { ...person, spouse: WED_ABROAD } : person);
  };
  add(reigning + random.int(-10, 6), 2);
  if (reigning >= 34 && random.chance(0.55)) add(random.int(8, Math.max(9, reigning - 20)), 1);
  if (random.chance(0.6)) add(random.int(16, 38), 3);
  const noble = new NameSmith(random, [kingdom.house]).create(tongue(kingdom.culture));
  const nobles = Array.from({ length: NOBLES }, (_, rank) => draw(random, week, kingdom, `noble-${kingdom.id}-${rank}`, random.int(17, 34), null, noble, namesOf(kingdom, royals)));
  return { royals, noble, nobles };
}
export const createCourts = (seed: string, realm: Realm, week: number): Readonly<Record<KingdomId, ForeignCourt>> =>
  Object.fromEntries(Object.values(realm.kingdoms).filter(({ id, fallenWeek, ruler }) => id !== realm.playerId && fallenWeek === null && ruler !== null).map((kingdom) => [kingdom.id, createCourt(seed, kingdom, week)] as const));

/** Premier de la famille à pouvoir monter sur le trône : le sang le plus proche, puis l'âge. */
export const nextInLine = (court: ForeignCourt | undefined, week: number): Character | null =>
  court?.royals.filter((person) => ageAt(person, week) >= ADULT_AGE).toSorted((a, b) => (a.life!.blood!.degree - b.life!.blood!.degree) || a.birthWeek - b.birthWeek || a.id.localeCompare(b.id))[0] ?? null;
export const removeRoyal = (court: ForeignCourt, id: string): ForeignCourt => ({ ...court, royals: court.royals.filter((person) => person.id !== id), nobles: court.nobles.filter((person) => person.id !== id) });

/** Deux couronnes étrangères s'unissent : le traité marie de vraies personnes, prises dans chaque famille. */
export function wedCourts(campaign: Campaign, a: KingdomId, b: KingdomId, week: number): Campaign {
  const { courts } = campaign.lineage;
  const promised = new Set(campaign.families.proposals.map(({ partner }) => partner.id));
  const free = (id: KingdomId) => courts[id]?.royals.filter((person) => !person.spouse && !promised.has(person.id) && ageAt(person, week) >= ADULT_AGE && ageAt(person, week) <= 45) ?? [];
  const pair = free(a).flatMap((one) => free(b).map((two) => ({ one, two, gap: Math.abs(one.birthWeek - two.birthWeek) }))).toSorted((x, y) => x.gap - y.gap || x.one.id.localeCompare(y.one.id))[0];
  if (!pair) return campaign;
  const marry = (id: KingdomId, who: string): ForeignCourt => ({ ...courts[id]!, royals: courts[id]!.royals.map((person) => (person.id === who ? { ...person, spouse: WED_ABROAD } : person)) });
  return {
    ...campaign, lineage: { ...campaign.lineage, courts: { ...courts, [a]: marry(a, pair.one.id), [b]: marry(b, pair.two.id) } },
    realm: report(campaign.realm, week, "royalUnionAbroad", "politics", { weight: 2, tone: "good", kingdoms: [a, b], detail: `${pair.one.name}|${pair.two.name}` }),
  };
}

/** Une saison dans chaque famille étrangère : âges, morts, mariages, naissances, et l'héritier que le trône se choisit. */
export function advanceCourts(campaign: Campaign, week: number): Campaign {
  const { worldSeed, lineage } = campaign;
  let { realm } = campaign;
  const courts: Record<KingdomId, ForeignCourt> = {};
  const promised = new Set(campaign.families.proposals.map(({ partner }) => partner.id));
  for (const kingdom of Object.values(campaign.realm.kingdoms)) {
    if (kingdom.id === realm.playerId || kingdom.fallenWeek !== null || !kingdom.ruler) continue;
    const tell = (kind: NewsKind, name: string, tone: "good" | "bad" | "plain" = "plain") => { realm = report(realm, week, kind, "politics", { tone, kingdoms: [kingdom.id], detail: name }); };
    const before = lineage.courts[kingdom.id] ?? createCourt(worldSeed, kingdom, week);
    const random = rootOf(worldSeed, `${kingdom.id}-${week}`);
    const age = (people: readonly Character[]) => people.flatMap((person) => {
      const years = ageAt(person, week);
      const health = years > 40 && years !== ageAt(person, week - WEEKS_PER_SEASON) ? ageHealth(person, years, random) : person.health;
      if (health <= 0) return [];
      const isWed = !person.spouse && !promised.has(person.id) && years >= 21 && random.chance(0.05);
      return [health === person.health && !isWed ? person : { ...person, health, ...(isWed && { spouse: WED_ABROAD }) }];
    });
    let royals = age(before.royals);
    let nobles = age(before.nobles);
    const claim = (degree: BloodClaim["degree"]): BloodClaim => ({ kingdomId: kingdom.id, degree, renounced: false });
    const years = ageAt(kingdom.ruler, week);
    const isFertile = years >= 20 && years <= 48;
    const wasThere = new Set(royals.map(({ id }) => id));
    for (const person of before.royals) if (!wasThere.has(person.id)) tell("royalDeathAbroad", person.name, "bad");
    for (const person of royals) if (person.spouse && !before.royals.some(({ id, spouse }) => id === person.id && spouse)) tell("royalWeddingAbroad", person.name, "good");
    // Le souverain se marie lui aussi ; celui qui a déjà un enfant l'était, sans que la nouvelle en soit une.
    const fate = rootOf(worldSeed, `${kingdom.id}-throne-${week}`);
    const { ruler } = kingdom;
    // Un souverain que la maison du joueur a placé là vit dans la dynastie, et ne se marie pas sans elle.
    if (!ruler.spouse && !campaign.dynasty.characters[ruler.id]) {
      const isParent = kingdom.heir !== null || royals.some(({ life }) => life?.blood?.degree === 1);
      if (isParent || (years >= 20 && years <= 60 && fate.chance(0.12))) {
        realm = editKingdom(realm, kingdom.id, { ruler: { ...ruler, spouse: WED_ABROAD } });
        if (!isParent) { tell("royalWeddingAbroad", ruler.name, "good"); realm = decideIn(realm, week, kingdom.id, "wedding", "succession", null, ruler.name); }
      }
    }
    // La famille se renouvelle lentement : un enfant du souverain, ou un parent qui revient à la cour.
    if (royals.length < 3 && isFertile && random.chance(ruler.spouse ? 0.16 : 0.1)) {
      const child = draw(random, week, kingdom, `court-${kingdom.id}-${week}`, 0, claim(1), kingdom.house, namesOf(kingdom, royals));
      royals = [...royals, child];
      tell("royalBirthAbroad", child.name, "good");
    }
    else if (royals.length === 0 && random.chance(0.08)) royals = [draw(random, week, kingdom, `court-${kingdom.id}-${week}`, random.int(17, 40), claim(3), kingdom.house, namesOf(kingdom, []))];
    // Une famille trop nombreuse laisse partir ses membres mariés les plus lointains.
    if (royals.length > COURT_SIZE) royals = royals.toSorted((a, b) => Number(a.spouse !== null) - Number(b.spouse !== null) || a.life!.blood!.degree - b.life!.blood!.degree).slice(0, COURT_SIZE);
    // Un trône sans héritier choisit l'aîné des enfants du souverain, puis le parent le plus proche.
    const chosen = kingdom.heir === null && !campaign.dynasty.characters[ruler.id] ? royals.filter(({ id, life }) => !promised.has(id) && life?.blood?.degree === 1).toSorted((a, b) => a.birthWeek - b.birthWeek || a.id.localeCompare(b.id))[0] : undefined;
    if (chosen && ageAt(chosen, week) >= HEIR_AGE) {
      royals = royals.filter(({ id }) => id !== chosen.id);
      realm = decideIn(editKingdom(realm, kingdom.id, { heir: chosen }), week, kingdom.id, "heir", "succession", null, chosen.name);
      tell("heirNamedAbroad", chosen.name);
    }
    nobles = nobles.filter((person) => !person.spouse || promised.has(person.id));
    if (nobles.length < NOBLES && random.chance(0.35)) nobles = [...nobles, draw(random, week, kingdom, `noble-${kingdom.id}-${week}`, random.int(17, 30), null, before.noble, namesOf(kingdom, royals))];
    courts[kingdom.id] = { ...before, royals, nobles };
  }
  return { ...campaign, realm, lineage: { ...lineage, courts } };
}
