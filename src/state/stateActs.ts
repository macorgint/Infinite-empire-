import {
  annex, answerOffer, answerRealmEvent, appointGovernor, assignCommander, cancelRecruit, decree, declareWar, disbandArmy, halfOf, halt, judgePeace, makePeace, mergeArmies, negotiate,
  offerTerms, orderAssault, orderMarch, orderWork, recallGovernor, recruit, sendRelief, setApproach, setPolicy, setSiegeDefence, setSiegeTactic, splitArmy,
  askHelp, disbandUnits, renameArmy, sendAid, setBattleApproach,
  RELIEF, TERMS_COST, reliefWait, editArmy, withRealm,
  type AnnexRefusal, type CouncilRefusal, type DiplomaticOutcome, type DiplomaticRefusal, type HelpRefusal, type MarchRefusal, type PostRefusal, type RecruitRefusal, type WarRefusal, type WorkRefusal,
} from "@/core/realm";
import type {
  Army, BattleApproach, Campaign, CharacterId, CouncilActId, CouncilMeasure, CouncilReply, CouncilStance, DiplomaticActionId, IntegrationApproach, KingdomId, LandWorkId, PeaceTerm, ProvinceId, ProvincePolicy, RealmEventId, ResourceAmounts, SiegeDefence, SiegeTactic,
  SummitTopic, Troops, UnitId, WarObjective,
} from "@/core/types";
import { callSummit, fileComplaint, lobby, replyTo, takeStance, type CouncilRefusal as ThroneRefusal } from "@/core/council";
import { missingFor } from "@/core/economy";

/** Tout ce que le joueur peut ordonner hors de Memphis. */
export type StateAct =
  | { kind: "annex"; landId: ProvinceId }
  | { kind: "governor"; landId: ProvinceId; id: CharacterId }
  | { kind: "recallGovernor"; landId: ProvinceId }
  | { kind: "policy"; landId: ProvinceId; policy: ProvincePolicy }
  | { kind: "approach"; landId: ProvinceId; approach: IntegrationApproach }
  | { kind: "relief"; landId: ProvinceId }
  | { kind: "work"; landId: ProvinceId; work: LandWorkId }
  | { kind: "negotiate"; to: KingdomId; action: DiplomaticActionId; landId: ProvinceId | null; treatyId: string | null }
  | { kind: "offer"; id: string; accept: boolean }
  | { kind: "recruit"; landId: ProvinceId; unit: UnitId; men: number }
  | { kind: "cancelRecruit"; id: string }
  | { kind: "commander"; armyId: string; id: CharacterId | null }
  | { kind: "march"; armyId: string; landId: ProvinceId; order: Army["order"] }
  | { kind: "halt"; armyId: string }
  | { kind: "merge"; intoId: string; fromId: string }
  | { kind: "split"; armyId: string }
  | { kind: "disband"; armyId: string }
  | { kind: "siegeTactic"; siegeId: string; tactic: SiegeTactic }
  | { kind: "siegeDefence"; siegeId: string; defence: SiegeDefence }
  | { kind: "assault"; siegeId: string; armyId: string; start: boolean }
  | { kind: "surrender"; siegeId: string; landId: ProvinceId }
  | { kind: "war"; on: KingdomId; objective: WarObjective; landId: ProvinceId | null }
  | { kind: "peace"; warId: string; terms: readonly PeaceTerm[] }
  | { kind: "council"; id: CouncilActId }
  | { kind: "renameArmy"; armyId: string; name: string }
  | { kind: "battleApproach"; armyId: string; approach: BattleApproach }
  | { kind: "disbandUnits"; armyId: string; troops: Troops }
  | { kind: "askHelp"; warId: string; friend: KingdomId }
  | { kind: "sendAid"; to: KingdomId }
  | { kind: "complaint"; on: KingdomId; measure: CouncilMeasure }
  | { kind: "stance"; caseId: string; stance: CouncilStance }
  | { kind: "lobby"; caseId: string; target: KingdomId; side: "for" | "against" }
  | { kind: "reply"; caseId: string; reply: CouncilReply }
  | { kind: "summit"; topic: SummitTopic }
  | { kind: "event"; id: RealmEventId; choice: string };

