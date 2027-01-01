import type { DebateId, ScienceBrake, StateMatterId, TechNeed } from "@/core/advisor";
import type { DynastyMatter } from "@/core/dynasty";
import type { AlertId } from "@/core/economy";
import type { DevelopmentId } from "@/core/mentor/advice";
import type { AdviceId } from "@/core/realm";
import type { AdvisorId, CounselPace, CounselSeverity } from "@/core/types";
import { counselTextsFr } from "./fr/counselTexts";
import { live, type Full } from "./language";

/*
 * Voix du Conseil. La situation vient des textes que chaque système possédait déjà ; ici vivent la raison (pourquoi
 * cela compte), le nom de l'action et le caractère de chaque conseiller.
 */
type Matter = Exclude<DynastyMatter["kind"], "decision" | "succession">;

const advisors: Readonly<Record<AdvisorId, { name: string; focus: string; motto: string; openings: Readonly<Record<CounselSeverity, string>> }>> = {
  economic: { name: "Economic Advisor", focus: "Production, stores, trade and the treasury", motto: "Counts twice, spends once.", openings: { urgent: "I have checked the figures three times.", decision: "Someone is waiting for our signature.", warning: "The accounts are trying to tell us something.", opportunity: "There is money on the table.", development: "A small investment, if I may." } },
  military: { name: "Military Advisor", focus: "Armies, borders and threats", motto: "Trusts walls, then people.", openings: { urgent: "This will not wait for tomorrow.", decision: "The officers want an order.", warning: "I do not like what I see at the border.", opportunity: "The road is open. It will not stay open.", development: "A quiet season is a good time to train." } },
  diplomatic: { name: "Diplomatic Advisor", focus: "Foreign courts, treaties and rivalries", motto: "Never says no before dessert.", openings: { urgent: "An answer is expected, and soon.", decision: "They are too polite to ask twice.", warning: "Silence from a court is never empty.", opportunity: "A letter now would be worth ten later.", development: "It costs nothing to be civil." } },
  scientific: { name: "Scientific Advisor", focus: "Research, technology and crystals", motto: "Forgets meals, never results.", openings: { urgent: "The numbers leave no doubt.", decision: "The scholars need a direction.", warning: "There is an error somewhere, and it is growing.", opportunity: "We are one step away. A very interesting step.", development: "I have a theory." } },
  royal: { name: "Royal Advisor", focus: "Dynasty, legitimacy and the great houses", motto: "Remembers every family tree.", openings: { urgent: "The throne itself is concerned.", decision: "The family looks to you.", warning: "I hear voices in the corridors.", opportunity: "The moment is well chosen.", development: "A reign is made of small gestures." } },
};

