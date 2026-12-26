import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { hasMet } from "@/core/exploration/fog";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { clamp, foreignKingdoms, kingdomOf, treatyBetween } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import type { Agreement, Campaign, CharacterId, ContractCondition, ContractOffer, ContractSide, ContractTerms, GoodId, KingdomId } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { closeRoute, maxRoutes, mostOf, openRoute, pathTo, travelDays, type RouteOrder, type RouteRefusal } from "./caravans";
import { ADVANCED_GOODS, CATALOGUE, canCraft, isBasic } from "./goods";
import { accessTo, isSanctioned, knownMarkets, marketOwner, priceAt } from "./markets";
import { availableMerchants, envoyAt } from "./merchants";
import { commercialReputation, markTrade } from "./reputation";

const OFFER_DAYS = 40;
const OFFERS_KEPT = 4;
export const MAX_AGREEMENTS = 4;
const HISTORY_KEPT = 12;

type Market = ReturnType<typeof knownMarkets>[number];

/** Villes d'un royaume, sa capitale d'abord. */
const townsOf = (campaign: Campaign, kingdomId: KingdomId): readonly Market[] =>
  knownMarkets(campaign).filter(({ id }) => marketOwner(campaign, id) === kingdomId).toSorted((a, b) => Number(b.id === kingdomOf(campaign.realm, kingdomId).seatId) - Number(a.id === kingdomOf(campaign.realm, kingdomId).seatId) || a.id.localeCompare(b.id));

/** Taille d'une livraison : ce que tient une caravane, borné par l'appétit de l'acheteur. */
const lotFor = (campaign: Campaign, good: GoodId, gold: number): number => {
  const amount = Math.min(mostOf(campaign, "caravan", good), gold / CATALOGUE[good].value);
  return isBasic(good) && good !== "crystals" ? Math.max(20, Math.round(amount / 10) * 10) : Math.max(1, Math.round(amount));
};
const intervalFor = (campaign: Campaign, siteId: string): number | null => {
  const path = pathTo(campaign, siteId);
  return path && Math.max(30, Math.ceil((travelDays(campaign, path, "caravan") * 2 + 12) / 10) * 10);
};

/* ---------- Offres reçues ---------- */

/** Un royaume, ou un marchand de l'empire, propose une affaire. Ce qu'il demande vient des besoins réels de sa ville. */
export function drawOffers(campaign: Campaign, isBanned: (kingdomId: KingdomId, good: GoodId) => boolean): Campaign {
  const { trade, realm, worldSeed, day } = campaign;
  const week = weekOf(day);
  const offers = trade.offers.filter(({ until }) => until > day);
  const next = offers.length === trade.offers.length ? campaign : { ...campaign, trade: { ...trade, offers } };
  if (week % 3 !== 0 || offers.length >= OFFERS_KEPT) return next;
  const random = randomFor(worldSeed, `offers-${week}`);
  const reputation = commercialReputation(campaign);
  if (!random.chance(clamp(0.25 + reputation / 130 + trade.posts.length * 0.05, 0.1, 0.95))) return next;
  const partners = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id) && accessTo(campaign, id) !== "closed" && !offers.some((offer) => offer.kingdomId === id) && townsOf(campaign, id).length > 0);
  if (partners.length === 0) return next;
  const partner = random.pick(partners);
  const site = random.pick(townsOf(campaign, partner.id));
  const interval = intervalFor(campaign, site.id);
  if (!interval) return next;
  const side: ContractSide = random.chance(0.72) ? "sell" : "buy";
  const choices = side === "sell"
    ? [...(["food", "water", "stone"] as const).filter((good) => campaign.stocks[good] > 200), ...ADVANCED_GOODS.filter((good) => canCraft(campaign, good))]
    : (["stone", "food", "crystals", "rareMinerals", "textiles", "medicines"] as const);
  const legal = choices.filter((good) => !isBanned(partner.id, good)).map((good) => ({ good, points: priceAt(campaign, site.id, good, side).factors.reduce((sum, factor) => sum + factor.points, 0) }))
    .toSorted((a, b) => (side === "sell" ? b.points - a.points : a.points - b.points)).slice(0, 4);
  if (legal.length === 0) return next;
  const { good } = random.pick(legal);
  // Une bonne réputation donne de meilleurs prix et moins de conditions.
  const warmth = (reputation - 50) / 400 + (treatyBetween(realm, realm.playerId, partner.id, "trade") ? 0.05 : 0);
  const { price } = priceAt(campaign, site.id, good, side);
  const quantity = lotFor(campaign, good, random.int(90, 260));
  const conditions: ContractCondition[] = [...(reputation < 55 || random.chance(0.3) ? (["punctual"] as const) : []), ...(random.chance(0.35) || reputation < 40 ? (["clean"] as const) : [])];
  const merchant = random.chance(0.4) ? availableMerchants(campaign).find(({ house }) => house?.kind === "merchant") : undefined;
  const offer: ContractOffer = {
    id: `offer-${trade.nextId}`, kingdomId: partner.id, siteId: site.id, side, good, quantity, price: Math.round(price * (side === "sell" ? 1.12 + warmth : 0.9 - warmth) * 100) / 100, interval, deliveries: random.int(4, 8), conditions,
    until: day + OFFER_DAYS, merchantId: merchant?.person.id ?? null,
  };
  return note({ ...next, trade: { ...next.trade, nextId: trade.nextId + 1, offers: [...offers, offer] } }, "contractOffer", {
    weight: merchant ? 2 : 1, tone: "good", params: { kingdom: partner.name, name: merchant?.person.name ?? "", good, quantity, side, town: site.name }, link: { to: "view", view: "trade" }, key: "offer", quiet: 60,
  });
}

