import { grandTextsFr } from "./fr/grandTexts";
import { live, type Full } from "./language";
import type { Danger, Estimate, Fame, InterestId, SiegeOutcome, TacticReason, UnitCategory } from "@/core/realm";
import type { RouteNeed } from "@/core/trade";
import type { CouncilRefusal } from "@/core/council";
import type {
  BattleApproach, BattleConsequence, BattlePhaseId, CouncilCause, CouncilMeasure, CouncilReply, CouncilStance, DecisionReason, GrievanceCause, LaneReason, MilitaryTrait, RouteEventId, RouteProposal, RouteStatus, SummitTopic, TradeLane, VoteReason,
} from "@/core/types";

/* Textes de la version 10 : le Concile, les chefs de guerre, les batailles, les routes et les cours qui décident. */

const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

/* ---------- Concile ---------- */

const causes: Record<CouncilCause, string> = { aggression: "unjust war", smuggling: "smuggling under the protection of the crown", brokenTreaty: "a broken treaty", conquest: "seizing a province by force", threat: "threats against a free throne" };
const measures: Record<CouncilMeasure, { name: string; text: string }> = {
  condemn: { name: "Public condemnation", text: "Every court hears the verdict. Trust in the condemned throne falls." },
  sanctions: { name: "Sanctions", text: "The members who voted for it trade less with the condemned, and refuse most treaties." },
  tradeRestrictions: { name: "Trade restrictions", text: "The members who voted for it raise duties and inspect every caravan." },
};
const stances: Record<CouncilStance, string> = { for: "For", against: "Against", abstain: "Abstains" };
const votes: Record<VoteReason, string> = {
  accuser: "Brought the complaint", accused: "Is the accused", ally: "Stands by an ally", relation: "Prefers one of the two courts", distrust: "Does not trust the accused", grievance: "Has a grievance of its own", commerce: "Protects its trade", fear: "Fears the stronger side", principle: "Condemns the act itself", persuaded: "Was persuaded during the debates", undecided: "Sees no reason to choose",
};
const replies: Record<CouncilReply, { name: string; text: string }> = {
  apologise: { name: "Apologise", text: "Admit the fault before the thrones. Some votes soften." },
  compensate: { name: "Offer compensation", text: "Pay for the harm. The grievance is settled, and the complaint often falls." },
  deny: { name: "Deny everything", text: "Free, and believed only by those who still trust you." },
  counter: { name: "Accuse in return", text: "Remind the thrones of what the accuser did to you." },
};
const topics: Record<SummitTopic, { name: string; text: string }> = {
  peace: { name: "peace", text: "Trust grows between every ruler who comes." }, commerce: { name: "trade", text: "Courts leave with a better opinion of each other's merchants." }, science: { name: "science", text: "Guests share discoveries. Research gains insight." },
};
const councilRefusals: Record<Exclude<CouncilRefusal["reason"], "resources">, string> = {
  noCause: "They have done nothing the Council would judge.", caseOpen: "A complaint between you is already being debated.", caseClosed: "This debate is over.", answered: "You have already answered.", involved: "This throne is a party to the case.", lobbied: "You have already spoken to this court about it.",
  summitSoon: "The thrones met recently. Wait before the next summit.", atWarHost: "No one attends a summit held by a throne at war.", fallen: "This kingdom no longer exists.",
};

/* ---------- Cours ---------- */

const grievances: Record<GrievanceCause, string> = { war: "Waged war", conquest: "Took a province", brokenTreaty: "Broke a treaty", smuggling: "Smuggled goods", threat: "Made threats", desertion: "Left an ally alone", embargo: "Closed its markets", espionage: "Sent spies" };
const interests: Record<InterestId, string> = { water: "Secure water", food: "Food supplies", stone: "Building stone", crystals: "Crystals", market: "Control of trade", border: "New land", claims: "Lost provinces", security: "Safe borders", learning: "New techniques", peace: "Lasting peace" };
/** Pourquoi une cour a agi. Se lit après « because ». `{x}` : l'autre royaume. */
const reasons: Record<DecisionReason, string> = {
  claim: "it holds an old claim there", weakNeighbour: "it judged its neighbour too weak to resist", ambition: "it serves the ambition of its ruler", threat: "it feels threatened", sharedEnemy: "they share an enemy", friendship: "the two courts are on good terms",
  need: "its people lack what others have", weariness: "its people are tired of war", victory: "it had won enough", defeat: "it could not win", distrust: "its ruler distrusts {x}", grievance: "it has not forgotten what {x} did", wealth: "its treasury allows it",
  temper: "its new ruler sees the world differently", defence: "the war demands it", unrest: "its throne and provinces are restless", relation: "relations with {x} are too cold", interest: "it gains too little from the bargain", obligation: "it had already given its word elsewhere",
  strength: "the balance of forces speaks against it", commerce: "it wants to grow rich through trade", policy: "its policy calls for it", aggression: "it condemns aggression",
  weakness: "its army is much weaker than those around it", dependence: "it depends too much on a single market", succession: "a throne needs heirs",
};
const decisions = {
  war: (x: string) => `went to war with ${x}`, peace: (x: string) => `made peace with ${x}`, treaty: (x: string, treaty: string) => `signed with ${x}: ${treaty.toLowerCase()}`, summit: "called a summit of the thrones", refusal: (x: string, act: string) => `refused ${x}: ${act.toLowerCase()}`,
  recruit: (unit: string) => `is training ${unit}`, work: (land: string, work: string) => `began work in ${land}: ${work.toLowerCase()}`, expand: (land: string) => `sent envoys to ${land}`, study: (tech: string) => `is studying ${tech}`, lane: (x: string, good: string) => `opened a ${good.toLowerCase()} route with ${x}`,
  rivalry: (x: string) => `declared ${x} its rival`, complaint: (x: string, cause: string) => `accused ${x} before the Council of ${cause}`, vote: (x: string) => `voted on ${x} at the Council`, embassy: (x: string) => `opened an embassy with ${x}`, aid: (x: string) => `sent aid to ${x}`,
  breach: (x: string, treaty: string) => `broke its word to ${x}: ${treaty.toLowerCase()}`, bloc: (x: string, kind: string) => `formed a ${kind.toLowerCase()} with ${x}`, embargo: (x: string) => `closed its markets to ${x}`, secret: "prepared something behind closed doors",
  grain: (x: string) => `bought grain from ${x}`, wedding: (name: string) => `celebrated the wedding of ${name}`, heir: (name: string) => `named ${name} heir to the throne`,
  newRuler: (name: string) => `crowned ${name}`, withdrew: (x: string, treaty: string) => `withdrew from a treaty with ${x}: ${treaty.toLowerCase()}`,
};

