import { weekOf } from "@/core/calendar";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { clamp, kingdomOf } from "@/core/realm/query";
import { TRANSPORTS, canUse, countTrade, mostOf, pathTo, travelDays } from "@/core/trade/caravans";
import { ADVANCED_GOODS, CATALOGUE, canCraft, heldOf, moveGood } from "@/core/trade/goods";
import { priceAt } from "@/core/trade/markets";
import { availableMerchants, creditMerchant } from "@/core/trade/merchants";
import type { Campaign, CharacterId, CovertCare, CovertOffer, CovertOperation, CovertRoute, GoodId, ResourceAmounts, TransportId } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { CARES, detectionOf, type Detection } from "./detection";
import { expose } from "@/core/summat/exposure";
import { isSummGood } from "@/core/summat/state";
import { supply } from "@/core/statecraft/accords";
import { openIncident } from "./incidents";
import { bannedGoods, blackMarkets } from "./laws";

const OFFER_DAYS = 45;
const OFFERS_KEPT = 5;
export const MAX_OPERATIONS = 2;
/** Prix d'une marchandise achetée hors de tout registre, quand l'entrepôt n'en a pas. */
const UNDER_THE_TABLE = 1.2;
const AGENT_SHARE = 0.1;
const STRANGER_SHARE = 0.18;

/* ---------- Occasions ---------- */

/** Les intermédiaires signalent des affaires là où un marché noir existe vraiment, sur des marchandises vraiment interdites. */
export function drawCovertOffers(campaign: Campaign): Campaign {
  const { covert, day, worldSeed } = campaign;
  const week = weekOf(day);
  const markets = blackMarkets(campaign);
  const open = new Set(markets.map(({ site }) => site.id));
  const offers = covert.offers.filter(({ until, siteId, sponsored }) => until > day && (sponsored || open.has(siteId)));
  let next: Campaign = offers.length === covert.offers.length ? campaign : { ...campaign, covert: { ...covert, offers } };
  if (week % 2 !== 0 || offers.length >= OFFERS_KEPT || markets.length === 0) return next;
  const random = randomFor(worldSeed, `covert-${week}`);
  const market = random.pick(markets);
  const { kingdomId, site } = market;
  if (offers.filter((offer) => offer.siteId === site.id).length >= 2) return next;
  const side = random.chance(0.75) ? "sell" as const : "buy" as const;
  const choices = bannedGoods(campaign, kingdomId).map(({ good }) => good).filter((good) => CATALOGUE[good].class !== "basic" && !offers.some((offer) => offer.good === good && offer.siteId === site.id) && (side === "sell" || CATALOGUE[good].class !== "processed"));
  if (choices.length === 0) return next;
  // Une fois sur deux, l'affaire porte sur ce que l'empire possède ou sait faire.
  // Personne ne revend le Summat ni le Summ qu'il n'a pas : ils ne viennent que des champs et des usines de l'empire.
  const ours = side === "sell" ? choices.filter((good) => heldOf(campaign, good) >= 4 || ADVANCED_GOODS.some((other) => other === good && canCraft(campaign, other))) : [];
  const real = choices.filter((good) => !isSummGood(good) || (side === "sell" && heldOf(campaign, good) >= 2));
  if (real.length === 0) return next;
  const good = random.pick(ours.length > 0 && random.chance(0.6) ? ours : real);
  // L'interdit se paie : le prix part de la valeur ordinaire, même là où la marchandise abonde.
  const usual = Math.max(CATALOGUE[good].value, priceAt(campaign, site.id, good, side).price);
  const ratio = side === "sell" ? random.int(185, 245) / 100 : random.int(48, 66) / 100;
  const quantity = Math.max(1, Math.min(mostOf(campaign, "caravan", good), Math.round(random.int(300, 850) / CATALOGUE[good].value)));
  // Une place lointaine paie le voyage en plus : personne ne se déplacerait pour rien.
  const path = pathTo(campaign, site.id);
  if (!path) return next;
  const journey = (travelDays(campaign, path, "caravan") * 2 * TRANSPORTS.caravan.daily * 1.6) / quantity;
  const price = side === "sell" ? usual * ratio + journey : Math.max(usual * 0.3, usual * ratio - journey);
  const offer: CovertOffer = { id: `whisper-${covert.nextId}`, siteId: site.id, kingdomId, side, good, quantity, price: Math.round(price * 100) / 100, until: day + OFFER_DAYS };
  next = { ...next, covert: { ...next.covert, nextId: covert.nextId + 1, offers: [...offers, offer] } };
  return next;
}

/* ---------- Préparer ---------- */

