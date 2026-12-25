import { siteOf, findRoute } from "@/core/atlas";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { boonOf } from "@/core/empire/boons";
import { isTravelling } from "@/core/empire/duties";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { areAtWar, clamp } from "@/core/realm/query";
import { relationStatus, remember } from "@/core/realm/relations";
import { knows } from "@/core/research/effects";
import { techForTransport } from "@/core/research/technologies";
import type { Atlas, Campaign, CaravanRoute, CharacterId, GuardId, Load, ResourceAmounts, SettlementId, TransportId } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { SPREAD } from "@/core/economy/marketPrices";
import { CATALOGUE, HOME_SHARE, heldOf, isBasic, moveGood } from "./goods";
import { accessTo, tollOf, knownMarkets, lotValue, marketOwner, pressMarket, pressureFrom } from "./markets";
import { INFLUENCE_AFTER, availableMerchants, creditMerchant, feeOf, recordOf, skillOf } from "./merchants";
import { markTrade } from "./reputation";

/* ---------- Transports ---------- */

export interface Transport {
  /** Vitesse par rapport à une caravane, sur piste et sur route. */
  open: number;
  road: number;
  load: number;
  /** Monnaie par jour de voyage. */
  daily: number;
  /** Entretien de la route, par semaine. */
  upkeep: number;
  /** Points de danger retirés. */
  safety: number;
  /** Points de discrétion pour un transport clandestin. */
  cover: number;
}
export const TRANSPORTS: Readonly<Record<TransportId, Transport>> = {
  caravan: { open: 1, road: 1, load: 200, daily: 1.6, upkeep: 2, safety: 0, cover: 0 },
  rail: { open: 0.9, road: 2.4, load: 480, daily: 4, upkeep: 7, safety: 8, cover: -10 },
  hover: { open: 1.9, road: 1.6, load: 260, daily: 4.5, upkeep: 5, safety: 6, cover: 6 },
  air: { open: 4, road: 2, load: 130, daily: 13, upkeep: 9, safety: 14, cover: 10 },
};
export const TRANSPORT_IDS = Object.keys(TRANSPORTS) as TransportId[];
export const canUse = ({ research }: Pick<Campaign, "research">, id: TransportId): boolean => { const tech = techForTransport(id); return tech === null || knows(research, tech); };
export const loadOf = (campaign: Pick<Campaign, "capital">, id: TransportId): number => Math.round(TRANSPORTS[id].load * (1 + boonOf(campaign, "caravanLoad") / 100));
/** Quantité d'une marchandise que ce transport peut emporter. */
export const mostOf = (campaign: Pick<Campaign, "capital">, id: TransportId, good: Load["good"]): number => Math.floor(loadOf(campaign, id) / CATALOGUE[good].bulk);

export const GUARDS: Readonly<Record<GuardId, { safety: number; daily: number }>> = { none: { safety: 0, daily: 0 }, escort: { safety: 10, daily: 1.2 }, company: { safety: 20, daily: 3.2 } };
export const GUARD_IDS = Object.keys(GUARDS) as GuardId[];

/* ---------- Trajets ---------- */

const pathCache = new WeakMap<Atlas, Map<string, readonly number[] | null>>();
/** Chemin jusqu'à une ville : il suit les vraies routes de la carte. `quiet` évite les routes et les provinces d'un royaume. */
export function pathTo({ atlas }: Pick<Campaign, "atlas">, siteId: SettlementId, quiet = false): readonly number[] | null {
  const paths = pathCache.get(atlas) ?? new Map<string, readonly number[] | null>();
  pathCache.set(atlas, paths);
  const key = `${siteId}|${quiet}`;
  if (!paths.has(key)) paths.set(key, findRoute(atlas, atlas.capitalTile, siteOf(atlas, siteId).tile, quiet ? (tile, cost) => (atlas.roads[tile] ? cost * 5 : cost) : undefined)?.tiles ?? null);
  return paths.get(key)!;
}
/** Jours d'un aller sur ce chemin. */
export function travelDays(campaign: Pick<Campaign, "atlas" | "capital">, path: readonly number[], transport: TransportId): number {
  const { atlas } = campaign;
  const { open, road } = TRANSPORTS[transport];
  const speed = 1 + boonOf(campaign, "caravanSpeed") / 100;
  // Une caravane chargée marche moins vite qu'une troupe d'éclaireurs.
  return Math.max(2, Math.ceil(path.slice(1).reduce((sum, tile) => sum + (atlas.costs[tile]! * 1.1) / (atlas.roads[tile] ? road : open), 0) / speed));
}

