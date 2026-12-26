import { activeTreaties, areAtWar, involves, overlordOf, treatyBetween } from "@/core/realm/query";
import { isRival, scoreBetween } from "@/core/realm/relations";
import type { Campaign, KingdomId, StandingId } from "@/core/types";
import { DEPENDENT_FROM, dependencyOf } from "./dependency";
import { sharedBlocs } from "./state";

export type StandingReason = "war" | "vassal" | "overlord" | "alliance" | "rivalry" | "bloc" | "accord" | "agreements" | "dependency" | "score";
export interface Standing { id: StandingId; reason: StandingReason; score: number }

export const STANDINGS: readonly StandingId[] = ["allied", "partner", "dependent", "friendly", "neutral", "tense", "rival", "hostile"];
const COOPERATION = new Set(["trade", "science", "defensivePact", "militaryAccess"]);

/**
 * Position d'un royaume envers un autre. Les actes passent avant l'humeur : une guerre, une alliance,
 * une dépendance ou une rivalité déclarée disent plus qu'une note.
 */
export function standingOf(campaign: Campaign, viewer: KingdomId, other: KingdomId): Standing {
  const { realm } = campaign;
  const score = scoreBetween(campaign, viewer, other);
  const is = (id: StandingId, reason: StandingReason): Standing => ({ id, reason, score });
  if (areAtWar(realm, viewer, other)) return is("hostile", "war");
  if (overlordOf(realm, other) === viewer) return is("dependent", "vassal");
  if (overlordOf(realm, viewer) === other) return is("allied", "overlord");
  if (treatyBetween(realm, viewer, other, "alliance")) return is("allied", "alliance");
  if (isRival(realm, viewer, other)) return is("rival", "rivalry");
  if (score <= -38) return is("hostile", "score");
  if ((viewer === realm.playerId && dependencyOf(campaign, other).score >= DEPENDENT_FROM) || (other === realm.playerId && dependencyOf(campaign, viewer).score >= DEPENDENT_FROM)) return is("dependent", "dependency");
  if (score >= 10) {
    if (sharedBlocs(campaign, viewer, other).length > 0) return is("partner", "bloc");
    if ([viewer, other].includes(realm.playerId) && campaign.statecraft.accords.some(({ kingdomId, kind, until }) => kind === "partnership" && until > campaign.day && (kingdomId === viewer || kingdomId === other))) return is("partner", "accord");
    if (activeTreaties(realm, viewer).filter((treaty) => involves(treaty, other) && COOPERATION.has(treaty.kind)).length >= 2) return is("partner", "agreements");
  }
  return is(score >= 20 ? "friendly" : score > -14 ? "neutral" : "tense", "score");
}
