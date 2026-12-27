import { setFocus, setPriority } from "@/core/cities";
import {
  abortMission, answerCrisis, answerPlot, dismissAgent, postAgent, recruitAgent, startMission, type AgentRefusal, type CrisisAnswer, type MissionRefusal, type PlotAnswer,
} from "@/core/intelligence";
import { finishLesson, restartLessons, seeHint, setLessons, welcome } from "@/core/mentor/state";
import {
  answerInvitation, banExports, demandConcession, endAccord, foundBloc, inviteToBloc, leaveBloc, liftBan, signAccord, type AccordRefusal, type BlocRefusal, type ConcessionId, type ConcessionRefusal,
} from "@/core/statecraft";
import { dismissCounsel, muteAdvisor, recallCounsel, setPace, type Counsel } from "@/core/advisor";
import { beginCampaignAt } from "@/core/campaign";
import { changeDifficulty } from "@/core/difficulty";
import { answerTale } from "@/core/story";
import type { AccordKind, AdvisorId, BlocKind, Campaign, CityId, CounselPace, CovertMissionId, DifficultyId, ExportBan, HintId, KingdomId, LessonId, PeopleId, ResourceAmounts, StaffPriority } from "@/core/types";

/** Ordres des versions 12 et 13 : main-d'œuvre, blocs, accords de Summat, renseignement, accompagnement, récits, Conseil et difficulté. */
export type StrategyAct =
  | { kind: "staffPriority"; id: string; priority: StaffPriority | 0 }
  | { kind: "peopleFocus"; cityId: CityId; group: PeopleId | null }
  | { kind: "foundBloc"; bloc: BlocKind; first: KingdomId; against: KingdomId | null }
  | { kind: "inviteBloc"; blocId: string; to: KingdomId }
  | { kind: "answerBloc"; id: string; accept: boolean }
  | { kind: "leaveBloc"; blocId: string }
  | { kind: "signAccord"; to: KingdomId; accord: AccordKind; quantity: number }
  | { kind: "endAccord"; id: string }
  | { kind: "banExports"; target: ExportBan["target"]; weeks: number }
  | { kind: "liftBan"; target: ExportBan["target"] }
  | { kind: "concession"; from: KingdomId; wish: ConcessionId }
  | { kind: "recruitAgent"; id: string }
  | { kind: "postAgent"; id: string; postId: KingdomId | null }
  | { kind: "dismissAgent"; id: string }
  | { kind: "startMission"; agentId: string; mission: CovertMissionId; targetId: KingdomId }
  | { kind: "abortMission"; id: string }
  | { kind: "answerCrisis"; id: string; answer: CrisisAnswer }
  | { kind: "answerForeignPlot"; id: string; answer: PlotAnswer }
  | { kind: "welcome"; lessons: boolean }
  | { kind: "lessons"; on: boolean }
  | { kind: "restartLessons" }
  | { kind: "lessonDone"; id: LessonId }
  | { kind: "hintSeen"; id: HintId }
  | { kind: "answerTale"; id: string; choice: string }
  | { kind: "dismissCounsel"; counsel: Counsel }
  | { kind: "recallCounsel"; key: string }
  | { kind: "muteAdvisor"; id: AdvisorId; muted: boolean }
  | { kind: "counselPace"; pace: CounselPace }
  /** Niveau choisi avant le premier jour. */
  | { kind: "beginAt"; difficulty: DifficultyId }
  | { kind: "difficulty"; to: DifficultyId };

export type StrategyRefusal =
  | { reason: "strategy"; area: "bloc"; refusal: BlocRefusal }
  | { reason: "strategy"; area: "accord"; refusal: AccordRefusal }
  | { reason: "strategy"; area: "tale"; refusal: { reason: "resources"; missing: ResourceAmounts } }
  | { reason: "strategy"; area: "concession"; refusal: ConcessionRefusal }
  | { reason: "strategy"; area: "agent"; refusal: AgentRefusal | MissionRefusal };
