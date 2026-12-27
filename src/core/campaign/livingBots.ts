import { chooseStyle } from "@/core/aims";
import { weekOf } from "@/core/calendar";
import { answerIncident, launchOperation, openIncidents, planOperation, viewAnswer } from "@/core/covert";
import { everyone, isAlive } from "@/core/dynasty/query";
import { ageAt } from "@/core/dynasty/time";
import { missingFor } from "@/core/economy";
import { availableExplorers, bestRole, explorerSkills, launchExpedition, listTargets, openMine, planExpedition, settleMystery } from "@/core/exploration";
import { ANSWER_COST, EDUCATION_PATHS, MATTER_CHOICES, PATHS, SCHOOL_AGE, answerMarriage, answerMatter, answerPlot, educate, matchesFor, matchOdds, matchScore, proposeMarriage } from "@/core/families";
import { assignScholar, availableTechs, costOfTech, researchCandidates, startResearch, teamSlots } from "@/core/research";
import { CRAFTED, CATALOGUE, RECIPES, acceptOffer, availableMerchants, bestMarkets, canCraft, freeRoutes, lineSlots, marketOwner, openPost, openRoute, planRoute, setLine } from "@/core/trade";
import { isBanned } from "@/core/covert";
import type { AdvancedGood, Campaign, DepositId, ExpeditionGoal, Playstyle } from "@/core/types";
import type { WeekReport } from "@/core/types";
import { ruleLineage } from "./dynastyBots";
import { STRATEGIES, playWeek, type Strategy } from "./bots";
import type { RealmStyle } from "./realmBots";

/** Joueurs automatiques des systèmes vivants : une manière de régner chacun, et seulement les ordres du joueur. */
export interface LivingPlayer {
  style: Playstyle;
  strategy: Strategy;
  realm: RealmStyle;
  /** Accepte les affaires de l'ombre. */
  smuggles?: boolean;
}
const strategy = (name: string) => STRATEGIES.find((candidate) => candidate.name === name)!;
export const LIVING_PLAYERS: readonly LivingPlayer[] = [
  { style: "peaceful", strategy: strategy("agricole"), realm: "peaceful" },
  { style: "commercial", strategy: strategy("commerciale"), realm: "diplomatic", smuggles: true },
  { style: "scientific", strategy: { ...strategy("infrastructures"), wants: ["wells", "observatory", "market", "quarry", "irrigation"], upgrades: ["observatory", "wells", "market", "quarry"] }, realm: "peaceful" },
  { style: "expansionist", strategy: strategy("extraction"), realm: "aggressive" },
  { style: "balanced", strategy: strategy("équilibrée"), realm: "diplomatic" },
];

const kept = (result: { ok: true; campaign: Campaign } | { ok: false }, before: Campaign): Campaign => (result.ok ? result.campaign : before);
/** Garde de quoi vivre avant toute dépense. */
const spare = ({ stocks }: Campaign, gold: number) => stocks.gold >= gold + 350;

function explore(start: Campaign): Campaign {
  let campaign = start;
  for (const { id, stage } of campaign.exploration.mysteries) if (stage === "recovered") campaign = settleMystery(campaign, id, "study");
  for (const site of Object.values(campaign.atlas.sites)) if (site.kind === "deposit" && spare(campaign, 700)) campaign = kept(openMine(campaign, site.id as DepositId), campaign);
  if (!spare(campaign, 250)) return campaign;
  for (const goal of ["recover", "study", "prospect", "chart"] satisfies ExpeditionGoal[]) {
    const leader = availableExplorers(campaign)[0];
    const target = listTargets(campaign, goal)[0];
    if (!leader || !target) continue;
    const order = { leaderId: leader.id, role: bestRole(explorerSkills(campaign, leader)), goal, tile: target.tile, escort: "guards", supplies: "ample" } as const;
    if ((planExpedition(campaign, order)?.risk ?? 100) >= 68) continue;
    const launched = launchExpedition(campaign, order);
    if (launched.ok) return launched.campaign;
  }
  return campaign;
}

function learn(start: Campaign): Campaign {
  let campaign = start;
  if (!campaign.research.current) {
    const next = availableTechs(campaign).toSorted((a, b) => costOfTech(a) - costOfTech(b) || a.localeCompare(b))[0];
    if (next) campaign = kept(startResearch(campaign, next), campaign);
  }
  const scholar = campaign.research.team.length < teamSlots(campaign) ? researchCandidates(campaign)[0] : undefined;
  return scholar ? kept(assignScholar(campaign, scholar.id), campaign) : campaign;
}

