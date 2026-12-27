import { CAPITAL_NAME } from "@/core/world/capital";
import { covertTextsFr } from "./fr/covertTexts";
import { live, type Full } from "./language";
import type { AnswerView, BanCause, DetectionFactorId, MarketCause } from "@/core/covert";
import type { CovertCare, CovertRoute, ForeignReaction, IncidentAnswer, IncidentOutcome, IncidentSeverity, RiskBand } from "@/core/types";
import { inText } from "./inText";

const bans: Record<BanCause, string> = { law: "forbidden by law", custom: "forbidden by custom", monopoly: "reserved for the throne", licence: "needs a trade treaty", embargo: "embargo", war: "war", suspended: "You suspended exports yourself" };
const places: Record<MarketCause, string> = { free: "free town", border: "border town", remote: "remote post", unrest: "unrest", hub: "busy trading place", war: "a kingdom at war", embargo: "embargo", network: "your own network" };
const bands: Record<RiskBand, string> = { low: "Low", moderate: "Moderate", high: "High", extreme: "Extreme" };
const factors: Record<DetectionFactorId, string> = {
  base: "Any forbidden cargo", good: "Nature of the goods", borders: "Border guards and order", relation: "Relations with the kingdom", roads: "Roads and patrols", agent: "Skill and loyalty of the agent", watch: "Character of their ruler", suspicion: "Suspicion after past affairs",
  sanctions: "Stricter inspections", tension: "War", transport: "Transport", care: "Precautions", network: "Your covert networks", size: "Size of the cargo",
};
const routes: Record<CovertRoute, { name: string; text: string }> = { direct: { name: "Trade road", text: "Fast, among honest caravans and patrols." }, detour: { name: "Desert tracks", text: "Longer, far from the roads and the guards." } };
const cares: Record<CovertCare, { name: string; text: string }> = { quick: { name: "Move fast", text: "No extra cost. Little is hidden." }, careful: { name: "Travel carefully", text: "False bottoms and night marches. Slower, a small extra cost." }, bribes: { name: "Pay the right people", text: "Expensive, and often useful. Never a guarantee." } };
const severities: Record<IncidentSeverity, string> = { minor: "Minor incident", serious: "Serious incident", grave: "Grave incident" };
const reactions: Record<ForeignReaction, { name: string; text: string }> = {
  tolerate: { name: "Looks away", text: "Their officials keep the cargo and say nothing. They need this trade too." }, explain: { name: "Asks for an explanation", text: "A polite letter, for now." }, complain: { name: "Files a formal complaint", text: "Inspections become stricter while they wait." },
  exploit: { name: "Uses the scandal", text: "They ask for a very large compensation, with a smile." }, suspend: { name: "Suspends trade", text: "Their markets are closed until the matter is settled." }, denounce: { name: "Denounces you publicly", text: "Every court has heard the story." }, coalition: { name: "Calls on its allies", text: "If the matter ends badly, the allies may join an embargo." },
};
const answers: Record<IncidentAnswer, { name: string; text: string }> = {
  admit: { name: "Admit it", text: "Half the fine. Honesty helps your name, even if they stay angry." }, deny: { name: "Deny everything", text: "Free. If they have proof, it becomes a scandal." }, compensate: { name: "Pay the compensation", text: "The full fine. The affair ends, sanctions fall and your agent comes home." },
  recall: { name: "Recall the merchant", text: "Your agent leaves every route and is freed. The merchant and the family will remember." }, abandon: { name: "Abandon the shipment", text: "You ask for nothing back and drop other affairs in this kingdom. Your agent stays in custody." }, negotiate: { name: "Negotiate in private", text: "Some cobalt and influence. If it works, everything is forgotten." },
  cooperate: { name: "Cooperate with their inquiry", text: "Costs influence. You stop tolerating the networks, and their suspicion falls." }, punish: { name: "Punish the smugglers", text: "You crack down. Merchant houses resent it. Less convincing if they blame the crown." }, restrict: { name: "Restrict Summat exports", text: "Certain. The policy becomes Strict Regulation." }, defend: { name: "Defend your sovereignty", text: "Summat is legal in Nephar. Prestige rises, relations suffer." }, persist: { name: "Promise, and continue in secret", text: "A little cobalt for silence. If they find out, it becomes a scandal." },
  blame: { name: "Blame an intermediary", text: "Free. Believable once, not twice. Your agent will hate you for it." }, accept: { name: "Accept the consequences", text: "You say nothing against it. The sanctions follow." },
};
const outcomes: Record<IncidentOutcome, string> = { forgiven: "Forgotten", settled: "Settled", punished: "Punished", scandal: "Public scandal", tolerated: "Tolerated" };
const proofs: Record<AnswerView["factors"][number]["id"], string> = { control: "Your control over the trade", relation: "Relations", ruler: "Diplomacy of the ruler", proof: "Strength of the case", reputation: "Commercial reputation", past: "Past affairs", agent: "Your agent", severity: "Gravity of the affair", need: "They need your goods" };
const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

