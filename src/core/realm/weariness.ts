import type { KingdomId, Realm, WearinessCause } from "@/core/types";
import { editKingdom } from "./edit";
import { GOVERNMENTS } from "./governments";
import { clamp, kingdomOf, openWars, standingKingdoms, sum } from "./query";

const PEAK = 45;

export const wearinessOf = (realm: Realm, id: KingdomId): number => clamp(Math.round(sum(Object.values(kingdomOf(realm, id).weariness))), 0, 100);

/** La guerre pèse : pertes, durée, terres occupées, dépenses et échecs. */
export function tire(realm: Realm, id: KingdomId, cause: WearinessCause, amount: number): Realm {
  const { weariness, government } = kingdomOf(realm, id);
  const weight = id === realm.playerId ? 1 : 1 + GOVERNMENTS[government].weariness / 100;
  return editKingdom(realm, id, { weariness: { ...weariness, [cause]: clamp(Math.round((weariness[cause] + amount * weight) * 10) / 10, 0, PEAK) } });
}

/** Chaque semaine de guerre use un peu ; la paix repose vite. */
export function driftWeariness(realm: Realm): Realm {
  let next = realm;
  for (const { id, weariness } of standingKingdoms(realm)) {
    const wars = openWars(realm, id);
    if (wars.length > 0) {
      const occupied = Object.values(realm.lands).filter(({ ownerId, occupierId }) => ownerId === id && occupierId).length;
      next = tire(tire(tire(next, id, "duration", 0.5 * wars.length), id, "occupation", occupied * 0.7), id, "cost", 0.15);
    } else if (sum(Object.values(weariness)) > 0) {
      next = editKingdom(next, id, { weariness: Object.fromEntries(Object.entries(weariness).map(([cause, value]) => [cause, Math.max(0, Math.round((value * 0.96 - 0.3) * 10) / 10)])) as typeof weariness });
    }
  }
  return next;
}