/* ---------- Offres faites ---------- */

export interface TermsFactor { id: "relation" | "reputation" | "need" | "price" | "treaty" | "envoy" | "dispute"; points: number }
export interface Proposal { kingdomId: KingdomId; siteId: string; side: ContractSide; good: GoodId; quantity: number; /** Écart demandé avec le prix du marché, en pour cent. */ premium: number }
/** Ce que l'autre royaume pense d'une proposition. Il accepte dès que le total n'est pas négatif : rien n'est laissé au hasard. */
export function judgeProposal(campaign: Campaign, { kingdomId, siteId, side, good, premium }: Proposal): { factors: readonly TermsFactor[]; total: number } {
  const { realm } = campaign;
  const need = priceAt(campaign, siteId, good, side).factors.filter(({ id }) => id === "demand" || id === "land" || id === "local" || id === "war").reduce((sum, { points }) => sum + points, 0);
  const factors: TermsFactor[] = ([
    { id: "relation", points: scoreBetween(campaign, realm.playerId, kingdomId) * 0.35 }, { id: "reputation", points: (commercialReputation(campaign) - 45) * 0.5 }, { id: "need", points: (side === "sell" ? need : -need) * 0.6 },
    { id: "price", points: side === "sell" ? -premium * 1.3 : premium * 1.3 }, { id: "treaty", points: treatyBetween(realm, realm.playerId, kingdomId, "trade", "alliance") ? 12 : -4 }, { id: "envoy", points: Math.min(12, (envoyAt(campaign, kingdomId)?.trips ?? 0) * 1.5) },
    { id: "dispute", points: isSanctioned(campaign, kingdomId, "inspections", "tariff") ? -20 : 0 },
  ] as TermsFactor[]).map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  return { factors, total: factors.reduce((sum, { points }) => sum + points, 0) };
}

export type ContractRefusal = RouteRefusal | { reason: "offerGone" } | { reason: "agreementLimit"; max: number } | { reason: "unwilling" };

export function proposedTerms(campaign: Campaign, { kingdomId, siteId, side, good, quantity, premium }: Proposal): ContractTerms | null {
  const interval = intervalFor(campaign, siteId);
  if (!interval) return null;
  return { kingdomId, siteId, side, good, quantity, price: Math.round(priceAt(campaign, siteId, good, side).price * (1 + premium / 100) * 100) / 100, interval, deliveries: 6, conditions: ["punctual"] };
}

