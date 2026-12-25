import {
  annexTerms, findRoute, marchBoost, landOf, realmEventRule, unitDefinition, workTerms, type DiplomaticOutcome, type MarchRefusal, type PostRefusal, type WarRefusal, type WorkRefusal,
} from "@/core/realm";
import type { Campaign } from "@/core/types";
import type { StateAct, StateRefusal } from "@/state/stateActs";
import { describeAmounts } from "./capitalTexts";
import { nameById } from "./describeDynasty";
import {
  armyName, describeDiplomaticRefusal, describeRealmChoice, describeRealmEvent, describeRecruitRefusal, kingdomName, landName, weeksText,
} from "./describeRealm";
import { describeCouncilRefusal } from "./describeGrand";
import { formatNumber, formatSigned, t } from "./index";
import { grandTexts } from "./grandTexts";
import { stageTexts } from "./stageTexts";

export interface StateNotice {
  tone: "good" | "bad" | "plain";
  text: string;
}

/** Raconte un ordre d'État exécuté. `before` est la partie telle que le joueur la voyait. */
export function describeStateAct(before: Campaign, act: StateAct, outcome: DiplomaticOutcome | null): StateNotice | null {
  const { realm, dynasty } = before;
  const { notices } = t.realm;
  const { acts: said } = stageTexts;
  const plain = (text: string): StateNotice => ({ tone: "plain", text });
  const good = (text: string): StateNotice => ({ tone: "good", text });
  switch (act.kind) {
    case "annex":
      return plain(notices.mission(landName(realm, act.landId), weeksText(annexTerms(before, realm.playerId, act.landId).weeks)));
    case "governor":
      return good(notices.governor(nameById(dynasty, act.id), landName(realm, act.landId)));
    case "relief":
      return good(notices.relief(landName(realm, act.landId)));
    case "work":
      return plain(notices.work(t.realm.works[act.work].name, `${landName(realm, act.landId)}, ${weeksText(workTerms(before, landOf(realm, act.landId), act.work).weeks)}`));
    case "negotiate": {
      if (!outcome) return null;
      const name = kingdomName(realm, act.to);
      const action = t.realm.actions[act.action].name;
      const change = outcome.change === 0 ? "" : notices.relation(formatSigned(outcome.change));
      const say = {
        accepted: notices.accepted(name, action), refused: notices.refused(name, action), done: notices.done(action, name), yielded: notices.yielded(name), defiant: notices.defiant(name),
      }[outcome.answer];
      return { tone: outcome.success ? "good" : "bad", text: say + change };
    }
    case "offer":
      return plain(act.accept ? notices.offerAccepted : notices.offerDeclined);
    case "recruit":
      return plain(notices.recruited(formatNumber(act.men), t.realm.units[act.unit].name, weeksText(unitDefinition(act.unit).weeks)));
    case "commander":
      return act.id ? good(notices.commander(nameById(dynasty, act.id), armyName(realm, realm.armies[act.armyId]!))) : null;
    case "march": {
      const army = realm.armies[act.armyId]!;
      const weeks = army.landId === act.landId ? 1 : Math.ceil(findRoute(realm, army, act.landId, marchBoost(before, army))?.weeks ?? 1);
      return plain(notices.marching(armyName(realm, army), landName(realm, act.landId), weeksText(weeks)));
    }
    case "assault":
      return act.start ? plain(notices.assault) : null;
    case "surrender":
      return good(notices.surrendered(landName(realm, act.landId)));
    case "war":
      return { tone: "bad", text: notices.war(kingdomName(realm, act.on)) };
    case "peace": {
      const war = realm.wars.find(({ id }) => id === act.warId)!;
      return good(notices.peace(kingdomName(realm, war.attackerId === realm.playerId ? war.defenderId : war.attackerId)));
    }
    case "council":
      return plain(notices.council(t.realm.acts[act.id].name));
    case "askHelp":
      return { tone: outcome?.success ? "good" : "bad", text: (outcome?.success ? said.joined : said.notJoined)(kingdomName(realm, act.friend)) };
    case "sendAid":
      return good(said.aid(kingdomName(realm, act.to)));
    case "complaint":
      return plain(said.complaint(kingdomName(realm, act.on), grandTexts.council.measures[act.measure].name));
    case "stance":
      return plain(said.stance(grandTexts.council.stances[act.stance]));
    case "lobby":
      return good(said.lobby(kingdomName(realm, act.target)));
    case "reply":
      return plain(said.reply(grandTexts.council.replies[act.reply].name));
    case "summit":
      return good(said.summit(grandTexts.council.topics[act.topic].name));
    case "disbandUnits":
      return plain(said.disbanded);
    case "event": {
      const { event } = realm;
      if (!event) return null;
      const { title, values } = describeRealmEvent(before, event);
      return plain(notices.answered(title, describeRealmChoice(realmEventRule(act.id).choices.find(({ id }) => id === act.choice)!, values).join(". ")));
    }
    default:
      return null;
  }
}

export const describePostRefusal = (refusal: PostRefusal): string => (refusal.reason === "resources" ? t.realm.missing(describeAmounts(refusal.missing)) : t.realm.notices.unavailable);
export const describeWorkRefusal = (refusal: WorkRefusal): string => (refusal.reason === "resources" ? t.realm.missing(describeAmounts(refusal.missing)) : t.realm.workRefusals[refusal.reason]);
export const describeWarRefusal = (refusal: WarRefusal): string => (refusal.reason === "resources" ? t.realm.missing(describeAmounts(refusal.missing)) : t.realm.warRefusals[refusal.reason]);
export function describeMarchRefusal({ realm }: Campaign, refusal: MarchRefusal): string {
  if (refusal.reason === "border") return t.realm.military.border(kingdomName(realm, refusal.kingdomId));
  if (refusal.reason === "rallying") return t.realm.military.rallying(weeksText(refusal.weeks));
  return t.realm.marchRefusals[refusal.reason];
}

export function describeStateRefusal(campaign: Campaign, state: StateRefusal): string {
  const { realm } = campaign;
  switch (state.about) {
    case "annex":
      return state.refusal.reason === "resources" ? t.realm.missing(describeAmounts(state.refusal.missing)) : t.realm.annexRefusals[state.refusal.reason];
    case "post":
      return describePostRefusal(state.refusal);
    case "work":
      return describeWorkRefusal(state.refusal);
    case "diplomacy":
      return describeDiplomaticRefusal(state.refusal);
    case "recruit":
      return describeRecruitRefusal(state.refusal);
    case "march":
      return describeMarchRefusal(campaign, state.refusal);
    case "council":
      return state.refusal.reason === "resources" ? t.realm.missing(describeAmounts(state.refusal.missing)) : t.realm.wait(weeksText(state.refusal.weeks));
    case "war":
      return describeWarRefusal(state.refusal);
    case "help":
      return state.refusal.reason === "resources" ? t.realm.missing(describeAmounts(state.refusal.missing)) : stageTexts.help.refusals[state.refusal.reason];
    case "thrones":
      return describeCouncilRefusal(state.refusal);
    case "relief":
      return t.realm.wait(weeksText(state.weeks));
    case "surrender":
      return t.realm.war.offerNo;
    case "peace":
      return t.realm.notices.peaceRefused(kingdomName(realm, state.kingdomId));
    case "resources":
      return t.realm.missing(describeAmounts(state.missing));
  }
}
