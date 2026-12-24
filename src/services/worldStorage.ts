import type { World } from "@/core/types";
import { GENERATOR_VERSION, decodeWorld, encodeWorld, generateWorld, type WorldDocument } from "@/core/world";

/**
 * Sauvegarde locale, dans le navigateur. Le monde entier est enregistré, et pas
 * seulement sa graine : une mise à jour du générateur ne modifie pas une partie en cours.
 * Pour passer à Supabase, il suffira d'envoyer le même document dans une colonne `jsonb`.
 */
const KEY = "infinite-empire.world";
const DAMAGED_KEY = "infinite-empire.world.damaged";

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

export function loadWorld(): World | null {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch (error) {
    console.warn("La sauvegarde est inaccessible", error);
  }
  if (text === null) return null;
  try {
    return decodeWorld(JSON.parse(text) as WorldDocument);
  } catch (error) {
    console.warn("La sauvegarde est abîmée", error);
    keepDamaged(text);
    const recovered = recover(text);
    if (recovered) saveWorld(recovered);
    return recovered;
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

/** Avec le même générateur, la graine suffit à retrouver exactement le même monde. */
function recover(text: string): World | null {
  const seed = /"seed":"([^"\\]+)"/.exec(text)?.[1];
  const version = Number(/"generatorVersion":(\d+)/.exec(text)?.[1]);
  return seed && version === GENERATOR_VERSION ? generateWorld(seed) : null;
}