type Result = { ok: true; campaign: Campaign } | { ok: false; refusal: ContractRefusal };
type Carrier = Pick<RouteOrder, "transport" | "guard" | "merchantId">;

/** Signe un contrat et ouvre aussitôt la route qui le sert. */
export function signTerms(campaign: Campaign, terms: ContractTerms, carrier: Carrier, isBanned: (good: GoodId) => boolean): Result {
  if (activeAgreements(campaign).length >= MAX_AGREEMENTS) return { ok: false, refusal: { reason: "agreementLimit", max: MAX_AGREEMENTS } };
  const { trade, day } = campaign;
  const id = `contract-${trade.nextId}`;
  const { kingdomId, siteId, side, good, quantity, price, interval, deliveries, conditions } = terms;
  const agreement: Agreement = { id, kingdomId, siteId, side, good, quantity, price, interval, deliveries, conditions, signed: day, due: day + interval, delivered: 0, isServed: false, missed: 0, status: "active", ended: null };
  const signed: Campaign = { ...campaign, trade: { ...trade, nextId: trade.nextId + 1, agreements: [...trade.agreements, agreement] } };
  const load = { good, quantity };
  const opened = openRoute(signed, { siteId, exports: side === "sell" ? load : null, imports: side === "buy" ? load : null, ...carrier, agreementId: id }, isBanned);
  if (!opened.ok) return opened;
  let next = withRealm(opened.campaign, remember(opened.campaign.realm, campaign.realm.playerId, kingdomId, "commerce", 2));
  next = note(next, "contractSigned", { weight: 2, tone: "good", params: { kingdom: kingdomOf(campaign.realm, kingdomId).name, good, quantity, side, deliveries, interval }, link: { to: "view", view: "trade" } });
  return { ok: true, campaign: next };
}

export function acceptOffer(campaign: Campaign, offerId: string, carrier: Carrier, isBanned: (good: GoodId) => boolean = () => false): Result {
  const offer = campaign.trade.offers.find(({ id, until }) => id === offerId && until > campaign.day);
  if (!offer) return { ok: false, refusal: { reason: "offerGone" } };
  const result = signTerms(campaign, offer, carrier, isBanned);
  return result.ok ? { ok: true, campaign: { ...result.campaign, trade: { ...result.campaign.trade, offers: result.campaign.trade.offers.filter(({ id }) => id !== offerId) } } } : result;
}
export const declineOffer = (campaign: Campaign, offerId: string): Campaign => ({ ...campaign, trade: { ...campaign.trade, offers: campaign.trade.offers.filter(({ id }) => id !== offerId) } });

export function proposeContract(campaign: Campaign, proposal: Proposal, carrier: Carrier, isBanned: (good: GoodId) => boolean = () => false): Result {
  const terms = proposedTerms(campaign, proposal);
  if (!terms) return { ok: false, refusal: { reason: "noPath" } };
  if (judgeProposal(campaign, proposal).total < 0) return { ok: false, refusal: { reason: "unwilling" } };
  return signTerms(campaign, terms, carrier, isBanned);
}

/* ---------- Tenir parole ---------- */

export const activeAgreements = ({ trade }: Pick<Campaign, "trade">): readonly Agreement[] => trade.agreements.filter(({ status }) => status === "active");
export const MISSES_ALLOWED = 2;

