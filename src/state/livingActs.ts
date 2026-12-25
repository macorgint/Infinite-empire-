import {
  launchExpedition, openMine, recallExpedition, settleMystery, type ExpeditionOrder, type ExpeditionRefusal, type MineRefusal,
} from "@/core/exploration";
import { refreshBoons } from "@/core/empire/boons";
import type { Campaign, DepositId, MysteryChoice, MysteryId } from "@/core/types";

/** Tout ce que le joueur ordonne aux systèmes vivants : exploration, recherche, commerce et familles. */
export type LivingAct =
  | { kind: "launch"; order: ExpeditionOrder }
  | { kind: "recall"; id: string }
  | { kind: "settleMystery"; id: MysteryId; choice: MysteryChoice }
  | { kind: "openMine"; id: DepositId };

export type LivingRefusal = ExpeditionRefusal | MineRefusal;
type LivingResult = { ok: true; campaign: Campaign } | { ok: false; refusal: LivingRefusal };

/** Exécute un ordre. Un ordre devenu sans objet rend la partie telle quelle ; ses effets durables valent aussitôt. */
export function executeLiving(campaign: Campaign, act: LivingAct): LivingResult {
  const result = perform(campaign, act);
  return result.ok ? { ok: true, campaign: refreshBoons(result.campaign) } : result;
}

function perform(campaign: Campaign, act: LivingAct): LivingResult {
  const done = (next: Campaign): LivingResult => ({ ok: true, campaign: next });
  switch (act.kind) {
    case "launch":
      return launchExpedition(campaign, act.order);
    case "recall":
      return done(recallExpedition(campaign, act.id));
    case "settleMystery":
      return done(settleMystery(campaign, act.id, act.choice));
    case "openMine":
      return openMine(campaign, act.id);
  }
}
