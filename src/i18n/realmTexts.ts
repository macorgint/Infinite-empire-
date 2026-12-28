import { realmTextsFr } from "./fr/realmTexts";
import { live, type Full } from "./language";
import type {
  AdviceId, AdviceTopic, AnnexRefusal, DiplomaticRefusal, Justification, MarchRefusal, PeaceFactor, StabilityFactor, SupplyFactor, UnitRole, VerdictFactor, WarRefusal, WorkRefusal,
} from "@/core/realm";
import type {
  BattleFactorId, BehaviourId, ChronicleEntry, CouncilActId, DiplomaticActionId, FactionCause, FactionDemandId, FactionId, GovernmentId, IntegrationApproach, LandStatus, LandWorkId,
  NewsKind, PriorityId, ProvincePolicy, RealmAmbitionId, RealmEventId, RelationCause, RelationStatus, SiegeDefence, SiegeTactic, TreatyKind, UnitId, WarObjective, WearinessCause,
} from "@/core/types";
import { CAPITAL_NAME } from "@/core/world";
import { CURRENCY_NAME } from "./names";

const currency = CURRENCY_NAME.toLowerCase();

const statuses: Record<LandStatus, string> = {
  imperial: "Imperial", neutral: "Free land", independent: "Independent", foreign: "Foreign kingdom", occupied: "Occupied", contested: "Contested", autonomous: "Autonomous", rebellious: "Rebellious",
};

const governments: Record<GovernmentId, { name: string; text: string; realm: (name: string) => string; male: string; female: string }> = {
  absoluteMonarchy: { name: "Absolute monarchy", text: "One will decides. Good revenue, but every succession is dangerous.", realm: (name) => `Kingdom of ${name}`, male: "King", female: "Queen" },
  nobleMonarchy: { name: "Noble monarchy", text: "Great families share power. More soldiers, less revenue.", realm: (name) => `Crown of ${name}`, male: "King", female: "Queen" },
  theocracy: { name: "Theocracy", text: "The temples govern. Calm provinces, little taste for trade.", realm: (name) => `Holy Seat of ${name}`, male: "High Priest", female: "High Priestess" },
  militaryKingdom: { name: "Military kingdom", text: "The army comes first. Cheaper troops, and war tires it slowly.", realm: (name) => `Dominion of ${name}`, male: "Warlord", female: "Warlord" },
  merchantRepublic: { name: "Merchant republic", text: "Rich in trade, short of soldiers, quickly weary of war.", realm: (name) => `League of ${name}`, male: "Archon", female: "Archon" },
  tribalConfederation: { name: "Tribal confederation", text: "Many warriors, few taxes, and a loose hold on its lands.", realm: (name) => `Clans of ${name}`, male: "Speaker", female: "Speaker" },
};

const behaviours: Record<BehaviourId, { name: string; text: string }> = {
  ambitious: { name: "Ambitious", text: "Wants to grow, and looks for allies who can help." },
  cautious: { name: "Cautious", text: "Avoids risk and answers slowly." },
  diplomatic: { name: "Diplomatic", text: "Prefers treaties to battles." },
  aggressive: { name: "Aggressive", text: "Respects strength and tests weak borders." },
  opportunistic: { name: "Opportunistic", text: "Waits for a neighbour to stumble." },
  isolationist: { name: "Isolationist", text: "Wants to be left alone, and defends itself fiercely." },
};

const ambitions: Record<RealmAmbitionId, string> = {
  expandBorders: "Expand its borders", controlTrade: "Control the caravan trade", secureWater: "Secure lasting water", raiseArmies: "Raise a feared army", keepPeace: "Keep the peace", restoreClaims: "Recover its old lands",
};
const priorities: Record<PriorityId, string> = {
  economy: "Developing its lands", military: "Raising troops", diplomacy: "Seeking partners", expansion: "Looking for new land", stability: "Calming its provinces", defence: "Defending itself", recovery: "Recovering its strength",
};

const relations: Record<RelationStatus, string> = { allied: "Allied", friendly: "Friendly", cordial: "Cordial", neutral: "Neutral", wary: "Wary", hostile: "Hostile", atWar: "At war" };

const relationCauses: Record<RelationCause, string> = {
  envoy: "Your envoys", gift: "Gifts", refusal: "A refused offer", warning: "A formal warning", threat: "Threats", demand: "Demands", yielded: "Humiliation", ultimatum: "An ultimatum", brokenTreaty: "A broken promise",
  war: "Memory of war", conquest: "Lost provinces", aid: "Help in need", desertion: "An ally left alone", settlement: "A fair settlement", event: "Recent events", expansion: "Your conquests", intrigue: "Intrigue", wedding: "Family wedding", commerce: "Trade and kept promises", smuggling: "Smuggling affairs", embargo: "Embargoes and economic pressure",
  temper: "Temper of the rulers", culture: "Shared customs", rivalry: "Declared rivalry", trade: "Trade", friendship: "Pacts", alliance: "Alliance", kinship: "Marriage ties", vassalage: "Vassalage", sharedEnemy: "A common enemy",
  claims: "Disputed provinces", border: "Shared border", fear: "Fear of a large neighbour", reputation: "Reputation of the ruler", science: "Your envoys and networks", council: "Council of Thrones", embassy: "Ambassadors and embassies", trust: "Trust in your word", oldRivalry: "Old enmity",
  bloc: "Seats in the same bloc, or in rival ones", ideology: "Ways of ruling", competition: "Competing for the same prize", accord: "Summat accord", dependence: "Dependence on your Summat and trade", espionage: "Secret operations", protest: "Diplomatic protests", tribute: "Tribute demanded",
};

const treaties: Record<TreatyKind, { name: string; text: string; breaking: string }> = {
  nonAggression: { name: "Non-aggression pact", text: "Neither side may attack the other.", breaking: "Breaking it costs legitimacy and the trust of every court." },
  alliance: { name: "Military alliance", text: "Each defends the other, and armies may cross both lands.", breaking: "Breaking it is remembered everywhere, for years." },
  defensivePact: { name: "Defensive pact", text: "Each comes to help if the other is attacked.", breaking: "Breaking it ruins the relation and hurts your reputation." },
  militaryAccess: { name: "Military access", text: "Armies may cross and resupply in both lands.", breaking: "Breaking it causes some irritation." },
  trade: { name: "Trade agreement", text: "Markets open, duties fall and heavy transport is allowed. It creates no route by itself: you trace those on the map.", breaking: "Breaking it raises duties again and upsets the merchants." },
  vassalage: { name: "Vassalage", text: "The vassal pays tribute and joins wars. The overlord protects it.", breaking: "Breaking it frees the vassal and stains the word of the crown." },
  marriage: { name: "Dynastic marriage", text: "The two houses are kin, and other treaties become easier.", breaking: "A marriage is not undone by a letter." },
  truce: { name: "Truce", text: "No war is possible until it ends.", breaking: "A truce cannot be broken." },
  science: { name: "Scientific cooperation", text: "Scholars travel both ways. Research moves faster on each side.", breaking: "Breaking it sends the scholars home and cools the relation." },
  passage: { name: "Right of passage", text: "One side opens its roads and granaries to the armies of the other.", breaking: "Breaking it closes the border to foreign armies." },
  reparations: { name: "War reparations", text: "The loser pays a sum every week.", breaking: "Reparations end at their term." },
};

