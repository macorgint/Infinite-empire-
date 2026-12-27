import { CAPITAL_NAME } from "@/core/world/capital";
import { summatTextsFr } from "./fr/summatTexts";
import { live, type Full } from "./language";
import type { DelegationRisk, PlantStatus, ScaleRefusal, SummatAccess } from "@/core/summat";
import type { DemandFactorId, NetworkStance, PlantScale, SummFactorId, SummRating, SummatAffairId, SummatLaw, SummatOrigin, SummatPolicy } from "@/core/types";

type Named = { name: string; text: string };
const named = (name: string, text: string): Named => ({ name, text });
const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

const ratings: Record<SummRating, string> = { exceptional: "Exceptional", highly: "Highly Suitable", suitable: "Suitable", marginal: "Marginal", unsuitable: "Unsuitable" };
const factors: Record<SummFactorId, string> = { climate: "Rainfall", temperature: "Temperature", soil: "Soil", elevation: "Elevation", moisture: "Moisture", water: "Water nearby", environment: "Terrain", technology: "Your techniques", minerals: "Rare minerals of the province" };
const laws: Record<SummatLaw, Named> = {
  legal: named("Legal", "Summat enters like any other good."), restricted: named("Legal but Restricted", "Official exports need a trade treaty."), controlled: named("Controlled Substance", "Official exports need a trade treaty and a State Summat Authority."),
  illegal: named("Illegal", "No official export is possible. People still want it."), prohibited: named("Strictly Prohibited", "No official export is possible, and seizures are punished severely."),
};
const access: Record<SummatAccess, string> = { open: "You can export officially.", treaty: "You need a trade treaty with this kingdom first.", authority: "You need a State Summat Authority in one of your cities.", forbidden: "Their law forbids it. No contract changes that." };
const policies: Record<SummatPolicy, Named> = {
  monopoly: named("State Monopoly", "Only the crown sells. Better prices and few leaks, but merchant houses resent it."), licensed: named("Licensed Private Production", "Merchants sell with a seal. More sales at home, more goods lost to smugglers."), mixed: named("Mixed System", "Crown and merchants share the trade."),
  expansion: named("Export Expansion", "More foreign buyers at lower prices. Smuggling grows and prohibitionist courts protest."), strict: named("Strict Regulation", "Few buyers, small sales at home and almost no leaks. Prohibitionist courts approve."), quotas: named("Controlled Export Quotas", "Fewer exports at better prices, never above the quota."),
};
const stances: Record<NetworkStance, Named> = {
  tolerate: named("Tolerate private networks", "The crown looks away and takes a share. More is lost, and more is discovered."), watch: named("Watch them", "Ordinary customs work."), crackdown: named("Crack down", "Ten cobalt a week for patrols. Few goods are lost."),
};
const scales: Record<PlantScale, Named> = {
  small: named("Small-Scale", "Half the pace. Easy to feed."), commercial: named("Commercial", "The normal pace."), industrial: named("Industrial", "Almost double the pace. Only in a refinery."), state: named("State", "Fast and well guarded. Needs a State Summat Authority."),
};
const statuses: Record<PlantStatus, Named> = {
  building: named("Under construction", "The facility is not open yet."), paused: named("Paused", "The crown has stopped production."), working: named("Producing", "Summ and crystals arrive on time."), slowed: named("Slowed", "Part of the capacity waits for Summ, crystals or storage."),
  noSumm: named("Waiting for Summ", "There is no Summ in store. Plant Summ fields or wait for the harvest."), noCrystals: named("Waiting for crystals", "No crystal is available above your reserves."), full: named("Storage full", "Sell Summat or build secure storage."), noWorkers: named("Waiting for workers", "The city has too few artisans."), authority: named("Not allowed", "This scale is not possible here."), unrest: named("Stopped", "Unrest keeps the workers away."),
};
const origins: Record<SummatOrigin, string> = { official: "an official export", licensed: "licensed private traders", merchants: "private merchants acting illegally", network: "a smuggling network", state: "an operation of your crown" };
const demand: Record<DemandFactorId, string> = { population: "Population", wealth: "Wealth", cities: "Cities", culture: "Custom", availability: "Already supplied", attitude: "Attitude of the court", enforcement: "Strict police", shortage: "Shortage since you closed your depots" };
const risks: Record<DelegationRisk, string> = { seizure: "The cargo can be seized at the border.", diplomacy: "A discovery would hurt relations and may bring sanctions.", road: "The road is long.", shortage: "You do not have enough Summat in store yet." };

