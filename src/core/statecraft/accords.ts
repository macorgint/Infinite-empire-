import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { clamp, kingdomOf, sum, treatyBetween } from "@/core/realm/query";
import { aggrieve, isRival, remember, scoreBetween, shiftTrust, trustBetween } from "@/core/realm/relations";
import { thisWeek } from "@/core/realm/query";
import { DAYS_PER_WEEK } from "@/core/calendar";
import { boonFactor } from "@/core/empire/boons";
import { hasMet } from "@/core/exploration/fog";
import { receive } from "@/core/economy/inventory";
import { banOf } from "@/core/covert/laws";
import { demandFor } from "@/core/summat/buyers";
import { isForbidden, lawOf, nextLaw, setLaw, summatAccess, type SummatAccess } from "@/core/summat/laws";
import { MAX_AGREEMENTS, activeAgreements, endAgreement, signTerms, type ContractRefusal } from "@/core/trade/contracts";
import { checkRoute, mostOf, pathTo, travelDays, type RouteOrder } from "@/core/trade/caravans";
import { CATALOGUE } from "@/core/trade/goods";
import { knownMarkets, marketOwner } from "@/core/trade/markets";
import { sanction } from "@/core/trade/reputation";
import type { AccordKind, Campaign, ExportBan, KingdomId, SettlementId, SummatAccord, SummatLaw } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { leaveBloc } from "./blocs";
import { DEPENDENT_FROM, dependants, dependencyOf } from "./dependency";
import { blocsOf, editStatecraft, exportBanOn } from "./state";

/*
 * Le Summat comme instrument de politique : qui en reçoit, à quelles conditions, et ce que Nephar
 * obtient en ouvrant ou en fermant ses entrepôts. Chaque accord s'appuie sur un vrai contrat et une
 * vraie caravane ; la loi du pays d'arrivée garde toujours le dernier mot.
 */

export const ACCORDS: Readonly<Record<AccordKind, { price: number; relation: number; deliveries: number; bond: number; dependence: number }>> = {
  preferential: { price: 0.92, relation: -6, deliveries: 6, bond: 6, dependence: 8 },
  partnership: { price: 1, relation: 14, deliveries: 8, bond: 10, dependence: 6 },
  exclusive: { price: 1.18, relation: 6, deliveries: 8, bond: 8, dependence: 18 },
};
export const ACCORD_KINDS = Object.keys(ACCORDS) as AccordKind[];
export const accordWith = (campaign: Pick<Campaign, "statecraft" | "day">, id: KingdomId): SummatAccord | undefined => campaign.statecraft.accords.find(({ kingdomId, until }) => kingdomId === id && until > campaign.day);
const exclusiveOf = (campaign: Pick<Campaign, "statecraft" | "day">) => campaign.statecraft.accords.find(({ kind, until }) => kind === "exclusive" && until > campaign.day);

export type AccordFactorId = "relation" | "trust" | "demand" | "treaty" | "price" | "dependence" | "rival" | "law" | "record";
export interface AccordView {
  siteId: SettlementId;
  price: number;
  interval: number;
  deliveries: number;
  most: number;
  factors: readonly { id: AccordFactorId; points: number }[];
  total: number;
}

const siteFor = (campaign: Campaign, id: KingdomId): SettlementId | null => {
  const towns = knownMarkets(campaign).filter((site) => marketOwner(campaign, site.id) === id);
  const seat = kingdomOf(campaign.realm, id).seatId;
  return (towns.find((site) => site.id === seat) ?? towns[0])?.id ?? null;
};

