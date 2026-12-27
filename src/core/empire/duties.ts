import { weekOf } from "@/core/calendar";
import { everyone, isAlive, isRelative, reignOf, roleOf } from "@/core/dynasty/query";
import { isAdult } from "@/core/dynasty/time";
import type { Campaign, Character, CharacterId } from "@/core/types";

/** Vrai si cette personne est loin de Memses, à la tête d'une expédition. */
export const isTravelling = ({ exploration }: Pick<Campaign, "exploration">, id: CharacterId): boolean => exploration.expeditions.some(({ leaderId, stage }) => leaderId === id && stage !== "back");

/** Personnes dont un autre système garde le nom : elles ne s'oublient pas, même parties de la cour. */
export const rememberedPeople = ({ exploration, research, families, trade, covert, story, lineage }: Campaign): readonly CharacterId[] => [
  ...lineage.affairs.flatMap(({ a, b }) => [a, b]), ...lineage.hidden.flatMap(({ childId, parentId, otherId }) => [childId, parentId, otherId]), ...lineage.marriages.flatMap(({ personId, partnerId }) => [personId, partnerId]),
  ...lineage.vows.map(({ characterId }) => characterId), ...lineage.unions.map(({ holderId }) => holderId), ...lineage.openings.flatMap(({ claimants }) => claimants),
  ...story.tales.flatMap(({ cast }) => cast.characterId ?? []), ...story.legacies.flatMap(({ cast }) => cast.characterId ?? []),
  ...Object.values(families.houses).flatMap(({ members, founderId, headId }) => [...members, founderId, headId]), ...families.proposals.map(({ personId }) => personId),
  ...families.matters.flatMap(({ cast }) => Object.values(cast)), ...families.plots.flatMap(({ instigatorId, targetId }) => [instigatorId, ...(targetId ? [targetId] : [])]), ...Object.values(families.education).flatMap(({ mentorId, grade }) => (mentorId && !grade ? [mentorId] : [])),
  ...exploration.expeditions.map(({ leaderId }) => leaderId), ...exploration.records.flatMap(({ by }) => by ?? []), ...exploration.discoveries.flatMap(({ by }) => by ?? []), ...research.team,
  ...trade.routes.flatMap(({ merchantId }) => merchantId ?? []), ...trade.offers.flatMap(({ merchantId }) => merchantId ?? []), ...Object.keys(trade.merchants),
  ...covert.operations.flatMap(({ agentId }) => agentId ?? []), ...covert.incidents.flatMap(({ agentId }) => agentId ?? []), ...Object.keys(covert.detained),
];

/** Ce qui occupe déjà une personne : elle ne peut pas être à deux endroits. */
export type Duty = "ruler" | "regent" | "office" | "governor" | "commander" | "expedition" | "research" | "merchant" | "detained" | "abroad";

export function dutyOf({ dynasty, realm, exploration, research, trade, covert, lineage }: Campaign, id: CharacterId): Duty | null {
  if (reignOf(dynasty).rulerId === id) return "ruler";
  // Un parent couronné ailleurs vit dans son royaume.
  if (lineage.unions.some(({ holderId, kind, ended }) => ended === null && kind === "kinThrone" && holderId === id)) return "abroad";
  if (dynasty.regentId === id) return "regent";
  if (isTravelling({ exploration }, id)) return "expedition";
  if (covert.detained[id] !== undefined) return "detained";
  if (trade.routes.some(({ merchantId }) => merchantId === id) || covert.operations.some(({ agentId }) => agentId === id)) return "merchant";
  if (roleOf(dynasty, id)) return "office";
  if (Object.values(realm.armies).some(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId === id)) return "commander";
  return Object.values(realm.lands).some(({ ownerId, governorId }) => ownerId === realm.playerId && governorId === id) ? "governor" : research.team.includes(id) ? "research" : null;
}

export const isHouseMember = ({ families }: Pick<Campaign, "families">, id: CharacterId): boolean => Object.values(families.houses).some(({ members }) => members.includes(id));
/** Adultes vivants des grandes maisons, prêts à servir. */
export const houseServants = ({ dynasty, families, day }: Campaign): readonly Character[] =>
  Object.values(families.houses).flatMap(({ members }) => members.flatMap((id) => dynasty.characters[id] ?? [])).filter((person) => isAlive(person) && isAdult(person, weekOf(day)));
/** Personnes dont le trône négocie le mariage : elles ne se marient pas d'elles-mêmes. */
export const promisedPeople = ({ families }: Campaign): readonly CharacterId[] => families.proposals.map(({ personId }) => personId);

/** Adultes au service de la maison : famille, candidats, cour et grandes maisons. */
export function retinueOf({ dynasty, families, day }: Campaign): readonly Character[] {
  const week = weekOf(day);
  const known = new Set([...dynasty.candidates, ...Object.values(dynasty.court), ...Object.values(families.houses).flatMap(({ members }) => members)]);
  return everyone(dynasty).filter((person) => isAlive(person) && isAdult(person, week) && person.homeland === null && (known.has(person.id) || isRelative(dynasty, person)));
}

export const availablePeople = (campaign: Campaign): readonly Character[] => retinueOf(campaign).filter(({ id }) => dutyOf(campaign, id) === null);
