import { courtTextsFr } from "./fr/courtTexts";
import { live, type Full } from "./language";

import { CAPITAL_NAME } from "@/core/world";

/* Textes du Concile, de l'humeur des cours et des conseils de la grande stratégie. */

const weeks = (count: number) => (count === 1 ? "1 week" : `${count} weeks`);

const englishCourtTexts = {
  tabs: { courts: "Courts", blocs: "Blocs", summat: "Summat", spies: "Espionage", council: "Council of Thrones", world: "World decisions" },
  sections: "Diplomacy sections",
  mood: {
    title: "What they think", trust: "Trust in your word", trustOf: (value: number) => (value >= 70 ? "Strong" : value >= 50 ? "Fair" : value >= 30 ? "Fragile" : "Broken"), grievances: "Grievances against you", ours: "Your grievances against them", none: "None", rivals: "Rivals", interests: "Interests", decisions: "Recent decisions",
    embassies: "Embassies", ourEmbassy: "Your embassy in their capital", ourAmbassador: "Your ambassador", theirEmbassy: `Their embassy in ${CAPITAL_NAME}`, noEmbassy: "No permanent mission", noContact: "No official relations yet", contact: "Official relations established", fades: (left: number) => `forgotten in ${weeks(left)}`,
    complain: "Bring a complaint", complainText: "Ask the Council of Thrones to judge what they did.", measure: "What you ask for", file: "File the complaint", expected: "If the vote took place today",
  },
  council: {
    intro: "Every throne has a voice here, and its weight follows its lands, its strength and its envoys. Each vote has reasons that you can read, and sometimes change.",
    cases: "Open debates", noCase: "No complaint is being debated.", past: "Past verdicts", sanctions: "Measures in force", noSanction: "No sanction is in force.",
    accuses: (accuser: string, accused: string, cause: string) => `${accuser} accuses ${accused} of ${cause}.`, asks: (measure: string) => `Requested measure: ${measure}.`, closes: (left: number) => (left <= 0 ? "The vote takes place this week." : `Vote in ${weeks(left)}.`),
    reading: "How the thrones lean today", result: { adopted: "The measure would pass", rejected: "The complaint would fail" }, weight: (value: string) => `weight ${value}`, yourVoice: "Your voice", lobby: "Speak to a court", lobbyWith: "Court", convince: { for: "Win them for the complaint", against: "Turn them against it" }, swing: (points: number) => `Expected effect: ${points} points of opinion.`,
    lobbyNote: "The warmer your relations, the more your words count.", answer: "You are accused. How do you answer?", answered: (reply: string) => `Your answer: ${reply}.`, target: (names: string) => `Applied by ${names}.`, until: (left: number) => `Ends in ${weeks(left)}.`, votes: "All voices", you: "Your empire", youAccused: "your empire",
    complaint: "Bring a complaint", complaintText: "You can only accuse a throne that wronged you or broke the peace.", accused: "Accused", noTarget: "No throne has given you a reason to complain.",
    summit: "Call a summit", summitText: `Invite the thrones to ${CAPITAL_NAME}. Only courts that do not dislike you will travel.`, guests: (count: number) => (count === 0 ? "Nobody would come today." : count === 1 ? "1 ruler would come." : `${count} rulers would come.`), topic: "Subject", call: "Send the invitations", held: (host: string, topic: string, left: number) => `${host} hosts a summit about ${topic}. It opens in ${weeks(left)}.`,
  },
  world: { intro: "Foreign courts pursue their own goals. These are their latest decisions, with the reason that led to each of them.", empty: "The courts have not taken any notable decision yet.", lanes: "Trade between other kingdoms", filter: "Show", all: "All kingdoms", more: "Show older decisions" },
  digest: { title: (count: number) => (count === 1 ? "1 minor report" : `${count} minor reports`), open: "Read", close: "Hide", clear: "Clear reports" },
  enlarged: "The world has opened up: armies, commanders, a Council of Thrones and trade routes now live on the map. Your empire, family, realm and stores are exactly as you left them. Your caravans keep their roads, and appear as routes that you can manage.",
  guide: {
    label: "First steps in grand strategy", done: "Done. Well played.", skip: "Next", finish: "Finish",
    steps: {
      diploMap: { title: "Read the world", text: "The map has several readings. The diplomatic one shows at a glance who likes you and who does not.", show: "Open the diplomatic map" },
      neighbour: { title: "Meet a neighbour", text: "Select a foreign province. The panel shows who rules it, what that ruler thinks, and what you can do there.", show: "Show a neighbour" },
      contact: { title: "Open a door", text: "Begin with official relations or an ambassador. Treaties come more easily afterwards.", show: "Open their court" },
      agreement: { title: "A first agreement", text: "Propose a trade agreement or a pact. Before you send it, you see the chance and every reason behind it.", show: "See the proposals" },
      firstRoute: { title: "Your first trade route", text: "No route exists until you create one. Pick a destination on the map, then the goods, and confirm the price.", show: "Create a route" },
      foundCity: { title: "Found a city", text: "A province you control can hold new cities. Choose a tile: its colour and its reasons say how well people would live there.", show: "Choose a place" },
      cityWork: { title: "Build in your city", text: "Homes, water, food and temples come first. A city that lacks nothing grows by itself and changes shape on the map.", show: "Open the City Builder" },
      summField: { title: "The rare plant", text: "Summ grows on few tiles. The map shows where, and every tile explains why. A field gives raw Summ only.", show: "See where Summ grows" },
      summatPlant: { title: "From Summ to Summat", text: "Only a processing facility joins Summ and crystals into Summat. Many kingdoms forbid it, so check their law before you sell.", show: "Open the Summat industry" },
      recruits: { title: "Raise soldiers", text: "Recruits take time to train, then cost pay and bread every week. The price is shown before you confirm.", show: "Open recruitment" },
      army: { title: "Shape an army", text: "Soldiers gather in an army. You can name it, divide it, or join two armies in the same province.", show: "See the armies" },
      commander: { title: "Choose a commander", text: "A commander changes how an army fights, for better and for worse. Success also makes a commander influential.", show: "See the commanders" },
      marchOrder: { title: "Give a marching order", text: "Select the army on the map, choose Move, then a province. The path and its duration appear before you decide.", show: "Show the army" },
      terrain: { title: "Ground and bread", text: "Dunes slow an army, mountains protect the defender, and supplies fall far from home. The military map shows who holds each land and where the walls are.", show: "Open the military map" },
      battle: { title: "Before a battle", text: "During a war, choose an enemy land and study the battle first. You compare both armies and pick a plan. Reports explain every result.", show: "Read about battles" },
      arms: { title: "The arts of war", text: "Military techniques unlock new regiments and better supply. Their effect is written on every card.", show: "Open the technologies" },
      complaints: { title: "The Council of Thrones", text: "Smuggling, broken treaties and unjust wars can be judged. Sanctions follow a vote, and every vote has reasons.", show: "Open the Council" },
    },
  },
};
export const courtTexts = live(englishCourtTexts, courtTextsFr);
export type CourtTexts = Full<typeof englishCourtTexts>;