const why: {
  alert: Readonly<Record<AlertId, string>>; realm: Readonly<Record<AdviceId, string>>; dynasty: Readonly<Record<Matter, string>>; growth: Readonly<Record<DevelopmentId, string>>; state: Readonly<Record<StateMatterId, string>>;
} = {
  alert: {
    shortage: "People go hungry or thirsty, their mood falls, and families leave after a few weeks.", running: "Once the stores are empty, production slows and people leave.", arrears: "Unpaid crews work less, everywhere at once.", deficit: "An empty treasury stops works, armies and treaties together.",
    unrest: "Unhappy people work less, and their anger feeds every other crisis.", crowded: "Without homes, no new family can settle and growth stops.", full: "Everything produced beyond this point is lost.", nearlyFull: "Soon, part of the production will be lost.",
  },
  realm: {
    offers: "An unanswered proposal expires, and courts remember being ignored.", siegeHome: "A province that falls takes its income and its people with it.", enemyNear: "An undefended province can fall in a few weeks.", occupied: "An occupied province pays nothing and grows used to its new masters.", hungryArmy: "A hungry army loses its morale before it loses its men.",
    noCommander: "Without a commander, the army fights below its strength.", weary: "War weariness lowers stability in every province.", peacePossible: "Every week of war costs men, cobalt and patience.", undefended: "Weak borders invite neighbours who are looking for land.", revolt: "A revolt left alone can take the province out of the realm.",
    unrest: "A restless province earns less, and a revolt costs far more than relief.", noGovernor: "Without a governor, a province earns less and joins the realm more slowly.", disloyalGovernor: "A bitter governor may pull the province away.", overreach: "Beyond what the administration can follow, every province becomes less stable.",
    factionCrisis: "A faction in open crisis takes away its support, its money or its soldiers.", factionAngry: "Discontent grows into a crisis if nothing changes.", factionDemand: "A demand that is refused or ignored feeds resentment.", threat: "A stronger neighbour that dislikes you only needs a pretext.",
    tradePossible: "A trade agreement brings income and makes war less likely.", pactPossible: "An ally makes every enemy think twice.", firstLand: "Each province brings income, soldiers and distance between the enemy and the capital.", develop: "A developed province earns more for the rest of the game.",
    neighbourCrisis: "A weakened court remembers who helped it, and who did not.", vassalReady: "A peaceful union costs less than any war.",
  },
  dynasty: {
    improvement: "Every progress of the ruler helps the whole realm.", suitors: "A marriage decides alliances and heirs.", single: "Without children, the succession will belong to others.", failing: "A badly prepared succession can break the peace of the realm.", noHeir: "A throne without an heir invites every ambition.",
    heirUntrained: "Education shapes the ruler of tomorrow, and childhood does not come back.", youngHeir: "A child on the throne means a regent, and regents have opinions.", disloyal: "A minister without loyalty gives little, and may help a plot.", vacant: "Each empty office is a bonus the realm does not receive.", weakClaim: "Low legitimacy feeds plots and weakens the next succession.",
  },
  growth: {
    foodDeficit: "Growth stops when food runs out, and hunger drives people away.", waterDeficit: "Without water, people and fields suffer in the same week.", goldDeficit: "A treasury that shrinks will one day refuse to pay.", cityNeed: "A city that lacks something grows less and earns less.", freePlots: "An empty plot still costs you what it could have earned.",
    peopleShort: "Buildings without the right people produce only part of what they could.", research: "Each week without research is a week given to your rivals.", expandCapital: "A larger capital opens new buildings, homes and plots.", foundCity: "A new city brings people, work and a hold on the land.", explore: "You cannot trade with, or prepare for, what you do not know.",
    firstRoute: "Trade is the fastest income after taxes, and it earns friends.", firstContact: "No treaty, trade or warning is possible without relations.", treatyReady: "A trade agreement brings income and makes war less likely.", accordReady: "A steady buyer pays for the plants and leans towards you.", blocInvite: "A bloc protects its members, and expects them to answer.",
    spyCrisis: "Silence counts as a confession, and brings sanctions.", summatPlant: "Selling the plant leaves most of its value to others.", heir: "A throne without an heir invites every ambition.", agents: "Plots are cheaper to discover than to repair.",
  },
  state: {
    plantStopped: "A plant that waits still costs its upkeep and its workers.", techFocus: "This technology answers a need the empire has today.", summatAffair: "If nobody decides, the affair will settle itself, rarely in your favour.", delegation: "Official buyers pay well and strengthen the bond between two realms.", routeProposal: "A route proposed by a court is safer than one you must impose.",
    exportRisk: "Smuggled crates found abroad become an official incident.", rivalFriends: "To attack one would mean facing both.", hostileHouse: "A hostile great house looks for a plot, and allies to help it.", oldWound: "A past decision still weighs here every season. Only time or care will ease it.",
    peopleFalling: "Fewer people means fewer hands, less tax and empty workshops.", slowScience: "Each week won here is a week taken from your rivals.", weakBorder: "A hostile neighbour looks first where nobody stands guard.",
  },
};

const go: { realm: Readonly<Record<AdviceId, string>>; dynasty: Readonly<Record<Matter, string>>; state: Readonly<Record<StateMatterId, string>>; economy: string; city: string } = {
  realm: {
    offers: "Read the proposals", siegeHome: "Open the war", enemyNear: "See the province", occupied: "See the province", hungryArmy: "Go to the army", noCommander: "Choose a commander", weary: "Look for peace", peacePossible: "Negotiate peace", undefended: "Recruit soldiers", revolt: "Act in the province", unrest: "Act in the province", noGovernor: "Name a governor",
    disloyalGovernor: "See the governor", overreach: "Open the government", factionCrisis: "Call the council", factionAngry: "Call the council", factionDemand: "Read the request", threat: "Open their court", tradePossible: "Open their court", pactPossible: "Open their court", firstLand: "See the land", develop: "Order works", neighbourCrisis: "Open their court", vassalReady: "Open their court",
  },
  dynasty: { improvement: "Choose the progress", suitors: "Meet the suitors", single: "Call the matchmakers", failing: "Prepare the succession", noHeir: "Prepare the succession", heirUntrained: "Choose a study", youngHeir: "See the succession", disloyal: "See the court", vacant: "Fill the office", weakClaim: "See the ruler" },
  state: { plantStopped: "See the industry", techFocus: "See the technology", summatAffair: "Decide", delegation: "Receive them", routeProposal: "Study the route", exportRisk: "Review the networks", rivalFriends: "Open their court", hostileHouse: "Meet the house", oldWound: "See for yourself", peopleFalling: "Act on the cause", slowScience: "Remove the obstacle", weakBorder: "See the province" }, economy: "See the accounts", city: "Open the city",
};