/** Ce qu'un royaume pense d'un accord, et ce qu'il paierait. Il accepte dès que le total n'est pas négatif. */
export function viewAccord(campaign: Campaign, id: KingdomId, kind: AccordKind): AccordView | null {
  const siteId = siteFor(campaign, id);
  const path = siteId && pathTo(campaign, siteId);
  if (!siteId || !path) return null;
  const { realm } = campaign;
  const rule = ACCORDS[kind];
  const demand = demandFor(campaign, id).score;
  const law = lawOf(campaign, id);
  const factors = ([
    { id: "relation", points: (scoreBetween(campaign, realm.playerId, id) - rule.relation) * 0.6 },
    { id: "trust", points: (trustBetween(realm, realm.playerId, id) - 50) * 0.3 },
    { id: "demand", points: (demand - 38) * 0.6 },
    { id: "treaty", points: treatyBetween(realm, realm.playerId, id, "trade", "alliance") ? 10 : -4 },
    { id: "price", points: kind === "exclusive" ? -8 : kind === "preferential" ? 8 : 0 },
    { id: "dependence", points: Math.min(16, dependencyOf(campaign, id).score * 0.25) },
    { id: "rival", points: isRival(realm, realm.playerId, id) ? -35 : 0 },
    { id: "law", points: law === "controlled" ? -8 : law === "restricted" ? -3 : 0 },
    { id: "record", points: campaign.trade.agreements.filter(({ kingdomId, status }) => kingdomId === id && status === "done").length * 4 - campaign.trade.agreements.filter(({ kingdomId, status }) => kingdomId === id && status === "broken").length * 9 },
  ] satisfies { id: AccordFactorId; points: number }[]).map(({ id: factor, points }) => ({ id: factor, points: Math.round(points) })).filter(({ points }) => points !== 0);
  const days = travelDays(campaign, path, "caravan");
  return {
    siteId, factors, total: sum(factors.map(({ points }) => points)), deliveries: rule.deliveries, interval: Math.max(30, Math.ceil((days * 2 + 14) / 10) * 10), most: mostOf(campaign, "caravan", "summat"),
    price: Math.round(CATALOGUE.summat.value * (0.95 + demand / 220) * rule.price * boonFactor(campaign, "summatTrade") * 100) / 100,
  };
}

export type AccordRefusal = ContractRefusal | { reason: "summatLaw"; law: SummatLaw; access: SummatAccess } | { reason: "hasAccord" | "notExclusive" | "noMarket" | "exportsClosed" | "unmet" };
export function checkAccord(campaign: Campaign, id: KingdomId, kind: AccordKind): AccordRefusal | null {
  if (!hasMet(campaign, id)) return { reason: "unmet" };
  if (accordWith(campaign, id)) return { reason: "hasAccord" };
  if (exportBanOn(campaign, id)) return { reason: "exportsClosed" };
  if (activeAgreements(campaign).length >= MAX_AGREEMENTS) return { reason: "agreementLimit", max: MAX_AGREEMENTS };
  const law = lawOf(campaign, id);
  if (isForbidden(law)) return { reason: "summatLaw", law, access: "forbidden" };
  if (law === "controlled" && kind !== "partnership" && summatAccess(campaign, id) === "authority") return { reason: "summatLaw", law, access: "authority" };
  // L'exclusivité ne vaut que si personne d'autre n'est servi.
  const others = activeAgreements(campaign).some(({ good, side, kingdomId }) => good === "summat" && side === "sell" && kingdomId !== id);
  if ((kind === "exclusive" && others) || exclusiveOf(campaign)) return { reason: "notExclusive" };
  const view = viewAccord(campaign, id, kind);
  if (!view) return { reason: "noMarket" };
  if (view.total < 0) return { reason: "unwilling" };
  // Le contrat ouvre une route : ce qui l'empêcherait se dit avant la signature.
  return checkRoute(campaign, { siteId: view.siteId, exports: { good: "summat", quantity: 1 }, imports: null, transport: "caravan", guard: "escort", merchantId: null, agreementId: "draft" }, (good) => banOf(campaign, id, good) !== null);
}

