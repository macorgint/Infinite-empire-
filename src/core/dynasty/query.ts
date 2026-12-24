import type { Character, CharacterId, CourtRole, Dynasty, Reign } from "@/core/types";

export const COURT_ROLES: readonly CourtRole[] = ["vizier", "priest", "treasurer", "architect", "commander", "scholar"];

export function characterOf({ characters }: Dynasty, id: CharacterId): Character {
  const character = characters[id];
  if (!character) throw new Error(`Personnage inconnu : ${id}`);
  return character;
}

export const isAlive = ({ deathWeek }: Character): boolean => deathWeek === null;
export const everyone = ({ characters }: Dynasty): readonly Character[] => Object.values(characters);

export const reignOf = ({ reigns }: Dynasty): Reign => reigns.at(-1)!;
export const rulerOf = (dynasty: Dynasty): Character => characterOf(dynasty, reignOf(dynasty).rulerId);
/** Pendant une minorité, c'est le régent qui gouverne. */
export const governorOf = (dynasty: Dynasty): Character => (dynasty.regentId ? characterOf(dynasty, dynasty.regentId) : rulerOf(dynasty));

/** Enfants, de l'aîné au plus jeune. */
export const childrenOf = (dynasty: Dynasty, id: CharacterId): readonly Character[] =>
  everyone(dynasty).filter(({ parents }) => parents.includes(id)).sort((a, b) => a.birthWeek - b.birthWeek || a.id.localeCompare(b.id));

export const siblingsOf = (dynasty: Dynasty, { id, parents }: Character): readonly Character[] =>
  everyone(dynasty)
    .filter((other) => other.id !== id && other.parents.some((parent) => parents.includes(parent)))
    .sort((a, b) => a.birthWeek - b.birthWeek || a.id.localeCompare(b.id));

export const roleOf = ({ court }: Dynasty, id: CharacterId): CourtRole | null => COURT_ROLES.find((role) => court[role] === id) ?? null;
export const courtiersOf = (dynasty: Dynasty): readonly Character[] =>
  COURT_ROLES.flatMap((role) => dynasty.court[role] ?? []).map((id) => characterOf(dynasty, id));

export const hasReigned = ({ reigns }: Dynasty, id: CharacterId): boolean => reigns.some(({ rulerId }) => rulerId === id);

/** De la famille : sang royal, conjoint d'une personne de sang royal, ou parent d'un enfant royal. */
export const isRelative = (dynasty: Dynasty, { id, royal, spouse }: Character): boolean =>
  royal || (spouse !== null && dynasty.characters[spouse]?.royal === true) || everyone(dynasty).some((other) => other.royal && other.parents.includes(id));

/** Famille vivante, souverain exclu. */
export function livingFamily(dynasty: Dynasty): readonly Character[] {
  const ruler = rulerOf(dynasty);
  return everyone(dynasty).filter((character) => isAlive(character) && character.id !== ruler.id && isRelative(dynasty, character));
}

export type Kinship =
  | "ruler" | "formerRuler" | "consort" | "child" | "grandchild" | "sibling" | "parent" | "niece" | "kin" | "inLaw" | "courtier" | "suitor" | "stranger";

/** Lien avec le souverain régnant, déduit des identifiants de parenté. */
export function kinshipOf(dynasty: Dynasty, character: Character): Kinship {
  const ruler = rulerOf(dynasty);
  const { id, parents, royal } = character;
  if (id === ruler.id) return "ruler";
  if (id === ruler.spouse) return "consort";
  if (parents.includes(ruler.id)) return "child";
  if (ruler.parents.includes(id)) return "parent";
  if (parents.some((parent) => dynasty.characters[parent]?.parents.includes(ruler.id))) return "grandchild";
  if (parents.some((parent) => ruler.parents.includes(parent))) return "sibling";
  if (parents.some((parent) => dynasty.characters[parent]?.parents.some((elder) => ruler.parents.includes(elder)))) return "niece";
  if (hasReigned(dynasty, id)) return "formerRuler";
  if (royal) return "kin";
  if (isRelative(dynasty, character)) return "inLaw";
  if (roleOf(dynasty, id)) return "courtier";
  return dynasty.suitors.includes(id) ? "suitor" : "stranger";
}

/** Numéro royal : le deuxième souverain d'un même nom est « II ». */
export function regnalNumber(dynasty: Dynasty, reign: Reign): number {
  const { name } = characterOf(dynasty, reign.rulerId);
  const rank = dynasty.reigns.indexOf(reign);
  return dynasty.reigns.slice(0, rank + 1).filter(({ rulerId }) => characterOf(dynasty, rulerId).name === name).length;
}