type StrategyResult = { ok: true; campaign: Campaign } | { ok: false; refusal: StrategyRefusal };

const KINDS: readonly string[] = [
  "staffPriority", "peopleFocus", "foundBloc", "inviteBloc", "answerBloc", "leaveBloc", "signAccord", "endAccord", "banExports", "liftBan", "concession", "recruitAgent", "postAgent", "dismissAgent", "startMission", "abortMission",
  "answerCrisis", "answerForeignPlot", "welcome", "lessons", "restartLessons", "lessonDone", "hintSeen", "answerTale", "dismissCounsel", "recallCounsel", "muteAdvisor", "counselPace", "beginAt", "difficulty",
] satisfies StrategyAct["kind"][];
export const isStrategy = (act: { kind: string }): act is StrategyAct => KINDS.includes(act.kind);

export function performStrategy(campaign: Campaign, act: StrategyAct): StrategyResult {
  const done = (next: Campaign): StrategyResult => ({ ok: true, campaign: next });
  const told = <R>(area: StrategyRefusal["area"], result: { ok: true; campaign: Campaign } | { ok: false; refusal: R }): StrategyResult =>
    result.ok ? { ok: true, campaign: result.campaign } : { ok: false, refusal: { reason: "strategy", area, refusal: result.refusal } as StrategyRefusal };
  const { playerId } = campaign.realm;
  switch (act.kind) {
    case "staffPriority": return done(setPriority(campaign, act.id, act.priority));
    case "peopleFocus": return done(setFocus(campaign, act.cityId, act.group));
    case "foundBloc": return told("bloc", foundBloc(campaign, playerId, act.bloc, act.first, act.against));
    case "inviteBloc": return told("bloc", inviteToBloc(campaign, playerId, act.blocId, act.to));
    case "answerBloc": return told("bloc", answerInvitation(campaign, act.id, act.accept));
    case "leaveBloc": return done(leaveBloc(campaign, act.blocId, playerId));
    case "signAccord": return told("accord", signAccord(campaign, act.to, act.accord, act.quantity));
    case "endAccord": return done(endAccord(campaign, act.id));
    case "banExports": return done(banExports(campaign, act.target, act.weeks));
    case "liftBan": return done(liftBan(campaign, act.target));
    case "concession": return told("concession", demandConcession(campaign, act.from, act.wish));
    case "recruitAgent": return told("agent", recruitAgent(campaign, act.id));
    case "postAgent": return told("agent", postAgent(campaign, act.id, act.postId));
    case "dismissAgent": return told("agent", dismissAgent(campaign, act.id));
    case "startMission": return told("agent", startMission(campaign, act.agentId, act.mission, act.targetId));
    case "abortMission": return done(abortMission(campaign, act.id));
    case "answerCrisis": return told("agent", answerCrisis(campaign, act.id, act.answer));
    case "answerForeignPlot": return done(answerPlot(campaign, act.id, act.answer)?.campaign ?? campaign);
    case "welcome": return done(welcome(campaign, act.lessons));
    case "lessons": return done(setLessons(campaign, act.on));
    case "restartLessons": return done(restartLessons(campaign));
    case "lessonDone": return done(finishLesson(campaign, act.id));
    case "hintSeen": return done(seeHint(campaign, act.id));
    case "answerTale": return told("tale", answerTale(campaign, act.id, act.choice));
    case "dismissCounsel": return done(dismissCounsel(campaign, act.counsel));
    case "recallCounsel": return done(recallCounsel(campaign, act.key));
    case "muteAdvisor": return done(muteAdvisor(campaign, act.id, act.muted));
    case "counselPace": return done(setPace(campaign, act.pace));
    case "beginAt": return done(beginCampaignAt(campaign, act.difficulty));
    case "difficulty": return done(changeDifficulty(campaign, act.to));
  }
}
