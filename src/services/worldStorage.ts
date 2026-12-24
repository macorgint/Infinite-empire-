import type { World } from "@/core/types";
import { GENERATOR_VERSION, WORLD_FORMAT, decodeWorld, encodeWorld, type WorldDocument } from "@/core/world";

/**
 * Sauvegarde locale, dans le navigateur. Le monde entier est enregistré, et pas
 * seulement sa graine : une mise à jour du générateur ne modifie pas une partie en cours.
 * Pour passer à Supabase, il suffira d'envoyer le même document dans une colonne `jsonb`.
 */
const KEY = "infinite-empire.world";
const DAMAGED_KEY = "infinite-empire.world.damaged";

export type SavedWorld =
  | { kind: "world"; world: World }
  /** La graine suffit à refaire le monde : `migrated` si la sauvegarde date d'avant Memses. */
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
  // Le premier format date d'avant toute mécanique de jeu : rien n'est perdu, et la même
  // graine redonne le même relief. Seules les puissances sont redistribuées.
  if (seed && format === 1 && WORLD_FORMAT === 2) return { kind: "regenerate", seed, migrated: true };
  try {
    return { kind: "world", world: decodeWorld(JSON.parse(text) as WorldDocument) };
  } catch (error) {
    console.warn("La sauvegarde est abîmée", error);
    keepDamaged(text);
    // Avec le même générateur, la graine suffit à retrouver exactement le même monde.
    const version = Number(/"generatorVersion":(\d+)/.exec(text)?.[1]);
    return seed && version === GENERATOR_VERSION ? { kind: "regenerate", seed, migrated: false } : null;
  }
}

/** Une sauvegarde illisible est mise de côté, jamais effacée. */
function keepDamaged(text: string): void {
  try {
    localStorage.setItem(DAMAGED_KEY, text);
  } catch (error) {
    console.warn("La sauvegarde abîmée n'a pas pu être copiée", error);
  }
}
