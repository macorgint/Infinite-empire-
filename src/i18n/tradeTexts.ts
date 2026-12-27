import { CAPITAL_NAME } from "@/core/world/capital";
import { tradeTextsFr } from "./fr/tradeTexts";
import { live, type Full } from "./language";
import type { ContractCondition, CustomsPolicy, GoodClass, GuardId, MarketAccess, RouteStage, SanctionKind, WaitReason, CommercialCause } from "@/core/types";
import type { GoodPriceFactor, LineState, MerchantAim, RiskPart, Standing, TermsFactor } from "@/core/trade";
import { inText } from "./inText";

const classes: Record<GoodClass, string> = { basic: "Basic goods", processed: "Processed goods", luxury: "Luxury goods", restricted: "Restricted goods" };
const stages: Record<RouteStage, string> = { outbound: "On the way out", inbound: "On the way home", waiting: `In ${CAPITAL_NAME}`, paused: "Paused" };
const waits: Record<WaitReason, string> = {
  goods: `The goods for this caravan are missing in ${CAPITAL_NAME}.`, gold: "There is not enough cobalt to pay for the journey.", closed: `The market is closed to ${CAPITAL_NAME} for now.`, schedule: "This delivery is done. The caravan waits for the next one.",
  blockade: "Enemy armies hold the road.", trouble: "An incident on the road holds the next caravan.",
  caravan: "No caravan serves this route. Assign one in the Caravans section.", reserve: "These crystals are in your reserves. Lower a reserve to export them.", quota: "The Summat export quota is reached for now.",
};
const guards: Record<GuardId, { name: string; text: string }> = {
  none: { name: "No guards", text: "Costs nothing. Bandits notice too." }, escort: { name: "Escort", text: "A few riders. Risk 10 points lower." }, company: { name: "Armed company", text: "A real troop. Risk 20 points lower." },
};
const access: Record<MarketAccess, { name: string; text: string }> = {
  home: { name: "Your own land", text: "No duties." }, open: { name: "Open", text: "Your caravans are welcome." }, limited: { name: "Limited", text: "The market is half as deep and the duties are higher. Improve the relation or sign a trade treaty." },
  closed: { name: "Closed", text: "War, an embargo or open hostility closes this market." },
};
const conditions: Record<ContractCondition, { name: string; text: string }> = {
  punctual: { name: "On time", text: "A missed delivery costs more reputation." }, clean: { name: "Clean hands", text: "A smuggling incident with this kingdom ends the contract." }, exclusive: { name: "Exclusive", text: "Reserved for this partner." },
};
const factors: Record<GoodPriceFactor, string> = {
  local: "Local supply", land: "Needs of the land", craft: "Wealth and workshops of the town", demand: "Demand this season", season: "Harvest and storms", volume: "Your recent trade here", relation: "Political relations", agreement: "Trade treaty",
  war: "War", distance: "Goods from far away", road: "Dangerous roads", post: "Your trading post", age: "Age of the kingdom", merchant: "Skill of the merchant",
};
const risks: Record<RiskPart["id"], string> = {
  roadworks: "State of the road", terrain: "Terrain along the way", distance: "Length of the journey", politics: "Unfriendly lands", war: "War and revolt", guard: "Guards", merchant: "Experience of the merchant", transport: "Transport", techniques: "Techniques and discoveries", post: "Trading post",
};
const terms: Record<TermsFactor["id"], string> = { relation: "Political relations", reputation: "Your commercial reputation", need: "Their need", price: "Your price", treaty: "Treaties", envoy: "Your merchants there", dispute: "Open dispute" };
const causes: Record<CommercialCause, string> = { deliveries: "Deliveries made", brokenContracts: "Missed deliveries and broken contracts", smuggling: "Smuggling incidents", honesty: "Honest answers", disputes: "Disputes", embargo: "Embargoes" };
const standings: Record<Standing, string> = { renowned: "Renowned", trusted: "Trusted", ordinary: "Ordinary", doubtful: "Doubtful", shunned: "Shunned" };
const sanctions: Record<SanctionKind, string> = { inspections: "Strict inspections", tariff: "Punitive duties", suspension: "Trade suspended", embargo: "Embargo" };
const aims: Record<MerchantAim, string> = { fortune: "Wants a fortune", standing: "Wants a name at court", horizons: "Wants to see the world", service: "Serves the house" };
const customs: Record<CustomsPolicy, { name: string; text: string }> = {
  light: { name: "Light, 5%", text: "Private trade grows and merchant houses are pleased." }, fair: { name: "Fair, 10%", text: "What everyone expects." }, heavy: { name: "Heavy, 18%", text: "More cobalt now. Private trade shrinks and merchant houses resent it." },
};
const lines: Record<LineState, string> = { working: "At work", idle: "Idle", short: "Materials are missing", full: "The warehouse is full", untaught: "The technique is unknown" };
const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

