import { decisionRule, type Luck } from "@/core/dynasty";
import type { Campaign, Dynasty } from "@/core/types";
import type { RoyalAct, RoyalRefusal } from "@/state/royalActs";
import { describeAmounts } from "./capitalTexts";
import { describeChoiceRefusal, describeDecision, describeDecisionChoice, nameById } from "./describeDynasty";
import { t } from "./index";

/** Raconte un ordre royal qui vient d'être exécuté. `before` est la partie telle que le joueur la voyait. */
export function describeRoyalAct({ dynasty }: Campaign, act: RoyalAct, luck: Luck): string {
  const { notices, attributes, abilities, roles, decision } = t.dynasty;
  switch (act.kind) {
    case "improve":
      return notices.improved(act.improvement.kind === "attribute" ? attributes[act.improvement.id].name : abilities[act.improvement.id].name);
    case "decide": {
      const cast = dynasty.decision?.cast ?? {};
      const choice = decisionRule(act.id).choices.find(({ id }) => id === act.choice)!;
      const { effects, gamble } = describeDecisionChoice(dynasty, cast, choice);
      const lines = gamble && luck ? [decision.outcome[luck], ...effects, ...gamble[luck]] : effects;
      return `${describeDecision(dynasty, act.id, cast).title}${t.colon}${lines.map((line) => line.replace(/\.$/, "")).join(". ")}.`;
    }
    case "crown":
      return notices.crowned(nameById(dynasty, act.id));
    case "abdicate":
      return t.dynasty.crisis.title;
    case "designate":
      return notices.designated(nameById(dynasty, act.id));
    case "invite":
      return notices.invited;
    case "decline":
      return t.dynasty.family.decline;
    case "marry":
      return notices.married(nameById(dynasty, act.id));
    case "appoint":
      return notices.appointed(nameById(dynasty, act.id), roles[act.role].name);
    case "dismiss":
      return notices.dismissed(nameById(dynasty, dynasty.court[act.role]!), roles[act.role].name);
    case "favour":
    case "study":
      return notices.favoured(nameById(dynasty, act.id));
  }
}

export function describeRoyalRefusal(dynasty: Dynasty, refusal: RoyalRefusal): string {
  const { family, court, person } = t.dynasty;
  switch (refusal.reason) {
    case "resources":
      return family.needs(describeAmounts(refusal.missing));
    case "requirement":
      return describeChoiceRefusal(dynasty, refusal);
    case "devoted":
      return person.devoted;
    case "occupied":
    case "unavailable":
      return court.refusals[refusal.reason];
    default:
      return family.refusals[refusal.reason];
  }
}
