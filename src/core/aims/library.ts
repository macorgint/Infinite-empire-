import { isAdult } from "@/core/dynasty/time";
import { everyone, isAlive } from "@/core/dynasty/query";
import { checkMine } from "@/core/exploration/works";
import { discoveryOf } from "@/core/exploration/sites";
import { MYSTERY_STAGES } from "@/core/exploration/mysteries";
import { greatHouses } from "@/core/families/houses";
import { weekOf } from "@/core/calendar";
import { blackMarkets } from "@/core/covert/laws";
import { landsOf, menOf } from "@/core/realm/query";
import { foreignLearning } from "@/core/research/foreign";
import { TECH_BRANCHES, TECHNOLOGIES } from "@/core/research/technologies";
import { knownMarkets, marketOwner } from "@/core/trade/markets";
import type { AimId, AimReward, Campaign, TechBranch } from "@/core/types";

/** Ce que la partie propose : un avancement de départ, un but, et parfois un lieu ou une maison. */
export interface AimDraft {
  goal: number;
  subject?: string;
}
export interface AimDefinition {
  reward: AimReward;
  /** Dessein possible aujourd'hui, ou nul quand la situation ne s'y prête pas. */
  draft: (campaign: Campaign) => AimDraft | null;
  /** Avancement, relu dans la partie elle-même. Nul quand ce qu'il visait n'existe plus. */
  measure: (campaign: Campaign, subject: string | null) => number | null;
}

const deposits = ({ atlas }: Campaign) => Object.values(atlas.sites).filter(({ kind }) => kind === "deposit");
const RARE = new Set(["obsidian", "crystals", "sanctum", "gold"]);
const rareFound = (campaign: Campaign) => campaign.exploration.discoveries.filter(({ siteId }) => RARE.has(campaign.atlas.sites[siteId]?.type ?? "")).length;
const learnedChildren = ({ families }: Campaign) => Object.values(families.education).filter(({ grade }) => grade === "good" || grade === "brilliant").length;
/** Unions qui lient la famille royale à une cour étrangère. */
const foreignUnions = ({ dynasty, families }: Campaign) => families.unions.filter(({ a, b }) => [a, b].some((id) => dynasty.characters[id]?.homeland)).length;
const seasoned = ({ dynasty, exploration }: Campaign) => Object.entries(exploration.journeys).filter(([id, count]) => count >= 2 && dynasty.characters[id]?.deathWeek === null).length;
const learned = ({ research }: Campaign, branch: string | null = null) => research.done.filter(({ id }) => !branch || TECHNOLOGIES.find((tech) => tech.id === id)!.branch === branch).length;
const sizeOf = (branch: string) => TECHNOLOGIES.filter((tech) => tech.branch === branch).length;
const rivalsAhead = (campaign: Campaign) =>
  Object.values(campaign.realm.kingdoms).filter(({ id, fallenWeek }) => id !== campaign.realm.playerId && fallenWeek === null && foreignLearning(campaign, id) >= learned(campaign)).length;
const partners = (campaign: Campaign) => new Set(campaign.trade.routes.filter(({ stage }) => stage !== "paused").map(({ siteId }) => marketOwner(campaign, siteId) ?? siteId)).size;
const recentSales = ({ trade }: Campaign) => trade.history.slice(-SALES_WEEKS).reduce((sum, { sales }) => sum + sales, 0);
export const SALES_WEEKS = 9;
const soldiers = ({ realm }: Campaign) => menOf(realm, realm.playerId);
const honoured = ({ trade }: Campaign) => trade.agreements.filter(({ status }) => status === "done").length;
const round = (value: number, step: number) => Math.ceil(value / step) * step;

