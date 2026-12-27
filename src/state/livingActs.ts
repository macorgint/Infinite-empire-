import { chooseStyle, dropAim } from "@/core/aims";
import {
  launchExpedition, openMine, recallExpedition, settleMystery, type ExpeditionOrder, type ExpeditionRefusal, type MineRefusal,
} from "@/core/exploration";
import {
  answerMarriage, answerMatter, answerPlot, changeLaw, educate, honourHouse, investigateHouse, proposeMarriage, type EducationRefusal, type HonourRefusal, type LawRefusal, type MatchRefusal, type MatterRefusal, type PlotAnswer, type PlotRefusal,
} from "@/core/families";
import { assignScholar, fundResearch, queueResearch, startResearch, studyRelic, type TeamRefusal, type TechRefusal } from "@/core/research";
import { answerIncident, isBanned, launchOperation, recallOperation, type AnswerRefusal, type CovertOrder, type CovertRefusal } from "@/core/covert";
import { refreshBoons } from "@/core/empire/boons";
import {
  acceptOffer, acceptProposal, adjustRoute, closePost, closeRoute, declineOffer, declineProposal, marketOwner, openPost, openRoute, pauseRoute, pressKingdom, proposeContract, renameRoute, sellAtHome, setCustoms, setLine, toggleEmbargo,
  type ContractRefusal, type LeverageRefusal, type PostRefusal, type Proposal, type RouteOrder, type RouteRefusal, type SaleRefusal,
} from "@/core/trade";
import type { AdvancedGood, CustomsPolicy, IncidentAnswer, KingdomId, SettlementId } from "@/core/types";
import { isCivic, performCivic, type CivicAct, type CivicRefusal } from "./civicActs";
import { isLineage, performLineage, type LineageAct, type LineageRefusal } from "./lineageActs";
import { isStrategy, performStrategy, type StrategyAct, type StrategyRefusal } from "./strategyActs";
import type { Campaign, CharacterId, DepositId, EducationPath, Funding, HouseId, MysteryChoice, MysteryId, OfferId, Playstyle, SuccessionLaw, TechId, TermId } from "@/core/types";

/** Tout ce que le joueur ordonne aux systèmes vivants : exploration, recherche, commerce et familles. */
export type LivingAct =
  | CivicAct
  | StrategyAct
  | LineageAct
  | { kind: "launch"; order: ExpeditionOrder }
  | { kind: "recall"; id: string }
  | { kind: "settleMystery"; id: MysteryId; choice: MysteryChoice }
  | { kind: "openMine"; id: DepositId }
  | { kind: "educate"; id: CharacterId; path: EducationPath; mentorId: CharacterId | null }
  | { kind: "propose"; personId: CharacterId; partnerId: CharacterId; offer: OfferId; terms?: readonly TermId[] }
  | { kind: "answerMarriage"; id: string; answer: "accept" | "refuse" | "negotiate" }
  | { kind: "honour"; id: HouseId }
  | { kind: "investigate"; id: HouseId }
  | { kind: "answerPlot"; id: string; answer: PlotAnswer }
  | { kind: "answerMatter"; id: string; choice: string }
  | { kind: "changeLaw"; law: SuccessionLaw }
  | { kind: "research"; id: TechId }
  | { kind: "queueTech"; id: TechId }
  | { kind: "fund"; funding: Funding }
  | { kind: "scholar"; id: CharacterId }
  | { kind: "studyRelic" }
  | { kind: "style"; style: Playstyle }
  | { kind: "dropAim"; id: string }
  | { kind: "openRoute"; order: RouteOrder }
  | { kind: "pauseRoute"; id: string }
  | { kind: "closeRoute"; id: string }
  | { kind: "renameRoute"; id: string; name: string }
  | { kind: "adjustRoute"; id: string; change: Pick<RouteOrder, "exports" | "imports" | "guard" | "merchantId"> }
  | { kind: "acceptProposal"; id: string }
  | { kind: "declineProposal"; id: string }
  | { kind: "acceptOffer"; id: string; carrier: Carrier }
  | { kind: "declineOffer"; id: string }
  | { kind: "proposeContract"; proposal: Proposal; carrier: Carrier }
  | { kind: "openPost"; id: SettlementId }
  | { kind: "closePost"; id: SettlementId }
  | { kind: "setLine"; slot: number; good: AdvancedGood | null }
  | { kind: "sellAtHome"; good: AdvancedGood; quantity: number }
  | { kind: "customs"; policy: CustomsPolicy }
  | { kind: "embargo"; id: KingdomId }
  | { kind: "leverage"; id: KingdomId }
  | { kind: "smuggle"; order: CovertOrder }
  | { kind: "recallRun"; id: string }
  | { kind: "answerIncident"; id: string; answer: IncidentAnswer };
