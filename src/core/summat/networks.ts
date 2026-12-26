import { weekOf } from "@/core/calendar";
import { receive, spend } from "@/core/economy/inventory";
import { hasMet } from "@/core/exploration/fog";
import { openIncident } from "@/core/covert/incidents";
import { CATALOGUE, heldOf, moveGood } from "@/core/trade/goods";
import { knownMarkets, marketOwner } from "@/core/trade/markets";
import { clamp } from "@/core/realm/query";
import type { Campaign, CovertOperation, KingdomId, SettlementId, SummatOrigin } from "@/core/types";
import { exportBanOn } from "@/core/statecraft/state";
import { randomFor } from "@/core/world/seed";
import { summatMarkets, type SummatMarket } from "./buyers";
import { isForbidden } from "./laws";
import { POLICIES, STANCES, controlOf } from "./policy";
import { SCALES, summatPlants } from "./production";
import { expose } from "./exposure";
import { countSummat } from "./state";

/*
 * Là où une loi étrangère interdit le Summat, des marchands privés en font passer. L'État les tolère,
 * les surveille ou les poursuit ; dans tous les cas, c'est à lui que l'on demandera des comptes.
 */

const LEAST_GAP = 60;
/** Part du stock qui disparaît chaque semaine vers les réseaux, et ce qui la fait varier. */
export function leakOf(campaign: Campaign): { units: number; targets: readonly SummatMarket[] } {
  const { industry } = campaign;
  const held = heldOf(campaign, "summat");
  const targets = summatMarkets(campaign).filter(({ law, closed, kingdomId }) => isForbidden(law) || closed || exportBanOn(campaign, kingdomId) !== undefined);
  if (held < 2 || targets.length === 0) return { units: 0, targets };
  const plants = summatPlants(campaign).filter(({ level }) => level > 0);
  const scale = plants.length === 0 ? 1 : plants.reduce((sum, { scale: id }) => sum + SCALES[id ?? "small"].leak, 0) / plants.length;
  const pull = targets.reduce((sum, { demand }) => sum + demand.score, 0) / 100;
  const units = Math.min(held * 0.12, pull * 0.7) * POLICIES[industry.policy].leak * STANCES[industry.networks].leak * scale * (1 - controlOf(campaign) / 110);
  return { units: Math.round(units * 10) / 10, targets };
}
/** Chance qu'un convoi privé soit saisi cette semaine, en pour cent. */
export const exposureOf = (campaign: Campaign, units: number): number => (units <= 0 ? 0 : Math.round(clamp(2 + units * 3.2 + (campaign.industry.networks === "crackdown" ? -1.5 : 0), 1, 16)));

const pickTown = (campaign: Campaign, kingdomId: KingdomId, roll: number): SettlementId | null => { const towns = knownMarkets(campaign).filter(({ id }) => marketOwner(campaign, id) === kingdomId); return towns.length === 0 ? null : towns[Math.floor(roll * towns.length)]!.id; };

/** Une semaine de contrebande privée : des unités manquent, l'État en touche une part, et parfois une saisie éclate. */
export function advanceNetworks(campaign: Campaign): Campaign {
  const { industry, day, worldSeed } = campaign;
  const { units, targets } = leakOf(campaign);
  const stance = STANCES[industry.networks];
  let next = campaign;
  if (stance.cost > 0 && heldOf(campaign, "summat") > 0) next = spend(next, { gold: Math.min(stance.cost, next.stocks.gold) }, "realm");
  if (units <= 0) return next;
  const income = Math.round(units * CATALOGUE.summat.value * stance.share);
  next = countSummat(moveGood(next, "summat", -units), { leaked: units });
  if (income > 0) next = receive(next, { gold: income }, "sales");
  const random = randomFor(worldSeed, `summat-network-${weekOf(day)}`);
  const last = campaign.covert.incidents.findLast(({ origin }) => origin !== undefined && origin !== "state");
  if ((last && day - last.day < LEAST_GAP) || random.next() * 100 >= exposureOf(campaign, units)) return next;
  const known = targets.filter(({ kingdomId }) => hasMet(campaign, kingdomId));
  let roll = random.next() * known.reduce((sum, { demand }) => sum + demand.score, 0);
  const target = known.find(({ demand }) => (roll -= demand.score) < 0);
  const siteId = target && pickTown(campaign, target.kingdomId, random.next());
  if (!target || !siteId) return next;
  const origin: SummatOrigin = industry.policy === "licensed" && random.chance(0.6) ? "licensed" : random.chance(0.5) ? "merchants" : "network";
  const quantity = Math.max(3, Math.round(units * random.int(3, 6)));
  // Le convoi n'appartient pas à l'État : ni agent, ni argent public n'y est engagé.
  const convoy: CovertOperation = { id: `network-${day}`, siteId, kingdomId: target.kingdomId, side: "sell", good: "summat", quantity, price: 0, until: day, agentId: null, transport: "caravan", route: "direct", care: "quick", risk: 30, stage: "outbound", path: [], days: 1, start: day, arrives: day, spent: 0, proceeds: 0 };
  return expose(openIncident(next, convoy, origin), target.kingdomId, siteId);
}