type Result<Refusal> = { ok: true; campaign: Campaign } | { ok: false; refusal: Refusal };
export function signAccord(campaign: Campaign, id: KingdomId, kind: AccordKind, quantity: number, carrier: Pick<RouteOrder, "transport" | "guard" | "merchantId"> = { transport: "caravan", guard: "escort", merchantId: null }): Result<AccordRefusal> {
  const refusal = checkAccord(campaign, id, kind);
  if (refusal) return { ok: false, refusal };
  const { siteId, price, interval, deliveries, most } = viewAccord(campaign, id, kind)!;
  const load = clamp(Math.round(quantity), 1, most);
  const { nextId, accords } = campaign.statecraft;
  const accord: SummatAccord = { id: `accord-${nextId}`, kind, kingdomId: id, agreementId: `contract-${campaign.trade.nextId}`, quantity: load, price, signed: campaign.day, until: campaign.day + interval * (deliveries + 2) };
  const drafted = editStatecraft(campaign, { nextId: nextId + 1, accords: [...accords, accord] });
  const result = signTerms(drafted, { kingdomId: id, siteId, side: "sell", good: "summat", quantity: load, price, interval, deliveries, conditions: ["punctual"] }, carrier, (good) => banOf(drafted, id, good) !== null);
  if (!result.ok) return result;
  const { playerId } = campaign.realm;
  const realm = shiftTrust(remember(result.campaign.realm, playerId, id, "commerce", kind === "partnership" ? 6 : 3), playerId, id, 3);
  return { ok: true, campaign: note(withRealm(result.campaign, realm), "accordSigned", { weight: 2, tone: "good", params: { kingdom: kingdomOf(realm, id).name, kind, quantity: load }, link: { to: "kingdom", id } }) };
}
export function endAccord(campaign: Campaign, accordId: string): Campaign {
  const accord = campaign.statecraft.accords.find(({ id }) => id === accordId);
  return accord ? settleAccords(endAgreement(campaign, accord.agreementId, "broken")) : campaign;
}

/** Retire les accords dont le contrat est clos, et dit comment il s'est achevé. */
function settleAccords(campaign: Campaign): Campaign {
  let next = campaign;
  for (const accord of campaign.statecraft.accords) {
    const status = campaign.trade.agreements.find(({ id }) => id === accord.agreementId)?.status;
    if (status === "active" && accord.until > campaign.day) continue;
    next = editStatecraft(next, { accords: next.statecraft.accords.filter((other) => other !== accord) });
    next = note(next, "accordEnded", { weight: 2, tone: status === "done" ? "good" : "bad", params: { kingdom: kingdomOf(next.realm, accord.kingdomId).name, kind: accord.kind, how: status === "done" ? "done" : "broken" }, link: { to: "kingdom", id: accord.kingdomId } });
  }
  return next;
}

/* ---------- Ce que reçoit chaque royaume ---------- */

const FADE = 0.92;
/** Une cargaison de Summat arrive : le royaume s'y habitue. Vendre ailleurs rompt une exclusivité. */
export function supply(campaign: Campaign, id: KingdomId | null, quantity: number, isOfficial: boolean): Campaign {
  if (id === null || id === campaign.realm.playerId) return campaign;
  const { supplied } = campaign.statecraft;
  const next = editStatecraft(campaign, { supplied: { ...supplied, [id]: Math.round(((supplied[id] ?? 0) + quantity * (1 - FADE)) * 1000) / 1000 } });
  const exclusive = exclusiveOf(next);
  if (!isOfficial || !exclusive || exclusive.kingdomId === id) return next;
  const { playerId } = next.realm;
  const wronged = withRealm(next, aggrieve(remember(next.realm, playerId, exclusive.kingdomId, "brokenTreaty", -12), playerId, exclusive.kingdomId, "brokenTreaty", 10, thisWeek(next)));
  return settleAccords(endAgreement(wronged, exclusive.agreementId, "broken"));
}

/* ---------- Fermer les entrepôts ---------- */

