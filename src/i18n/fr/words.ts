/* Petits accords du français, pour les noms que le jeu glisse dans une phrase. */

/** « de » ou « d' » devant un nom. */
export const de = (name: string): string => (/^[aeiouyàâäéèêëîïôöûüœh]/i.test(name) ? `d'${name}` : `de ${name}`);
/** « que » ou « qu' » devant un nom. */
export const que = (name: string): string => (/^[aeiouyàâäéèêëîïôöûüœh]/i.test(name) ? `qu'${name}` : `que ${name}`);
/** Accord en nombre : zéro et un sont au singulier. */
export const nb = (count: number, one: string, many = `${one}s`): string => `${count} ${Math.abs(count) < 2 ? one : many}`;
export const jours = (count: number): string => nb(count, "jour");
export const semaines = (count: number): string => nb(count, "semaine");
/** Quantité déjà signée, montrée sans son signe plus. */
export const plain = (amount: string): string => amount.replace("+", "");
/** Première lettre en majuscule, pour ouvrir une phrase. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