export interface CovertOrder {
  offerId: string;
  agentId: CharacterId | null;
  transport: TransportId;
  route: CovertRoute;
  care: CovertCare;
}
export interface CovertPlan {
  path: readonly number[];
  days: number;
  detection: Detection;
  /** Payé au départ : achat des marchandises, voyage et précautions. */
  goodsCost: number;
  /** Quantité prise à l'entrepôt ; le reste s'achète sous le manteau. */
  fromStore: number;
  travel: number;
  caution: number;
  share: number;
  /** Ce que rapporte l'affaire si tout va bien, avant la part de l'agent. */
  revenue: number;
  profit: number;
  /** Ce qui serait perdu en cas de saisie. */
  exposed: number;
}

export function planOperation(campaign: Campaign, order: CovertOrder): CovertPlan | null {
  const offer = campaign.covert.offers.find(({ id }) => id === order.offerId);
  const path = offer && (pathTo(campaign, offer.siteId, order.route === "detour") ?? pathTo(campaign, offer.siteId));
  if (!offer || !path) return null;
  const { cost, pace } = CARES[order.care];
  const days = Math.ceil(travelDays(campaign, path, order.transport) * pace);
  const value = CATALOGUE[offer.good].value * offer.quantity;
  const fromStore = offer.side === "sell" ? Math.min(offer.quantity, heldOf(campaign, offer.good)) : 0;
  const goodsCost = offer.side === "sell" ? Math.ceil((offer.quantity - fromStore) * CATALOGUE[offer.good].value * UNDER_THE_TABLE) : Math.ceil(offer.price * offer.quantity);
  const travel = Math.ceil(days * 2 * TRANSPORTS[order.transport].daily * 1.6) + 15;
  const caution = Math.ceil(value * cost);
  // À l'achat, la marchandise rejoint l'entrepôt : on la compte à sa valeur ordinaire.
  const revenue = Math.round(offer.side === "sell" ? offer.price * offer.quantity : value);
  const share = Math.round((offer.side === "sell" ? revenue : Math.max(0, revenue - goodsCost)) * (order.agentId ? AGENT_SHARE : STRANGER_SHARE));
  const stored = Math.round(fromStore * CATALOGUE[offer.good].value);
  return { path, days, detection: detectionOf(campaign, offer, order), goodsCost, fromStore, travel, caution, share, revenue, profit: revenue - share - goodsCost - stored - travel - caution, exposed: goodsCost + stored };
}

export type CovertRefusal = { reason: "offerGone" } | { reason: "noPath" } | { reason: "untaught" } | { reason: "tooHeavy" } | { reason: "merchantBusy" } | { reason: "noStock" } | { reason: "operationLimit"; max: number } | { reason: "resources"; missing: ResourceAmounts };
export function checkOperation(campaign: Campaign, order: CovertOrder, plan = planOperation(campaign, order)): CovertRefusal | null {
  const offer = campaign.covert.offers.find(({ id, until }) => id === order.offerId && until > campaign.day);
  if (!offer) return { reason: "offerGone" };
  if (!plan) return { reason: "noPath" };
  if (!canUse(campaign, order.transport)) return { reason: "untaught" };
  if (offer.quantity > mostOf(campaign, order.transport, offer.good)) return { reason: "tooHeavy" };
  if (isSummGood(offer.good) && offer.side === "sell" && plan.fromStore < offer.quantity) return { reason: "noStock" };
  if (order.agentId && !availableMerchants(campaign).some(({ person }) => person.id === order.agentId)) return { reason: "merchantBusy" };
  if (campaign.covert.operations.length >= MAX_OPERATIONS) return { reason: "operationLimit", max: MAX_OPERATIONS };
  const missing = missingFor(campaign.stocks, { gold: plan.goodsCost + plan.travel + plan.caution });
  return missing && { reason: "resources", missing };
}

export function launchOperation(campaign: Campaign, order: CovertOrder): { ok: true; campaign: Campaign } | { ok: false; refusal: CovertRefusal } {
  const plan = planOperation(campaign, order);
  const refusal = checkOperation(campaign, order, plan);
  if (refusal || !plan) return { ok: false, refusal: refusal ?? { reason: "noPath" } };
  const offer = campaign.covert.offers.find(({ id }) => id === order.offerId)!;
  const spent = plan.goodsCost + plan.travel + plan.caution;
  let next = countTrade(spend(campaign, { gold: spent }, "purchases"), { covert: -spent });
  if (plan.fromStore > 0) next = moveGood(next, offer.good, -plan.fromStore);
  const { covert, day } = next;
  const operation: CovertOperation = {
    ...offer, id: `run-${covert.nextId}`, agentId: order.agentId, transport: order.transport, route: order.route, care: order.care, risk: plan.detection.total, stage: "outbound", path: plan.path, days: plan.days, start: day, arrives: day + plan.days, spent, proceeds: 0,
  };
  return { ok: true, campaign: { ...next, covert: { ...covert, nextId: covert.nextId + 1, offers: covert.offers.filter(({ id }) => id !== offer.id), operations: [...covert.operations, operation] } } };
}