export const BAN_WEEKS = [6, 12, 24] as const;
export interface BanPreview { hurt: readonly { id: KingdomId; relation: number; score: number }[]; contracts: number }
const hurtOf = (campaign: Campaign, id: KingdomId) => -Math.round(4 + dependencyOf(campaign, id).score / 6);
/** Ce que coûterait une suspension, avant de la décréter. */
export function previewBan(campaign: Campaign, target: ExportBan["target"]): BanPreview {
  const concerned = dependants(campaign).filter(({ id }) => hasMet(campaign, id) && (target === "all" || id === target));
  const listed = target !== "all" && concerned.length === 0 ? [{ id: target, dependency: { score: 0, factors: [] } }] : concerned;
  return { hurt: listed.map(({ id, dependency }) => ({ id, score: dependency.score, relation: hurtOf(campaign, id) })), contracts: activeAgreements(campaign).filter(({ good, side, kingdomId }) => good === "summat" && side === "sell" && (target === "all" || kingdomId === target)).length };
}

/** Suspend les exportations officielles de Summat. Les contrats tombent, la dépendance devient une pression, et la contrebande prend le relais. */
export function banExports(campaign: Campaign, target: ExportBan["target"], weeks: number): Campaign {
  const { day, realm } = campaign;
  if (campaign.statecraft.bans.some((ban) => ban.until > day && ban.target === target)) return campaign;
  const { hurt } = previewBan(campaign, target);
  let next = editStatecraft(campaign, { bans: [...campaign.statecraft.bans.filter(({ until }) => until > day), { target, since: day, until: day + weeks * DAYS_PER_WEEK }] });
  for (const { id, good, side, kingdomId } of activeAgreements(campaign)) if (good === "summat" && side === "sell" && (target === "all" || kingdomId === target)) next = endAgreement(next, id, "suspended");
  for (const { id, relation, score } of hurt) {
    next = withRealm(next, remember(next.realm, realm.playerId, id, "embargo", relation));
    if (score < 20) continue;
    const kingdom = kingdomOf(next.realm, id);
    next = withRealm(next, { ...aggrieve(next.realm, realm.playerId, id, "embargo", Math.min(14, Math.round(score / 6)), thisWeek(next)), kingdoms: { ...next.realm.kingdoms, [id]: { ...kingdom, stability: Math.max(0, Math.round(kingdom.stability - score / 5)) } } });
    // Un royaume privé de ce dont il vit répond comme il peut : par des droits de douane.
    if (score >= 30 && scoreBetween(next, realm.playerId, id) < 10) next = note(sanction(next, id, "tariff", weeks * DAYS_PER_WEEK), "sanctioned", { weight: 2, tone: "bad", params: { kingdom: kingdom.name, kind: "tariff" }, link: { to: "kingdom", id } });
  }
  return note(settleAccords(next), "exportBan", { weight: 2, tone: "plain", params: { kingdom: target === "all" ? "" : kingdomOf(realm, target).name, weeks }, link: { to: "view", view: "trade" } });
}
export function liftBan(campaign: Campaign, target: ExportBan["target"]): Campaign {
  const ban = campaign.statecraft.bans.find((other) => other.target === target && other.until > campaign.day);
  if (!ban) return campaign;
  let next = editStatecraft(campaign, { bans: campaign.statecraft.bans.filter((other) => other !== ban) });
  for (const { id, score } of previewBan(campaign, target).hurt) if (score > 0) next = withRealm(next, remember(next.realm, next.realm.playerId, id, "embargo", 4));
  return note(next, "exportBanLifted", { weight: 1, tone: "good", params: { kingdom: target === "all" ? "" : kingdomOf(campaign.realm, target).name }, link: { to: "view", view: "trade" } });
}

/* ---------- Faire valoir une dépendance ---------- */

