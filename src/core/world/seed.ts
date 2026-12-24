import { Random } from "./random";

/** Sans caractères ambigus (0/O, 1/I), pour pouvoir recopier une graine à la main. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MAX_SEED_LENGTH = 32;

/** Deux saisies qui ne diffèrent que par la casse ou les espaces donnent le même monde. */
export function normalizeSeed(input: string): string {
  return input.normalize("NFKC").trim().replace(/\s+/g, " ").toUpperCase().slice(0, MAX_SEED_LENGTH).trim();
}

/** Graine neuve, tirée une seule fois au début d'une partie. */
export function createSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const letters = [...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join("");
  return `${letters.slice(0, 4)}-${letters.slice(4)}`;
}

/**
 * Chaque système tire ses nombres dans sa propre suite : ajouter un tirage aux
 * ressources, par exemple, ne déplace pas les montagnes.
 */
export const randomFor = (seed: string, system: string) => new Random(`${seed}/${system}`);
