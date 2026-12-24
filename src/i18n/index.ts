import { DECIMALS } from "@/core/economy";
import type { ResourceId } from "@/core/types";
import { en, type Messages } from "./en";

/** Langue active. Pour traduire le jeu, fournir ici un autre objet `Messages`. */
export const t: Messages = en;

const integer = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0 });
const signed = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0, signDisplay: "exceptZero" });
const tenth = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 1 });
const signedTenth = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const hundredth = new Intl.NumberFormat(t.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signedHundredth = new Intl.NumberFormat(t.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" });

export const formatNumber = (value: number) => integer.format(value);
export const formatSigned = (value: number) => signed.format(value);

/** Variation lente, au dixième. */
export const formatPace = (value: number) => signedTenth.format(value);

/** Mesure au dixième, sans signe. */
export const formatTenth = (value: number) => tenth.format(value);

/** Quantité d'une ressource : les cristaux se comptent au dixième. */
export const formatAmount = (id: ResourceId, value: number) => (DECIMALS[id] > 0 ? tenth : integer).format(value);
export const formatChange = (id: ResourceId, value: number) => (DECIMALS[id] > 0 ? signedTenth : signed).format(value);

export const formatPrice = (value: number) => hundredth.format(value);
export const formatRate = (value: number) => signedHundredth.format(value);