type Carrier = Pick<RouteOrder, "transport" | "guard" | "merchantId">;

export type LivingRefusal = CivicRefusal | StrategyRefusal | LineageRefusal | ExpeditionRefusal | MineRefusal | EducationRefusal | HonourRefusal | LawRefusal | MatchRefusal | MatterRefusal | PlotRefusal | TechRefusal | TeamRefusal | RouteRefusal | ContractRefusal | PostRefusal | LeverageRefusal | SaleRefusal | CovertRefusal | AnswerRefusal;
type LivingResult = { ok: true; campaign: Campaign } | { ok: false; refusal: LivingRefusal };

/** Exécute un ordre. Un ordre devenu sans objet rend la partie telle quelle ; ses effets durables valent aussitôt. */
export function executeLiving(campaign: Campaign, act: LivingAct): LivingResult {
  const result = perform(campaign, act);
  return result.ok ? { ok: true, campaign: refreshBoons(result.campaign) } : result;
}

function perform(campaign: Campaign, act: LivingAct): LivingResult {
  const done = (next: Campaign): LivingResult => ({ ok: true, campaign: next });
  if (isCivic(act)) return performCivic(campaign, act);
  if (isStrategy(act)) return performStrategy(campaign, act);
  if (isLineage(act)) return performLineage(campaign, act);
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
      return proposeMarriage(campaign, act.personId, act.partnerId, act.offer, act.terms);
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
    case "style":
      return done(chooseStyle(campaign, act.style));
    case "dropAim":
      return done(dropAim(campaign, act.id));
    case "studyRelic":
      return done(studyRelic(campaign));
    case "openRoute":
      return openRoute(campaign, act.order, (good) => isBanned(campaign, marketOwner(campaign, act.order.siteId), good));
    case "pauseRoute":
      return done(pauseRoute(campaign, act.id));
    case "closeRoute":
      return done(closeRoute(campaign, act.id));
    case "renameRoute":
      return done(renameRoute(campaign, act.id, act.name));
    case "adjustRoute": {
      const siteId = campaign.trade.routes.find(({ id }) => id === act.id)?.siteId;
      return adjustRoute(campaign, act.id, act.change, (good) => siteId !== undefined && isBanned(campaign, marketOwner(campaign, siteId), good));
    }
    case "acceptProposal": {
      const siteId = campaign.trade.proposals.find(({ id }) => id === act.id)?.siteId;
      return acceptProposal(campaign, act.id, (good) => siteId !== undefined && isBanned(campaign, marketOwner(campaign, siteId), good));
    }
    case "declineProposal":
      return done(declineProposal(campaign, act.id));
    case "acceptOffer": {
      const offer = campaign.trade.offers.find(({ id }) => id === act.id);
      return acceptOffer(campaign, act.id, act.carrier, (good) => isBanned(campaign, offer?.kingdomId ?? null, good));
    }
    case "declineOffer":
      return done(declineOffer(campaign, act.id));
    case "proposeContract":
      return proposeContract(campaign, act.proposal, act.carrier, (good) => isBanned(campaign, act.proposal.kingdomId, good));
    case "openPost":
      return openPost(campaign, act.id);
    case "closePost":
      return done(closePost(campaign, act.id));
    case "setLine":
      return done(setLine(campaign, act.slot, act.good));
    case "sellAtHome":
      return sellAtHome(campaign, act.good, act.quantity);
    case "customs":
      return done(setCustoms(campaign, act.policy));
    case "embargo":
      return done(toggleEmbargo(campaign, act.id));
    case "leverage":
      return pressKingdom(campaign, act.id);
    case "smuggle":
      return launchOperation(campaign, act.order);
    case "recallRun":
      return done(recallOperation(campaign, act.id));
    case "answerIncident":
      return answerIncident(campaign, act.id, act.answer);
  }
}
