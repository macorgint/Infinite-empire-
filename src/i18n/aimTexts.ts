import { aimTextsFr } from "./fr/aimTexts";
import { live, type Full } from "./language";
import type { AimField, AimId, Campaign, MysteryId, Playstyle, TechBranch } from "@/core/types";
import { list } from "./capitalTexts";
import { explorationTexts } from "./explorationTexts";
import { technologyTexts } from "./technologyTexts";

const styles: Record<Playstyle, { name: string; text: string }> = {
  balanced: { name: "Balanced", text: "A little of everything, war last." },
  peaceful: { name: "Peaceful", text: "Family, discovery and science. No conquest, no smuggling." },
  commercial: { name: "Commercial", text: "Caravans, contracts and rich merchant houses." },
  scientific: { name: "Scientific", text: "Techniques, ancient knowledge and expeditions." },
  expansionist: { name: "Expansionist", text: "More land and a stronger army." },
};
const fields: Record<AimField, string> = { exploration: "Exploration", dynasty: "Dynasty", science: "Technology", commerce: "Trade", covert: "Covert", expansion: "Realm" };

const kinds: Record<AimId, { title: string; text: string }> = {
  chartLands: { title: "Chart new provinces", text: "Send expeditions until four more provinces are fully known." },
  solveMystery: { title: "Solve a mystery", text: "Locate the place, study it, bring back what it holds, then decide its fate." },
  findDeposit: { title: "Find a rare deposit", text: "Obsidian, crystals, gold or a sanctum. Prospecting expeditions see them best." },
  openDeposits: { title: "Open a deposit", text: "Work a known deposit in your provinces. Some also give rare minerals to export." },
  trainExplorers: { title: "Build a corps of explorers", text: "Two more people with at least two journeys behind them." },
  raiseChildren: { title: "Raise a capable heir", text: "A child of the house finishes an education with good or brilliant results." },
  foreignUnion: { title: "Marry into a foreign court", text: "A union opens doors, and sometimes claims." },
  endFeud: { title: "End a feud between houses", text: "Mediate, balance your favours, and bring the two houses back to neutral ground." },
  loyalHouses: { title: "Win the great houses", text: "Two more houses with a warm attitude towards the throne." },
  learnTechniques: { title: "Learn two techniques", text: "Any two, in any tradition." },
  masterBranch: { title: "Master a whole tradition", text: "Learn every technique of this tradition." },
  ancientScience: { title: "Recover ancient knowledge", text: "Learn one more technique of archaeology. Mysteries hold the keys." },
  leadLearning: { title: "Lead the known world in learning", text: "Overtake every kingdom that still knows more than you." },
  tradeNetwork: { title: "Extend the trade network", text: "Run routes with more partners at the same time." },
  greatExporter: { title: "Become a major exporter", text: "Raise your sales over the last nine weeks." },
  merchantHouse: { title: "Make a merchant dynasty", text: "Let members of this house lead caravans until its fortune grows." },
  tradingPosts: { title: "Found a trading post", text: "A permanent house of trade in a foreign town." },
  honourContracts: { title: "Honour a contract", text: "Deliver every shipment until the last day." },
  covertContact: { title: "Meet the shadow market", text: "Complete one covert run. The profit is real, and so is the risk." },
  quietBusiness: { title: "Keep it quiet", text: "Three more covert runs, with no open affair and no sanction when the last one ends." },
  growRealm: { title: "Extend the realm", text: "Two more provinces, by missions, treaties or war." },
  strongArmy: { title: "Strengthen the army", text: "Recruit until your forces reach the target." },
};

const englishAimTexts = {
  title: "Designs of the reign", intro: "The council proposes up to three designs, drawn from what the empire can really do today. None is an obligation.",
  style: "How do you wish to rule?", none: "The council is thinking. A new design will come within a few weeks.", drop: "Set aside", see: "All designs",
  progress: (value: string, target: string) => `${value} of ${target}`, reward: (parts: string) => `Reward: ${parts}`, prestige: (amount: number) => `${amount} prestige`, insight: (amount: number) => `${amount} insight`,
  achieved: (count: number) => (count === 1 ? "1 design accomplished" : `${count} designs accomplished`),
  styles, fields, kinds, house: (name: string) => `House ${name}`,
  notes: { met: (title: string, subject: string | null, prestige: number) => `Design accomplished: ${title.toLowerCase()}${subject ? ` (${subject})` : ""}. ${prestige} prestige gained.` },
};
export const aimTexts = live(englishAimTexts, aimTextsFr);
export type AimTexts = Full<typeof englishAimTexts>;

/** Nom de ce que vise un dessein. */
export function aimSubject({ families }: Pick<Campaign, "families">, kind: AimId, subject: string | null): string | null {
  if (!subject) return null;
  const house = (id: string) => families.houses[id]?.name;
  if (kind === "solveMystery") return explorationTexts.mysteries[subject as MysteryId].name;
  if (kind === "masterBranch") return technologyTexts.branches[subject as TechBranch].name;
  const names = subject.split("|").flatMap((id) => house(id) ?? []);
  return names.length > 0 ? list.format(names.map(aimTexts.house)) : null;
}
