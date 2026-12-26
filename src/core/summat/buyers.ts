import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { citiesOf, ownWorks, peopleOf } from "@/core/cities/state";
import { isPlant } from "@/core/cities/works";
import { boonFactor } from "@/core/empire/boons";
import { hasMet } from "@/core/exploration/fog";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { clamp, foreignKingdoms, kingdomOf, landsOf, treatyBetween } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import { detectionOf } from "@/core/covert/detection";
import { banOf } from "@/core/covert/laws";
import { signTerms, type ContractRefusal } from "@/core/trade/contracts";
import { mostOf, pathTo, travelDays } from "@/core/trade/caravans";
import { CATALOGUE, heldOf } from "@/core/trade/goods";
import { accessTo, knownMarkets, marketOwner } from "@/core/trade/markets";
import type { Campaign, CharacterId, CovertOffer, Delegation, DemandFactorId, GuardId, KingdomId, SummatLaw, TransportId } from "@/core/types";
import { NameSmith } from "@/core/world/names";
import { exportBanOn } from "@/core/statecraft/state";
import { randomFor } from "@/core/world/seed";
import { isForbidden, lawOf, summatAccess, type SummatAccess } from "./laws";
import { POLICIES } from "./policy";
import { editIndustry } from "./state";

/* ---------- La demande étrangère ---------- */

export interface Demand { score: number; factors: readonly { id: DemandFactorId; points: number }[] }
const ATTITUDE: Readonly<Record<SummatLaw, number>> = { legal: 10, restricted: 5, controlled: 0, illegal: -5, prohibited: -10 };

/** Envie de Summat dans un royaume, de 0 à 100. Une interdiction la freine sans jamais l'éteindre. */
export function demandFor(campaign: Campaign, kingdomId: KingdomId): Demand {
  const { realm, worldSeed, trade } = campaign;
  const lands = landsOf(realm, kingdomId);
  const people = lands.reduce((sum, { population }) => sum + population, 0);
  const wealth = lands.reduce((sum, { development }) => sum + development, 0) / Math.max(1, lands.length);
  const calm = lands.reduce((sum, { stability }) => sum + stability, 0) / Math.max(1, lands.length);
  const law = lawOf(campaign, kingdomId);
  const supplied = knownMarkets(campaign).filter(({ id }) => marketOwner(campaign, id) === kingdomId).reduce((sum, { id }) => sum + Math.min(0, trade.pressure[id]?.summat ?? 0), 0);
  const factors = ([
    { id: "population", points: Math.min(24, people / 9_000) },
    { id: "wealth", points: (wealth - 1) * 6 },
    { id: "cities", points: Math.min(15, citiesOf(campaign, kingdomId).length * 5) },
    { id: "culture", points: randomFor(worldSeed, `summat-culture-${kingdomId}`).int(-10, 20) },
    { id: "availability", points: supplied * 0.6 },
    // Quand les entrepôts de Nephar ferment, le manque se sent d'autant plus que le royaume en vivait.
    { id: "shortage", points: exportBanOn(campaign, kingdomId) ? 4 + Math.min(16, (campaign.statecraft.supplied[kingdomId] ?? 0) * 6) : 0 },
    { id: "attitude", points: ATTITUDE[law] },
    { id: "enforcement", points: isForbidden(law) ? -Math.max(0, calm - 40) * 0.2 : 0 },
  ] satisfies { id: DemandFactorId; points: number }[]).map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  return { score: Math.round(clamp(28 + factors.reduce((sum, { points }) => sum + points, 0), 4, 100)), factors };
}

export interface SummatMarket { kingdomId: KingdomId; name: string; law: SummatLaw; access: SummatAccess; demand: Demand; closed: boolean }
/** Royaumes connus et ce qu'on peut y vendre, les plus demandeurs d'abord. */
export const summatMarkets = (campaign: Campaign): readonly SummatMarket[] =>
  foreignKingdoms(campaign.realm).filter(({ id }) => hasMet(campaign, id)).map(({ id, name }) => ({ kingdomId: id, name, law: lawOf(campaign, id), access: summatAccess(campaign, id), demand: demandFor(campaign, id), closed: accessTo(campaign, id) === "closed" }))
    .toSorted((a, b) => b.demand.score - a.demand.score || a.kingdomId.localeCompare(b.kingdomId));

/* ---------- Les délégations ---------- */

