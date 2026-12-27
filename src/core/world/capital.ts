/**
 * Seul endroit où changer le nom de la capitale et de sa province : il est le même dans tous les mondes,
 * tous les textes le lisent ici, et les parties sauvegardées le reçoivent à la lecture.
 */
export const CAPITAL_NAME = "Memphis";

/** Tous les noms que la capitale a portés. Aucun autre lieu ne les reçoit. */
export const CAPITAL_NAMES: readonly string[] = ["Memses", "Memphis"];

/** Remplace dans un document sauvegardé les anciens noms de la capitale par celui d'aujourd'hui. */
export const renameCapital = (text: string): string =>
  CAPITAL_NAMES.reduce((renamed, name) => (name === CAPITAL_NAME ? renamed : renamed.replaceAll(name, CAPITAL_NAME)), text);
