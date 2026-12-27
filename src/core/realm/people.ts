import { unsettleThrone } from "./court";
import { decideIn } from "./decisions";
import { drawAdult } from "@/core/dynasty/generation";
import { ageHealth } from "@/core/dynasty/health";
import { ADULT_AGE, ageAt, isBirthday } from "@/core/dynasty/time";
import type { BehaviourId, Campaign, Character, CultureId, GovernmentId, Kingdom, KingdomId, Realm, TraitId } from "@/core/types";
import { NameSmith, type Tongue } from "@/core/world/names";
import type { Random } from "@/core/world/random";
import { nextInLine, removeRoyal } from "@/core/lineage/courts";
import { AMBITIONS_BY_BEHAVIOUR, BEHAVIOUR_TRAITS, GOVERNMENTS } from "./governments";
import { editKingdom, report, takeRealmId, withRealm } from "./edit";
import { armiesOf, clamp, foreignKingdoms, realmRandom, thisWeek } from "./query";

/** Les peuples rudes ont leur propre langue. */
export const tongueOf = (culture: CultureId): Tongue => (culture === "ashforged" || culture === "stormwalkers" || culture === "riftclans" ? "outland" : "nepharian");

const nameIn = (random: Random, culture: CultureId, reserved: readonly string[]) => () => {
  const smith = new NameSmith(random, reserved);
  for (;;) {
    const name = smith.create(tongueOf(culture));
    if (name.length <= 8) return name;
  }
};

/** Conduite qui ressemble le plus au caractère d'un souverain ; le tirage départage. */
export function behaviourFor(traits: readonly TraitId[], random: Random): BehaviourId {
  const scores = (Object.keys(BEHAVIOUR_TRAITS) as BehaviourId[]).map((id) => ({ id, score: traits.filter((trait) => BEHAVIOUR_TRAITS[id].includes(trait)).length + random.next() * 0.9 }));
  return scores.reduce((best, entry) => (entry.score > best.score ? entry : best)).id;
}

const FOCUS: Readonly<Record<GovernmentId, "administration" | "military" | "charisma" | "diplomacy">> = {
  absoluteMonarchy: "administration", nobleMonarchy: "charisma", theocracy: "charisma", militaryKingdom: "military", merchantRepublic: "diplomacy", tribalConfederation: "military",
};

export function createSovereign(realm: Realm, random: Random, week: number, kingdom: Pick<Kingdom, "id" | "culture" | "government">, outline: { name?: string; age: number; traits?: readonly TraitId[]; parent?: Character }): [Character, Realm] {
  const [id, next] = takeRealmId(realm, "foreign");
  const name = nameIn(random, kingdom.culture, Object.values(realm.kingdoms).flatMap(({ ruler, heir, name: own }) => [own, ...(ruler ? [ruler.name] : []), ...(heir ? [heir.name] : [])]));
  const person = drawAdult(id, random, week, {
    age: outline.age, focus: FOCUS[kingdom.government], strength: 1, traits: outline.traits, origin: "royalBirth", homeland: kingdom.id, royal: true, opinion: 0,
    parents: outline.parent ? [outline.parent.id] : [],
  }, () => outline.name ?? name());
  const look = outline.parent ? { ...person.look, skin: outline.parent.look.skin, face: outline.parent.look.face } : person.look;
  return [{ ...person, look }, next];
}

export function createOfficer(realm: Realm, random: Random, week: number, kingdom: Pick<Kingdom, "id" | "culture">): [Character, Realm] {
  const [id, next] = takeRealmId(realm, "foreign");
  const person = drawAdult(id, random, week, { age: random.int(26, 50), focus: "military", origin: "frontierPost", homeland: kingdom.id, opinion: 0 }, nameIn(random, kingdom.culture, []));
  return [person, next];
}

export const temperamentFor = (ruler: Character, random: Random) => {
  const behaviour = behaviourFor(ruler.traits, random);
  return { behaviour, ambition: random.pick(AMBITIONS_BY_BEHAVIOUR[behaviour]) };
};

/** Semaines de trouble quand un héritier est trop jeune, trop faible ou inconnu. */
const CRISIS_WEEKS = 14;

