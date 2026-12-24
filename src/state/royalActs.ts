import { weekOf } from "@/core/calendar";
import {
  abdicate, answerDecision, appoint, declineSuitors, designateHeir, dismiss, grantFavour, improveRuler, inviteSuitors, marry, resolveSuccession, setStudy,
  withDynasty, type AppointmentRefusal, type ChoiceRefusal, type FavourRefusal, type Improvement, type Luck, type MarriageRefusal,
} from "@/core/dynasty";
import type { AttributeId, Campaign, CharacterId, CourtRole, DecisionId } from "@/core/types";

/** Tout ce que le joueur peut ordonner à sa maison. */
export type RoyalAct =
  | { kind: "improve"; improvement: Improvement }
  | { kind: "decide"; id: DecisionId; choice: string }
  | { kind: "crown"; id: CharacterId }
  | { kind: "abdicate" }
  | { kind: "designate"; id: CharacterId }
  | { kind: "invite" }
  | { kind: "decline" }
  | { kind: "marry"; id: CharacterId }
  | { kind: "appoint"; role: CourtRole; id: CharacterId }
  | { kind: "dismiss"; role: CourtRole }
  | { kind: "favour"; id: CharacterId }
  | { kind: "study"; id: CharacterId; subject: AttributeId | null };

export type RoyalRefusal = ChoiceRefusal | AppointmentRefusal | MarriageRefusal | FavourRefusal;
type RoyalResult = { ok: true; campaign: Campaign; luck?: Luck } | { ok: false; refusal: RoyalRefusal };

/** Exécute un ordre royal. Un ordre devenu sans objet rend la partie telle quelle. */
export function execute(campaign: Campaign, act: RoyalAct): RoyalResult {
  const done = (next: Campaign): RoyalResult => ({ ok: true, campaign: next });
  switch (act.kind) {
    case "improve":
      return done(improveRuler(campaign, act.improvement));
    case "decide":
      return answerDecision(campaign, act.id, act.choice);
    case "crown":
      return done(resolveSuccession(campaign, act.id));
    case "abdicate":
      return done(abdicate(campaign));
    case "designate":
      return done(withDynasty(campaign, designateHeir(campaign.dynasty, act.id, weekOf(campaign.day))));
    case "invite":
      return inviteSuitors(campaign);
    case "decline":
      return done(declineSuitors(campaign));
    case "marry":
      return done(marry(campaign, act.id));
    case "appoint":
      return appoint(campaign, act.role, act.id);
    case "dismiss":
      return done(dismiss(campaign, act.role));
    case "favour":
      return grantFavour(campaign, act.id);
    case "study":
      return done(setStudy(campaign, act.id, act.subject));
  }
}