export interface RiskPart { id: "terrain" | "distance" | "politics" | "war" | "guard" | "merchant" | "transport" | "techniques" | "post"; points: number }
/** Danger d'un aller-retour, avec ses raisons. */
export function roadRisk(campaign: Campaign, siteId: SettlementId, path: readonly number[], days: number, { transport, guard, merchantId }: Pick<CaravanRoute, "transport" | "guard" | "merchantId">): { total: number; parts: readonly RiskPart[] } {
  const { atlas, realm, trade } = campaign;
  const hazard = path.reduce((sum, tile) => sum + atlas.hazards[tile]!, 0) / path.length;
  const crossed = new Set(path.flatMap((tile) => { const id = atlas.provinces[tile]; return id ? [realm.lands[id]!] : []; }));
  const lands = [...crossed];
  const isRisky = (owner: string | null) => owner !== null && owner !== realm.playerId;
  const hostile = lands.filter(({ ownerId }) => isRisky(ownerId) && ["hostile", "suspicious"].includes(relationStatus(campaign, realm.playerId, ownerId!))).length;
  const wars = lands.filter(({ ownerId, occupierId, revoltSince }) => occupierId !== null || revoltSince !== null || areAtWar(realm, realm.playerId, ownerId)).length;
  const parts: RiskPart[] = ([
    { id: "terrain", points: 4 + hazard * 3.4 }, { id: "distance", points: days * 0.5 }, { id: "politics", points: Math.min(15, hostile * 5) }, { id: "war", points: Math.min(30, wars * 15) },
    { id: "guard", points: -GUARDS[guard].safety }, { id: "merchant", points: -(skillOf(campaign, merchantId) - 3) * 0.8 }, { id: "transport", points: -TRANSPORTS[transport].safety },
    { id: "techniques", points: -boonOf(campaign, "caravanSafety") * 0.6 }, { id: "post", points: trade.posts.some((post) => post.siteId === siteId) ? -4 : 0 },
  ] as RiskPart[]).map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  return { total: Math.round(clamp(parts.reduce((sum, { points }) => sum + points, 0), 1, 75)), parts };
}

/* ---------- Préparer une route ---------- */

export interface RouteOrder {
  siteId: SettlementId;
  exports: Load | null;
  imports: Load | null;
  transport: TransportId;
  guard: GuardId;
  merchantId: CharacterId | null;
  agreementId?: string | null;
}
export interface RoutePlan {
  path: readonly number[];
  days: number;
  risk: number;
  riskParts: readonly RiskPart[];
  /** Bilan attendu d'un aller-retour, avant tout incident. */
  revenue: number;
  bonus: number;
  duties: number;
  fees: number;
  transport: number;
  purchases: number;
  /** Ce que vaudraient à Memses les marchandises emportées. */
  goodsCost: number;
  /** Ce que coûteraient à Memses les marchandises rapportées. */
  importValue: number;
  upkeep: number;
  /** Tout compté, marchandises comprises. */
  profit: number;
  /** Le même, par semaine, en tenant compte du danger. */
  weekly: number;
}
const REST = 2;
/** Jours entre deux départs. */
export const cycleDays = (days: number): number => days * 2 + REST;
export const tripCost = (days: number, transport: TransportId, guard: GuardId): number => Math.ceil(days * 2 * (TRANSPORTS[transport].daily + GUARDS[guard].daily));

