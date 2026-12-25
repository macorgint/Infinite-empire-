import { houseServants, isTravelling } from "@/core/empire/duties";
import type { AttributeId, Campaign, Character, CharacterId, CourtRole, Dynasty, OriginId, ResourceAmounts } from "@/core/types";
import { missingFor, spend } from "@/core/economy/inventory";
import { weekOf } from "@/core/calendar";
import { addCharacters, record, withDynasty } from "./edit";
import { ROLE_ATTRIBUTE } from "./effects";
import { createAdult, dynastyRandom } from "./generation";
import { COURT_ROLES, characterOf, courtiersOf, everyone, hasReigned, isAlive, isRelative, roleOf, rulerOf } from "./query";
import { isAdult } from "./time";
import { changeOpinion } from "./relationships";
import { housePrestige } from "./standing";

export const APPOINTMENT_COST: ResourceAmounts = { influence: 10 };
export const POOL_SIZE = 4;

const ORIGINS: Readonly<Record<AttributeId, readonly OriginId[]>> = {
  administration: ["scribeHall", "oldQuarter"],
  diplomacy: ["caravanHouse", "lakePeople"],
  military: ["frontierPost", "oldQuarter"],
  scholarship: ["starReaders", "masonGuild"],
  charisma: ["templeSchool", "lakePeople"],
};

/** Complète la liste des candidats. Une maison célèbre attire de meilleurs serviteurs. */
export function refreshCandidates(dynasty: Dynasty, seed: string, week: number): Dynasty {
  const random = dynastyRandom(seed, `candidates-${week}`);
  // Les plus anciens candidats se lassent d'attendre, un par saison.
  const waiting = dynasty.candidates.filter((id) => isAlive(characterOf(dynasty, id)));
  let next: Dynasty = { ...dynasty, candidates: waiting.length >= POOL_SIZE ? waiting.slice(1) : waiting };
  const vacant = COURT_ROLES.filter((role) => next.court[role] === null);
  while (next.candidates.length < POOL_SIZE) {
    const role = random.pick(vacant.length > 0 && random.chance(0.7) ? vacant : COURT_ROLES);
    const focus = ROLE_ATTRIBUTE[role];
    const [person, counted] = createAdult(next, random, week, {
      age: random.int(24, 52), focus, origin: random.pick(ORIGINS[focus]), strength: housePrestige(next) >= 120 && random.chance(0.5) ? 1 : 0,
    });
    next = { ...addCharacters(counted, person), candidates: [...counted.candidates, person.id] };
  }
  return next;
}

/** Qui peut servir : les candidats, les grandes maisons et les adultes de la famille qui n'ont pas encore de charge. */
export function eligibleCourtiers(dynasty: Dynasty, week: number, servants: readonly Character[] = []): readonly Character[] {
  const ruler = rulerOf(dynasty);
  const relatives = everyone(dynasty).filter(
    (person) => isAlive(person) && person.id !== ruler.id && person.id !== dynasty.regentId && isAdult(person, week) && !roleOf(dynasty, person.id) &&
      !hasReigned(dynasty, person.id) && isRelative(dynasty, person),
  );
  return [...dynasty.candidates.map((id) => characterOf(dynasty, id)).filter(isAlive), ...relatives,
    // Les grandes maisons servent aussi le trône.
    ...servants.filter((person) => !roleOf(dynasty, person.id) && person.id !== dynasty.regentId && !dynasty.candidates.includes(person.id) && !relatives.includes(person)),
  ];
}

export type AppointmentRefusal = { reason: "occupied" } | { reason: "unavailable" } | { reason: "resources"; missing: ResourceAmounts };

export function checkAppointment(campaign: Campaign, role: CourtRole, id: CharacterId): AppointmentRefusal | null {
  const { dynasty, stocks, day } = campaign;
  if (dynasty.court[role]) return { reason: "occupied" };
  if (isTravelling(campaign, id) || !eligibleCourtiers(dynasty, weekOf(day), houseServants(campaign)).some((person) => person.id === id)) return { reason: "unavailable" };
  const missing = missingFor(stocks, APPOINTMENT_COST);
  return missing && { reason: "resources", missing };
}

export function appoint(campaign: Campaign, role: CourtRole, id: CharacterId): { ok: true; campaign: Campaign } | { ok: false; refusal: AppointmentRefusal } {
  const refusal = checkAppointment(campaign, role, id);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  const paid = spend(campaign, APPOINTMENT_COST, "fortune");
  const { dynasty } = paid;
  const seated: Dynasty = { ...dynasty, court: { ...dynasty.court, [role]: id }, candidates: dynasty.candidates.filter((other) => other !== id) };
  return { ok: true, campaign: withDynasty(paid, record(changeOpinion(seated, id, 15), week, "appointed", 2, [id], role)) };
}

/** Un renvoi blesse la personne et inquiète un peu les autres. */
export function dismiss(campaign: Campaign, role: CourtRole): Campaign {
  const { dynasty } = campaign;
  const id = dynasty.court[role];
  if (!id) return campaign;
  let next: Dynasty = { ...dynasty, court: { ...dynasty.court, [role]: null } };
  next = changeOpinion(next, id, -35);
  for (const other of courtiersOf(next)) next = changeOpinion(next, other.id, -4);
  return withDynasty(campaign, record(next, weekOf(campaign.day), "dismissed", 2, [id], role));
}

/**
 * Oublie les inconnus que rien ne rattache plus à l'histoire. La famille, la cour et toute
 * personne citée dans la chronique restent.
 */
export function forgetStrangers(dynasty: Dynasty, remembered: readonly CharacterId[] = []): Dynasty {
  const kept = new Set<CharacterId>([
    ...remembered,
    ...COURT_ROLES.flatMap((role) => dynasty.court[role] ?? []), ...dynasty.candidates, ...dynasty.suitors, ...(dynasty.regentId ? [dynasty.regentId] : []),
    ...Object.values(dynasty.decision?.cast ?? {}), ...dynasty.followUps.flatMap(({ cast }) => Object.values(cast)),
    ...dynasty.chronicle.flatMap(({ who }) => who), ...dynasty.reigns.map(({ rulerId }) => rulerId),
    ...(dynasty.succession?.options.flatMap(({ characterId, regentId }) => [characterId, ...(regentId ? [regentId] : [])]) ?? []),
  ]);
  for (const { royal, parents, spouse } of everyone(dynasty)) {
    if (!royal) continue;
    parents.forEach((id) => kept.add(id));
    if (spouse) kept.add(spouse);
  }
  const left = Object.values(dynasty.characters).filter(({ id, royal }) => royal || kept.has(id));
  if (left.length === Object.keys(dynasty.characters).length) return dynasty;
  // Un lien vers une personne oubliée s'efface avec elle.
  const ids = new Set(left.map(({ id }) => id));
  const characters = Object.fromEntries(left.map((person) => {
    const { id, spouse, parents } = person;
    const isWhole = (spouse === null || ids.has(spouse)) && parents.every((parent) => ids.has(parent));
    return [id, isWhole ? person : { ...person, spouse: spouse !== null && ids.has(spouse) ? spouse : null, parents: parents.filter((parent) => ids.has(parent)) }] as const;
  }));
  return { ...dynasty, characters };
}