const englishTradeTexts = {
  sections: "Trade sections",
  tabs: { routes: "Routes", market: "Goods and workshops", contracts: "Contracts", partners: "Partners and merchants", covert: "Black market", caravans: "Caravans", summat: "Summat industry" },
  reputation: "Commercial reputation", standings, causes, reputationHelp: "How far other kingdoms trust your word in business. It is not your prestige, and not your legitimacy. It changes the contracts you are offered, their prices and their conditions.",
  classes, stages, waits, guards, access, conditions, factors, risks, terms, sanctions, aims, customs, lines, days,
  week: { title: "This week", last: "The last weeks of trade", sales: "Sales", purchases: "Purchases", transport: "Transport", fees: "Merchant fees", duties: "Foreign duties", covert: "Covert affairs", upkeep: "Upkeep each week", tax: "Trade tax each week", balance: "Balance" },
  routes: {
    active: "Active routes", slots: (count: number, max: number) => `${count} of ${max} routes. Contract caravans do not count.`, none: "No caravan is on the road. Prepare the first one below.",
    exports: "Carries", imports: "Brings back", empty: "Nothing", arrive: (count: number) => `arrives in ${days(count)}`, home: (count: number) => `home in ${days(count)}`, trips: (count: number) => (count === 1 ? "1 journey" : `${count} journeys`),
    total: "Since the opening", last: "Last journey", risk: "Risk", broker: "Hired broker", contract: "Contract caravan", robbed: (count: number) => `attacked ${count === 1 ? "once" : `${count} times`}`,
    pause: "Pause", resume: "Resume", pausing: "Keep going", close: "Close route", closing: "Closes on return", closeWarning: "The caravan finishes its journey first. What was spent to build it is lost.", closeConfirm: "Close it", keep: "Keep it",
    treaties: "Treaty routes", treatiesNote: "Trade treaties bring steady income without caravans to manage.",
  },
  plan: {
    title: "Open a route", town: "Destination", good: "Export", quantity: "Quantity", back: "Import", transport: "Transport", guard: "Guards", merchant: "Merchant", none: "None", skill: (value: number) => `skill ${value}/10`, held: (value: string) => `${value} in store`,
    estimate: "One journey, there and back", revenue: "Sale of your goods", bonus: "Trade techniques and houses", importValue: `Goods brought back, at ${CAPITAL_NAME} prices`, duties: "Foreign duties", fees: "Merchant fee", transportCost: "Transport and guards", purchases: "Purchases abroad", goodsCost: `Worth of your goods in ${CAPITAL_NAME}`, upkeep: "Upkeep of the route",
    profit: "Expected profit", weekly: (value: string) => `about ${value} each week, risk included`, duration: "Journey", each: (count: number) => `${days(count)} each way`, risk: "Risk of attack", riskHelp: "An attack takes part of the cargo. Guards, a skilled merchant and safer transport lower the risk.",
    open: "Open the route", noTown: "No foreign town is known yet. Send an expedition.", whyPrice: "Why this price", whyRisk: "Why this risk", best: "Best markets now", towns: (town: string, kingdom: string, count: number) => `${town}, ${kingdom} (${days(count)})`, free: "free town", ours: "your land", banned: "forbidden there",
    illegal: "The law of this kingdom forbids this good. A legal caravan cannot carry it.",
  },
  goods: {
    workshops: "Workshops", workshopsNote: "Craftsmen turn raw resources into goods worth trading. Each workshop level opens one bench, each foundry level two.", bench: (rank: number) => `Bench ${rank}`, rest: "Leave it idle", makes: (count: string, name: string) => `Makes ${count} ${name.toLowerCase()} a week from`,
    study: (insight: number) => `Give one to the scholars (+${insight} insight)`, store: "Warehouse", storeNote: (room: number) => `Room for ${room} of each good. Raise the Royal Market to store more.`, held: "In store", nothing: "The warehouse is empty.", sell: (count: string, gold: string) => `Sell ${count} for ${gold}`, sellNote: `Merchants of ${CAPITAL_NAME} pay less than foreign towns, without any journey.`,
    prices: "Prices abroad", choose: "Good", town: "Town", price: "Price", usual: (price: string) => `Usual value ${price}`, trend: "Compared with the usual value", basicNote: "Food, water, stone and crystals can also be traded every week at the Royal Market.", toMarket: "Open the Royal Market", needs: (tech: string) => `needs ${tech}`,
  },
  contracts: {
    offers: "Offers", none: "No offer today. Merchants bring them as your reputation and your contacts grow.", active: "Contracts in force", noActive: "No contract is in force.", past: "Past contracts", sell: "You deliver", buy: "You receive",
    price: "Price per unit", interval: "Every", total: "Deliveries", worth: "Total value", until: (count: number) => `Answer in ${days(count)}`, foundBy: (name: string) => `Brought by ${name}`, accept: "Sign", decline: "Decline", due: (count: number) => `next delivery due in ${days(count)}`, served: "this delivery is done",
    done: (count: number, all: number) => `${count} of ${all} delivered`, missed: (count: number) => `${count} missed`, compared: (percent: string) => `${percent}% compared with the market today`, statuses: { active: "In force", done: "Fulfilled", broken: "Broken", suspended: "Suspended by politics" },
    propose: "Propose a contract", side: "Direction", kingdom: "Partner", premium: "Your price", premiums: { "-20": "20% below the market", "-10": "10% below the market", "0": "Market price", "10": "10% above the market", "20": "20% above the market" } as Record<string, string>,
    premiumsBuy: { "-20": "Pay 20% less", "-10": "Pay 10% less", "0": "Market price", "10": "Pay 10% more", "20": "Pay 20% more" } as Record<string, string>,
    verdict: (yes: boolean) => (yes ? "They would accept these terms." : "They would refuse these terms."), whyVerdict: "What they think of it", send: "Propose", caravan: "Caravan for this contract", help: "Three missed deliveries break a contract and hurt your commercial reputation.",
  },
  partners: {
    house: (name: string) => `House ${name}`,
    kingdoms: "Trade partners", none: "You have not met another kingdom yet.", access: "Market", duty: "Duties", trade: "Recent exchanges", dependence: "They depend on you", treaty: "Trade treaty", noTreaty: "No trade treaty", bans: "Forbidden goods", noBans: "Nothing special", merchant: (name: string, trips: number) => `${name} is known there (${trips} journeys)`,
    embargo: "Impose an embargo", lift: "Lift your embargo", embargoWarning: "All trade with this kingdom stops, contracts included. The relation suffers, more so if they depend on you.", embargoConfirm: "Impose it", keep: "Not now", leverage: (gold: string) => `Use your influence (+${gold})`, leverageNote: "A kingdom that depends on your goods will pay and drop its sanctions, but it will remember.",
    until: (count: number) => `${days(count)} left`, post: "Trading post", posts: "Trading posts", postsNote: "A post improves prices and safety, and helps the market recover after large sales.", postSlots: (count: number, max: number) => `${count} of ${max}`, openPost: "Found a post", closePost: "Close the post", closePostWarning: "What was spent to build it is lost.", noPosts: "No trading post yet.", postTown: "Town",
    merchants: "Merchants", merchantsNote: "Family members, courtiers and heirs of great houses can lead caravans. Each journey teaches them, enriches their house and makes them known abroad.", noMerchants: "No one has led a caravan yet.", skill: "Commerce", wealth: "Wealth", loyalty: "Loyalty", fame: "Reputation", ties: "Known in", free: "Available", tax: "Tax on private trade",
    taxNote: (trade: string, income: string) => `Private trade is worth ${trade} a week. Your share is ${income}.`,
  },
  notes: {
    caravanIn: (town: string, balance: string) => `A caravan returns from ${town}. Balance of the journey: ${balance}.`, routeOpened: (town: string, count: number) => `A caravan leaves for ${town}, ${days(count)} away.`, routeStopped: (town: string) => `The route to ${town} is closed.`,
    caravanRobbed: (town: string, share: number) => `Bandits attack the ${town} caravan and take ${share}% of the cargo.`, contractSigned: (kingdom: string, good: string, count: number, interval: number) => `Contract signed with ${kingdom}: ${inText(good)}, ${count} deliveries, one every ${interval} days.`,
    contractEnded: (kingdom: string, good: string) => `Every delivery of ${inText(good)} for ${kingdom} has been made. Your word is worth more today.`, contractBroken: (kingdom: string, good: string, why: string) => (why === "suspended" ? `Politics end the ${inText(good)} contract with ${kingdom}.` : `${kingdom} ends the ${inText(good)} contract after too many missed deliveries.`),
    contractOffer: (kingdom: string, good: string, name: string, side: string) => `${name ? `${name} brings an offer: ` : ""}${kingdom} would like to ${side === "sell" ? "buy" : "sell"} ${inText(good)} on contract.`, marketMoved: (town: string, good: string, percent: number) => `${good} is wanted in ${town}: ${percent}% above its usual value.`,
    routeBuilding: (town: string, count: number) => `Work begins on the route to ${town}. It opens in ${days(count)}.`,
    postOpened: (town: string) => `Your trading post opens in ${town}.`, merchantRenowned: (name: string, kingdom: string) => `${name} has become a respected voice in ${kingdom}.`, leverageUsed: (kingdom: string, gold: string) => `${kingdom} cannot do without your goods. It pays ${gold} cobalt and drops its sanctions.`,
  },
  upcoming: { outbound: (town: string) => `A caravan reaches ${town}`, inbound: (town: string) => `A caravan returns from ${town}`, contract: (good: string, kingdom: string) => `${good} due for ${kingdom}`, answer: (kingdom: string) => `Last day to answer ${kingdom}`, covertOut: (town: string) => `A covert convoy reaches ${town}`, covertIn: (town: string) => `A covert convoy returns from ${town}` },
  refusals: {
    nothingToTrade: "Choose something to carry or to bring back.", unknownTown: "This town is not on your maps.", noPath: "No road leads there.", marketClosed: `This market is closed to ${CAPITAL_NAME}.`, untaught: "This transport is not known yet.", tooHeavy: "The load is too heavy for this transport.", merchantBusy: "This person already has other duties.",
    sameTown: "Choose two different towns.", foreignOrigin: "One end of the route must belong to you.", roadsNeeded: "Rail needs roads along at least 40% of the way.", accordNeeded: "This transport needs a trade agreement, an alliance or a vassalage with the owner of the town.", pilotNeeded: "This transport needs a merchant to lead it.",
    routeLimit: "Every route is taken. Raise the Royal Market or the capital.", restrictedGood: "The law of this kingdom forbids this good.", offerGone: "This offer is no longer open.", agreementLimit: "Four contracts at a time is the most your scribes can follow.", unwilling: "They refuse these terms. Try another price.",
    postOpen: "You already have a post here.", postUnwelcome: "This kingdom does not trust you enough for a post.", postLimit: "Raise the Royal Market to keep more posts.", independentKingdom: "They do not depend on your goods enough.", pressedRecently: "You pressed them recently. Wait two seasons.", atWarTrade: "You are at war.", embargoStands: "Your embargo already stands.",
    nothingHeld: "There is none in store.", operationLimit: "Two covert convoys at a time is the most that stays secret.", affairClosed: "This affair is closed.", noCaravan: "No caravan is free for this route, and your depots are full.", noStock: "You do not have enough in store. Nobody else can supply it.", noAgent: "No agent of yours is involved.", notPlausible: "After several affairs, no one would believe it.",
  },
};
export const tradeTexts = live(englishTradeTexts, tradeTextsFr);
export type TradeTexts = Full<typeof englishTradeTexts>;
