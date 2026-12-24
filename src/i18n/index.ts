import { en, type Messages } from "./en";

/** Langue active. Pour traduire le jeu, fournir ici un autre objet `Messages`. */
export const t: Messages = en;

const integer = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0 });
const signed = new Intl.NumberFormat(t.locale, {
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

export const formatNumber = (value: number) => integer.format(value);
export const formatSigned = (value: number) => signed.format(value);