/** Un souverain étranger s'éteint : son héritier prend le trône, avec ses propres idées. */
export function succeed(campaign: Campaign, id: KingdomId): Campaign {
  // Le trône d'un parent de la maison suit son propre sang : son union règle sa succession.
  if (campaign.lineage.unions.some((union) => union.kingdomId === id && union.kind === "kinThrone" && union.ended === null)) return campaign;
  const week = thisWeek(campaign);
  const kingdom = campaign.realm.kingdoms[id]!;
  const random = realmRandom(campaign.worldSeed, `succession-${id}-${week}`);
  let { realm } = campaign;
  // Un gouverneur local tient le trône d'une union : sa mort ne rouvre pas la succession.
  const isViceroy = campaign.lineage.unions.some((union) => union.kingdomId === id && union.kind === "personal" && union.ended === null);
  const relative = kingdom.heir ? null : nextInLine(campaign.lineage.courts[id], week);
  let next = kingdom.heir ?? (relative && { ...relative, spouse: null });
  const isReady = next !== null && ageAt(next, week) >= ADULT_AGE;
  if (!next) [next, realm] = createSovereign(realm, random, week, kingdom, { age: random.int(24, 48) });
  const [heir, counted] = createSovereign(realm, random, week, kingdom, { age: random.int(12, 24), parent: next });
  const isShaken = !isViceroy && (!isReady || random.chance(0.35));
  const { succession } = GOVERNMENTS[kingdom.government];
  realm = editKingdom(counted, id, {
    ruler: next, heir: random.chance(0.8) ? heir : null, ...temperamentFor(next, random), reignStart: week, reigns: kingdom.reigns + 1,
    stability: clamp(kingdom.stability - (isShaken ? succession : 4), 5, 100), crisisUntil: isShaken ? week + CRISIS_WEEKS : kingdom.crisisUntil,
  });
  realm = report(realm, week, isShaken ? "successionCrisis" : "newRuler", "politics", { weight: isShaken ? 2 : 1, kingdoms: [id], detail: next.name });
  realm = decideIn(realm, week, id, "newRuler", isShaken ? "unrest" : "temper", null, next.name);
  const settled = unsettleThrone(withRealm(campaign, realm), id, isShaken);
  const court = relative && settled.lineage.courts[id];
  return court ? { ...settled, lineage: { ...settled.lineage, courts: { ...settled.lineage.courts, [id]: removeRoyal(court, relative.id) } } } : settled;
}

/** Anniversaires des cours étrangères : les mêmes règles de santé que dans la dynastie du joueur. */
export function ageSovereigns(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const { id } of foreignKingdoms(campaign.realm)) {
    const { ruler, heir, officers, crisisUntil } = next.realm.kingdoms[id]!;
    const grow = (person: Character): Character =>
      campaign.dynasty.characters[person.id] ?? (isBirthday(person, week) ? { ...person, health: ageHealth(person, ageAt(person, week), realmRandom(campaign.worldSeed, `health-${week}-${person.id}`)) } : person);
    let realm = editKingdom(next.realm, id, { ruler: ruler && grow(ruler), heir: heir && grow(heir), officers: officers.map(grow) });
    const { officers: grown, ruler: aged } = realm.kingdoms[id]!;
    if (grown.some(({ health }) => health <= 0)) {
      const random = realmRandom(campaign.worldSeed, `officers-${id}-${week}`);
      const kept = grown.filter(({ health }) => health > 0);
      let recruit: Character;
      [recruit, realm] = createOfficer(realm, random, week, realm.kingdoms[id]!);
      realm = editKingdom(realm, id, { officers: [...kept, recruit] });
      const gone = grown.filter(({ health }) => health <= 0).map((person) => person.id);
      for (const army of armiesOf(realm, id)) if (army.commanderId && gone.includes(army.commanderId)) realm = { ...realm, armies: { ...realm.armies, [army.id]: { ...army, commanderId: recruit.id } } };
    }
    if (crisisUntil !== null && week >= crisisUntil) {
      realm = report(editKingdom(realm, id, { crisisUntil: null }), week, "crisisOver", "politics", { kingdoms: [id] });
    }
    next = withRealm(next, realm);
    if (aged && aged.health <= 0) next = succeed(next, id);
  }
  return next;
}