/* ---------- Armée ---------- */

const traits: Record<MilitaryTrait, { name: string; good: string; bad: string }> = {
  brilliantStrategist: { name: "Brilliant Strategist", good: "Stronger in every battle, above all when flanking.", bad: "Bold plans use more supplies." },
  defensiveExpert: { name: "Defensive Expert", good: "Very strong in defence, with fewer losses.", bad: "Hesitates when attacking." },
  aggressiveCommander: { name: "Aggressive Commander", good: "Strong in attack, better still in an assault.", bad: "Loses many more soldiers, and defends poorly." },
  desertSpecialist: { name: "Desert Specialist", good: "Master of dunes, sand and rock. Saves supplies.", bad: "Slightly weaker anywhere else." },
  siegeEngineer: { name: "Siege Engineer", good: "Opens walls much faster.", bad: "Less gifted in open battle." },
  logisticsExpert: { name: "Logistics Expert", good: "The army stays supplied far from home.", bad: "Slightly weaker in battle." },
  cautiousCommander: { name: "Cautious Commander", good: "Far fewer losses, and good retreats.", bad: "Slower marches and weaker attacks." },
  inspirationalLeader: { name: "Inspirational Leader", good: "Soldiers keep their courage, even after a defeat.", bad: "Impatient with long sieges." },
  ruthlessTactician: { name: "Ruthless Tactician", good: "Wins at any price.", bad: "The price is paid in lives and morale." },
  inexperienced: { name: "Inexperienced", good: "Learns fast. The trait fades after a few battles.", bad: "Weaker, and results are harder to predict." },
};
const fames: Record<Fame, string> = { unknown: "Unknown to the public", known: "Known in the army", famous: "Famous", legend: "A living legend" };
const dangers: Record<Danger, string> = { none: "No threat to the throne", watch: "Restless: watch this commander", serious: "Dangerous: could turn the army against you" };
const categories: Record<UnitCategory, string> = { standard: "Standard infantry", professional: "Professional regiments", royal: "Royal guard", specialised: "Specialised formations" };

const approaches: Record<BattleApproach, { name: string; text: string }> = {
  assault: { name: "Direct assault", text: "Break the line at once. Heavy troops shine, losses are high. Good against ranged troops." },
  balanced: { name: "Balanced engagement", text: "No weakness, no surprise. Better with several kinds of troops." },
  defensive: { name: "Defensive formation", text: "Hold and wear them out. Best on your own ground. Weak against flanking." },
  flank: { name: "Flanking manoeuvre", text: "Go around them on open ground. Needs mobile troops." },
  ranged: { name: "Ranged pressure", text: "Strike from afar. Needs marksmen or artillery. Weak if the enemy closes in." },
  withdraw: { name: "Strategic withdrawal", text: "Leave the field in order. You lose the ground and save the army." },
};
const tactics: Record<TacticReason, string> = { troops: "Your troops for this plan", terrain: "The ground", counter: "The enemy's own plan", morale: "Morale", variety: "Mix of troops", role: "Attacking or defending", retreat: "Leaving the field" };
const estimates: Record<Estimate, string> = { strongAdvantage: "Strong advantage", slightAdvantage: "Slight advantage", balanced: "Balanced battle", slightDisadvantage: "Slight disadvantage", severeDisadvantage: "Severe disadvantage" };
const phases: Record<BattlePhaseId, string> = { opening: "Opening", clash: "Clash", turn: "Turning point", outcome: "Outcome" };
const consequences: Record<BattleConsequence, string> = {
  landOpen: "The road into the province is open. It can now be occupied or besieged.", siegeBroken: "The siege is broken.", armyShattered: "The beaten army lost more than a third of its soldiers. It will need a long rest.", retreat: "The beaten army retreats to the nearest safe land and regroups.",
  warTurned: "This victory weighs heavily on the course of the war.", commanderFamed: "A commander earned a name. The army listens, and so does the court.", withdrawn: "The army left the field in order and kept most of its strength.", stalemate: "Neither side truly won. The next battle is open.",
};
const endings: Record<SiegeOutcome, string> = {
  surrender: "the defenders surrender.", assault: "the walls are taken by assault.", breached: "the breach is open and the garrison gives up.", famine: "hunger opens the gates.", withdrawal: "the defenders slip away.", abandoned: "the besiegers give up.", relief: "a relief army saves the city.", terms: "the gates open on agreed terms.",
};