interface AffairText { title: string; text: (kingdom: string) => string; choices: Record<string, Named> }
const affairs: Record<SummatAffairId, AffairText> = {
  agriculturalDiscovery: { title: "Agricultural discovery", text: () => "Farmers have found a way to rest Summ soil without losing a harvest.", choices: { cultivate: named("Teach it in every field", "All Summ fields regain 18 points of soil, and scholars learn from it."), sell: named("Sell the method", "170 cobalt from curious merchants."), record: named("Write it down", "Insight for the scholars.") } },
  crystalShortage: { title: "Crystal shortage", text: () => "The Summat facilities will soon have no crystals. Everything they use is taken from the reserves of the empire.", choices: { import: named("Buy crystals abroad", "9 crystals at a high price."), ration: named("Slow the facilities", "Every facility returns to small-scale production."), wait: named("Wait", "Production stops when the crystals run out.") } },
  merchantDelegation: { title: "Foreign merchant delegation", text: (k) => `Buyers from ${k} ask for an audience. Their offer is in the Summat industry section.`, choices: { feast: named("Receive them with honours", "They pay 12% more and stay longer."), dismiss: named("Send them away", "Their offer is withdrawn."), hear: named("Hear their offer", "Nothing changes.") } },
  prohibitionCrisis: { title: "Prohibition crisis", text: (k) => `${k} has made its law on Summat stricter and asks where ${CAPITAL_NAME} stands.`, choices: { comply: named("Respect the new law", "Your covert Summat offers there are dropped. Their trust improves."), protest: named("Protest against it", "They may soften the law. If not, relations suffer."), ignore: named("Say nothing", "Nothing changes for now.") } },
  smugglingScandal: { title: "Smuggling scandal", text: () => "Several seizures of Summat are now discussed in every court.", choices: { inquiry: named("Open a public inquiry", "You crack down on the networks. Your reputation improves."), scapegoat: named("Blame the merchant houses", "Your reputation holds. The merchants will remember."), silence: named("Stay silent", "Reputation and prestige suffer.") } },
  diplomaticAccusation: { title: "Diplomatic accusation", text: (k) => `${k} suspects that ${CAPITAL_NAME} protects the smugglers. It has no cargo to show, only questions.`, choices: { openBooks: named("Open the registers", "Their suspicion falls, unless you tolerate the networks."), reject: named("Reject the accusation", "Prestige rises. Relations cool."), silence: named("Do not answer", "Relations cool a little.") } },
  industrialBreakthrough: { title: "Industrial breakthrough", text: () => "An engineer has found a purer way to join Summ and crystals.", choices: { adopt: named("Refit a facility", "One facility gains a level at once."), publish: named("Publish the discovery", "Prestige and insight."), file: named("Keep it in the archives", "A little insight.") } },
  merchantLobbying: { title: "Merchant lobbying", text: () => "The merchant houses ask for the right to produce and sell Summat themselves.", choices: { concede: named("Grant licences", "The policy becomes Licensed Private Production."), bargain: named("Accept their gift", "180 cobalt. The temples notice."), refuse: named("Refuse", "The merchant houses are displeased.") } },
  stateRegulation: { title: "State regulation", text: () => "Your administrators want limits on Summat exports before a scandal forces them on you.", choices: { adopt: named("Adopt quotas", "The policy becomes Controlled Export Quotas."), audit: named("Pay for an audit", "Suspicion falls in every kingdom."), decline: named("Decline", "The administrators are disappointed.") } },
};