const actions: Record<DiplomaticActionId, { name: string; text: string; effect: string }> = {
  envoy: { name: "Send an envoy", text: "Courtesy, a letter and a small gift.", effect: "Improves the relation." },
  gift: { name: "Send a gift", text: "A caravan of fine goods for their court.", effect: "Clearly improves the relation." },
  inquire: { name: "Request information", text: "Your people ask questions in their markets.", effect: "Reveals their armies and treasury for a year." },
  nonAggression: { name: "Non-aggression pact", text: treaties.nonAggression.text, effect: "No war between you while it lasts." },
  trade: { name: "Trade agreement", text: treaties.trade.text, effect: "Opens their market, lowers duties and allows rail and hover routes." },
  militaryAccess: { name: "Military access", text: treaties.militaryAccess.text, effect: "Your armies may cross their land." },
  defensivePact: { name: "Defensive pact", text: treaties.defensivePact.text, effect: "You protect each other if attacked." },
  alliance: { name: "Propose an alliance", text: treaties.alliance.text, effect: "They may join your wars. You are expected in theirs." },
  marriage: { name: "Dynastic marriage", text: treaties.marriage.text, effect: "A lasting bond between two houses." },
  settleClaims: { name: "Settle a territorial claim", text: "Buy peace of mind over a disputed province.", effect: "Both sides give up their claims on each other." },
  requestVassal: { name: "Request vassalization", text: "Ask them to accept your protection.", effect: "They pay tribute and follow you to war." },
  offerVassal: { name: "Offer your own vassalage", text: "Accept a stronger protector.", effect: "You are protected, pay tribute, and lose your freedom to declare war." },
  integrateVassal: { name: "Integrate the vassal", text: "Turn loyal protection into a single realm.", effect: "Their provinces join yours without war." },
  breakTreaty: { name: "Break an agreement", text: "Take back your word.", effect: "Ends the treaty. Every court hears about it." },
  warning: { name: "Issue a warning", text: "Tell them where your patience ends.", effect: "They think twice before attacking you for a while." },
  threaten: { name: "Threaten", text: "Show your army and let them imagine the rest.", effect: "They may pay to calm you. They will not forget it." },
  demandLand: { name: "Demand a province", text: "Ask openly for a piece of their land.", effect: "If they yield, the province is yours without war." },
  ultimatum: { name: "Send an ultimatum", text: "The province, or war.", effect: "A refusal gives you a reason for war." },
  establishRelations: { name: "Establish relations", text: "Send a first delegation and agree on how to speak to each other.", effect: "Opens treaties, embassies and lasting trade." },
  sendAmbassador: { name: "Send an ambassador", text: "One trusted voice at their court.", effect: "The relation improves slowly, and your proposals are heard better." },
  openEmbassy: { name: "Open an embassy", text: "A permanent house in their capital, with scribes and guards.", effect: "Exact reports on this kingdom, stronger proposals, a small weekly cost." },
  recallAmbassador: { name: "Recall the ambassador", text: "Bring your people home. Every court reads the message.", effect: "Ends the presence and its cost. The relation cools." },
  offerAccess: { name: "Offer passage", text: "Open your own roads to their armies.", effect: "They may cross your land. They remember the trust." },
  scientificCooperation: { name: "Scientific cooperation", text: treaties.science.text, effect: "Faster research for both, and closer courts." },
  technologyExchange: { name: "Exchange technology", text: "One technique for another, copied by hand.", effect: "Each side learns something the other knows." },
  demandReparations: { name: "Demand reparations", text: "Name the harm they did you, and its price.", effect: "If they yield, they pay and the grievance is settled. If not, your case grows stronger." },
  declareRivalry: { name: "Declare a rivalry", text: "Say aloud that there is no room for both of you.", effect: "Prestige and army support for you. The relation falls and stays low." },
  endRivalry: { name: "End the rivalry", text: "Lower your voice, and wait for them to do the same.", effect: "The relation can recover." },
  offerResources: { name: "Offer resources", text: "Send grain and water with no price attached.", effect: "Their stocks grow, and so does the relation." },
  requestAssistance: { name: "Request military assistance", text: "Ask them to join the war you are fighting.", effect: "If they accept, their armies enter the war on your side." },
  protest: { name: "Deliver a diplomatic protest", text: "Read your grievance aloud before their court.", effect: "Heard, it closes the quarrel. Ignored, it costs them the esteem of your friends." },
  demandTribute: { name: "Demand tribute", text: "Ask for a weekly payment, and let them count your soldiers.", effect: "If they yield, they pay every week for 18 weeks. The relation suffers either way." },
  embargo: { name: "Declare an embargo", text: "Close your markets and depots to their merchants, or open them again.", effect: "Contracts end at once. It hurts most those who depend on you." },
};

const verdicts: Record<VerdictFactor["id"], string> = {
  relation: "Your relation", temper: "Character of their ruler", strength: "Balance of forces", danger: "Their current wars", distance: "Distance", bonds: "Existing bonds", ruler: "Your ruler's diplomacy", price: "Compensation",
  ages: "Ages of the two realms", goodwill: "Mood of the courts at this difficulty", dread: "Fear of an empire grown too large", need: "Interest in trade", demand: "Weight of the request", prestige: "Prestige of your reign", claims: "Your claim", pride: "Pride", commitments: "Promises you already made", rivals: "You are allied with their enemy", trust: "Trust in your word", embassy: "Your presence at their court", grievance: "Unsettled grievances", feud: "Declared rivalry", council: "Sanctions of the Council", exchange: "What each side would learn", dependence: "Their dependence on you",
};

const diplomaticRefusals: Record<Exclude<DiplomaticRefusal["reason"], "cooldown" | "resources">, string> = {
  atWar: "You are at war. Only peace can be discussed.", already: "This is already covered by a treaty.", vassal: "One of you already answers to an overlord.", noTreaty: "You have no treaty to break.",
  noClaim: "No province is disputed between you.", noLand: "Choose one of their provinces first.", noHeir: "No one in your house can marry.", tooSoon: "It is too soon.", relation: "The relation must reach 45 first.",
  rushed: "They must have been your vassal for four years.", bound: "A treaty between you forbids this.", notVassal: "They are not your vassal.", fallen: "This kingdom no longer exists.",
  noContact: "Establish relations first.", noEmbassy: "You have nobody at their court.", hasEmbassy: "Your people are already at their court.", unwelcome: "They do not want your delegation now. Improve the relation first.",
  noTechs: "Neither side knows a technique the other could use now.", noGrievance: "They have done nothing that calls for reparations.", isRival: "A rivalry stands between you.", notRival: "You have declared no rivalry against them.", noWar: "You are fighting no war they could join.",
};

