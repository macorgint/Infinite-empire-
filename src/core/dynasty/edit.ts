import type { Campaign, Character, CharacterId, ChronicleEntry, ChronicleKind, ChronicleSubject, Dynasty, Reign } from "@/core/types";
import { characterOf, reignOf } from "./query";

/** Modifications élémentaires, toujours par copie : l'état précédent reste intact. */
export const withDynasty = (campaign: Campaign, dynasty: Dynasty): Campaign => (dynasty === campaign.dynasty ? campaign : { ...campaign, dynasty });

export const addCharacters = (dynasty: Dynasty, ...added: readonly Character[]): Dynasty => ({
  ...dynasty,
  characters: { ...dynasty.characters, ...Object.fromEntries(added.map((character) => [character.id, character])) },
});

export const editCharacter = (dynasty: Dynasty, id: CharacterId, patch: Partial<Character>): Dynasty =>
  addCharacters(dynasty, { ...characterOf(dynasty, id), ...patch });

export const editReign = (dynasty: Dynasty, patch: Partial<Reign>): Dynasty => ({
  ...dynasty,
  reigns: [...dynasty.reigns.slice(0, -1), { ...reignOf(dynasty), ...patch }],
});

/** Réserve un identifiant qui ne servira jamais deux fois. */
export const takeId = (dynasty: Dynasty, prefix: string): [string, Dynasty] => [`${prefix}-${dynasty.nextId}`, { ...dynasty, nextId: dynasty.nextId + 1 }];

/** Inscrit un moment dans l'histoire du règne en cours. */
export function record(
  dynasty: Dynasty, week: number, kind: ChronicleKind, weight: ChronicleEntry["weight"], who: readonly CharacterId[] = [], detail: string | null = null, about?: ChronicleSubject,
): Dynasty {
  const [id, next] = takeId(dynasty, "entry");
  return { ...next, chronicle: [...next.chronicle, { id, week, reignId: reignOf(next).id, kind, weight, who, detail, ...(about && { about }) }] };
}