const STAY = 40;
const KEPT = 3;
/** Un acheteur que la loi menace paie le risque avec la marchandise. */
const PREMIUM: Readonly<Record<SummatLaw, number>> = { legal: 1.12, restricted: 1.2, controlled: 1.3, illegal: 1.7, prohibited: 2.1 };

export const hasSummat = (campaign: Campaign): boolean => heldOf(campaign, "summat") >= 2 || ownWorks(campaign).some(({ type, level }) => level > 0 && isPlant(type));

/** Une délégation se présente : elle vient d'un royaume qui veut du Summat, que sa loi le permette ou non. */
export function drawDelegation(campaign: Campaign): { campaign: Campaign; arrived: Delegation | null } {
  const { industry, day, worldSeed, realm } = campaign;
  const week = weekOf(day);
  const waiting = industry.delegations.filter(({ until, kingdomId }) => until > day && kingdomOf(realm, kingdomId).fallenWeek === null);
  const next = waiting.length === industry.delegations.length ? campaign : editIndustry(campaign, { delegations: waiting });
  const random = randomFor(worldSeed, `summat-buyers-${week}`);
  if (week % 2 !== 0 || waiting.length >= KEPT || !hasSummat(campaign) || !random.chance(Math.min(0.9, 0.4 * POLICIES[industry.policy].buyers))) return { campaign: next, arrived: null };
  const towns = knownMarkets(campaign);
  const buyers = summatMarkets(campaign).filter(({ kingdomId, closed }) => !closed && !waiting.some((other) => other.kingdomId === kingdomId) && towns.some(({ id }) => marketOwner(campaign, id) === kingdomId));
  if (buyers.length === 0) return { campaign: next, arrived: null };
  let roll = random.next() * buyers.reduce((sum, { demand }) => sum + demand.score, 0);
  const buyer = buyers.find(({ demand }) => (roll -= demand.score) < 0) ?? buyers[0]!;
  const seat = kingdomOf(realm, buyer.kingdomId).seatId;
  const places = towns.filter(({ id }) => marketOwner(campaign, id) === buyer.kingdomId);
  const site = places.find(({ id }) => id === seat) ?? random.pick(places);
  const path = pathTo(campaign, site.id);
  if (!path) return { campaign: next, arrived: null };
  const days = travelDays(campaign, path, "caravan");
  const price = CATALOGUE.summat.value * PREMIUM[buyer.law] * (0.82 + buyer.demand.score / 260) * POLICIES[industry.policy].price * boonFactor(campaign, "summatTrade");
  const delegation: Delegation = {
    id: `delegation-${industry.nextId}`, kingdomId: buyer.kingdomId, siteId: site.id, merchant: new NameSmith(randomFor(worldSeed, `summat-envoy-${industry.nextId}`), []).create("outland"),
    quantity: Math.max(2, Math.min(mostOf(campaign, "caravan", "summat"), Math.round(2 + buyer.demand.score / 14 + random.int(0, 4)))), price: Math.round(price * 100) / 100,
    deliveries: random.int(3, 6), interval: Math.max(30, Math.ceil((days * 2 + 14) / 10) * 10), since: day, until: day + STAY,
  };
  const received = editIndustry(next, { nextId: industry.nextId + 1, delegations: [...waiting, delegation] });
  return { campaign: note(received, "summatDelegation", { weight: 2, tone: "good", params: { kingdom: buyer.name, name: delegation.merchant, quantity: delegation.quantity, law: buyer.law }, link: { to: "view", view: "trade" } }), arrived: delegation };
}

export type DelegationRisk = "seizure" | "diplomacy" | "road" | "shortage";
export interface DelegationView {
  law: SummatLaw;
  access: SummatAccess;
  /** Livrable au grand jour, aujourd'hui. */
  isLegal: boolean;
  revenue: number;
  total: number;
  days: number;
  risks: readonly DelegationRisk[];
  /** Risque d'une livraison clandestine, sans précaution. */
  detection: number;
}
/** Tout ce que le trône doit savoir avant de répondre à une délégation. */
export function viewDelegation(campaign: Campaign, { kingdomId, siteId, quantity, price, deliveries }: Delegation): DelegationView {
  const law = lawOf(campaign, kingdomId);
  const isLegal = banOf(campaign, kingdomId, "summat") === null;
  const path = pathTo(campaign, siteId);
  const revenue = Math.round(quantity * price);
  const detection = detectionOf(campaign, { siteId, kingdomId, good: "summat", quantity }, { transport: "caravan", route: "direct", care: "quick", agentId: null }).total;
  const risks: DelegationRisk[] = [...(isLegal ? [] : (["seizure", "diplomacy"] as const)), ...(path && path.length > 14 ? (["road"] as const) : []), ...(heldOf(campaign, "summat") < quantity ? (["shortage"] as const) : [])];
  return { law, access: summatAccess(campaign, kingdomId), isLegal, revenue, total: isLegal ? revenue * deliveries : revenue, days: path ? travelDays(campaign, path, "caravan") : 0, risks, detection };
}