const units: Record<UnitId, { name: string; role: string }> = {
  infantry: { name: "Nepharian Legionaries", role: "Cheap and steady. The base of every army." },
  desertGuard: { name: "Dune Stalkers", role: "Holds dunes and hot ground, and stops cavalry." },
  archers: { name: "Solar Marksmen", role: "Focused light from far away. Pierce heavy armour, fall quickly in close combat." },
  heavy: { name: "Crystal Guard", role: "Breaks infantry lines. Slow, and suffers in dunes." },
  cavalry: { name: "Sandstriders", role: "Hover riders, fast and deadly to marksmen. Weak on broken ground." },
  scouts: { name: "Signal Corps", role: "Find wells and paths. Keep an army supplied far away." },
  engineers: { name: "Obsidian Siege Engines", role: "Open walls. Nearly helpless in open battle." },
  royalGuard: { name: "Royal Aegis", role: "The finest soldiers of the throne, and the most expensive." },
  sentinels: { name: "Autonomous Sentinels", role: "Machines that scout far ahead and break up fast riders." },
  lancers: { name: "Crystal Lancers", role: "Beam weapons that melt heavy armour and open walls." },
  pulseArtillery: { name: "Pulse Artillery", role: "Breaks formations and walls from the far side of a valley. Helpless if reached." },
  aegisWalkers: { name: "Aegis Walkers", role: "Armoured walkers that carry the line forward. Slow, hungry and costly." },
  solarBastions: { name: "Solar Bastions", role: "Moving fortresses that cover everyone near them. The slowest of all troops." },
  resonanceDrones: { name: "Resonance Drones", role: "Swarms that blind sensors and shake formations. Light and fragile." },
};
const roles: Record<UnitRole, string> = { line: "Line", guard: "Guard", ranged: "Ranged", shock: "Shock", swift: "Mobile", scouting: "Scouting", siege: "Siege", elite: "Elite", support: "Support" };

const battleFactors: Record<BattleFactorId, string> = {
  numbers: "More soldiers", composition: "Better mix of units", commander: "Better commander", morale: "Higher morale", experience: "More experience", supply: "Better supply", terrain: "Favourable ground", crossing: "Enemy crossed a barrier",
  walls: "Behind walls", homeland: "Fighting for their own land", fortune: "Fortune of the day", doctrine: "Military tradition", science: "Military techniques", tactics: "Better approach to the battle", range: "Longer reach", discipline: "Firmer discipline",
};

const supply: Record<SupplyFactor["id"], string> = {
  home: "Home granaries", friendly: "Friendly granaries", distance: "Far from your land", ground: "Water and food on the spot", roads: "Roads", siege: "Siege camp", scouts: "Scouts find wells", crowding: "Too many mouths in one place", stores: "Granaries of the realm are empty", commander: "Commander's administration", appetite: "Troops that eat more or less than others", thrift: "Supply techniques", depots: "Supply depots",
};

const objectives: Record<WarObjective, { name: string; text: string }> = {
  conquest: { name: "Conquer a province", text: "Take and keep one province. Neighbours will be alarmed." },
  claim: { name: "Press a claim", text: "Recover a province you have a right to. Others find it more legitimate." },
  vassalize: { name: "Impose vassalage", text: "Make them accept your protection and pay tribute." },
  breakAlliance: { name: "Break an alliance", text: "Force them to give up a dangerous ally." },
  defendAlly: { name: "Defend an ally", text: "Honour a treaty." },
  repel: { name: "Repel an invasion", text: "Hold until they give up." },
  independence: { name: "Win independence", text: "Stop paying tribute." },
  resourceDispute: { name: "Settle a resource dispute", text: "Seize a rich border province that both of you need." },
  retaliation: { name: "Retaliate", text: "Answer a wrong they did you. Reparations rather than land." },
  liberation: { name: "Liberate a province", text: "Free a conquered province. It goes back to its former owner, or governs itself." },
  enforceTreaty: { name: "Enforce a treaty", text: "They broke their word. Make them pay for it." },
  punish: { name: "Enforce a Council verdict", text: "The Council condemned them. You carry out the judgement." },
};
const justifications: Record<Justification, string> = {
  claim: "You have a claim: the courts will understand.", insult: "They gave you a reason: a broken word or an open threat.", allyAttacked: "You answer the call of an ally.", grievance: "They wronged you, and the courts remember it.", mandate: "The Council condemned them: most courts will approve.", interest: "Your interest is plain, and few will call it just. It costs some influence and trust.", none: "You have no accepted reason. It costs influence, legitimacy and trust.",
};
const warRefusals: Record<Exclude<WarRefusal["reason"], "resources">, string> = {
  atWar: "You are already at war.", truce: "A truce forbids it.", vassal: "A vassal cannot declare war.", fallen: "This kingdom no longer exists.", objective: "They no longer hold this province.", exhausted: "Your people are too weary for a new war.",
};

const weariness: Record<WearinessCause, string> = { losses: "Losses", duration: "Length of the war", occupation: "Provinces held by the enemy", cost: "Unpaid soldiers", failures: "Failed plans" };
const peaceFactors: Record<PeaceFactor["id"], string> = {
  score: "Course of the war", weariness: "Their weariness", strength: "Balance of forces", temper: "Character of their ruler", length: "Length of the war", terms: "Your terms", otherWars: "Their other wars", excess: "You ask for more than you have won", redress: "A wrong they know they did",
};

const stability: Record<StabilityFactor["id"], string> = {
  base: "Daily life", government: "Government", policy: "Provincial policy", approach: "Way of governing", governor: "Governor", troops: "Soldiers on the spot", strangers: "Not yet integrated", culture: "Customs", oldLoyalty: "Loyalty to the former rulers",
  weariness: "War weariness", damage: "War damage", distance: "Far from the capital", overreach: "Too many provinces to administer", legitimacy: "Legitimacy of the throne", crisis: "Crisis in the realm", infrastructure: "Roads and wells",
};
const efficiency = { integration: "Integration", stability: "Stability", roads: "Infrastructure", damage: "War damage", policy: "Policy", governor: "Governor", government: "Government", science: "Techniques" };

const approaches: Record<IntegrationApproach, { name: string; text: string }> = {
  military: { name: "Military control", text: "Order now, resentment later. Slow integration." },
  autonomy: { name: "Local autonomy", text: "Calm and cheap, but it pays little and integrates very slowly." },
  administration: { name: "Imperial administration", text: "Your officials take over. Fast integration, some tension." },
  reconstruction: { name: "Reconstruction", text: "Repair first. Expensive, calm, and it heals the land." },
};
const policies: Record<ProvincePolicy, { name: string; text: string }> = {
  balanced: { name: "Balanced", text: "No special instruction." },
  economic: { name: "Economic development", text: "More income, some tension." },
  security: { name: "Security", text: "Calmer and more recruits, less income." },
  autonomy: { name: "Local autonomy", text: "Very calm, much less income." },
  taxation: { name: "Increased taxation", text: "Much more income, dangerous for stability." },
  culture: { name: "Cultural integration", text: "Integrates faster, with less income." },
};
const works: Record<LandWorkId, { name: string; text: string }> = {
  develop: { name: "Develop the province", text: "Farms, wells and workshops. More income of every kind." },
  roads: { name: "Build roads", text: "Better income, supply and stability." },
  fortify: { name: "Fortify", text: "Stronger walls and a larger garrison." },
};