const englishCovertTexts = {
  intro: "Nothing here is written in the royal accounts by name. Profits are high, and so is the price of being caught. War never comes from smuggling alone.",
  bans, places, bands, factors, routes, cares, severities, reactions, answers, outcomes, proofs,
  incidents: "Affairs awaiting your answer", noIncidents: "No kingdom is asking questions.", answerIn: (count: number) => `Answer within ${days(count)}. Silence is an answer too.`, seized: (count: string, good: string, town: string) => `${count} ${inText(good)} seized near ${town}`, fine: "Compensation asked", told: "Kingdoms informed", held: "Your agent is held",
  chance: (percent: number) => (percent === 100 ? "Certain" : `${percent}% chance`), whyChance: "Why these chances", answerRefusals: { noAgent: "No agent of yours is involved.", notPlausible: "After several affairs, no one would believe it.", resources: "You cannot pay for this." },
  offers: "Whispers", noOffers: "No whisper today. They come from known towns where the law is far away.", sell: "Bring in", buy: "Bring out", until: (count: number) => `${days(count)} left`, prepare: "Prepare", hide: "Close", pays: (price: string, value: string) => `${price} each, usual value ${value}`,
  agent: "Agent", stranger: "Unknown intermediary", transport: "Transport", route: "Route", care: "Precautions", inStore: (count: string) => `${count} taken from your warehouse`, bought: "Goods bought in secret", travel: "Journey", caution: "Precautions", share: "Share of the agent", revenue: "Paid on delivery", storeValue: "Worth of your own goods", profit: "Expected profit", exposed: "Lost if seized",
  duration: "Journey", each: (count: number) => `${days(count)} each way`, risk: "Risk of discovery", whyRisk: "Why this risk", riskNote: "This is the real chance. If relations or suspicion change on the way, it changes too.", launch: "Send the convoy", launchWarning: (band: string) => `The risk is ${band.toLowerCase()}. If the convoy is caught, the cargo is lost and the kingdom will react.`, launchConfirm: "Send it", keep: "Not yet", legalNote: (name: string) => `Under the law of ${name}`,
  convoy: "Covert convoy", operations: "Convoys on the way", noOperations: "No covert convoy is on the way.", reaches: (count: number) => `reaches the border in ${days(count)}`, returns: (count: number) => `home in ${days(count)}`, recall: "Call it back", recalled: "Called back",
  places_title: "Where the law is weak", noPlaces: "No black market is known. Explore border towns, remote posts and busy foreign places.", under: (kingdom: string) => `Law of ${kingdom}`, suspicion: "Suspicion", noSuspicion: `No customs house suspects ${CAPITAL_NAME}.`,
  past: "Past affairs", noPast: "Nothing has ever been proven.", record: (count: number, profit: string) => `${count} successful convoys. Total result: ${profit} cobalt.`, contraband: "Contraband by kingdom", consequences: "Consequences in force", noConsequences: `No sanction is in force against ${CAPITAL_NAME}.`,
  notes: {
    smuggled: (good: string, town: string, profit: string) => `The covert affair in ${town} is done. ${good}, result ${profit} cobalt.`, caught: (good: string, kingdom: string, reaction: string, count: number) => `${kingdom} has seized a cargo of ${inText(good)} from ${CAPITAL_NAME}. Reaction: ${reaction.toLowerCase()}. Answer within ${days(count)}.`,
    denounced: (kingdom: string, count: number) => `${kingdom} denounces ${CAPITAL_NAME} for smuggling before ${count === 1 ? "one other court" : `${count} other courts`}.`, sanctioned: (kingdom: string, kind: string) => (kind === "suspension" ? `${kingdom} suspends all trade with ${CAPITAL_NAME}.` : `${kingdom} imposes punitive duties on your goods.`),
    embargoed: (kingdom: string, by: string, count: number) => (by === "ours" ? `${CAPITAL_NAME} closes its trade with ${kingdom}.` : by === "allies" ? `${count === 1 ? "An ally" : `${count} allies`} of ${kingdom} ${count === 1 ? "joins" : "join"} the embargo against ${CAPITAL_NAME}.` : `${kingdom} declares an embargo against ${CAPITAL_NAME}.`),
    embargoLifted: (kingdom: string, by: string) => (by === "ours" ? `${CAPITAL_NAME} trades with ${kingdom} again.` : `${kingdom} opens its markets to ${CAPITAL_NAME} again.`), affairClosed: (kingdom: string, outcome: string) => `The smuggling affair with ${kingdom} is closed. Outcome: ${outcome.toLowerCase()}.`, tolerated: (good: string, kingdom: string) => `Officials of ${kingdom} kept a cargo of ${inText(good)} and chose to say nothing.`,
  },
};
export const covertTexts = live(englishCovertTexts, covertTextsFr);
export type CovertTexts = Full<typeof englishCovertTexts>;