const agreementFor = ({ trade }: Pick<Campaign, "trade">, id: string | null | undefined) => (id ? trade.agreements.find((agreement) => agreement.id === id) : undefined);

/** Ce que la vente rapporterait à l'arrivée, taxes et honoraires à part. */
function saleOf(campaign: Campaign, order: Pick<RouteOrder, "siteId" | "merchantId" | "agreementId">, load: Load | null, risk: number): { revenue: number; bonus: number } {
  if (!load) return { revenue: 0, bonus: 0 };
  const agreement = agreementFor(campaign, order.agreementId);
  const isFixed = agreement?.status === "active" && agreement.side === "sell" && agreement.good === load.good;
  const revenue = isFixed ? Math.round(agreement.price * load.quantity) : lotValue(campaign, order.siteId, load, "sell", { road: risk, skill: skillOf(campaign, order.merchantId) });
  return { revenue, bonus: Math.round((revenue * boonOf(campaign, "tradeIncome")) / 100) };
}
function purchaseOf(campaign: Campaign, order: Pick<RouteOrder, "siteId" | "merchantId" | "agreementId">, load: Load | null): number {
  if (!load) return 0;
  const agreement = agreementFor(campaign, order.agreementId);
  if (agreement?.status === "active" && agreement.side === "buy" && agreement.good === load.good) return Math.round(agreement.price * load.quantity);
  return lotValue(campaign, order.siteId, load, "buy", { skill: skillOf(campaign, order.merchantId) });
}

/** Ce qu'un lot vaut sans voyage : ce que Memses en donnerait, ou ce qu'il y coûterait. */
export const homeWorth = (load: Load | null, side: "sell" | "buy"): number => (load ? Math.round(CATALOGUE[load.good].value * load.quantity * (isBasic(load.good) ? (side === "sell" ? 1 - SPREAD : 1 + SPREAD) : HOME_SHARE)) : 0);

/** Tout ce qu'une route coûterait, rapporterait et risquerait, avant de l'ouvrir. */
export function planRoute(campaign: Campaign, order: RouteOrder): RoutePlan | null {
  const path = pathTo(campaign, order.siteId);
  if (!path) return null;
  const days = travelDays(campaign, path, order.transport);
  const { total: risk, parts: riskParts } = roadRisk(campaign, order.siteId, path, days, order);
  const { revenue, bonus } = saleOf(campaign, order, order.exports, risk);
  const duties = Math.round((revenue * tollOf(campaign, marketOwner(campaign, order.siteId))) / 100);
  const fees = Math.round((revenue * feeOf(order.merchantId)) / 100);
  const transport = tripCost(days, order.transport, order.guard);
  const purchases = purchaseOf(campaign, order, order.imports);
  const goodsCost = homeWorth(order.exports, "sell");
  const importValue = homeWorth(order.imports, "buy");
  const { upkeep } = TRANSPORTS[order.transport];
  const cycle = cycleDays(days);
  const profit = revenue + bonus + importValue - duties - fees - transport - purchases - goodsCost - Math.round((upkeep * cycle) / 10);
  const expected = profit - (risk / 100) * 0.34 * (goodsCost + purchases);
  return { path, days, risk, riskParts, revenue, bonus, duties, fees, transport, purchases, goodsCost, importValue, upkeep, profit, weekly: Math.round((expected * 10) / cycle) };
}

export type RouteRefusal =
  | { reason: "nothingToTrade" } | { reason: "unknownTown" } | { reason: "noPath" } | { reason: "marketClosed" } | { reason: "untaught" } | { reason: "tooHeavy" } | { reason: "merchantBusy" } | { reason: "routeLimit"; max: number }
  | { reason: "restrictedGood" } | { reason: "resources"; missing: ResourceAmounts };