export type DelegationAnswer = "official" | "covert" | "refuse";
export type DelegationRefusal = ContractRefusal | { reason: "summatLaw"; law: SummatLaw; access: SummatAccess } | { reason: "delegationGone" };
type Answered = { ok: true; campaign: Campaign } | { ok: false; refusal: DelegationRefusal };

export function checkOfficial(campaign: Campaign, delegation: Delegation): DelegationRefusal | null {
  const access = summatAccess(campaign, delegation.kingdomId);
  return access === "open" ? null : { reason: "summatLaw", law: lawOf(campaign, delegation.kingdomId), access };
}

/** Répond à une délégation. Un contrat signé n'efface jamais la loi du pays d'arrivée. */
export function answerDelegation(campaign: Campaign, id: string, answer: DelegationAnswer, carrier: { transport: TransportId; guard: GuardId; merchantId: CharacterId | null } = { transport: "caravan", guard: "escort", merchantId: null }): Answered {
  const { industry, realm, day, covert } = campaign;
  const delegation = industry.delegations.find((other) => other.id === id && other.until > day);
  if (!delegation) return { ok: false, refusal: { reason: "delegationGone" } };
  const { kingdomId, siteId, quantity, price, deliveries, interval } = delegation;
  const rest = editIndustry(campaign, { delegations: industry.delegations.filter((other) => other.id !== id) });
  if (answer === "refuse") return { ok: true, campaign: isForbidden(lawOf(campaign, kingdomId)) ? withRealm(rest, remember(realm, realm.playerId, kingdomId, "commerce", 1.5)) : rest };
  if (answer === "official") {
    const refusal = checkOfficial(campaign, delegation);
    if (refusal) return { ok: false, refusal };
    return signTerms(rest, { kingdomId, siteId, side: "sell", good: "summat", quantity, price, interval, deliveries, conditions: ["punctual"] }, carrier, (good) => banOf(campaign, kingdomId, good) !== null);
  }
  // L'affaire passe aux intermédiaires : elle se prépare, se cache et se paie comme toute autre affaire secrète.
  const offer: CovertOffer = { id: `whisper-${covert.nextId}`, siteId, kingdomId, side: "sell", good: "summat", quantity, price, until: day + 60, sponsored: true };
  return { ok: true, campaign: { ...rest, covert: { ...covert, nextId: covert.nextId + 1, offers: [...covert.offers, offer] } } };
}

/* ---------- Vente dans l'empire ---------- */

/** Unités que l'empire consomme par semaine : ses villes, son humeur et la politique en décident. */
export function domesticDemand(campaign: Campaign): number {
  if (!campaign.industry.domestic) return 0;
  const people = campaign.capital.population + citiesOf(campaign, campaign.realm.playerId).reduce((sum, city) => sum + peopleOf(city), 0);
  return Math.round(Math.min(14, people / 3_200) * POLICIES[campaign.industry.policy].domestic * (0.6 + campaign.economy.satisfaction / 125) * 10) / 10;
}
/** Le marché intérieur paie moins que l'étranger, mais il ne connaît ni route ni douane. */
export const domesticPrice = (campaign: Campaign): number => Math.round(CATALOGUE.summat.value * 0.62 * boonFactor(campaign, "summatTrade") * 10) / 10;
export const contractWith = (campaign: Campaign, kingdomId: KingdomId) => campaign.trade.agreements.filter((agreement) => agreement.status === "active" && agreement.kingdomId === kingdomId && agreement.good === "summat");
export const canTreat = (campaign: Campaign, kingdomId: KingdomId): boolean => treatyBetween(campaign.realm, campaign.realm.playerId, kingdomId, "trade") === undefined && scoreBetween(campaign, campaign.realm.playerId, kingdomId) > 0;
export const WEEKS_STAY = STAY / DAYS_PER_WEEK;
