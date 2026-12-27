import { CAPITAL_NAME } from "@/core/world/capital";
import { intelligenceTextsFr } from "./fr/intelligenceTexts";
import { live, type Full } from "./language";
import type { AgentRefusal, CrisisAnswer, MissionRefusal, OddsId, PlotAnswer } from "@/core/intelligence";
import type { CovertMissionId, SpySkillId } from "@/core/types";

const skills: Record<SpySkillId, { name: string; text: string }> = {
  infiltration: { name: "Infiltration", text: "Entering places and staying unnoticed." }, intelligence: { name: "Intelligence", text: "Listening, reading and understanding." }, deception: { name: "Deception", text: "Lying well, and leaving no trace." }, sabotage: { name: "Sabotage", text: "Breaking what must be broken." },
};
const missions: Record<CovertMissionId, { name: string; text: string; reward: string }> = {
  militaryIntel: { name: "Gather military intelligence", text: "Count tents, walls and grain wagons.", reward: "Exact strength of their armies for 27 weeks, and more informants." },
  stealTechnology: { name: "Steal technology", text: "Copy drawings from a guarded workshop.", reward: "One technique they know and your scholars can understand." },
  investigateFactions: { name: "Investigate factions", text: "Learn who truly decides at their court.", reward: "Their stability, their plans, and any operation they run against you." },
  sabotageWorks: { name: "Sabotage infrastructure", text: "Damage their best province from inside.", reward: "Damage, worse roads, and interrupted works." },
  disruptCommerce: { name: "Disrupt commerce", text: "False seals, missing cargo, frightened merchants.", reward: "One of their trade routes closes and their treasury suffers." },
  interceptRoutes: { name: "Intercept trade information", text: "Read the letters of their caravans.", reward: "Cobalt from well-placed orders, and more informants." },
  supportOpposition: { name: "Support the opposition", text: "Coins and promises for those who hate the throne.", reward: "Their stability falls. A weak province may revolt." },
  counterIntelligence: { name: "Investigate foreign agents", text: "Watch the people who watch you.", reward: "Much better chances to uncover foreign operations in Nephar." },
  covertDiplomacy: { name: "Conduct covert diplomacy", text: "Private words with the right people.", reward: "A better relation and some trust." },
};
const odds: Record<OddsId, string> = { base: "Starting chance", skill: "Skill for this work", support: "Second skill", coverage: "Informants on the spot", experience: "Experience", loyalty: "Loyalty", difficulty: "Difficulty of the operation", watch: "Vigilance of the kingdom", cover: "Your secret networks" };
const answers: Record<CrisisAnswer, { name: string; text: string }> = {
  admit: { name: "Admit it and compensate", text: "Costly, but the grievance is closed and your agent comes home." }, deny: { name: "Deny everything", text: "If they believe you, the affair cools. If not, it gets worse. A captured agent is lost either way." },
  negotiate: { name: "Negotiate", text: "A private settlement that can bring your agent home." }, abandon: { name: "Abandon the agent", text: "Say they acted alone. The kingdom calms a little." },
};
const plotAnswers: Record<PlotAnswer, { name: string; text: string }> = {
  expel: { name: "Expel the agents", text: "The operation ends quietly." }, protest: { name: "Make it public", text: "Ends it and records a grievance: you can then protest, demand reparations or go before the Council." }, deceive: { name: "Feed them false reports", text: "If it works, they fear you more than they should. If not, the operation succeeds." },
};
const refusals: Record<Exclude<AgentRefusal["reason"] | MissionRefusal["reason"], "resources" | "coverage">, string> = {
  noRoom: "The service has no room for another agent. A greater capital allows more.", gone: "This person is no longer available.", busy: "This agent is already on a mission.", held: "This agent is held prisoner.", unmet: "You do not know this kingdom yet.", atHome: "The agent is already there.", noSecret: "They know nothing your scholars could use now.", noLanes: "They have no trade route to disturb.", home: "This work can only be done in Nephar.",
};
const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);
const n = (value: string | number | undefined) => String(value ?? "");