/** Routes que l'empire peut tenir à la fois. */
export const maxRoutes = ({ capital }: Pick<Campaign, "capital">): number => 2 + (capital.buildings.find(({ type }) => type === "market")?.level ?? 0) * 2 + Math.floor(capital.level / 2);
export const ROUTE_COST: ResourceAmounts = { gold: 60 };

/** Raison d'un refus, sans regarder les lois sur les marchandises : la contrebande a ses propres règles. */
export function checkRoute(campaign: Campaign, order: RouteOrder, isBanned: (good: Load["good"]) => boolean = () => false): RouteRefusal | null {
  const { siteId, exports, imports, transport, merchantId } = order;
  const loads = [exports, imports].filter((load): load is Load => load !== null && load.quantity > 0);
  if (loads.length === 0) return { reason: "nothingToTrade" };
  if (!knownMarkets(campaign).some(({ id }) => id === siteId)) return { reason: "unknownTown" };
  if (accessTo(campaign, marketOwner(campaign, siteId)) === "closed") return { reason: "marketClosed" };
  if (!pathTo(campaign, siteId)) return { reason: "noPath" };
  if (!canUse(campaign, transport)) return { reason: "untaught" };
  if (loads.some(({ good, quantity }) => quantity > mostOf(campaign, transport, good))) return { reason: "tooHeavy" };
  if (loads.some(({ good }) => isBanned(good))) return { reason: "restrictedGood" };
  if (merchantId && !availableMerchants(campaign).some(({ person }) => person.id === merchantId)) return { reason: "merchantBusy" };
  const max = maxRoutes(campaign);
  // Un contrat se sert toujours : sa caravane ne compte pas dans la limite.
  if (!order.agreementId && campaign.trade.routes.filter(({ agreementId }) => !agreementId).length >= max) return { reason: "routeLimit", max };
  const missing = missingFor(campaign.stocks, ROUTE_COST);
  return missing && { reason: "resources", missing };
}

export function openRoute(campaign: Campaign, order: RouteOrder, isBanned?: (good: Load["good"]) => boolean): { ok: true; campaign: Campaign } | { ok: false; refusal: RouteRefusal } {
  const refusal = checkRoute(campaign, order, isBanned);
  if (refusal) return { ok: false, refusal };
  const plan = planRoute(campaign, order)!;
  const paid = spend(campaign, ROUTE_COST, "works");
  const { trade, day } = paid;
  const route: CaravanRoute = {
    id: `route-${trade.nextId}`, siteId: order.siteId, exports: order.exports, imports: order.imports, transport: order.transport, guard: order.guard, merchantId: order.merchantId, agreementId: order.agreementId ?? null, opened: day,
    stage: "waiting", waiting: null, then: "again", path: plan.path, days: plan.days, start: day, arrives: day, cargo: null, trips: 0, robbed: 0, earned: 0, spent: 0, last: null, current: { revenue: 0, costs: 0 },
  };
  const next = note({ ...paid, trade: { ...trade, nextId: trade.nextId + 1, routes: [...trade.routes, route] } }, "routeOpened", { weight: 1, tone: "good", params: { town: paid.atlas.sites[order.siteId]!.name, days: plan.days }, link: { to: "view", view: "trade" } });
  return { ok: true, campaign: depart(next, route.id) };
}

/* ---------- Voyager ---------- */

export const editRoute = (campaign: Campaign, id: string, patch: Partial<CaravanRoute>): Campaign => ({ ...campaign, trade: { ...campaign.trade, routes: campaign.trade.routes.map((route) => (route.id === id ? { ...route, ...patch } : route)) } });
const routeOf = ({ trade }: Campaign, id: string) => trade.routes.find((route) => route.id === id)!;
type WeekKey = keyof Campaign["trade"]["week"];
export const countTrade = (campaign: Campaign, amounts: Partial<Record<WeekKey, number>>): Campaign => {
  const week = { ...campaign.trade.week };
  for (const [id, amount] of Object.entries(amounts) as [WeekKey, number][]) week[id] += amount;
  return { ...campaign, trade: { ...campaign.trade, week } };
};

