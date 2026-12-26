import { DECIMALS } from "@/core/economy";
import type { ResourceId } from "@/core/types";
import { en, type Messages } from "./en";
import { fr } from "./fr/fr";
import { live, localeNow } from "./language";

/** Textes de l'interface, dans la langue que le joueur a choisie. */
export const t: Messages = live(en, fr);

/** Un nombre s'écrit à la façon de la langue active ; chaque réglage n'est fabriqué qu'une fois. */
const numbers = (options: Intl.NumberFormatOptions) => {
  const made = new Map<string, Intl.NumberFormat>();
  return (value: number): string => {
    const locale = localeNow();
    let format = made.get(locale);
    if (!format) { format = new Intl.NumberFormat(locale, options); made.set(locale, format); }
    return format.format(value);
  };
};
const integer = numbers({ maximumFractionDigits: 0 });
const signed = numbers({ maximumFractionDigits: 0, signDisplay: "exceptZero" });
const tenth = numbers({ maximumFractionDigits: 1 });
const signedTenth = numbers({ maximumFractionDigits: 1, signDisplay: "exceptZero" });

export const formatNumber = integer;
export const formatSigned = signed;

/** Variation lente, au dixième. */
export const formatPace = signedTenth;

/** Mesure au dixième, sans signe. */
export const formatTenth = tenth;

/** Quantité d'une ressource : les cristaux se comptent au dixième. */
export const formatAmount = (id: ResourceId, value: number) => (DECIMALS[id] > 0 ? tenth : integer)(value);
export const formatChange = (id: ResourceId, value: number) => (DECIMALS[id] > 0 ? signedTenth : signed)(value);

export const formatPrice = numbers({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatRate = numbers({ minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" });