function raise(start: Campaign): Campaign {
  let campaign = start;
  const week = weekOf(campaign.day);
  for (const person of everyone(campaign.dynasty)) {
    if (!person.royal || !isAlive(person)) continue;
    const age = ageAt(person, week);
    if (age >= SCHOOL_AGE && age < 14 && !campaign.families.education[person.id]) {
      const path = EDUCATION_PATHS.reduce((best, option) => (person.aptitudes[PATHS[option].main] > person.aptitudes[PATHS[best].main] ? option : best));
      campaign = kept(educate(campaign, person.id, path, null), campaign);
    }
    if (person.spouse || campaign.families.proposals.some(({ personId }) => personId === person.id)) continue;
    const match = matchesFor(campaign, person.id).find((option) => matchOdds(matchScore(campaign, person, option, "fair")) === "likely");
    if (match && spare(campaign, 300)) campaign = kept(proposeMarriage(campaign, person.id, match.partner.id, "fair"), campaign);
  }
  for (const { id, from } of campaign.families.proposals) if (from === "partner") campaign = kept(answerMarriage(campaign, id, "accept"), campaign);
  for (const { id, kind } of campaign.families.matters) {
    const choice = MATTER_CHOICES[kind].find(({ cost }) => !cost || !missingFor(campaign.stocks, cost))!;
    campaign = kept(answerMatter(campaign, id, choice.id), campaign);
  }
  for (const { id, known } of campaign.families.plots) if (known) campaign = kept(answerPlot(campaign, id, missingFor(campaign.stocks, ANSWER_COST.negotiate) ? "ignore" : "negotiate"), campaign);
  return campaign;
}

const worth = (good: AdvancedGood): number => CATALOGUE[good].value * RECIPES[good]!.output;
function deal(start: Campaign, smuggles: boolean): Campaign {
  let campaign = start;
  // Ce que la ville peut perdre sans souffrir passe aux ateliers.
  const goods = CRAFTED.filter((good) => canCraft(campaign, good) && CATALOGUE[good].class !== "restricted" && Object.entries(RECIPES[good]!.input).every(([id, amount]) => campaign.stocks[id as "food"] > amount * 12)).toSorted((a, b) => worth(b) - worth(a));
  for (let slot = 0; slot < lineSlots(campaign); slot++) campaign = setLine(campaign, slot, goods[slot % Math.max(1, goods.length)] ?? null);
  for (const offer of campaign.trade.offers) {
    const merchant = availableMerchants(campaign)[0]?.person.id ?? null;
    if (offer.side === "sell" && spare(campaign, 100)) campaign = kept(acceptOffer(campaign, offer.id, { transport: "caravan", guard: "escort", merchantId: merchant }, (good) => isBanned(campaign, offer.kingdomId, good)), campaign);
  }
  for (const good of CRAFTED) {
    const quantity = Math.min(16, Math.floor(campaign.trade.goods[good] ?? 0));
    if (quantity < 8 || freeRoutes(campaign) === 0 || campaign.trade.routes.some(({ exports }) => exports?.good === good) || !spare(campaign, 160)) continue;
    const market = bestMarkets(campaign, good, 6).find(({ site }) => !isBanned(campaign, marketOwner(campaign, site.id), good) && !campaign.trade.routes.some(({ siteId }) => siteId === site.id));
    if (!market) continue;
    const order = { siteId: market.site.id, exports: { good, quantity }, imports: null, transport: "caravan", guard: "escort", merchantId: availableMerchants(campaign)[0]?.person.id ?? null } as const;
    if ((planRoute(campaign, order)?.profit ?? 0) > 0) campaign = kept(openRoute(campaign, order, (item) => isBanned(campaign, marketOwner(campaign, order.siteId), item)), campaign);
  }
  const steady = campaign.trade.routes.find(({ trips }) => trips >= 3);
  if (steady && campaign.trade.posts.length < 2 && spare(campaign, 900)) campaign = kept(openPost(campaign, steady.siteId), campaign);
  for (const incident of openIncidents(campaign)) {
    const answer = viewAnswer(campaign, incident, "compensate").refusal ? "admit" : "compensate";
    campaign = kept(answerIncident(campaign, incident.id, answer), campaign);
  }
  if (!smuggles || !spare(campaign, 800)) return campaign;
  for (const { id } of campaign.covert.offers) {
    const order = { offerId: id, agentId: availableMerchants(campaign)[0]?.person.id ?? null, transport: "caravan", route: "detour", care: "careful" } as const;
    const plan = planOperation(campaign, order);
    if (plan && plan.detection.total < 40 && plan.profit > 0) campaign = kept(launchOperation(campaign, order), campaign);
  }
  return campaign;
}

/** Une semaine de règne complète : la ville et le royaume comme avant, puis les cinq systèmes vivants. */
export function liveWeek(start: Campaign, { style, strategy: plan, realm, smuggles = false }: LivingPlayer): { campaign: Campaign; reports: readonly WeekReport[] } {
  return playWeek(ruleLineage(deal(raise(learn(explore(chooseStyle(start, style)))), smuggles)), plan, realm);
}
