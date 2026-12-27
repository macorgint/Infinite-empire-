import type { Campaign, Character, Dynasty, InheritanceId, Lineage, MeasureId, NoticeTopic, Realm, TermId, TieKind, TraditionId } from "@/core/types";

export const NO_LINEAGE: Lineage = {
  nextId: 1, ties: [], household: { measures: {}, tradition: null, inheritance: { id: "undivided", week: 0 } }, wills: {}, affairs: [], hidden: [], courts: {}, marriages: [], vows: [], openings: [], unions: [],
  refusals: {}, quiet: [], thrones: {},
};
export const NOTICE_TOPICS: readonly NoticeTopic[] = ["ages", "heirs", "marriages", "children", "houses", "realms"];

export const withLineage = (campaign: Campaign, patch: Partial<Lineage>): Campaign => ({ ...campaign, lineage: { ...campaign.lineage, ...patch } });
export const takeLineageId = (campaign: Campaign, prefix: string): [string, Campaign] => [`${prefix}-${campaign.lineage.nextId}`, withLineage(campaign, { nextId: campaign.lineage.nextId + 1 })];

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isWeek = (value: unknown) => value === null || isNumber(value);
const TIES: readonly TieKind[] = ["friend", "rival", "ally", "mentor", "love"];
const MEASURES: readonly MeasureId[] = ["residence", "allowance", "timeTogether", "ceremony", "healers"];
const TRADITIONS: readonly TraditionId[] = ["openHearth", "chosenFew", "ancestorRites", "freeHearts"];
const INHERITANCES: readonly InheritanceId[] = ["undivided", "shares", "appanages"];
const TERMS: readonly TermId[] = ["courtPost", "privileges", "support", "pension", "childrenRights", "landGrant", "tradeAccess", "sharedKnowledge", "defenceVow", "renounceClaims"];

/** Vérifie une section relue : chaque lien doit mener à une personne ou à un royaume qui existe. */
export function isSoundLineage(lineage: Lineage | undefined, { dynasty, realm, families }: Pick<Campaign, "dynasty" | "realm" | "families">): boolean {
  if (!lineage || !isNumber(lineage.nextId)) return false;
  const { ties, household, wills, affairs, hidden, courts, marriages, vows, openings, unions, refusals, quiet, thrones } = lineage;
  if (![ties, affairs, hidden, marriages, vows, openings, unions, quiet].every(Array.isArray) || ![household, wills, courts, refusals, thrones, household?.measures].every((part) => typeof part === "object" && part !== null)) return false;
  const person = (id: string) => id in dynasty.characters;
  const kingdom = (id: string) => id in realm.kingdoms;
  return (
    ties.every(({ a, b, kind, since }) => person(a) && person(b) && TIES.includes(kind) && isNumber(since)) &&
    Object.entries(household.measures).every(([id, until]) => MEASURES.includes(id as MeasureId) && isWeek(until)) && (household.tradition === null || TRADITIONS.includes(household.tradition.id)) && INHERITANCES.includes(household.inheritance?.id) &&
    Object.keys(wills).every(person) && affairs.every(({ a, b, rumour, known, ended }) => person(a) && person(b) && isNumber(rumour) && isWeek(known) && isWeek(ended)) &&
    hidden.every(({ childId, parentId, otherId, rumour, known }) => [childId, parentId, otherId].every(person) && isNumber(rumour) && isWeek(known)) &&
    Object.entries(courts).every(([id, court]) => kingdom(id) && Array.isArray(court?.royals) && Array.isArray(court.nobles) && typeof court.noble === "string" && [...court.royals, ...court.nobles].every((one) => typeof one?.id === "string" && isNumber(one.birthWeek))) &&
    marriages.every(({ kingdomId, personId, partnerId, terms }) => kingdom(kingdomId) && person(personId) && person(partnerId) && terms.every((term) => TERMS.includes(term))) &&
    vows.every(({ term, houseId, kingdomId, characterId, until }) => TERMS.includes(term) && (houseId === null || houseId in families.houses) && (kingdomId === null || kingdom(kingdomId)) && person(characterId) && isNumber(until)) &&
    openings.every(({ kingdomId, claimants, until }) => kingdom(kingdomId) && claimants.every(person) && isNumber(until)) &&
    unions.every(({ kingdomId, holderId, acceptance }) => kingdom(kingdomId) && person(holderId) && isNumber(acceptance)) && Object.values(refusals).every(isNumber) && Object.values(thrones).every(isNumber)
  );
}

/* ---------- Sauvegarde ---------- */

/** Ce que presque chaque personne a de commun : la sauvegarde ne l'écrit pas. */
const PLAIN = { deathWeek: null, opinion: 0, parents: [], spouse: null, royal: false, adopted: false, study: null, homeland: null } as const;
const PLAIN_LIFE = { renown: 0, goal: null, title: null, birth: "lawful", blood: null, marks: [] } as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Retire les valeurs ordinaires. L'ordre des clés est fixe : la même personne s'écrit toujours de la même façon. */
const slim = (value: object, plain: Readonly<Record<string, unknown>>) =>
  Object.fromEntries(Object.entries(value).filter(([key, one]) => !(key in plain && same(one, plain[key]))).toSorted(([a], [b]) => (a < b ? -1 : 1)));
const packPerson = (person: Character): Character =>
  slim({ ...person, ...(person.life && { life: slim(person.life, PLAIN_LIFE) }) }, { ...PLAIN, aptitudes: person.attributes }) as unknown as Character;
const unpackPerson = (person: Character): Character => {
  const usual: Partial<Character> = { ...PLAIN, aptitudes: person.attributes };
  return { ...usual, ...person, ...(person.life && { life: { ...PLAIN_LIFE, ...person.life } }) };
};
const mapCourts = (lineage: Lineage, change: (person: Character) => Character): Lineage => ({
  ...lineage, courts: Object.fromEntries(Object.entries(lineage.courts).map(([id, court]) => [id, { ...court, royals: court.royals.map(change), nobles: court.nobles.map(change) }])),
});
const mapPeople = (dynasty: Dynasty, change: (person: Character) => Character): Dynasty => ({ ...dynasty, characters: Object.fromEntries(Object.entries(dynasty.characters).map(([id, person]) => [id, change(person)])) });
const mapThrones = (realm: Realm, change: (person: Character) => Character): Realm => ({
  ...realm, kingdoms: Object.fromEntries(Object.entries(realm.kingdoms).map(([id, kingdom]) => [id, { ...kingdom, ruler: kingdom.ruler && change(kingdom.ruler), officers: kingdom.officers.map(change) }])),
});
type Peopled = Pick<Campaign, "lineage" | "dynasty" | "realm">;
export const packPeople = ({ lineage, dynasty, realm }: Peopled): Peopled => ({ lineage: mapCourts(lineage, packPerson), dynasty: mapPeople(dynasty, packPerson), realm: mapThrones(realm, packPerson) });
/** Rend à chacun ce que la sauvegarde sous-entend. Une section abîmée passe telle quelle : elle sera refaite ou refusée plus loin. */
export function unpackCourts(lineage: Lineage): Lineage {
  try { return mapCourts(lineage, unpackPerson); } catch { return lineage; }
}
export function unpackPeople(dynasty: Dynasty): Dynasty {
  try { return mapPeople(dynasty, unpackPerson); } catch { return dynasty; }
}
export function unpackThrones(realm: Realm): Realm {
  try { return mapThrones(realm, unpackPerson); } catch { return realm; }
}