/** Charge et envoie une caravane qui attend. Si quelque chose manque, elle reste à Memses et dit pourquoi. */
export function depart(campaign: Campaign, id: string): Campaign {
  const route = routeOf(campaign, id);
  const hold = (waiting: CaravanRoute["waiting"]) => (route.waiting === waiting ? campaign : editRoute(campaign, id, { stage: "waiting", waiting }));
  if (accessTo(campaign, marketOwner(campaign, route.siteId)) === "closed") return hold("closed");
  // Une échéance déjà servie : la suivante n'est due qu'après la date du contrat.
  const agreement = routeAgreement(campaign, route);
  if (agreement?.isServed && campaign.day + route.days < agreement.due) return hold("schedule");
  if (route.exports && heldOf(campaign, route.exports.good) < route.exports.quantity) return hold("goods");
  const days = travelDays(campaign, route.path, route.transport);
  const cost = tripCost(days, route.transport, route.guard);
  if (campaign.stocks.gold < cost) return hold("gold");
  let next = countTrade(spend(campaign, { gold: cost }, "purchases"), { transport: cost });
  if (route.exports) next = moveGood(next, route.exports.good, -route.exports.quantity);
  return editRoute(next, id, { stage: "outbound", waiting: null, cargo: route.exports, days, start: campaign.day, arrives: campaign.day + days, spent: route.spent + cost, current: { revenue: 0, costs: cost } });
}

/** Un seul tirage par étape : une étape déjà courue ne se rejoue jamais. */
const ambushAt = (campaign: Campaign, { id, trips, stage }: CaravanRoute, risk: number): number => {
  const random = randomFor(campaign.worldSeed, `caravan-${id}-${trips}-${stage}`);
  return random.next() * 100 < risk / 2 ? random.int(35, 100) / 100 : 0;
};

function rob(campaign: Campaign, route: CaravanRoute, risk: number): { campaign: Campaign; cargo: Load | null } {
  const share = route.cargo ? ambushAt(campaign, route, risk) : 0;
  if (!route.cargo || share === 0) return { campaign, cargo: route.cargo };
  const lost = Math.round(route.cargo.quantity * share * 10) / 10;
  const left = Math.round((route.cargo.quantity - lost) * 10) / 10;
  let next = editRoute(campaign, route.id, { robbed: route.robbed + 1 });
  next = creditMerchant(next, route.merchantId, { loss: true });
  next = note(next, "caravanRobbed", { weight: 2, tone: "bad", params: { town: campaign.atlas.sites[route.siteId]!.name, good: route.cargo.good, lost, share: Math.round(share * 100) }, link: { to: "view", view: "trade" }, key: `robbed-${route.id}`, quiet: 20 });
  return { campaign: next, cargo: left > 0 ? { ...route.cargo, quantity: left } : null };
}