export type ConcessionId = "softenLaw" | "leaveBloc" | "payment";
export const CONCESSION_REST = 24;
export type ConcessionRefusal = { reason: "notDependent"; needed: number } | { reason: "cooldown"; weeks: number } | { reason: "noConcession" };
const lawConcession = (campaign: Campaign, id: KingdomId): SummatLaw | null => { const law = lawOf(campaign, id); return law === "legal" || kingdomOf(campaign.realm, id).government === "theocracy" ? null : nextLaw(law, -1); };
const hostileBloc = (campaign: Campaign, id: KingdomId) => blocsOf(campaign, id).find(({ against }) => against === campaign.realm.playerId);
export function checkConcession(campaign: Campaign, id: KingdomId, wish: ConcessionId): ConcessionRefusal | null {
  if (dependencyOf(campaign, id).score < DEPENDENT_FROM) return { reason: "notDependent", needed: DEPENDENT_FROM };
  const last = campaign.realm.cooldowns[`concession:${id}`];
  const wait = last === undefined ? 0 : last + CONCESSION_REST - thisWeek(campaign);
  if (wait > 0) return { reason: "cooldown", weeks: wait };
  return (wish === "softenLaw" && !lawConcession(campaign, id)) || (wish === "leaveBloc" && !hostileBloc(campaign, id)) ? { reason: "noConcession" } : null;
}
export const concessionChance = (campaign: Campaign, id: KingdomId): number => Math.round(clamp(dependencyOf(campaign, id).score + scoreBetween(campaign, campaign.realm.playerId, id) * 0.25, 5, 92));
export const paymentOf = (campaign: Campaign, id: KingdomId): number => Math.round(Math.min(kingdomOf(campaign.realm, id).stocks.gold * 0.4, 60 + dependencyOf(campaign, id).score * 5) / 10) * 10;
export function demandConcession(campaign: Campaign, id: KingdomId, wish: ConcessionId): (Extract<Result<ConcessionRefusal>, { ok: true }> & { won: boolean }) | { ok: false; refusal: ConcessionRefusal } {
  const refusal = checkConcession(campaign, id, wish);
  if (refusal) return { ok: false, refusal };
  const { playerId } = campaign.realm;
  const week = thisWeek(campaign);
  const won = randomFor(campaign.worldSeed, `concession-${week}-${id}`).next() * 100 < concessionChance(campaign, id);
  let next = withRealm(campaign, { ...remember(campaign.realm, playerId, id, "embargo", won ? -8 : -12), cooldowns: { ...campaign.realm.cooldowns, [`concession:${id}`]: week } });
  if (won && wish === "softenLaw") next = setLaw(next, id, lawConcession(campaign, id)!);
  if (won && wish === "leaveBloc") next = leaveBloc(next, hostileBloc(campaign, id)!.id, id);
  if (won && wish === "payment") {
    const gold = paymentOf(campaign, id);
    const kingdom = kingdomOf(next.realm, id);
    next = receive(withRealm(next, { ...next.realm, kingdoms: { ...next.realm.kingdoms, [id]: { ...kingdom, stocks: { ...kingdom.stocks, gold: kingdom.stocks.gold - gold } } } }), { gold }, "fortune");
  }
  return { ok: true, won, campaign: note(next, "concession", { weight: 2, tone: won ? "good" : "bad", params: { kingdom: kingdomOf(campaign.realm, id).name, wish, won: won ? "yes" : "no" }, link: { to: "kingdom", id } }) };
}

/** Une semaine : l'habitude s'efface, les accords clos se rangent, les suspensions arrivent à terme. */
export function advanceAccords(campaign: Campaign): Campaign {
  const { supplied, bans } = campaign.statecraft;
  const next = editStatecraft(campaign, {
    bans: bans.filter(({ until }) => until > campaign.day),
    supplied: Object.fromEntries(Object.entries(supplied).map(([id, amount]) => [id, Math.round(amount * FADE * 1000) / 1000] as const).filter(([, amount]) => amount >= 0.01)),
  });
  return settleAccords(next);
}