const state: Readonly<Record<Exclude<StateMatterId, "plantStopped" | "techFocus" | "summatAffair">, { title: string; text: string }>> = {
  delegation: { title: "Summat buyers from {kingdom}", text: "{merchant} would like to buy Summat, officially." }, routeProposal: { title: "{kingdom} proposes a trade route", text: "Their merchants already know what they want to buy." },
  exportRisk: { title: "Summat is leaking into {kingdom}", text: "Summat is forbidden there, and crates without a seal are leaving your plants." }, rivalFriends: { title: "{kingdom} is not alone", text: "{friend} is bound by treaty to defend {kingdom}." },
  hostileHouse: { title: "House {house} is hostile", text: "This great house no longer hides what it thinks of the throne." }, oldWound: { title: "{place} remembers", text: "{legacy}: {about}" }, peopleFalling: { title: "{city} is losing people", text: "{amount} people leave or die there each week and are not replaced. {cause}" },
  slowScience: { title: "Research is slow: {tech}", text: "{days} days are left at this pace. {brake}" }, weakBorder: { title: "{place} stands undefended", text: "{kingdom} is hostile, close by, and no army of yours is within reach." },
};
const brakes: Readonly<Record<ScienceBrake, string>> = {
  arrears: "The scholars are not paid.", team: "A place in the research team is free, and someone could fill it.", scholar: "No Royal Scholar has been named.", funding: "The research budget is at its lowest.", observatory: "A larger Observatory would welcome more scholars.",
};
const needs: Readonly<Record<TechNeed, string>> = {
  crystals: "It would ease the shortage of crystals in your plants.", summ: "It would raise the harvest of Summ your plants are waiting for.", food: "It would help feed the empire, which eats more than it grows.", water: "It would bring water, which is running down.", housing: "It would make room for people in a capital that is nearly full.",
  calm: "It would calm a population that is losing patience.", gold: "It would bring money to a treasury that is shrinking.", arms: "It would strengthen your armies while a neighbour is hostile.",
};

const debates: Readonly<Record<DebateId, { title: string; sides: readonly [string, string] }>> = {
  armyBudget: { title: "Should the army cost less?", sides: ["The army costs {pay} cobalt a week, {share}% of our income. Soldiers who guard nothing should be planting something.", "{kingdom} is watching us. An army dismissed in spring is missed in autumn."] },
  expansion: { title: "Take {land}, or wait?", sides: ["{land} is free today. If we do not take it, someone else will.", "{other} is not settled yet: its stability is {stability}. Let us keep the land we have before we take more."] },
  peace: { title: "Peace with {kingdom}, or one more season?", sides: ["We are winning. One more season, and {kingdom} will sign whatever we write.", "We are winning, so this is the best peace we will ever get. {men} families are waiting for a soldier."] },
  networks: { title: "Close our eyes on smuggling?", sides: ["{leaked} Summat left without a seal this season. It is illegal, regrettable, and very profitable for our merchants.", "It is forbidden in {kingdom}, and they have started counting. One crate too many, and we will have an incident."] },
  learning: { title: "The laboratory or the temple?", sides: ["{tech} is under way. To stop because a priest frowns would be a mistake.", "The priesthood is at {satisfaction} out of 100. A throne without a blessing is only a chair."] },
};

const english = {
  title: "Imperial Advisor", open: "Open the Imperial Advisor", close: "Close the Imperial Advisor", expand: "Show the recommendations", minimize: "Minimize the Imperial Advisor", calm: "Nothing presses. Follow your own ambition.", more: "Hear the whole council", count: (count: number) => (count === 1 ? "1 matter" : `${count} matters`),
  advisors, why, go, state, needs, brakes, debates, mainCause: (cause: string) => `Main cause: ${cause}.`,
  tabs: { now: "Council", debates: "Disagreements", recent: "Recent events", past: "Past advice", settings: "Settings" }, severities: { urgent: "Urgent", decision: "Awaiting your decision", warning: "Warning", opportunity: "Opportunity", development: "Idea" } as Readonly<Record<CounselSeverity, string>>,
  reason: "Why it matters", advice: "Recommended", dismiss: "Set aside", dismissed: "Set aside", resolved: "Settled", recall: "Listen again", since: (weeks: string) => `For ${weeks}`, fresh: "New", vacant: "A senior clerk speaks for this office", speaks: (name: string, advisor: string) => `${name}, ${advisor}`,
  everyone: "Everyone", noDebate: "Your advisers agree for once.", debateIntro: "Same figures, different conclusions. You decide.", noPast: "No past advice yet.", pastIntro: "What the council told you, and what became of it.", noRecent: "Nothing worth telling yet.", history: "Open the Imperial Chronicle",
  settings: {
    voices: "Who speaks", voicesNote: "An adviser you silence says nothing more, even in case of danger.", pace: "How often", paces: { essential: { name: "The essential", text: "Dangers, warnings and decisions only." }, regular: { name: "Regular", text: "Opportunities too. An idea you leave aside fades after a season and a half." }, everything: { name: "Everything", text: "Every idea, even the smallest." } } as Readonly<Record<CounselPace, { name: string; text: string }>>,
    panel: "Show the advisor on the map", panelNote: "You can always open it from the top bar.",
  },
  techTitle: (name: string) => `Study: ${name}`, plantTitle: (name: string) => `${name}: production is held back`,
};
export const counselTexts = live(english, counselTextsFr);
export type CounselTexts = Full<typeof english>;