/** La caravane atteint sa destination : elle vend, paie les droits, achète, puis repart. */
function trade(campaign: Campaign, id: string): Campaign {
  const { risk } = riskOf(campaign, routeOf(campaign, id));
  const held = rob(campaign, routeOf(campaign, id), risk);
  let next = held.campaign;
  const route = routeOf(next, id);
  const { siteId, merchantId } = route;
  const owner = marketOwner(next, siteId);
  // Un marché fermé pendant le voyage : la caravane rentre avec sa cargaison.
  if (accessTo(next, owner) === "closed") return editRoute(next, id, { stage: "inbound", cargo: held.cargo, start: next.day, arrives: next.day + route.days });
  const { revenue, bonus } = saleOf(next, route, held.cargo, risk);
  const duties = Math.round((revenue * tollOf(next, owner)) / 100);
  const fees = Math.round((revenue * feeOf(merchantId)) / 100);
  const gained = revenue + bonus - duties - fees;
  if (gained > 0) next = receive(next, { gold: gained }, "sales");
  if (held.cargo) {
    next = pressMarket(next, siteId, held.cargo.good, -pressureFrom(next, siteId, held.cargo.good, held.cargo.quantity));
    next = deliver(next, route, held.cargo);
  }
  const price = purchaseOf(next, route, route.imports);
  const bought = route.imports && next.stocks.gold >= price ? route.imports : null;
  if (bought) {
    next = pressMarket(spend(next, { gold: price }, "purchases"), siteId, bought.good, pressureFrom(next, siteId, bought.good, bought.quantity));
    if (routeAgreement(next, route)?.side === "buy") next = deliver(next, route, bought);
  }
  const spent = bought ? price : 0;
  next = countTrade(next, { sales: revenue + bonus, purchases: spent, fees, duties });
  next = creditMerchant(next, merchantId, { fee: fees, kingdomId: owner, trip: true });
  next = strengthen(next, owner, revenue + spent, merchantId);
  return editRoute(next, id, { stage: "inbound", cargo: bought, start: next.day, arrives: next.day + route.days, earned: route.earned + gained, spent: route.spent + spent, current: { revenue: gained, costs: route.current.costs + spent } });
}

const routeAgreement = (campaign: Campaign, route: CaravanRoute) => { const found = agreementFor(campaign, route.agreementId); return found?.status === "active" ? found : undefined; };
/** Une livraison complète sert l'échéance du contrat ; une cargaison entamée ne compte pas. */
function deliver(campaign: Campaign, route: CaravanRoute, load: Load): Campaign {
  const agreement = routeAgreement(campaign, route);
  if (!agreement || agreement.isServed || agreement.good !== load.good || load.quantity < agreement.quantity) return campaign;
  return { ...campaign, trade: { ...campaign.trade, agreements: campaign.trade.agreements.map((other) => (other === agreement ? { ...other, delivered: other.delivered + 1, isServed: true } : other)) } };
}

/** Les échanges réguliers rapprochent un peu deux royaumes, jamais au-delà d'une politesse. */
function strengthen(campaign: Campaign, kingdomId: string | null, value: number, merchantId: CharacterId | null): Campaign {
  const { realm, trade: section } = campaign;
  if (!kingdomId || kingdomId === realm.playerId || value === 0) return campaign;
  let next: Campaign = withRealm({ ...campaign, trade: { ...section, flows: { ...section.flows, [kingdomId]: Math.round((section.flows[kingdomId] ?? 0) + value) } } }, remember(realm, realm.playerId, kingdomId, "commerce", Math.min(1.2, value / 250)));
  next = markTrade(next, "deliveries", 0.4);
  if (merchantId && recordOf(next, merchantId).ties[kingdomId] === INFLUENCE_AFTER) {
    const person = next.dynasty.characters[merchantId]!;
    next = withRealm(next, remember(next.realm, next.realm.playerId, kingdomId, "commerce", 5));
    next = note(next, "merchantRenowned", { weight: 2, tone: "good", params: { name: person.name, kingdom: realm.kingdoms[kingdomId]!.name }, link: { to: "person", id: merchantId } });
  }
  return next;
}

/** La caravane rentre à Memses : la cargaison rejoint les réserves ou l'entrepôt, et le bilan du voyage est clos. */
function comeHome(campaign: Campaign, id: string): Campaign {
  const { risk } = riskOf(campaign, routeOf(campaign, id));
  const held = rob(campaign, routeOf(campaign, id), risk);
  const route = routeOf(held.campaign, id);
  let next = held.cargo ? moveGood(held.campaign, held.cargo.good, held.cargo.quantity) : held.campaign;
  const { current } = route;
  next = editRoute(next, id, { stage: route.then === "pause" ? "paused" : "waiting", then: "again", waiting: null, cargo: null, start: next.day, arrives: next.day + REST, trips: route.trips + 1, last: current });
  if (route.then === "close") return closeRoute(next, id);
  return note(next, "caravanIn", {
    weight: 1, tone: current.revenue >= current.costs ? "good" : "plain", params: { town: next.atlas.sites[route.siteId]!.name, balance: current.revenue - current.costs, good: held.cargo?.good ?? "", quantity: held.cargo?.quantity ?? 0 },
    link: { to: "view", view: "trade" }, key: `home-${id}`, quiet: 25,
  });
}