/** Rappelle un convoi avant la frontière : la marchandise revient à l'entrepôt, les frais sont perdus. */
export function recallOperation(campaign: Campaign, id: string): Campaign {
  const operation = campaign.covert.operations.find((other) => other.id === id);
  if (operation?.stage !== "outbound") return campaign;
  const gone = Math.max(1, campaign.day - operation.start);
  return editOperation(campaign, id, { stage: "inbound", start: campaign.day - (operation.days - gone), arrives: campaign.day + gone, proceeds: -1 });
}

const editOperation = (campaign: Campaign, id: string, patch: Partial<CovertOperation>): Campaign => ({ ...campaign, covert: { ...campaign.covert, operations: campaign.covert.operations.map((other) => (other.id === id ? { ...other, ...patch } : other)) } });
export const dropOperation = (campaign: Campaign, id: string): Campaign => ({ ...campaign, covert: { ...campaign.covert, operations: campaign.covert.operations.filter((other) => other.id !== id) } });
export const suspect = (campaign: Campaign, kingdomId: string, points: number): Campaign => ({
  ...campaign, covert: { ...campaign.covert, suspicion: { ...campaign.covert.suspicion, [kingdomId]: Math.round(clamp((campaign.covert.suspicion[kingdomId] ?? 0) + points, 0, 100)) } },
});

/* ---------- Voyager ---------- */

/** Le passage de la frontière : un seul tirage par convoi, sur le risque annoncé au départ, corrigé de ce qui a changé depuis. */
function cross(campaign: Campaign, operation: CovertOperation): Campaign {
  const { id, kingdomId, good, quantity, side, days } = operation;
  const risk = Math.round((operation.risk + detectionOf(campaign, operation, operation).total) / 2);
  const roll = randomFor(campaign.worldSeed, `border-${id}`).next() * 100;
  if (roll < risk) {
    const caught = openIncident(dropOperation(campaign, id), operation);
    return isSummGood(good) ? expose(caught, kingdomId, operation.siteId) : caught;
  }
  // Même un passage réussi laisse des traces dans les registres.
  const next = suspect(campaign, kingdomId, 5 + Math.round(risk / 12));
  return editOperation(next, id, { stage: "inbound", start: campaign.day, arrives: campaign.day + days, proceeds: side === "sell" ? Math.round(operation.price * quantity) : 0, good });
}

function settle(campaign: Campaign, operation: CovertOperation): Campaign {
  const { id, side, good, quantity, agentId, kingdomId, proceeds, spent } = operation;
  let next = dropOperation(campaign, id);
  const link = { to: "view", view: "covert" } as const;
  if (proceeds === -1) return side === "sell" ? moveGood(next, good, quantity) : receive(next, { gold: Math.round(operation.price * quantity) }, "fortune");
  const value = Math.round(CATALOGUE[good].value * quantity);
  const gross = side === "sell" ? proceeds : Math.max(0, value - operation.price * quantity);
  const share = Math.round(gross * (agentId ? AGENT_SHARE : STRANGER_SHARE));
  if (side === "sell") next = countTrade(receive(next, { gold: proceeds - share }, "sales"), { covert: proceeds - share });
  else next = countTrade(moveGood(spend(next, { gold: Math.min(share, next.stocks.gold) }, "purchases"), good, quantity), { covert: -share });
  next = creditMerchant(next, agentId, { fee: share, kingdomId, trip: true });
  if (good === "summat" && side === "sell") next = supply(next, kingdomId, quantity, false);
  const profit = side === "sell" ? proceeds - share - spent : value - share - spent;
  next = { ...next, covert: { ...next.covert, done: next.covert.done + 1, profit: next.covert.profit + profit } };
  return note(next, "smuggled", { weight: 2, tone: "good", params: { good, quantity, side, profit, town: campaign.atlas.sites[operation.siteId]!.name, kingdom: kingdomOf(campaign.realm, kingdomId).name }, link });
}

export function advanceOperations(campaign: Campaign): Campaign {
  let next = campaign;
  for (const operation of campaign.covert.operations) {
    if (operation.arrives > next.day) continue;
    next = operation.stage === "outbound" ? cross(next, operation) : settle(next, operation);
  }
  return next;
}
/** Marchandises dont l'empire dispose et qu'un royaume interdit. */
export const contrabandHeld = (campaign: Campaign): readonly { good: GoodId; held: number }[] => ADVANCED_GOODS.filter((good) => CATALOGUE[good].class === "restricted").map((good) => ({ good, held: heldOf(campaign, good) }));