const factions: Record<FactionId, { name: string; interests: string; crisis: string }> = {
  nobility: { name: "Nobility", interests: "Offices, honours and governors of good family.", crisis: "They hold back influence and stir up the provinces." },
  priesthood: { name: "Priesthood", interests: "Temples, rites and a legitimate throne.", crisis: "They speak against the throne. The people listen." },
  army: { name: "Army", interests: "Regular pay, victories and a respected commander.", crisis: "Morale falls in every army." },
  merchants: { name: "Merchants", interests: "Open routes, low taxes and peace.", crisis: `Caravans avoid the capital. You lose ${currency} every week.` },
  people: { name: "People", interests: "Food, water, fair taxes and no endless war.", crisis: "Unrest grows in the capital and the provinces." },
};
const factionCauses: Record<FactionCause, string> = {
  privileges: "Privileges granted", faith: "Support for the temples", funding: "Army funding", contracts: "Trade rights", relief: "Aid to the people", levy: "Extraordinary levy", publicWorks: "Public works", centralism: "Central reform",
  promise: "A promise kept", neglect: "A request ignored", event: "Recent events", victory: "Victories", defeat: "Defeats", taxes: "Taxes", offices: "Places at court", temples: "Temples", temper: "Character of the ruler",
  legitimacy: "Legitimacy", commerce: "Open trade", war: "War weariness", forces: "Size of the army", arrears: "Unpaid soldiers", mood: "Mood of the capital", provinces: "Governors named", order: "Order in the city",
};
const demands: Record<FactionDemandId, string> = {
  privileges: "asks for new privileges", faith: "asks for offerings to the temples", funding: "asks for proper funding", contracts: "asks for trade rights", relief: "asks for food and relief",
};
const acts: Record<CouncilActId, { name: string; text: string }> = {
  privileges: { name: "Grant privileges", text: "Honours and exemptions for the great families." },
  faith: { name: "Support the priests", text: "Offerings, lamps and a great rite." },
  funding: { name: "Fund the army", text: "New equipment and full pay." },
  contracts: { name: "Give trade rights", text: "Market places and road seals for the caravans." },
  relief: { name: "Aid the people", text: "Open the granaries of the crown." },
  levy: { name: "Raise an extraordinary levy", text: "Fast money, paid by everyone." },
  publicWorks: { name: "Launch public works", text: "Roads, wells and work for idle hands." },
  centralism: { name: "Reform the administration", text: "Royal officials replace old local rights." },
};

const siegeTactics: Record<SiegeTactic, { name: string; text: string }> = {
  blockade: { name: "Blockade", text: "Cut the supply lines and wait. Few losses." },
  engines: { name: "Work on the walls", text: "Open a breach. Needs siege engineers to go fast." },
};
const siegeDefences: Record<SiegeDefence, { name: string; text: string }> = {
  hold: { name: "Hold the walls", text: "Repair what the enemy breaks." },
  ration: { name: "Ration food", text: "The stores last much longer. Morale suffers." },
  harass: { name: "Harass the camp", text: "Night raids cost the besieger men and supplies." },
  evacuate: { name: "Leave by night", text: "The garrison slips away and lives. The province falls to the enemy." },
};

const annexRefusals: Record<Exclude<AnnexRefusal["reason"], "resources">, string> = {
  owned: "Someone already rules this land.", far: "It does not touch your realm. You need a neighbouring province first.", busy: "Two missions are already under way.", underway: "Your envoys are already at work here.", contested: "Another kingdom is already negotiating here.",
};
const marchRefusals: Record<Exclude<MarchRefusal["reason"], "border" | "rallying">, string> = { here: "The army is already there.", unreachable: "No open road leads there.", notNeutral: "Only free land can be seized without a war." };
const workRefusals: Record<Exclude<WorkRefusal["reason"], "resources">, string> = { busy: "Work is already in progress here.", max: "Nothing more to improve here.", notYours: "You do not control this province.", unrest: "Calm the province first." };

/** `{k}` : royaume cité, `{l}` : province, `{p}` : personne. */
const events: Record<RealmEventId, { title: string; text: string; choices: Record<string, string> }> = {
  allianceRequest: { title: "{k} asks for help", text: "An envoy arrives covered in dust. {k} is at war and looks to {capital} for support.", choices: { help: "Send money and grain", fight: "Join the war at their side", refuse: "Refuse politely" } },
  landReturn: { title: "{k} wants {l} back", text: "The old maps of {k} show {l} inside its borders. Its envoy unrolls them on your table.", choices: { return: "Return the province", compensate: "Pay for their claim", refuse: "The border stays where it is" } },
  proudGovernor: { title: "The governor of {l} grows proud", text: "{p} answers your letters late, and signs decrees without your seal. The province listens to its governor more than to you.", choices: { honour: "Honour the governor", watch: "Send trusted scribes", recall: "Recall the governor", ignore: "Let it pass" } },
  militaryFunding: { title: "The army asks for money", text: "Worn sandals, blunt spears, late pay. The officers bring you a list, and it is not short.", choices: { fund: "Pay for everything", some: "Pay for the most urgent", refuse: "The treasury has other duties" } },
  priestlyOpposition: { title: "The priesthood raises its voice", text: "At the dawn rite, the high priest spoke of a throne that no longer listens. The crowd was silent, which is worse.", choices: { listen: "Invite them to the council", offerings: "Send offerings to the temples", silence: "Forbid political sermons" } },
  merchantMission: { title: "Merchants look towards {l}", text: "The guilds want a safe road through {l}. They offer to pay for envoys who would bring this free land into the realm.", choices: { accept: "Let them pay for the mission", tax: "Take the money as a tax", decline: "Not now" } },
  neighbourCrisis: { title: "An empty throne in {k}", text: "Two heirs claim the crown of {k}. Both have written to you.", choices: { support: "Support the lawful heir", press: "Claim {l} during the disorder", wait: "Watch from afar" } },
  generalTriumph: { title: "{p} returns in glory", text: "Songs about the victory at {l} reached the city before the army did. The crowd shouts one name, and it is not yours.", choices: { triumph: "Hold a triumph", thanks: "Give public thanks", quiet: "Send the general back to camp" } },
  borderShadows: { title: "Shadows near {l}", text: "Shepherds found cold camp fires and a broken seal of {k}. Someone is counting your wells.", choices: { patrol: "Send patrols", spy: "Follow them home", ignore: "Shepherds talk too much" } },
  autonomyPlea: { title: "{l} asks to govern itself", text: "The elders of {l} accept your crown. They ask to keep their judges, their taxes and their feast days.", choices: { grant: "Grant autonomy", invest: "Invest in the province instead", refuse: "One realm, one law" } },
  marriageProposal: { title: "A proposal from {k}", text: "The house that rules {k} offers a marriage with a cousin of your family. The dowry is modest. The promise is not.", choices: { accept: "Accept the marriage", delay: "Ask for time", decline: "Decline" } },
  rivalPeace: { title: "{k} is tired of war", text: "A rider under a white cloth asks for an audience. {k} would accept to stop here, each side with what it had before.", choices: { accept: "Make peace", money: "Ask for money as well", fight: "The war goes on" } },
  refugees: { title: "Refugees from {k}", text: "Families with carts and children wait at the gate. Behind them, there is only smoke.", choices: { welcome: "Welcome them", enlist: "Take those who can fight", refuse: "Close the gate" } },
  tradeFair: { title: "A great fair with {k}", text: "The merchants of {k} propose a fair on the road between your two capitals.", choices: { invest: "Pay for a splendid fair", tax: "Tax every stall", watch: "Let the merchants manage" } },
  borderClash: { title: "Blood on the border of {l}", text: "Two patrols met at a well near {l}. Three dead on their side, two on yours. {k} wants an explanation.", choices: { apologise: "Compensate the families", firm: "Stand by your soldiers", talks: "Propose a joint inquiry" } },
  vassalPlea: { title: "{k} asks its protector", text: "The harvest failed in {k}. Your vassal reminds you that protection is more than a word.", choices: { help: "Send money and food", advice: "Send advisers", refuse: "They must manage alone" } },
  restlessGeneral: { title: "{p} no longer lowers their eyes", text: "The soldiers near {l} obey {p} before they obey the throne. Officers have begun to ask what the crown has done for them.", choices: { reward: "Reward the general and the soldiers", promise: "Promise a place at court", dismiss: "Take the command away", defy: "Remind the general who rules" } },
};

