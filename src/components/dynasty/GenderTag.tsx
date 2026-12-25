import type { Character } from "@/core/types";
import { t } from "@/i18n";

/** Le genre enregistré de la personne, écrit en toutes lettres. */
export const GenderTag = ({ person: { gender } }: { person: Pick<Character, "gender"> }) => <span className="gender-tag">{t.dynasty.gender(gender)}</span>;
