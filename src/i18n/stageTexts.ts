import { stageTextsFr } from "./fr/stageTexts";
import { live, type Full } from "./language";
import type { BattleFactorId } from "@/core/types";
import { CURRENCY_NAME } from "./names";

/* Textes de l'interface centrée sur la carte : légendes, panneaux d'armée et de route, préparation d'une bataille. */

const coin = CURRENCY_NAME.toLowerCase();

const englishStageTexts = {
  legend: {
    dynastic: { union: "Crowns united", royal: "Royal marriage", claim: "Claim by blood", noble: "Noble marriage", none: "No family tie" }, noHolders: "No house holds a province yet.", monuments: (count: number) => (count === 0 ? "No historic monument yet." : count === 1 ? "1 historic monument" : `${count} historic monuments`),
    claims: { yours: "You claim it", against: "Yours, claimed by others", others: "Disputed by others" },
    treaties: { alliance: "Alliance or defensive pact", vassalage: "Vassal bond", nonAggression: "Non-aggression, access or marriage", trade: "Trade agreement", science: "Scientific cooperation", truce: "Truce", none: "No treaty" },
    access: { home: "Your markets", open: "Open to you", limited: "Limited access", closed: "Closed to you" },
    knowledge: { surveyed: "Surveyed", glimpsed: "Only seen from afar", unknown: "Unknown" },
    routes: { active: "Active", construction: "Under construction", proposed: "Proposed", disrupted: "Disrupted", blockaded: "Blockaded", suspended: "Suspended", dangerous: "Dangerous road", foreign: "Foreign route" },
    routesTitle: "Route colours", marketsTitle: "Market colours", signs: "Signs", low: "Low", high: "High", walls: "No walls", fortress: "Fortress", noScience: "No contact: science unknown",
    routeCount: (own: number, foreign: number) => `${own === 0 ? "You have no route" : own === 1 ? "You have 1 route" : `You have ${own} routes`}. ${foreign === 0 ? "No foreign route is known." : `${foreign} foreign ${foreign === 1 ? "route is" : "routes are"} known.`}`,
    newRoute: "New trade route",
    fortSign: "Towers show the level of walls.",
  },
  nav: {
    groups: { map: "World Map", empire: "Empire", dynasty: "Dynasty", diplomacy: "Diplomacy", military: "Military", technology: "Technology", trade: "Trade", exploration: "Exploration", chronicle: "Chronicle" },
    inside: "In this section",
  },
  top: {
    population: "Population", populationText: "Everyone who lives under your rule. They work, eat, pay taxes and fill the armies.", affairs: "Affairs", affairsLabel: (count: number) => (count === 0 ? "Affairs of state: nothing urgent" : `Affairs of state: ${count} waiting`),
    urgent: "Urgent", attention: "Worth your attention", minor: "Minor reports", calm: "Nothing is waiting for you.", tools: "Time and reports", throne: (name: string) => `Open the throne panel. ${name}`, tutorial: "Restart the tutorial",
    more: (count: number) => `${count} more in the Chronicle`,
  },
  army: {
    name: "Name of the army", rename: "Rename", save: "Save", cancel: "Cancel", automatic: "Leave empty for its usual name.", readiness: "Readiness", states: { ready: "Ready to fight", worn: "A little worn", strained: "Strained", spent: "Exhausted" }, strength: "Strength",
    strengths: ["Very weak", "Weak", "Average", "Strong", "Very strong"], approach: "Battle plan", approachHelp: "How this army fights if the enemy appears.", details: "Composition and condition", dismissUnits: "Send soldiers home", dismissHelp: "They return to the manpower of the empire.", dismiss: (men: string, unit: string) => `Send home ${men} ${unit}`,
    foreign: "Foreign army", estimate: "Estimated strength", unknownPlan: "Its orders are unknown.", heading: (land: string) => `Marching towards ${land}.`, resting: "Resting.", attack: "Study an attack", noTarget: "None of your armies can reach this land.", choose: "With which army?",
    reorganise: "Name and reorganise", composition: "Composition", known: "Your envoys count them exactly.", guessed: "Counted from afar. An embassy or scouts would tell you more.", land: "Where it stands", studyWith: (name: string) => `Study the battle with ${name}`,
    commander: "Commander", none: "No commander", orders: "Orders", chosenLand: "Choose a province on the map", planned: "Planned march", weeks: "Expected duration", terrain: "Terrain on arrival", route: "Through", supply: "Supply on arrival", supplies: { good: "Your own land will feed them", fair: "Friendly or free land: lighter meals", poor: "Enemy land: supplies will fall" },
    battle: "Study the battle first", gone: "This army no longer exists.",
  },
  battle: {
    against: {
      numbers: "Fewer soldiers", composition: "Their units suit this fight better", commander: "Their commander is better", morale: "Lower morale", experience: "Less experience", supply: "Weaker supply", terrain: "The ground favours them", crossing: "You must cross a barrier", walls: "They fight behind walls",
      homeland: "They defend their own land", fortune: "Fortune", doctrine: "Their military tradition", science: "Their military techniques", tactics: "This plan suits the battle badly", range: "Their weapons reach further", discipline: "Looser discipline",
    } satisfies Record<BattleFactorId, string>,
    retreat: "Saves the army, gives up the ground",
    title: (land: string) => `Before the battle of ${land}`, estimate: "What your officers think", caution: "An estimate, not a promise. Weather, courage and luck also fight.", yours: "Your army", theirs: "Defenders", soldiers: "Soldiers", power: "Strength", ratio: (value: string) => `${value} to 1`,
    chooseApproach: "Choose a battle plan", advantages: "In your favour", drawbacks: "Against you", none: "Nothing notable", losses: "Expected losses", lossRange: (low: string, high: string) => `Between ${low} and ${high} soldiers`, lossLocked: "A technique of battle simulation would estimate your losses.", ground: "Ground", walls: (level: number) => (level === 0 ? "No walls" : `Walls, level ${level}`),
    empty: "No army defends this land. Only a garrison or a militia may resist.", advance: "Order the advance", advanceText: "The army marches, then fights with this plan if someone stands in the way.", wait: "Not now", chance: "chance of winning", assault: "This is an assault on walls. The attackers will suffer.", siegeNote: "If the province has walls, a siege will follow the battle.", noWar: "You are not at war with the holder of this land. The army needs a right of passage.",
    morale: "Morale", supply: "Supply", commander: "Commander", nobody: "No commander", unknown: "Little is known about them", reports: { plan: "Battle plans", phases: "How it went", lostUnits: "Losses by unit", destroyed: "destroyed", captured: "Captured", nothing: "Nothing", consequences: "What it changes", why: "What decided the battle", traits: "Character in command", even: "Even", lead: (name: string) => `${name} has the upper hand`, decided: "Decided by" },
  },
  route: {
    create: "New trade route", createText: "Choose both ends on the map, then the goods. Your empire begins with no route at all: each one is your decision.", proposals: "Routes proposed to you", foreignRoutes: "Routes of other kingdoms", foreignRoutesText: "Kingdoms open routes between themselves when they need something, and only then.", noForeign: "No foreign route is known.",
    closedRoutes: "Closed routes", none: "You have no trade route. Create the first one on the map.", manage: "Manage", contract: "This caravan serves a contract. Its cargo is fixed by the agreement.", wait: "What holds it", needOne: "Choose at least one good.", noGoods: "Nothing in store to sell. You can still buy.", locked: "not yet mastered", guards: "Guards", merchant: "Merchant", since: (trips: string, robbed: string) => `${trips}${robbed}`,
    steps: { origin: "From", destination: "To", cargo: "Goods and direction", review: "Costs, risks and profit" }, pickOrigin: "Choose the town where the route starts, on the map or in the list.", pickDestination: "Now choose where the goods go, on the map or in the list.",
    change: "Change", list: "Choose in the list", noneYet: "Not chosen", needsOwn: "One end must be in your empire. This town becomes the destination.", unknownTown: "No known market there. Explore, or choose another town.", swap: "This town is yours: it becomes the starting point.",
    directions: { export: { name: "Sell there", text: "Your goods leave full, the caravan returns with coin." }, import: { name: "Buy there", text: "The caravan leaves with coin and returns with goods." }, exchange: { name: "Exchange", text: "Goods travel both ways." } }, direction: "Direction",
    name: "Name of the route", namePlaceholder: "Optional", confirm: "Build this route", confirmText: "Stages and depots are built first. Caravans leave when they are ready.", building: (days: number) => `Ready in ${days} ${days === 1 ? "day" : "days"}`, needs: "What this transport needs", met: "Ready", unmet: "Missing", cancel: "Give up", costs: "Cost of construction",
    exclusive: "Nothing exists until you confirm.", from: "From", to: "To", countries: "Countries", transport: "Transport", goods: "Goods", out: "Out", back: "Back", capacity: "Capacity", load: (value: string) => `${value} units per trip`, frequency: "Frequency", every: (days: number) => `One round trip every ${days} days`, revenue: "Revenue of the last trip", upkeep: "Maintenance", perWeek: (value: string) => `${value} ${coin} per week`, tariffs: "Tariffs", percent: (value: number) => `${value}% of sales`, security: "Security", opened: "Opened", balance: "Since it opened", events: "Life of the route", noEvents: "No caravan has returned yet.", rename: "Rename the route", adjust: "Change goods and guards", apply: "Apply", applied: "The next caravan leaves with these orders.",
    openTown: "Open the town", foreign: "Foreign trade route", between: (a: string, b: string) => `${a} and ${b}`, why: "Why it exists", weekly: "Income of each side", foreignNote: "This route belongs to others. War, sanctions or an army on the road can cut it.", gone: "This route no longer exists.", proposal: "Proposed trade route", accept: "Accept and build", decline: "Decline", until: (days: number) => `Answer within ${days} days`, study: "Study it first",
    risky: "This road is dangerous. Guards or an experienced merchant would help.", smuggling: "Quieter business", smugglingText: "Hidden routes carry forbidden goods. They are prepared in Trade, under Shadow trade.",
  },
  land: {
    options: "What you can do here", more: "More options", country: "Country", opinionRuler: "Opinion of your ruler", opinionState: "Opinion of your empire", openCourt: "Open the court", draft: "Open a trade route", sendArmy: "Send an army", expedition: "Launch an expedition", inspect: "Study the province", war: "Declare war", access: "Ask for passage", alliance: "Propose an alliance", agreement: "Propose a trade agreement", relations: "Establish relations",
    hopeless: (cause: string) => `They would refuse today. Main reason: ${cause.toLowerCase()}.`,
    complaint: "Complain to the Council", treaties: "Between you", noTreaty: "No agreement yet",
    noArmy: "You have no army.", noTown: "No market is known here.", surveyed: "This land is already surveyed.", available: "Available now", unavailable: "Not possible now",
  },
  acts: {
    joined: (name: string) => `${name} joins the war at your side.`, notJoined: (name: string) => `${name} will not join this war.`, aid: (name: string) => `Gold and food leave for ${name}.`,
    complaint: (name: string, measure: string) => `Your complaint against ${name} is before the Council. You ask for: ${measure.toLowerCase()}.`, stance: (stance: string) => `Your voice at the Council: ${stance.toLowerCase()}.`, lobby: (name: string) => `Your envoys have spoken with ${name}.`,
    reply: (name: string) => `Your answer to the Council: ${name.toLowerCase()}.`, summit: (topic: string) => `The thrones are invited to a summit about ${topic}.`, disbanded: "The soldiers go home.",
  },
  help: {
    nobody: "No friendly throne is close enough to be asked for help.", price: (help: string, aid: string) => `A request costs ${help}. A convoy carries ${aid}.`,
    title: "Allies and friends", text: "Allies may join you. Others can only be asked if they trust you.", ask: "Ask for help", aid: "Send gold and food",
    refusals: { noWar: "This war is over.", involved: "This kingdom is already in the war.", asked: "They have already answered. Wait a while before asking again.", unwilling: "They are not close enough to you to fight at your side." },
  },
  commanders: {
    intro: "Commanders are people of your court. They learn in battle, earn a name, and sometimes want more than an army.", leading: "In command", waiting: "Ready to serve", nobody: "No army has a commander yet.", skill: "Military skill", bonus: (value: string) => `${value}% in battle`,
    record: "Battles", noBattle: "None yet", battles: (count: number, won: number) => `${count} fought, ${won} won`, fame: "Reputation", loyalty: "Loyalty to the ruler", experience: "Experience of war", renown: "Renown", noArmy: "Every army already has a commander.", assign: (army: string) => `Give command: ${army}`,
    more: (count: number) => `Show ${count} more`, title: "Military career",
    reasons: { renown: "a great name", disloyal: "little loyalty to the throne", troops: "most of your soldiers obey this commander", ambitious: "an ambitious character", weakThrone: "a throne with little legitimacy" },
  },
  overview: {
    power: "Power", rank: "Rank in the world", rankOf: (rank: number, total: number) => `${rank} of ${total} kingdoms`, strength: (value: string) => `Strength ${value}`, armies: "Armies", readiness: "Readiness", allReady: "Every army is ready", tired: (count: number) => (count === 1 ? "1 army needs rest" : `${count} armies need rest`),
    pay: "Weekly pay", food: "Weekly food", science: "Arts of war", scienceOf: (known: number, total: number) => `${known} of ${total} techniques`, openTree: "Open the technology tree", campaigns: "Wars and commanders", wars: "At war with", peace: "Nobody. The realm is at peace.",
    losses: "Losses this year", lossesAll: (count: string) => `${count} in the battles still remembered`, commanders: "Commanders", risky: (names: string) => `Watch ${names}.`, seeCommanders: "See the commanders", composition: "Kinds of troops", where: "Your armies", command: "Command",
  },
  siege: { relief: (names: string) => `A relief army is near: ${names}.` },
};
export const stageTexts = live(englishStageTexts, stageTextsFr);
export type StageTexts = Full<typeof englishStageTexts>;