const news: Record<NewsKind, string> = {
  warDeclared: "{k} declares war on {o}.", warJoined: "{k} enters the war.", peace: "Peace between {k} and {o}.", battleWon: "Victory at {l}.", battleLost: "Defeat at {l}.", battleAbroad: "{k} and {o} fight at {l}.",
  siegeBegun: "{k} lays siege to {l}.", siegeLifted: "The siege of {l} is over.", siegeEnded: "Siege of {l}: {ending}", landTaken: "{l} is in your hands.", landLost: "{l} is lost to {k}.", landTakenAbroad: "{k} takes {l}.", landAnnexed: "{l} joins your realm.", landAnnexedAbroad: "{l} joins {k}.",
  treatySigned: "{treaty} signed with {other}.", treatyAbroad: "{treaty} between {k} and {o}.", treatyBroken: "{k} breaks its word to {o}.", treatyEnded: "{treaty} with {other} has ended.", offer: "{k} sends you a proposal.", newRuler: "{d} now rules {k}.",
  successionCrisis: "Disputed succession in {k}.", crisisOver: "Order returns to {k}.", kingdomFell: "{k} is no more.", vassalFreed: "{k} no longer answers to an overlord.", unrest: "Unrest in {l}.", revolt: "Revolt in {l}!", revoltCrushed: "The revolt in {l} is over.",
  landSeceded: "{l} leaves the realm.", landIntegrated: "{l} is now fully part of the realm.", governorNamed: "{d} governs {l}.", governorPlot: "The governor of {l} plots against you.", factionWarning: "{f}: discontent is growing.", factionCrisis: "{f}: open crisis.",
  factionCalm: "{f}: calm returns.", factionDemand: "{f}: a request awaits you.", troopsReady: "{men} {unit} are ready in {l}.", armyArrived: "{army} has reached {l}.", armyStarving: "{army} is running out of supplies in {l}.", workDone: "{work}: finished in {l}.",
  reform: "{act}: decided.", sacked: `${CAPITAL_NAME} pays a ransom to {k}.`, relationsOpened: "{k} and {o} open official relations.", embassyOpened: "{k} sends {post} to {o}.", embassyClosed: "{k} recalls its people from {o}.", rivalryDeclared: "{k} declares {o} its rival.",
  laneOpened: "{k} opens a {good} route with {o}.", councilCase: "{k} accuses {o} before the Council of Thrones: {cause}.", councilVerdict: "The Council of Thrones has voted on the complaint of {k} against {o}. {verdict}", summit: "{k} invites the thrones to a summit on {topic}.",
  aidSent: "{k} sends gold and food to {o}.", famineAbroad: "Famine in {k}: the granaries are empty, the people are angry and no one can be recruited.", royalBirthAbroad: "A child is born to the royal house of {k}: {d}.", royalWeddingAbroad: "Royal wedding in {k}: {d} has married.", royalUnionAbroad: "{k} and {o} are joined by a marriage: {one} weds {two}.", royalDeathAbroad: "{d}, of the royal house of {k}, has died.", heirNamedAbroad: "{k} has a named heir: {d}.",
  newAge: "{told}", ageReaction: "{told}", throneContested: "{told}", crownsUnited: "{told}", unionEnded: "{told}", commanderFamed: "The name of {d} is known in every camp. The army listens.", claimInherited: "Through marriage, {k} now has a claim on {l}.", routeProposed: "{k} proposes a trade route.", event: "News from abroad.", threatened: "{k} demands {l}.", cityFoundedAbroad: "{k} founds the city of {d} in {l}.", surveyed: "Your scouts have mapped {l}. Its hidden deposits and ruins are now on the map.",
};

type RealmEntry = Extract<ChronicleEntry["kind"], "generalDefected" | "warDeclared" | "warSuffered" | "peace" | "victory" | "defeat" | "conquest" | "landJoined" | "landLost" | "alliance" | "treaty" | "treatyBroken" | "vassal" | "submission" | "governor" | "commander" | "factionCrisis" | "factionCalm" | "revolt" | "reform" | "sacked" | "realmEvent">;
/** `{a}`, `{b}` et `{c}` : parties du détail enregistré. */
const entries: Record<RealmEntry, { title: string; text: string }> = {
  warDeclared: { title: "War against {a}", text: "The throne declared war. The aim: {objective}." },
  warSuffered: { title: "{a} attacks", text: "{a} declared war on the realm." },
  peace: { title: "Peace with {a}", text: "The war ended. {ending}" },
  victory: { title: "Victory at {a}", text: "The army of {b} was beaten." },
  defeat: { title: "Defeat at {a}", text: "{b} won the day." },
  conquest: { title: "{a} is taken", text: "The province was taken from {b}." },
  landJoined: { title: "{a} joins the realm", text: "A new province looks to {capital}." },
  landLost: { title: "{a} is lost", text: "The province left the realm." },
  alliance: { title: "Alliance with {a}", text: "Two realms swore to defend each other." },
  treaty: { title: "Agreement with {a}", text: "{treaty}." },
  treatyBroken: { title: "A broken word", text: "{breaker}" },
  vassal: { title: "{a} bends the knee", text: "The kingdom accepted the protection of the throne." },
  submission: { title: "A protector for the realm", text: "The throne accepted the protection of {a}." },
  governor: { title: "{name} governs {a}", text: "A new governor left with the seal of the crown." },
  commander: { title: "{name} takes command", text: "{army} has a new commander." },
  factionCrisis: { title: "Crisis with the {faction}", text: "Long discontent became open opposition." },
  factionCalm: { title: "The {faction} is calm again", text: "The crisis passed." },
  revolt: { title: "Revolt in {a}", text: "The province rose against the crown." },
  reform: { title: "{act}", text: "The council decided, and the seal was set." },
  sacked: { title: "Ransom of {capital}", text: "The army of {a} reached the city. It left with a large ransom." },
  generalDefected: { title: "{name} leaves with the army", text: "The general marched away from {a} and took the soldiers along." },
  realmEvent: { title: "{event}", text: "The throne answered: {choice}." },
};

