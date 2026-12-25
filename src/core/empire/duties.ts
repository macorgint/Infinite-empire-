import { weekOf } from "@/core/calendar";
import { everyone, isAlive, isRelative, reignOf, roleOf } from "@/core/dynasty/query";
import { isAdult } from "@/core/dynasty/time";
import type { Campaign, Character, CharacterId } from "@/core/types";

/** Vrai si cette personne est loin de Memses, à la tête d'une expédition. */
export const isTravelling = ({ exploration }: Pick<Campaign, "exploration">, id: CharacterId): boolean => exploration.expeditions.some(({ leaderId, stage }) => leaderId === id && stage !== "back");

/** Personnes dont un autre système garde le nom : elles ne s'oublient pas, même parties de la cour. */
export const rememberedPeople = ({ exploration, research }: Campaign): readonly CharacterId[] => [
  ...exploration.expeditions.map(({ leaderId }) => leaderId), ...exploration.records.flatMap(({ by }) => by ?? []), ...exploration.discoveries.flatMap(({ by }) => by ?? []), ...research.team,
];

/** Ce qui occupe déjà une personne : elle ne peut pas être à deux endroits. */
export type Duty = "ruler" | "regent" | "office" | "governor" | "commander" | "expedition";

export function dutyOf({ dynasty, realm, exploration }: Campaign, id: CharacterId): Duty | null {
  if (reignOf(dynasty).rulerId === id) return "ruler";
  if (dynasty.regentId === id) return "regent";
  if (isTravelling({ exploration }, id)) return "expedition";
  if (roleOf(dynasty, id)) return "office";
  if (Object.values(realm.armies).some(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId === id)) return "commander";
  return Object.values(realm.lands).some(({ ownerId, governorId }) => ownerId === realm.playerId && governorId === id) ? "governor" : null;
}

/** Adultes au service de la maison : famille, candidats, cour et grandes maisons. */
export function retinueOf({ dynasty, day }: Campaign): readonly Character[] {
  const week = weekOf(day);
  const known = new Set([...dynasty.candidates, ...Object.values(dynasty.court)]);
  return everyone(dynasty).filter((person) => isAlive(person) && isAdult(person, week) && person.homeland === null && (known.has(person.id) || isRelative(dynasty, person)));
}

export const availablePeople = (campaign: Campaign): readonly Character[] => retinueOf(campaign).filter(({ id }) => dutyOf(campaign, id) === null);
