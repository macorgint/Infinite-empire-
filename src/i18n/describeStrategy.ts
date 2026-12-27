import type { AccordRefusal } from "@/core/statecraft";
import type { StrategyRefusal } from "@/state/strategyActs";
import { t } from ".";
import { describeAmounts } from "./capitalTexts";
import { intelligenceTexts } from "./intelligenceTexts";
import { statecraftTexts } from "./statecraftTexts";
import { summatTexts } from "./summatTexts";

type Otherwise = (refusal: Extract<AccordRefusal, { reason: "resources" }> | Exclude<AccordRefusal, { reason: keyof typeof statecraftTexts.accord.refusals | "summatLaw" }>) => string;

/** Pourquoi un ordre de grande diplomatie ou de renseignement est refusé. */
export function describeStrategy({ area, refusal }: StrategyRefusal, otherwise: Otherwise): string {
  if (refusal.reason === "resources") return t.refusals.missing(describeAmounts(refusal.missing));
  switch (area) {
    case "tale": return "";
    case "bloc": return refusal.reason === "blocRest" ? statecraftTexts.blocs.refusals.blocRest(refusal.weeks) : statecraftTexts.blocs.refusals[refusal.reason];
    case "agent": return refusal.reason === "coverage" ? intelligenceTexts.refusals.coverage(refusal.needed, refusal.have) : intelligenceTexts.refusals[refusal.reason];
    case "concession": {
      const text = statecraftTexts.concessionRefusals;
      return refusal.reason === "notDependent" ? text.notDependent(refusal.needed) : refusal.reason === "cooldown" ? text.cooldown(refusal.weeks) : text.noConcession;
    }
    case "accord": {
      if (refusal.reason === "summatLaw") return `${summatTexts.laws[refusal.law].name}. ${summatTexts.access[refusal.access]}`;
      const known = statecraftTexts.accord.refusals as Readonly<Record<string, string>>;
      return known[refusal.reason] ?? otherwise(refusal as Parameters<Otherwise>[0]);
    }
  }
}