const adviceTopics: Record<AdviceTopic, string> = { economy: "Economy", politics: "Politics", diplomacy: "Diplomacy", military: "Military", opportunity: "Opportunities" };
/** Conseils : une observation, puis ce que l'on peut faire. */
const advice: Record<AdviceId, { title: string; text: string }> = {
  offers: { title: "Proposals are waiting", text: "Foreign courts expect an answer." },
  siegeHome: { title: "{l} is under siege", text: "Send an army before its stores run out." },
  enemyNear: { title: "Enemy army near {l}", text: "{k} is at your border. Gather your troops." },
  occupied: { title: "{l} is occupied", text: "{k} holds it. Drive them out or negotiate." },
  hungryArmy: { title: "{army} lacks supplies", text: "Bring it back to your land, or add scouts." },
  noCommander: { title: "{army} has no commander", text: "A good commander changes a battle." },
  weary: { title: "The realm is tired of war", text: "Look for a peace before the provinces suffer." },
  peacePossible: { title: "{k} would accept peace", text: "The war could end now." },
  undefended: { title: "Your borders are nearly empty", text: "A small army would discourage raiders." },
  revolt: { title: "Revolt in {l}", text: "Send soldiers, relief, or grant autonomy." },
  unrest: { title: "{l} is restless", text: "Change its policy or send relief before it revolts." },
  noGovernor: { title: "{l} has no governor", text: "A governor improves income and stability." },
  disloyalGovernor: { title: "The governor of {l} is unhappy", text: "Honour them, or name someone else." },
  overreach: { title: "Too many provinces to administer", text: "Name governors or strengthen your administration." },
  factionCrisis: { title: "{f}: open crisis", text: "A decision of the council can end it." },
  factionAngry: { title: "{f}: discontent", text: "Act now to prevent a crisis." },
  factionDemand: { title: "{f}: a request", text: "Granting it costs less than a crisis." },
  threat: { title: "{k} is a danger", text: "It is stronger than you and unfriendly. A pact or an ally would help." },
  tradePossible: { title: "Trade with {k}", text: "They would probably accept a trade agreement." },
  pactPossible: { title: "A pact with {k}", text: "They would probably agree to defend each other." },
  firstLand: { title: "{l} could join you", text: "This free land touches your realm, and you can afford the mission." },
  develop: { title: "Develop {l}", text: "The province is calm and the treasury can pay for works." },
  neighbourCrisis: { title: "Disorder in {k}", text: "Its succession is disputed. A chance to help, or to gain." },
  vassalReady: { title: "{k} is a loyal vassal", text: "Its lands could one day join yours peacefully." },
};

const guide: Record<"lands" | "war" | "government", { title: string; text: string; show: string }> = {
  lands: { title: "A realm of one city", text: `You start with ${CAPITAL_NAME} alone. Free lands on your border can join you: open a neighbouring province and send a mission.`, show: "Show the provinces" },
  war: { title: "War has a price", text: "Nobody attacks you in the first years without warning. If you start a war, you see its consequences first. No war has to be fought to the end.", show: "Open the war room" },
  government: { title: "Five voices", text: "Nobles, priests, soldiers, merchants and people judge your reign. Their anger builds slowly and always gives a warning.", show: "Open the government" },
};