export const riskOf = (campaign: Campaign, route: CaravanRoute): { risk: number; parts: readonly RiskPart[] } => {
  const { total, parts } = roadRisk(campaign, route.siteId, route.path, route.days, route);
  return { risk: total, parts };
};

/** Fait avancer chaque caravane d'un jour. */
export function advanceCaravans(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { id } of campaign.trade.routes) {
    const route = routeOf(next, id);
    if (route.stage === "paused" || route.arrives > next.day) continue;
    next = route.stage === "outbound" ? trade(next, id) : route.stage === "inbound" ? comeHome(next, id) : depart(releaseMerchant(next, route), id);
  }
  return next;
}
/** Un marchand mort ou parti ailleurs laisse sa place à un courtier. */
function releaseMerchant(campaign: Campaign, { id, merchantId }: CaravanRoute): Campaign {
  if (!merchantId) return campaign;
  const person = campaign.dynasty.characters[merchantId];
  const isGone = !person || person.deathWeek !== null || isTravelling(campaign, merchantId) || campaign.covert.detained[merchantId] !== undefined;
  return isGone ? editRoute(campaign, id, { merchantId: null }) : campaign;
}

/** Case où se trouve un convoi aujourd'hui, et rang dans son trajet. */
export function placeOf({ path, days, start, stage }: Pick<CaravanRoute, "path" | "days" | "start"> & { stage: string }, day: number): { tile: number; step: number } {
  const last = path.length - 1;
  const share = clamp((day - start) / days, 0, 1);
  const step = stage === "outbound" ? Math.round(share * last) : stage === "inbound" ? Math.round((1 - share) * last) : 0;
  return { tile: path[step]!, step };
}

/* ---------- Ordres sur une route ---------- */

/** Suspend une route. Une caravane déjà partie finit son voyage : elle s'arrête à son retour. */
export function pauseRoute(campaign: Campaign, id: string): Campaign {
  const route = campaign.trade.routes.find((other) => other.id === id);
  if (!route) return campaign;
  if (route.stage === "paused") return depart(editRoute(campaign, id, { stage: "waiting", waiting: null, arrives: campaign.day }), id);
  return route.stage === "waiting" ? editRoute(campaign, id, { stage: "paused", waiting: null }) : editRoute(campaign, id, { then: route.then === "pause" ? "again" : "pause" });
}
/** Ferme une route. Une caravane en voyage rentre d'abord avec ce qu'elle porte. */
export function closeRoute(campaign: Campaign, id: string): Campaign {
  const route = campaign.trade.routes.find((other) => other.id === id);
  if (!route) return campaign;
  if (route.stage === "outbound" || route.stage === "inbound") return editRoute(campaign, id, { then: "close" });
  return note({ ...campaign, trade: { ...campaign.trade, routes: campaign.trade.routes.filter((other) => other.id !== id) } }, "routeStopped", { weight: 1, params: { town: campaign.atlas.sites[route.siteId]!.name }, link: { to: "view", view: "trade" } });
}
export const routeUpkeep = ({ trade: { routes, posts } }: Pick<Campaign, "trade">): number => routes.reduce((sum, { transport, stage }) => sum + (stage === "paused" ? 0 : TRANSPORTS[transport].upkeep), 0) + posts.length * POST_UPKEEP;
export const POST_UPKEEP = 4;