export type StateRefusal =
  | { about: "annex"; refusal: AnnexRefusal }
  | { about: "post"; refusal: PostRefusal }
  | { about: "work"; refusal: WorkRefusal }
  | { about: "diplomacy"; refusal: DiplomaticRefusal }
  | { about: "recruit"; refusal: RecruitRefusal }
  | { about: "march"; refusal: MarchRefusal }
  | { about: "council"; refusal: CouncilRefusal }
  | { about: "war"; refusal: WarRefusal }
  | { about: "help"; refusal: HelpRefusal }
  | { about: "thrones"; refusal: ThroneRefusal }
  | { about: "relief"; weeks: number }
  | { about: "surrender" }
  | { about: "peace"; kingdomId: KingdomId }
  | { about: "resources"; missing: ResourceAmounts };

export type StateResult = { ok: true; campaign: Campaign; outcome?: DiplomaticOutcome } | { ok: false; refusal: StateRefusal };

/** Une démarche au Concile, avec son refus éventuel. */
const heard = (result: { ok: true; campaign: Campaign } | { ok: false; refusal: ThroneRefusal }): StateResult => (result.ok ? result : { ok: false, refusal: { about: "thrones", refusal: result.refusal } });

/** Exécute un ordre d'État. Un ordre devenu sans objet rend la partie telle quelle : un double appui n'agit qu'une fois. */
export function executeState(campaign: Campaign, act: StateAct): StateResult {
  const { realm } = campaign;
  const { playerId } = realm;
  const done = (next: Campaign): StateResult => ({ ok: true, campaign: next });
  const isOwn = (armyId: string) => realm.armies[armyId]?.kingdomId === playerId;
  const leads = (siegeId: string) => realm.sieges.some(({ id, attackerId }) => id === siegeId && attackerId === playerId);
  const holds = (siegeId: string) => realm.sieges.some(({ id, defenderId }) => id === siegeId && defenderId === playerId);
  switch (act.kind) {
    case "annex": {
      const result = annex(campaign, playerId, act.landId);
      return result.ok ? result : { ok: false, refusal: { about: "annex", refusal: result.refusal } };
    }
    case "governor": {
      if (realm.lands[act.landId]?.governorId === act.id) return done(campaign);
      const result = appointGovernor(campaign, act.landId, act.id);
      return result.ok ? result : { ok: false, refusal: { about: "post", refusal: result.refusal } };
    }
    case "recallGovernor":
      return done(recallGovernor(campaign, act.landId));
    case "policy":
      return done(setPolicy(campaign, act.landId, act.policy));
    case "approach":
      return done(setApproach(campaign, act.landId, act.approach));
    case "relief": {
      const weeks = reliefWait(campaign, act.landId);
      if (weeks > 0) return { ok: false, refusal: { about: "relief", weeks } };
      const missing = missingFor(campaign.stocks, RELIEF);
      return missing ? { ok: false, refusal: { about: "resources", missing } } : done(sendRelief(campaign, act.landId));
    }
    case "work": {
      const result = orderWork(campaign, playerId, act.landId, act.work);
      return result.ok ? result : { ok: false, refusal: { about: "work", refusal: result.refusal } };
    }
    case "negotiate": {
      const result = negotiate(campaign, playerId, act.to, act.action, act.landId, act.treatyId);
      return result.ok ? result : { ok: false, refusal: { about: "diplomacy", refusal: result.refusal } };
    }
    case "offer":
      return done(answerOffer(campaign, act.id, act.accept));
    case "recruit": {
      const result = recruit(campaign, playerId, act.landId, act.unit, act.men);
      return result.ok ? result : { ok: false, refusal: { about: "recruit", refusal: result.refusal } };
    }
    case "cancelRecruit":
      return done(cancelRecruit(campaign, act.id));
    case "commander": {
      if (!isOwn(act.armyId) || realm.armies[act.armyId]!.commanderId === act.id) return done(campaign);
      const result = assignCommander(campaign, act.armyId, act.id);
      return result.ok ? result : { ok: false, refusal: { about: "post", refusal: result.refusal } };
    }
    case "march": {
      if (!isOwn(act.armyId)) return done(campaign);
      const result = orderMarch(campaign, act.armyId, act.landId, act.order);
      return result.ok ? result : { ok: false, refusal: { about: "march", refusal: result.refusal } };
    }
    case "halt":
      return done(isOwn(act.armyId) && realm.armies[act.armyId]!.route.length > 0 ? halt(campaign, act.armyId) : campaign);
    case "merge":
      return done(isOwn(act.intoId) && isOwn(act.fromId) ? mergeArmies(campaign, act.intoId, act.fromId) : campaign);
    case "split":
      return done(isOwn(act.armyId) ? splitArmy(campaign, act.armyId, halfOf(realm.armies[act.armyId]!.troops)) : campaign);
    case "disband":
      return done(isOwn(act.armyId) ? disbandArmy(campaign, act.armyId) : campaign);
    case "siegeTactic":
      return done(leads(act.siegeId) ? setSiegeTactic(campaign, act.siegeId, act.tactic) : campaign);
    case "siegeDefence":
      return done(holds(act.siegeId) ? setSiegeDefence(campaign, act.siegeId, act.defence) : campaign);
    case "assault":
      if (act.start) return done(leads(act.siegeId) ? orderAssault(campaign, act.siegeId) : campaign);
      return done(isOwn(act.armyId) ? withRealm(campaign, editArmy(realm, act.armyId, { order: null })) : campaign);
    case "surrender": {
      if (!leads(act.siegeId)) return done(campaign);
      const result = offerTerms(campaign, act.siegeId);
      if (result.ok) return result;
      return { ok: false, refusal: result.reason === "refused" ? { about: "surrender" } : { about: "resources", missing: missingFor(campaign.stocks, TERMS_COST) ?? {} } };
    }
    case "war": {
      const result = declareWar(campaign, playerId, act.on, act.objective, act.landId);
      return result.ok ? result : { ok: false, refusal: { about: "war", refusal: result.refusal } };
    }
    case "peace": {
      const war = realm.wars.find(({ id, end }) => id === act.warId && end === null);
      if (!war || (war.attackerId !== playerId && war.defenderId !== playerId)) return done(campaign);
      const other = war.attackerId === playerId ? war.defenderId : war.attackerId;
      return judgePeace(campaign, war, other, act.terms).accepts ? done(makePeace(campaign, war.id, act.terms)) : { ok: false, refusal: { about: "peace", kingdomId: other } };
    }
    case "council": {
      const result = decree(campaign, act.id);
      return result.ok ? result : { ok: false, refusal: { about: "council", refusal: result.refusal } };
    }
    case "renameArmy":
      return done(isOwn(act.armyId) ? renameArmy(campaign, act.armyId, act.name) : campaign);
    case "battleApproach":
      return done(isOwn(act.armyId) && realm.armies[act.armyId]!.approach !== act.approach ? setBattleApproach(campaign, act.armyId, act.approach) : campaign);
    case "disbandUnits":
      return done(isOwn(act.armyId) ? disbandUnits(campaign, act.armyId, act.troops) : campaign);
    case "askHelp": {
      const result = askHelp(campaign, act.warId, playerId, act.friend);
      return result.ok
        ? { ok: true, campaign: result.campaign, outcome: { action: "alliance", success: result.joined, change: 0, answer: result.joined ? "accepted" : "refused" } }
        : { ok: false, refusal: { about: "help", refusal: result.refusal } };
    }
    case "sendAid": {
      const result = sendAid(campaign, playerId, act.to);
      return result.ok ? result : { ok: false, refusal: { about: "help", refusal: result.refusal } };
    }
    case "complaint":
      return heard(fileComplaint(campaign, playerId, act.on, act.measure));
    case "stance":
      return heard(takeStance(campaign, act.caseId, act.stance));
    case "lobby":
      return heard(lobby(campaign, act.caseId, act.target, act.side));
    case "reply":
      return heard(replyTo(campaign, act.caseId, act.reply));
    case "summit":
      return heard(callSummit(campaign, playerId, act.topic));
    case "event": {
      const result = answerRealmEvent(campaign, act.id, act.choice);
      return result.ok ? result : { ok: false, refusal: { about: "resources", missing: result.missing } };
    }
  }
}