const englishRealmTexts = {
  statuses, governments, behaviours, ambitions, priorities, relations, relationCauses, treaties, actions, verdicts, diplomaticRefusals, units, roles, battleFactors, supply, objectives, justifications, warRefusals, weariness, peaceFactors, stability,
  efficiency, approaches, policies, works, factions, factionCauses, demands, acts, siegeTactics, siegeDefences, annexRefusals, marchRefusals, workRefusals, events, news, entries, adviceTopics, advice, guide,
  ordinals: ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"],
  farOrdinal: (rank: number) => `${rank}th`,
  posts: { embassy: "an embassy", ambassador: "an ambassador" },
  empire: (name: string) => `Empire of ${name}`,
  foreignArmy: (army: string, kingdom: string) => `${army} of ${kingdom}`,
  someone: "A great servant of the crown",
  yourVassal: "your vassal",
  yourOverlord: "your overlord",
  youPay: "you pay",
  theyPay: "they pay",
  army: (ordinal: string) => `${ordinal} Host`,
  freeLand: "Free land, no ruler",
  heldBy: (name: string) => `Held by ${name}`,
  perWeek: "per week",
  men: (count: string) => `${count} soldiers`,
  about: (count: string) => `about ${count}`,
  missing: (what: string) => `You still need ${what}.`,
  wait: (weeks: string) => `Possible again in ${weeks}.`,
  needs: (what: string) => `Needs ${what}`,
  none: "None",
  why: "Why",
  close: "Close",
  cancel: "Cancel",
  open: (name: string) => `Open ${name}`,
  consequences: "Consequences",
  cost: "Cost",
  free: "No cost",
  showOnMap: "Show on map",
  peaceEndings: { white: "Each side kept what it had.", won: "The terms were in our favour.", lost: "The terms were hard." } as Record<string, string>,
  breakers: { us: (other: string) => `The throne broke its promise to ${other}.`, them: (other: string) => `${other} broke its promise.` },
  modes: {
    scale: { calm: "Calm", uneasy: "Uneasy", restless: "Restless", revolt: "Revolt or occupation", yours: "Yours", enemy: "At war with you", others: "Other kingdoms" },
  },
  land: {
    title: "Province affairs", upkeep: (value: string) => `${value} ${currency} of weekly costs`, income: "Income", cost: "Costs", garrison: "Garrison", walls: "Walls", stability: "Stability", towards: (value: string) => `moving towards ${value}`, integration: "Integration", infrastructure: "Infrastructure", damage: "War damage",
    strategic: "Strategic importance", relationship: "Relation with you", armies: "Armies here", governor: "Governor", noGovernor: "No governor", chooseGovernor: "Name a governor", recall: "Recall the governor", loyalty: "Loyalty", influence: "Local influence", salary: (cost: string) => `Their salary is ${cost} ${currency} per week.`,
    noCandidate: "Nobody is free. Courtiers without another post can govern.", policy: "Provincial policy", approach: "How to govern this new land", approachNote: "Applies until the province is fully integrated.", works: "Works", workLeft: (name: string, weeks: string) => `${name}: ${weeks} left`,
    relief: "Send relief", reliefText: "Food and money for the province. Stability rises at once.", mission: "Invite this land to join you", missionText: (weeks: string) => `Envoys, wells and promises. It takes ${weeks}, without a battle.`, missionWay: (weeks: string) => `Your mission needs ${weeks} more.`,
    seize: "Or send an army to seize it. It is faster, and the land will resent it.", efficiency: "Efficiency", wars: "At war with you", claimed: "You have a claim on this province.", claimedBy: (names: string) => `Claimed by ${names}.`,
    capital: `${CAPITAL_NAME} is governed from the palace. Its walls, buildings and people are managed in the Capital screen.`, kingdom: "Open the kingdom", vassal: "Vassal kingdom", policyWait: (weeks: string) => `The next change of policy is possible in ${weeks}.`,
    recruits: "Raise troops here", unrest: (weeks: string) => `Restless for ${weeks}. A revolt is possible after nine weeks.`, revolt: "In revolt. It pays nothing until order returns.", occupied: (name: string) => `Occupied by ${name}. Its owner receives nothing.`, orders: "Orders",
    ratio: (held: number, cap: number) => `${held} of ${cap} provinces you can govern well`,
  },
  diplomacy: {
    intro: "Every court has its own memory. Open a kingdom to see what it thinks of you, and why.", offers: "Proposals received", noOffers: "No proposal is waiting.", kingdoms: "Known kingdoms", yourTreaties: "Your treaties", noTreaties: "No treaty in force.", accept: "Accept", decline: "Decline",
    expires: (weeks: string) => `Answer within ${weeks}`, ends: (weeks: string) => `${weeks} left`, permanent: "No term", weekly: (amount: string) => `${amount} ${currency} per week`, breaking: "If broken", sort: "Order by", nearest: "Nearest", relation: "Relation", strength: "Strength",
    offerTreaty: (kingdom: string, treaty: string) => `${kingdom} proposes: ${treaty}`, offerPeace: (kingdom: string) => `${kingdom} offers peace`, offerDemand: (kingdom: string, land: string) => `${kingdom} demands ${land}`, offerCall: (kingdom: string) => `${kingdom} calls you to war`,
    ultimatum: "A refusal will probably mean war.", demandNote: "Refusing angers them. They may use it as a reason for war later.", callNote: "Refusing breaks the promise you made to this ally.", relationWith: (value: string) => `Relation ${value}`, treatyHistory: "Treaties in force between you", distance: (count: number) => (count === 1 ? "On your border" : `${count} provinces away`),
    fallen: "Fallen kingdoms",
  },
  kingdom: {
    ruler: "Sovereign", rules: (years: string) => `Has ruled for ${years}`, justCrowned: "Crowned this year", heir: "Heir", noHeir: "No known heir", house: (name: string) => `House ${name}`, government: "Government", personality: "Diplomatic character", ambition: "Ambition", priority: "Current concern",
    provinces: "Provinces", capital: "Capital province", population: "Population", profile: "Economic profile", strength: "Military strength", soldiers: "Soldiers", treasury: "Treasury", culture: "Civilization", unknown: "Your information is old. Figures are estimates.", known: (weeks: string) => `Your information is exact for ${weeks}.`,
    attributes: "Abilities", traits: "Character", tabs: { overview: "Portrait", relations: "Relation", actions: "Diplomacy", summat: "Summat" }, sections: "Kingdom sections", chance: (percent: number) => `${percent}% chance`, certain: "Will succeed", basic: "Courtesy and simple pacts", advanced: "Treaties and bonds", hostile: "Pressure and war", choose: "Province concerned", chooseTreaty: "Agreement concerned",
    send: "Confirm", war: "Declare war", warText: "See the objectives and every consequence before you decide.", crisis: "Disputed succession", wars: (names: string) => `At war with ${names}`, vassalOf: (name: string) => `Vassal of ${name}`, allies: "Allies", vassals: "Vassals", compared: { much: "Much stronger than you", more: "Stronger than you", same: "About your strength", less: "Weaker than you", far: "Much weaker than you" },
    reasons: "Why they think so", history: "Their recent history", nothing: "Nothing notable yet.", relationHelp: "The score runs from -100 to 100. Old memories fade with time.", lands: "Its provinces",
  },
  military: {
    tabs: { overview: "Overview", commanders: "Commanders", armies: "Armies", recruit: "Recruitment", reports: "Battle reports" }, sections: "Military sections", total: "Soldiers under arms", manpower: "Available recruits", manpowerHelp: "Grows with the population of the city and its integrated provinces.", upkeep: "Weekly upkeep", noArmies: "You have no army.",
    commander: "Commander", noCommander: "No commander", chooseCommander: "Choose a commander", dismiss: "Relieve the commander", location: "Location", morale: "Morale", supply: "Supply", supplyChange: (value: string) => `${value} per week`, experience: "Experience", strength: "Strength", mobility: "Speed", composition: "Composition",
    march: "Move", go: "March here", choose: "Choose a province on the map.", assaultOnArrival: "Assault the walls on arrival", marchTo: "Destination", marching: (land: string, weeks: string) => `Marching to ${land}, arrives in ${weeks}`, halt: "Stop here", resting: "At rest", rallying: (weeks: string) => `Regrouping for ${weeks}`, besieging: "Besieging", split: "Split in two", merge: (name: string) => `Merge with ${name}`, disband: "Disband", disbandText: "Most soldiers go home and can be recruited again. Their experience is lost.", keep: "Keep the army",
    seize: "Seize the province on arrival", route: (weeks: string, lands: string) => `${weeks} through ${lands}`, routeShort: (weeks: string) => weeks, danger: "Enemy land", foreign: "Needs a pact or a war", near: "Nearby", unit: "Unit", men: "Soldiers", where: "Raised in", order: "Recruit", cost: "Cost", weeks: "Training", attack: "Attack", defence: "Defence", speed: "Speed", range: "Range", discipline: "Discipline", hunger: "Food per soldier", siege: "Siege", capacity: "Limit per army", requirement: "Requires",
    training: "In training", ready: (weeks: string) => `Ready in ${weeks}`, noTraining: "No troops in training.", slots: (used: number, total: number) => `${used} of ${total} groups in training`, noReports: "No battle has been fought yet.", supplyWhy: "Supply this week", hungry: "The army is losing men to hunger.", low: "Supplies are low.", ground: (terrain: string, percent: string) => `${terrain} ${percent}`, beats: (unit: string) => `Strong against ${unit}`,
    overCapacity: "More of them than an army can use well.",
    refusals: { queue: "The training grounds are full.", land: "This province cannot raise troops now.", manpower: (count: string) => `Only ${count} recruits are available.` },
    border: (name: string) => `${name} does not let your army pass.`, eta: (weeks: string) => `Arrives in ${weeks}`,
  },
  battle: { title: (land: string) => `Battle of ${land}`, kinds: { field: "Open battle", assault: "Assault on the walls", sortie: "Sortie", revolt: "Against rebels", militia: "Against local militia" }, victory: "Victory", defeat: "Defeat", abroad: "Battle abroad", before: "Soldiers", losses: "Losses", survivors: "Survivors", morale: "Morale", commander: "Led by", nobody: "No commander", garrison: "Garrison and militia", key: "What decided the battle", allies: "Allies", rebels: "Rebels", locals: "Local militia" },
  war: {
    peaceful: "The realm is at peace.", peacefulText: "No war is under way. You can declare one from a kingdom's page, after reading its consequences.", since: (weeks: string) => `At war for ${weeks}`, objective: "Objective", score: "Course of the war", scoreHelp: "From -100 to 100. Battles, occupied provinces and the objective count.", battles: "Battles", occupation: "Occupied provinces", goal: "Objective held",
    weariness: "War weariness", wearinessHelp: "It lowers stability, satisfaction and patience, and falls again in peace.", theirs: "Their weariness", losses: "Losses", sides: { ours: "Our side", theirs: "Their side" }, negotiate: "Negotiate", terms: "Terms of peace", white: "White peace", whiteText: "Everyone keeps what they had before the war.", demand: "You receive", concede: "You give",
    send: "Propose this peace", accepted: "They would accept.", refused: "They would refuse.", ally: (name: string) => `${name} leads this war. Only they can sign the peace.`, sieges: "Sieges", noSieges: "No siege.", breach: "Breach in the walls", stores: "Food of the besieged", siegeEta: (weeks: string) => `About ${weeks} before surrender`, tactic: "Method", defence: "Orders to the besieged", assault: "Assault next week",
    assaultCancel: "Call off the assault", assaultOdds: (ratio: string) => `Your strength is ${ratio} times theirs behind the walls.`, assaultRisk: "Costly. A failed assault breaks the army's morale.", offer: "Offer terms of surrender", offerYes: "They would open the gates.", offerNo: "They still hope to hold.", withdraw: "Lift the siege", others: "Wars abroad", past: "Past wars", noPast: "No war has ended yet.",
    ends: { white: "White peace", won: "Won", lost: "Lost", abroad: "Ended" }, declare: "Declare war", declareTitle: (name: string) => `War against ${name}?`, choose: "Choose an objective", nothing: "There is nothing here to fight for.", friends: "Would join you", foes: "Would defend them", broken: "Treaties you would break", nobody: "Nobody", legitimacy: "Legitimacy", reputation: "Reputation", balance: "Balance of forces", confirm: "Declare war", back: "Keep the peace",
    alarm: "Neighbours will remember every province you take.", upkeep: "Soldiers cost a third more while the war lasts.", exit: "You can propose peace after a few weeks, whatever the result.", outcome: (text: string) => text,
    term: { land: (land: string) => `The province of ${land}`, reparations: (weekly: string, weeks: string) => `${weekly} ${currency} per week for ${weeks}`, vassalage: (vassal: string, overlord: string) => `${vassal} becomes a vassal of ${overlord}`, independence: (vassal: string) => `${vassal} becomes independent`, breakAlliance: (from: string, other: string) => `${from} breaks with ${other}` },
  },
  government: {
    tabs: { factions: "Factions", council: "Council", provinces: "Governors" }, sections: "Government sections", intro: "Five groups judge your reign. Each decision pleases some and annoys others.", influence: "Influence", satisfaction: "Satisfaction", towards: (value: string) => `moving towards ${value}`, interests: "Interests", reasons: "Reasons", demand: "Request", until: (weeks: string) => `Answer within ${weeks}`,
    grant: (act: string) => `Grant: ${act}`, warning: "Discontent is growing. A crisis may follow.", crisis: "Open crisis", calm: "Calm", history: "History", noHistory: "Nothing to report yet.", events: { demand: "Made a request", granted: "Request granted", refused: "Request ignored", warning: "First warning", crisis: "Crisis", calmed: "Crisis over" },
    decide: "Decide", councilNote: "Each decision can be taken again after twelve weeks.", provincesNote: "Governors come from your court. Loyal ones serve you well; proud ones may turn a province against you.", stabilityOfRealm: "Average stability of the provinces", noProvinces: `You only govern ${CAPITAL_NAME}. New provinces will appear here.`,
    effects: { relation: (value: string, who: string) => `${value} relation with ${who}`, faction: (value: string, who: string) => `${value} ${who}`, stability: (value: string) => `${value} stability in the province`, allStability: (value: string) => `${value} stability in every province`, integration: (value: string) => `${value} integration`, infrastructure: (value: string) => `${value} infrastructure`, garrison: (value: string) => `${value} soldiers in the garrison`, opinion: (value: string, who: string) => `${value} opinion of ${who}`, legitimacy: (value: string) => `${value} legitimacy`, prestige: (value: string) => `${value} prestige`, reputation: (value: string) => `${value} reputation`, morale: (value: string) => `${value} morale in every army`, manpower: (value: string) => `${value} recruits`, residents: (value: string) => `${value} people in ${CAPITAL_NAME}`, satisfaction: (value: string) => `${value} satisfaction` },
    actsEffects: { dismissGeneral: "The general loses the command and leaves the court", defyGeneral: "The general may submit, or leave with the army", joinWar: "You enter their war", returnLand: "You give the province back", dropClaim: "They give up their claim", recallGovernor: "The governor returns to court", grantAutonomy: "The province receives local autonomy", merchantMission: "A mission leaves at no cost to you", supportHeir: "Their crisis will end sooner", gainClaim: "You gain a claim on a province", marriage: "A dynastic marriage is signed", whitePeace: "The war ends", reveal: "You learn their strength for three years" },
    costs: (amount: string) => `Costs ${amount}`, gains: (amount: string) => `Brings ${amount}`, nothing: "No immediate effect", later: "Decide later", choices: "Your answer",
  },
  briefing: { title: "Imperial briefing", more: (count: number) => `${count} more`, open: "Briefing", calm: "Nothing needs you today. It is a good time to plan.", now: "What matters now", ideas: "Opportunities", since: "Recent events", noNews: "No news from the provinces or the neighbours.", go: "Open", wars: (count: number) => (count === 1 ? "1 war" : `${count} wars`), provinces: (count: number) => (count === 1 ? "1 province" : `${count} provinces`), treaties: (count: number) => (count === 1 ? "1 treaty" : `${count} treaties`), peace: "At peace" },
  notices: {
    recruited: (men: string, unit: string, weeks: string) => `${men} ${unit} are in training. Ready in ${weeks}.`, marching: (army: string, land: string, weeks: string) => `${army} marches to ${land}. It arrives in ${weeks}.`, war: (kingdom: string) => `You are at war with ${kingdom}.`, peace: (kingdom: string) => `Peace is signed with ${kingdom}.`, peaceRefused: (kingdom: string) => `${kingdom} refuses these terms.`,
    accepted: (kingdom: string, action: string) => `${kingdom} accepts. ${action}.`, refused: (kingdom: string, action: string) => `${kingdom} refuses. ${action}.`, done: (action: string, kingdom: string) => `${action}: ${kingdom} received your envoys.`, yielded: (kingdom: string) => `${kingdom} gives in.`, defiant: (kingdom: string) => `${kingdom} does not yield.`, relation: (value: string) => ` Relation ${value}.`,
    mission: (land: string, weeks: string) => `Envoys leave for ${land}. The land should join you in ${weeks}.`, governor: (name: string, land: string) => `${name} now governs ${land}.`, commander: (name: string, army: string) => `${name} now leads ${army}.`, work: (name: string, land: string) => `${name}: work begins in ${land}.`, relief: (land: string) => `Relief is on its way to ${land}.`, council: (act: string) => `${act}: the council has decided.`,
    offerAccepted: "You accepted the proposal.", offerDeclined: "You declined the proposal.", surrendered: (land: string) => `${land} opens its gates.`, surrenderRefused: (land: string) => `${land} refuses to surrender.`, answered: (title: string, choice: string) => `${title}: ${choice}.`, unavailable: "This person is no longer available.", assault: "The assault is ordered for the end of the week.",
  },
};
export const realmTexts = live(englishRealmTexts, realmTextsFr);
export type RealmTexts = Full<typeof englishRealmTexts>;
