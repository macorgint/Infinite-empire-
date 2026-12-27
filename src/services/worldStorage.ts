import type { World } from "@/core/types";
import { GENERATOR_VERSION, WORLD_FORMAT, decodeWorld, encodeWorld, type WorldDocument } from "@/core/world";

/**
 * Sauvegarde locale, dans le navigateur. Le monde entier est enregistré, et pas
 * seulement sa graine : une mise à jour du générateur ne modifie pas une partie en cours.
 * Pour passer à Supabase, il suffira d'envoyer le même document dans une colonne `jsonb`.
 */
const KEY = "infinite-empire.world";
/** Copie d'un monde d'avant les cases hexagonales, gardée telle quelle avant sa conversion. */
const BEFORE_HEXES_KEY = "infinite-empire.world.before-hexes";
const DAMAGED_KEY = "infinite-empire.world.damaged";

export type SavedWorld =
  /** `isConverted` : monde d'avant les cases, converti sans rien tirer à nouveau. `mayReplace` : sa copie est à l'abri. */
  | { kind: "world"; world: World; isConverted: boolean; mayReplace: boolean }
  /** La graine suffit à refaire le monde : `migrated` si la sauvegarde date d'avant Memphis. */
  | { kind: "regenerate"; seed: string; migrated: boolean };

/** Renvoie faux si le navigateur refuse l'écriture (navigation privée, stockage plein). */
export function saveWorld(world: World): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(encodeWorld(world)));
    return true;
  } catch (error) {
    console.warn("Le monde n'a pas pu être sauvegardé", error);
    return false;
  }
}

export function loadWorld(): SavedWorld | null {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch (error) {
    console.warn("La sauvegarde est inaccessible", error);
  }
  if (text === null) return null;
  const seed = /"seed":"([^"\\]+)"/.exec(text)?.[1];
  const format = Number(/"format":(\d+)/.exec(text)?.[1]);
  // Le premier format date d'avant toute mécanique de jeu : aucune partie n'est perdue.
  // La graine donne un monde neuf, avec le générateur du moment.
  if (seed && format === 1) return { kind: "regenerate", seed, migrated: true };
  try {
    const world = decodeWorld(JSON.parse(text) as WorldDocument);
    const isConverted = format < WORLD_FORMAT;
    return { kind: "world", world, isConverted, mayReplace: isConverted && keepCopy(BEFORE_HEXES_KEY, text) };
  } catch (error) {
    console.warn("La sauvegarde est abîmée", error);
    keepCopy(DAMAGED_KEY, text);
    // Avec le même générateur, la graine suffit à retrouver exactement le même monde.
    const version = Number(/"generatorVersion":(\d+)/.exec(text)?.[1]);
    return seed && version === GENERATOR_VERSION ? { kind: "regenerate", seed, migrated: false } : null;
  }
}

/** Une sauvegarde illisible ou convertie est mise de côté, jamais effacée. Faux si la place manque. */
function keepCopy(key: string, text: string): boolean {
  try {
    localStorage.setItem(key, text);
    return true;
  } catch (error) {
    console.warn("La sauvegarde n'a pas pu être copiée", error);
    return false;
  }
}