const englishIntelligenceTexts = {
  skills, missions, odds, answers, plotAnswers, refusals: { ...refusals, coverage: (needed: number, have: number) => `Needs ${needed} coverage in this kingdom. You have ${have}. Post an agent there or open an embassy.` },
  title: "Intelligence service", intro: "Agents need time, cover and luck. Nothing they do is certain, and what is discovered has a price.", agents: "Your agents", none: "You have no agent yet. Recruit one below.", room: (used: number, all: number) => `${used} of ${all} places`, recruit: "Recruit", candidates: "Candidates", candidatesNote: (count: number) => `New candidates in ${days(count)}`, noCandidates: "Nobody else is looking for this kind of work now.",
  loyalty: "Loyalty", experience: "Experience", posted: (name: string) => `Posted in ${name}`, home: `In ${CAPITAL_NAME}`, heldBy: (name: string) => `Held prisoner by ${name}`, onMission: (mission: string, count: number) => `${mission}: ${days(count)} left`, pay: (gold: number) => `Each agent costs ${gold} cobalt a week.`, post: "Post to", recall: "Call home", dismiss: "Dismiss", dismissNote: "The agent leaves your service for good.", abort: "Call off the mission",
  plan: "Plan an operation", agent: "Agent", target: "Target", operation: "Operation", chance: "Chance of success", risk: "Risk of discovery", duration: "Duration", lasts: days, reward: "If it succeeds", ifFound: "If it is discovered", foundText: (points: number) => `The relation falls by about ${points}, they demand an explanation, and your agent may be captured.`, start: "Begin the operation", why: "Why", coverage: "Coverage", coverageNote: "Informants you have in each kingdom. It grows while an agent or an embassy is there, and makes every operation safer.", noTarget: "Meet another kingdom first.",
  reports: "Reports", noReports: "No report yet.", crises: "Discovered operations", crisisText: (kingdom: string, mission: string) => `${kingdom} has discovered your operation: ${mission.toLowerCase()}. They demand an explanation.`, captive: (name: string) => `${name} is in their hands.`, answerBy: (count: number) => `Answer within ${days(count)}. Silence will bring sanctions.`,
  plots: "Foreign operations in Nephar", noPlots: "Nothing discovered. That does not mean there is nothing.", plotText: (kingdom: string, mission: string, land: string) => `Agents of ${kingdom} are at work in ${land}: ${mission.toLowerCase()}.`, plotEnds: (count: number) => `They finish in ${days(count)}.`, vigilance: "Chance to uncover foreign agents each week", vigilanceNote: `Agents kept in ${CAPITAL_NAME} raise it, above all when they investigate foreign agents.`,
  success: "Success", failure: "Failure", discovered: "Discovered", unseen: "Unnoticed",
  gains: {
    militaryIntel: (g: Readonly<Record<string, string | number>>) => `${n(g.armies)} armies, ${n(g.men)} soldiers, ${n(g.garrison)} in garrisons.`, stealTechnology: (tech: string) => (tech ? `Technique acquired: ${tech}.` : "The workshop was already empty."), investigateFactions: (stability: string, ambition: string, land: string) => `Stability ${stability}. The ruler wants to ${ambition.toLowerCase()}. Weakest province: ${land}.`,
    sabotageWorks: (g: Readonly<Record<string, string | number>>) => `${n(g.land)} takes ${n(g.damage)} damage.`, disruptCommerce: (g: Readonly<Record<string, string | number>>) => `One route closes and ${n(g.gold)} cobalt vanish from their treasury.`, interceptRoutes: (g: Readonly<Record<string, string | number>>) => `${n(g.lanes)} routes read, ${n(g.gold)} cobalt earned.`, supportOpposition: (g: Readonly<Record<string, string | number>>) => `Their stability falls by ${n(g.stability)}. ${n(g.land)} is restless.`,
    covertDiplomacy: "The court now speaks of you with more warmth.", counterIntelligence: (g: Readonly<Record<string, string | number>>) => (Number(g.plots) > 0 ? `${n(g.plots)} hidden operation uncovered.` : "No hidden operation was found."),
  },
  notes: {
    agentRecruited: (name: string) => `${name} enters your service.`, spyReport: (name: string, mission: string, kingdom: string, won: boolean) => `${name} reports from ${kingdom}. ${mission}: ${won ? "success" : "failure"}.`, spyCrisis: (kingdom: string, mission: string, captured: boolean) => `${kingdom} has discovered your operation (${mission.toLowerCase()})${captured ? " and captured your agent" : ""}. They demand an explanation.`,
    crisisClosed: (kingdom: string, answer: string, won: boolean) => (answer ? `${answer}: ${kingdom} ${won ? "lets the matter rest" : "is not satisfied"}.` : `${kingdom} received no answer and imposes sanctions.`), foreignPlot: (kingdom: string, mission: string, land: string) => `Agents of ${kingdom} uncovered in ${land}: ${mission.toLowerCase()}.`,
    foreignPlotDone: (mission: string, land: string, kingdom: string, gold: number) => `${kingdom ? `Agents of ${kingdom}` : "Unknown agents"} struck in ${land}: ${mission.toLowerCase()}.${gold > 0 ? ` ${gold} cobalt lost.` : ""}`, agentFreed: (name: string) => `${name} is home again.`, agentLost: (name: string, kingdom: string) => `${name} will not come back from ${kingdom}.`,
  },
  told: { recruited: (name: string) => `${name} enters your service.`, posted: "The agent is on the way.", dismissed: "The agent has left the service.", started: (count: number) => `The operation begins. First report in ${days(count)}.`, aborted: "The operation is called off.", won: "It worked.", lost: "It did not work." },
};
export const intelligenceTexts = live(englishIntelligenceTexts, intelligenceTextsFr);
export type IntelligenceTexts = Full<typeof englishIntelligenceTexts>;