const editAgreement = (campaign: Campaign, id: string, patch: Partial<Agreement>): Campaign => ({ ...campaign, trade: { ...campaign.trade, agreements: campaign.trade.agreements.map((other) => (other.id === id ? { ...other, ...patch } : other)) } });
export function endAgreement(campaign: Campaign, id: string, status: "done" | "broken" | "suspended"): Campaign {
  const agreement = campaign.trade.agreements.find((other) => other.id === id);
  if (!agreement || agreement.status !== "active") return campaign;
  const { playerId } = campaign.realm;
  const kingdom = kingdomOf(campaign.realm, agreement.kingdomId).name;
  let next = editAgreement(campaign, id, { status, ended: campaign.day });
  for (const route of next.trade.routes) if (route.agreementId === id) next = closeRoute(next, route.id);
  if (status === "done") {
    next = withRealm(markTrade(next, "deliveries", 5), remember(next.realm, playerId, agreement.kingdomId, "commerce", 5));
    return note(next, "contractEnded", { weight: 2, tone: "good", params: { kingdom, good: agreement.good }, link: { to: "view", view: "trade" } });
  }
  if (status === "suspended") return note(next, "contractBroken", { weight: 2, tone: "bad", params: { kingdom, good: agreement.good, why: "suspended" }, link: { to: "view", view: "trade" } });
  const isStrict = agreement.conditions.includes("punctual");
  next = withRealm(markTrade(next, "brokenContracts", isStrict ? -12 : -8), remember(next.realm, playerId, agreement.kingdomId, "commerce", isStrict ? -9 : -6));
  return note(next, "contractBroken", { weight: 2, tone: "bad", params: { kingdom, good: agreement.good, why: "missed" }, link: { to: "view", view: "trade" } });
}

/** Passe les échéances du jour : une livraison faite est comptée une fois, une livraison manquée se paie en réputation. */
export function settleAgreements(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { id, kingdomId } of activeAgreements(campaign)) {
    if (accessTo(next, kingdomId) === "closed") {
      next = endAgreement(next, id, "suspended");
      continue;
    }
    const agreement = next.trade.agreements.find((other) => other.id === id)!;
    if (agreement.delivered >= agreement.deliveries) {
      next = endAgreement(next, id, "done");
      continue;
    }
    if (agreement.due > next.day) continue;
    const missed = agreement.missed + (agreement.isServed ? 0 : 1);
    next = editAgreement(next, id, { due: agreement.due + agreement.interval, isServed: false, missed });
    if (agreement.isServed) continue;
    next = markTrade(next, "brokenContracts", agreement.conditions.includes("punctual") ? -3 : -1.5);
    if (missed > MISSES_ALLOWED) next = endAgreement(next, id, "broken");
  }
  const over = next.trade.agreements.filter(({ status }) => status !== "active");
  if (over.length <= HISTORY_KEPT) return next;
  const dropped = new Set(over.slice(0, over.length - HISTORY_KEPT));
  return { ...next, trade: { ...next.trade, agreements: next.trade.agreements.filter((agreement) => !dropped.has(agreement)) } };
}

/** Une nouvelle saison change la demande : les marchands signalent la meilleure occasion parmi ce que l'empire possède. */
export function reportDemand(campaign: Campaign): Campaign {
  if (weekOf(campaign.day) % WEEKS_PER_SEASON !== 0) return campaign;
  const goods = [...(["food", "stone", "crystals"] as const), ...ADVANCED_GOODS.filter((good) => (campaign.trade.goods[good] ?? 0) > 0)];
  let best: { good: GoodId; site: Market; points: number } | null = null;
  for (const site of knownMarkets(campaign)) {
    if (accessTo(campaign, marketOwner(campaign, site.id)) === "closed") continue;
    for (const good of goods) {
      const points = priceAt(campaign, site.id, good, "sell").factors.reduce((sum, factor) => sum + factor.points, 0);
      if (points > (best?.points ?? 24)) best = { good, site, points };
    }
  }
  return best ? note(campaign, "marketMoved", { weight: 1, params: { good: best.good, town: best.site.name, percent: best.points }, link: { to: "view", view: "trade" }, key: `demand-${best.site.id}-${best.good}`, quiet: 180 }) : campaign;
}
export const freeRoutes = (campaign: Campaign): number => Math.max(0, maxRoutes(campaign) - campaign.trade.routes.filter(({ agreementId }) => !agreementId).length);
export const carrierOf = (campaign: Campaign, merchantId: CharacterId | null): Carrier => ({ transport: "caravan", guard: "none", merchantId: merchantId && availableMerchants(campaign).some(({ person }) => person.id === merchantId) ? merchantId : null });
