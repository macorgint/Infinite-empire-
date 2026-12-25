import type { Campaign } from "@/core/types";
import { TECHNOLOGIES } from "./technologies";

/** Techniques que maîtriserait un royaume étranger, estimées d'après son âge, son souverain et ses villes. */
export function foreignLearning({ realm, day }: Campaign, kingdomId: string): number {
  const kingdom = realm.kingdoms[kingdomId]!;
  const seat = realm.lands[kingdom.capitalId]!;
  const pace = 0.5 + (kingdom.ruler?.attributes.scholarship ?? 4) * 0.06 + seat.development * 0.08;
  return Math.min(TECHNOLOGIES.length - 8, Math.floor((day / 90) * pace));
}
