import type { Campaign } from "@/core/types";

/** Techniques que maîtrise vraiment un royaume étranger. */
export const foreignLearning = ({ realm }: Pick<Campaign, "realm">, kingdomId: string): number => realm.kingdoms[kingdomId]!.techs.length;
/** Savoir qu'un royaume avait au même âge avant que chaque cour ne tienne ses propres travaux. */
export function formerLearning({ realm, day }: Pick<Campaign, "realm" | "day">, kingdomId: string): number {
  const kingdom = realm.kingdoms[kingdomId]!;
  const pace = 0.5 + (kingdom.ruler?.attributes.scholarship ?? 4) * 0.06 + realm.lands[kingdom.capitalId]!.development * 0.08;
  return Math.min(44, Math.floor((day / 90) * pace));
}
