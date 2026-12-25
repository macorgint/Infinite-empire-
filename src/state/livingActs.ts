import {
  launchExpedition, openMine, recallExpedition, settleMystery, type ExpeditionOrder, type ExpeditionRefusal, type MineRefusal,
} from "@/core/exploration";
import {
  answerMarriage, answerMatter, answerPlot, changeLaw, educate, honourHouse, investigateHouse, proposeMarriage, type EducationRefusal, type HonourRefusal, type LawRefusal, type MatchRefusal, type MatterRefusal, type PlotAnswer, type PlotRefusal,
} from "@/core/families";
import { assignScholar, fundResearch, queueResearch, startResearch, type TeamRefusal, type TechRefusal } from "@/core/research";
import { refreshBoons } from "@/core/empire/boons";
import type { Campaign, CharacterId, DepositId, EducationPath, Funding, HouseId, MysteryChoice, MysteryId, OfferId, SuccessionLaw, TechId } from "@/core/types";

/** Tout ce que le joueur ordonne aux systèmes vivants : exploration, recherche, commerce et familles. */
export type LivingAct =
  | { kind: "launch"; order: ExpeditionOrder }
  | { kind: "recall"; id: string }
  | { kind: "settleMystery"; id: MysteryId; choice: MysteryChoice }
  | { kind: "openMine"; id: DepositId }
  | { kind: "educate"; id: CharacterId; path: EducationPath; mentorId: CharacterId | null }
  | { kind: "propose"; personId: CharacterId; partnerId: CharacterId; offer: OfferId }
  | { kind: "answerMarriage"; id: string; answer: "accept" | "refuse" | "negotiate" }
  | { kind: "honour"; id: HouseId }
  | { kind: "investigate"; id: HouseId }
  | { kind: "answerPlot"; id: string; answer: PlotAnswer }
  | { kind: "answerMatter"; id: string; choice: string }
  | { kind: "changeLaw"; law: SuccessionLaw }
  | { kind: "research"; id: TechId }
  | { kind: "queueTech"; id: TechId }
  | { kind: "fund"; funding: Funding }
  | { kind: "scholar"; id: CharacterId };

export type LivingRefusal = ExpeditionRefusal | MineRefusal | EducationRefusal | HonourRefusal | LawRefusal | MatchRefusal | MatterRefusal | PlotRefusal | TechRefusal | TeamRefusal;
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
    case "educate":
      return educate(campaign, act.id, act.path, act.mentorId);
    case "propose":
      return proposeMarriage(campaign, act.personId, act.partnerId, act.offer);
    case "answerMarriage":
      return answerMarriage(campaign, act.id, act.answer);
    case "honour":
      return honourHouse(campaign, act.id);
    case "investigate":
      return investigateHouse(campaign, act.id);
    case "answerPlot":
      return answerPlot(campaign, act.id, act.answer);
    case "answerMatter":
      return answerMatter(campaign, act.id, act.choice);
    case "changeLaw":
      return changeLaw(campaign, act.law);
    case "research":
      return startResearch(campaign, act.id);
    case "queueTech":
      return queueResearch(campaign, act.id);
    case "fund":
      return done(fundResearch(campaign, act.funding));
    case "scholar":
      return assignScholar(campaign, act.id);
  }
}