const englishSummatTexts = {
  ratings, factors, laws, access, policies, stances, scales, statuses, origins, demand, risks, affairs,
  scaleRefusals: { refinery: "Only an Industrial Summat Refinery can work at this scale.", authority: "Build a State Summat Authority first." } satisfies Record<ScaleRefusal, string>,
  title: "Summat industry", lore: "Summ is a rare plant. Crystals are a rare mineral. Only a processing facility can join them into Summat.", recipe: "Recipe", batch: (summ: number, crystals: number, summat: string) => `${summ} Summ and ${crystals} crystal make ${summat} Summat`, facility: "Processing Facility", summ: "Summ", crystals: "Crystals", summat: "Summat",
  field: { eyebrow: "Summ field", harvest: "Harvest each week", best: "With enough workers and water", ground: "Quality of the land", soil: "Soil", tired: "This field is wearing out. Pause it, or build a restoration station or a Summ Research Station.", staffing: "Farmers", water: "Water", bonus: "Yield bonus", stored: "Summ in store", noSummat: "This field grows raw Summ. It cannot make Summat.", why: "Why this land" },
  plant: { eyebrow: "Summat facility", scale: "Scale", available: "In store", needs: "Needed each week", uses: "Used each week", output: "Summat each week", capacity: "Capacity", batches: (count: string) => `${count} batches a week`, time: "Time for one batch", days, cost: "Cost each week", storage: "Secure storage", bonus: "Bonus from techniques", staffing: "Artisans", afterReserves: "after your reserves" },
  suit: { title: "Summ suitability", none: "Summ cannot grow here.", can: "A Summ field can be built here.", far: "No city of yours is close enough to farm this tile." },
  overview: {
    intro: "Legal and regulated in the empire, forbidden in many others. Check the law of each destination.", start: "No Summat industry yet", steps: ["Find land where Summ grows. The Economic view of the map shows it under Summ & crystals.", `Build a Summ Field from ${CAPITAL_NAME} or a city nearby.`, "Build a Summat Processing Facility.", "Keep enough crystals for it."],
    production: "Summ harvest", crystalSupply: "Crystal supply", summatOutput: "Summat production", inventory: "Summat in store", domestic: "Sold in the empire", revenue: "Export revenue", exported: "Legal exports", incidents: "Seizures and scandals", capacity: "Industrial capacity", weekly: "a week", sixWeeks: "last six weeks", leaked: "Lost to smugglers", exposure: (percent: number) => `${percent}% risk of a seizure each week`, control: "State control", facilities: "Facilities", noFacilities: "No facility yet.", fields: "Summ fields", noFields: "No Summ field yet.",
  },
  crystal: { title: "Crystals", held: "In store", income: "Extracted each week", research: "Reserved for research", industry: "Reserved for other industry", workshops: "Used by workshops", summat: "Used for Summat", trade: "Sent abroad", free: "Free for Summat and trade", short: "Crystals are running short. Summat production will stop.", weeks: (count: number) => (count <= 0 ? "The free crystals are gone." : `At this pace the free crystals last ${count === 1 ? "1 week" : `${count} weeks`}.`), steady: "Supply covers demand.", reserveNote: "Facilities and crystal caravans never touch a reserve." },
  policy: { title: "Industrial policy", change: "Decree it", cost: (influence: number) => `${influence} influence`, same: "In force", held: (count: number) => `A policy lasts at least a season. ${days(count)} left.`, influence: (amount: number) => `${amount} more influence needed.`, networks: "Private smuggling networks", domestic: "Sell Summat in the empire", domesticNote: (units: string, price: string) => `Up to ${units} a week at ${price} cobalt each.`, quota: "Export quota", quotaNote: (left: string) => `Every six weeks. ${left} left now.` },
  markets: { title: "Foreign markets", none: "You have not met another kingdom yet.", law: "Law", demand: "Demand", whyDemand: "Why this demand", closed: "Market closed", export: "Open an export route", contracts: (count: number) => (count === 1 ? "1 contract" : `${count} contracts`), lawLine: (law: string) => `Summat: ${law}` },
  delegation: {
    title: "Foreign buyers", none: "No delegation today. They come when you have Summat to sell and kingdoms know you.", from: (name: string, kingdom: string) => `${name}, buyer from ${kingdom}`, destination: "Destination", quantity: "Quantity", price: "Price offered", duration: "Contract", deliveries: (count: number, interval: number) => `${count} deliveries, one every ${interval} days`, once: "One discreet delivery", transport: "Transport", journey: (count: number) => `${days(count)} each way`, law: "Law there", risks: "Risks", noRisk: "No unusual risk", revenue: "Revenue", total: (gold: string) => `${gold} in total`, detection: (percent: number) => `About ${percent}% risk of seizure without precautions`, stays: (count: number) => `Leaves in ${days(count)}`,
    official: "Export officially", covert: "Hand it to intermediaries", refuse: "Refuse", covertNote: "The offer moves to the Black market, where you choose the agent, the road and the precautions.",
  },
  affairsTitle: "Decisions", affairUntil: (count: number) => `${days(count)} to answer`, silence: "Without an answer, the last choice applies.",
  accusation: { title: "What they know", claim: (origin: string) => `They blame ${origin}.`, evidence: (percent: number) => `Evidence ${percent} of 100`, truth: (origin: string) => `Your own inquiry points to ${origin}.` },
  exposed: "Discovered smuggling route",
  refusals: { summatLaw: "The law of this kingdom does not allow it.", delegationGone: "This delegation has left.", affairClosed: "This decision is closed.", noStock: "You do not have enough in store.", scale: "This scale is not possible here." },
  notes: {
    law: (kingdom: string, law: string) => `${kingdom} changes its law on Summat: ${law}.`, policy: (policy: string) => `New Summat policy: ${policy}.`, delegation: (name: string, kingdom: string, count: number, law: string) => `${name} arrives from ${kingdom} to buy ${count} Summat. Law there: ${law}.`, affair: (title: string, kingdom: string) => `${title}${kingdom ? ` with ${kingdom}` : ""}. A decision awaits you.`,
  },
};
export const summatTexts = live(englishSummatTexts, summatTextsFr);
export type SummatTexts = Full<typeof englishSummatTexts>;
