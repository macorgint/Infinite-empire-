import type { Campaign, SpyReport, TechId } from "@/core/types";
import { t } from ".";
import { intelligenceTexts } from "./intelligenceTexts";

/** Ce qu'une opération réussie a rapporté, en une phrase. */
export function describeGains(_campaign: Campaign, { kind, gains }: SpyReport): string {
  const text = intelligenceTexts.gains;
  switch (kind) {
    case "stealTechnology": return text.stealTechnology(gains.tech ? t.living.technology.technologies[gains.tech as TechId].name : "");
    case "investigateFactions": return text.investigateFactions(String(gains.stability ?? ""), t.realm.ambitions[gains.ambition as keyof typeof t.realm.ambitions] ?? "", String(gains.land ?? ""));
    case "covertDiplomacy": return text.covertDiplomacy;
    default: return text[kind](gains);
  }
}