export const AIMS: Readonly<Record<AimId, AimDefinition>> = {
  chartLands: {
    reward: { prestige: 8, insight: 20 }, measure: ({ exploration }) => exploration.surveyed.length,
    draft: ({ exploration, realm }) => (Object.keys(realm.lands).length - exploration.surveyed.length >= 4 ? { goal: exploration.surveyed.length + 4 } : null),
  },
  solveMystery: {
    reward: { prestige: 15, insight: 40 },
    measure: ({ exploration }, subject) => { const mystery = exploration.mysteries.find(({ id }) => id === subject); return mystery ? MYSTERY_STAGES.indexOf(mystery.stage) - 1 : null; },
    draft: ({ exploration }) => { const open = exploration.mysteries.find(({ stage }) => stage !== "hidden" && stage !== "settled"); return open ? { goal: MYSTERY_STAGES.length - 2, subject: open.id } : null; },
  },
  findDeposit: {
    reward: { prestige: 6, insight: 25 }, measure: rareFound,
    draft: (campaign) => (deposits(campaign).some(({ id, type, provinceId }) => RARE.has(type) && !discoveryOf(campaign, id) && !campaign.exploration.surveyed.includes(provinceId)) ? { goal: rareFound(campaign) + 1 } : null),
  },
  openDeposits: {
    reward: { prestige: 6, gain: { stone: 150 } }, measure: ({ exploration }) => exploration.mines.length,
    draft: (campaign) => (deposits(campaign).some(({ id }) => { const refusal = checkMine(campaign, id); return refusal === null || refusal.reason === "resources"; }) ? { goal: campaign.exploration.mines.length + 1 } : null),
  },
  trainExplorers: {
    reward: { prestige: 10, insight: 30 }, measure: seasoned,
    draft: (campaign) => (campaign.exploration.expeditions.length > 0 && seasoned(campaign) < 4 ? { goal: seasoned(campaign) + 2 } : null),
  },
  raiseChildren: {
    reward: { prestige: 12, gain: { influence: 20 } }, measure: learnedChildren,
    draft: (campaign) => {
      const week = weekOf(campaign.day);
      const pupils = everyone(campaign.dynasty).filter((person) => person.royal && isAlive(person) && !isAdult(person, week) && !campaign.families.education[person.id]?.grade);
      return pupils.length > 0 ? { goal: learnedChildren(campaign) + 1 } : null;
    },
  },
  foreignUnion: {
    reward: { prestige: 14, gain: { influence: 25 } }, measure: foreignUnions,
    draft: (campaign) => (everyone(campaign.dynasty).some((person) => person.royal && isAlive(person) && !person.spouse && isAdult(person, weekOf(campaign.day))) ? { goal: foreignUnions(campaign) + 1 } : null),
  },
  endFeud: {
    reward: { prestige: 10, gain: { influence: 20 } },
    measure: ({ families }, subject) => { const [first, second] = (subject ?? "").split("|"); const house = families.houses[first!]; return house && families.houses[second!] ? (house.relations[second!] ?? 0) + 100 : null; },
    draft: ({ families }) => {
      for (const house of greatHouses(families)) for (const [other, value] of Object.entries(house.relations)) if (house.id < other && value <= -30) return { goal: 100, subject: `${house.id}|${other}` };
      return null;
    },
  },
  loyalHouses: {
    reward: { prestige: 12, gain: { influence: 25 } }, measure: ({ families }) => greatHouses(families).filter(({ stance }) => stance >= 25).length,
    draft: ({ families }) => { const loyal = greatHouses(families).filter(({ stance }) => stance >= 25).length; return greatHouses(families).length - loyal >= 2 ? { goal: loyal + 2 } : null; },
  },
  learnTechniques: {
    reward: { prestige: 8, insight: 40 }, measure: (campaign) => learned(campaign),
    draft: (campaign) => (TECHNOLOGIES.length - learned(campaign) >= 2 ? { goal: learned(campaign) + 2 } : null),
  },
  masterBranch: {
    reward: { prestige: 20, insight: 60 }, measure: learned,
    draft: (campaign) => {
      const ready = TECH_BRANCHES.filter((branch: TechBranch) => learned(campaign, branch) >= 2 && learned(campaign, branch) < sizeOf(branch)).toSorted((a, b) => learned(campaign, b) / sizeOf(b) - learned(campaign, a) / sizeOf(a))[0];
      return ready ? { goal: sizeOf(ready), subject: ready } : null;
    },
  },
  ancientScience: {
    reward: { prestige: 12, insight: 50 }, measure: (campaign) => learned(campaign, "archaeology"),
    draft: (campaign) => (campaign.exploration.mysteries.some(({ stage }) => MYSTERY_STAGES.indexOf(stage) >= 2) && learned(campaign, "archaeology") < sizeOf("archaeology") ? { goal: learned(campaign, "archaeology") + 1 } : null),
  },
  leadLearning: {
    reward: { prestige: 25, gain: { influence: 40 } }, measure: (campaign) => 100 - rivalsAhead(campaign),
    draft: (campaign) => (learned(campaign) >= 3 && rivalsAhead(campaign) > 0 ? { goal: 100 } : null),
  },
  tradeNetwork: {
    reward: { prestige: 10, gain: { gold: 250 } }, measure: partners,
    draft: (campaign) => { const now = partners(campaign); return knownMarkets(campaign).length > now && now < 5 ? { goal: now === 0 ? 1 : now + 2 } : null; },
  },
  greatExporter: {
    reward: { prestige: 12, gain: { influence: 20 } }, measure: recentSales,
    draft: (campaign) => (campaign.trade.routes.some(({ trips }) => trips > 0) ? { goal: round(Math.max(1_200, recentSales(campaign) * 1.6), 100) } : null),
  },
  merchantHouse: {
    reward: { prestige: 10, gain: { gold: 200, influence: 15 } }, measure: ({ families }, subject) => (subject ? (families.houses[subject]?.wealth ?? null) : null),
    draft: ({ families, trade }) => { const house = greatHouses(families).filter(({ kind }) => kind === "merchant").toSorted((a, b) => b.wealth - a.wealth)[0]; return house && trade.routes.length > 0 && house.wealth < 6_000 ? { goal: round(house.wealth * 1.4 + 200, 50), subject: house.id } : null; },
  },
  tradingPosts: {
    reward: { prestige: 8, gain: { influence: 15 } }, measure: ({ trade }) => trade.posts.length,
    draft: ({ trade }) => (trade.routes.some(({ trips }) => trips >= 2) && trade.posts.length < 5 ? { goal: trade.posts.length + 1 } : null),
  },
  honourContracts: {
    reward: { prestige: 10, gain: { gold: 200 } }, measure: honoured,
    draft: (campaign) => (honoured(campaign) < 4 && (campaign.trade.offers.length > 0 || campaign.trade.agreements.some(({ status }) => status === "active")) ? { goal: honoured(campaign) + 1 } : null),
  },
  covertContact: {
    reward: { prestige: 2, gain: { gold: 200 } }, measure: ({ covert }) => covert.done,
    draft: (campaign) => (campaign.covert.done === 0 && blackMarkets(campaign).length > 0 ? { goal: 1 } : null),
  },
  quietBusiness: {
    reward: { prestige: 4, gain: { gold: 400, influence: 15 } },
    // Une affaire ouverte ou une sanction remet le compte en suspens : la discrétion fait partie du dessein.
    measure: ({ covert, trade }) => (covert.incidents.some(({ answerBy }) => answerBy !== null) || trade.sanctions.length > 0 ? 0 : covert.done),
    draft: ({ covert }) => (covert.done >= 1 ? { goal: covert.done + 3 } : null),
  },
  growRealm: {
    reward: { prestige: 15, gain: { influence: 20 } }, measure: ({ realm }) => landsOf(realm, realm.playerId).length,
    draft: ({ realm }) => ({ goal: landsOf(realm, realm.playerId).length + 2 }),
  },
  strongArmy: {
    reward: { prestige: 8, gain: { stone: 200 } }, measure: soldiers,
    draft: (campaign) => ({ goal: round(soldiers(campaign) * 1.35 + 200, 100) }),
  },
};