/* ---------- Routes ---------- */

const statuses: Record<RouteStatus, { name: string; text: string }> = {
  proposed: { name: "Proposed", text: "Another kingdom suggests this route. Nothing exists until you confirm it." }, construction: { name: "Under Construction", text: "Wells, stages and depots are being built." }, active: { name: "Active", text: "Caravans travel normally." },
  disrupted: { name: "Disrupted", text: "Something holds the caravans. It will pass, or needs your attention." }, blockaded: { name: "Blockaded", text: "An enemy army or a siege cuts the road." }, suspended: { name: "Suspended", text: "Paused by you, or closed by politics." }, closed: { name: "Closed", text: "This route no longer exists." },
};
const event = (name: string, text: (town: string, gold: string, count: number) => string) => ({ name, text });
const routeEvents: Record<RouteEventId, { name: string; text: (town: string, gold: string, count: number) => string }> = {
  delivery: event("Delivery", (town) => `Goods delivered in ${town}.`),
  demand: event("New demand", (town) => `Buyers in ${town} are asking for more of your goods. Prices rise there.`),
  dispute: event("Merchant dispute", (town, gold) => `Merchants quarrel over the weights in ${town}. Settling it costs ${gold} cobalt.`),
  bandits: event("Bandit activity", (town, gold, count) => `Bandits watch the road to ${town}. Losses of ${gold} cobalt, and the next caravan waits ${days(count)}.`),
  theft: event("Theft", (town, gold) => `An unguarded camp on the road to ${town} is robbed of ${gold} cobalt.`),
  tension: event("Political tension", (town, _gold, count) => `Officials in ${town} find new papers to ask for. The caravan waits ${days(count)}.`),
  borderClosed: event("Border closed", (town, _gold, count) => `Unrest closes a border on the way to ${town} for ${days(count)}.`),
  inspection: event("Customs inspection", (town, _gold, count) => `Customs officers open every crate bound for ${town}. ${days(count)} lost.`),
  incident: event("Diplomatic incident", (town) => `A careless word at the gate of ${town} reaches the palace. The relation suffers.`),
  breakdown: event("Transport breakdown", (town, gold, count) => `A breakdown on the road to ${town} costs ${gold} cobalt and ${days(count)}.`),
  opportunity: event("Business opportunity", (town, gold) => `A grateful partner in ${town} shares a good deal: ${gold} cobalt.`),
};
const proposalReasons: Record<RouteProposal["reason"], string> = { shortage: "Their people lack it.", surplus: "They have more than they need.", friendship: "They want to strengthen the friendship." };
const laneReasons: Record<LaneReason, string> = { surplus: "One side has more than it needs", shortage: "One side lacks it", ambition: "A ruler wants to control trade", friendship: "The two courts are close" };
const laneStatuses: Record<TradeLane["status"], string> = { active: "Active", disrupted: "Disrupted", blockaded: "Blockaded", suspended: "Suspended" };
const needs: Record<RouteNeed["id"], string> = { access: "Open market", technology: "Transport technique", roads: "Roads along the way", accord: "Trade agreement or alliance", pilot: "A merchant to lead it" };

const englishGrandTexts = {
  council: { name: "Council of Thrones", causes, measures, stances, votes, replies, topics, refusals: councilRefusals, outcomes: { adopted: "Adopted", rejected: "Rejected", withdrawn: "Withdrawn" }, verdicts: { adopted: "The measure is adopted.", rejected: "The complaint is rejected.", withdrawn: "The complaint is withdrawn." } },
  courts: { grievances, interests, reasons, decisions, others: "others", because: (kingdom: string, act: string, reason: string) => `${kingdom} ${act} because ${reason}.` },
  army: { traits, fames, dangers, categories, approaches, tactics, estimates, phases, consequences, endings },
  routes: { statuses, needs, laneReasons, laneStatuses },
  routeEvents,
  proposals: { reasons: proposalReasons, note: (kingdom: string, town: string, good: string, reason: string) => `${kingdom} proposes a trade route to ${town} for ${good}. ${reason}` },
};
export const grandTexts = live(englishGrandTexts, grandTextsFr);
export type GrandTexts = Full<typeof englishGrandTexts>;
