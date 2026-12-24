import { record, withDynasty } from "@/core/dynasty/edit";
import { changeStanding } from "@/core/dynasty/standing";
import type { Campaign, KingdomId, ProvinceId, Realm, Treaty, TreatyKind, War } from "@/core/types";
import { editRealm, editTreaty, report, takeRealmId, withRealm } from "./edit";
import { GOVERNMENTS } from "./governments";
import {
  activeTreaties, areAtWar, areComrades, distanceToSeat, hopsIn, involves, kingdomOf, landsOf, nameOfKingdom, openWars, otherParty, overlordOf, sum, thisWeek, treatyBetween,
} from "./query";
import { shame } from "./relations";

/** Durée d'un traité, en semaines ; nulle quand il n'a pas de terme. */
export const TREATY_WEEKS: Readonly<Record<TreatyKind, number | null>> = {
  nonAggression: 45, alliance: null, defensivePact: 60, militaryAccess: 36, trade: 60, vassalage: null, marriage: null, truce: 27, reparations: 27,
};
/** Relation perdue quand on reprend sa parole. */
export const BREACH_WEIGHT: Readonly<Record<TreatyKind, number>> = {
  nonAggression: 24, alliance: 30, defensivePact: 22, militaryAccess: 8, trade: 14, vassalage: 34, marriage: 26, truce: 36, reparations: 24,
};
const LASTING: ReadonlySet<TreatyKind> = new Set(["marriage"]);
const ENDED_KEPT = 24;

/** Part du revenu qu'un vassal verse à son suzerain. */
export const TRIBUTE_SHARE = 0.18;

/** Revenu que chaque partie tire d'un accord de commerce, selon les deux économies et la route. */
export function tradeRevenue(campaign: Campaign, a: KingdomId, b: KingdomId): number {
  const { realm, capital } = campaign;
  const weightOf = (id: KingdomId) => (id === realm.playerId ? 4 + capital.level * 2 : 0) + sum(landsOf(realm, id).map(({ development, traits }) => 1 + development * 1.5 + (traits.includes("crossroads") ? 2 : 0)));
  const distance = hopsIn(realm, kingdomOf(realm, a).capitalId).get(kingdomOf(realm, b).capitalId) ?? 8;
  const traders = [a, b].map((id) => (id === realm.playerId ? 0 : GOVERNMENTS[kingdomOf(realm, id).government].trade));
  // Les caravanes se partagent entre les partenaires : une dixième route rapporte moins que la première.
  const busy = Math.max(...[a, b].map((id) => activeTreaties(realm, id).filter(({ kind }) => kind === "trade").length));
  return Math.max(4, Math.round((1 / (1 + Math.max(0, busy - 2) * 0.15)) * (6 + Math.sqrt(weightOf(a) * weightOf(b)) * 0.9) * (1.15 - distance * 0.07) * (1 + sum(traders) / 200)));
}

/** Signe un traité, avec tous ses effets immédiats. */
export function sign(campaign: Campaign, kind: TreatyKind, parties: readonly [KingdomId, KingdomId], options: { weekly?: number; weeks?: number } = {}): Campaign {
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  if (treatyBetween(campaign.realm, ...parties, kind)) return campaign;
  const [id, counted] = takeRealmId(campaign.realm, "treaty");
  const weeks = options.weeks ?? TREATY_WEEKS[kind];
  const weekly = options.weekly ?? (kind === "trade" ? tradeRevenue(campaign, ...parties) : 0);
  const treaty: Treaty = { id, kind, parties, start: week, end: weeks === null ? null : week + weeks, weekly, status: "active", brokenBy: null, endedWeek: null };
  let realm: Realm = { ...counted, treaties: [...counted.treaties, treaty] };
  // Une alliance contient déjà ce que promettent les pactes plus modestes.
  if (kind === "alliance") realm = dropWeaker(realm, parties, week, ["nonAggression", "defensivePact", "militaryAccess"]);
  if (kind === "vassalage") realm = dropWeaker(realm, parties, week, ["nonAggression", "defensivePact", "militaryAccess", "alliance"]);
  const isOurs = parties.includes(playerId);
  if (kind !== "truce" && kind !== "reparations") {
    realm = report(realm, week, isOurs ? "treatySigned" : "treatyAbroad", "diplomacy", { weight: isOurs ? 2 : 1, tone: isOurs ? "good" : "plain", kingdoms: parties, detail: kind });
  }
  let next = withRealm(campaign, realm);
  if (kind === "trade" && isOurs) next = openRoute(next, treaty);
  if (isOurs && (kind === "alliance" || kind === "vassalage" || kind === "trade" || kind === "defensivePact" || kind === "nonAggression")) {
    const other = nameOfKingdom(realm, otherParty(treaty, playerId));
    const event = kind === "alliance" ? "alliance" : kind === "vassalage" ? (parties[0] === playerId ? "vassal" : "submission") : "treaty";
    next = withDynasty(next, record(changeStanding(next.dynasty, { prestige: event === "vassal" ? 12 : event === "submission" ? -8 : event === "alliance" ? 5 : 2 }), week, event, event === "treaty" ? 1 : 3, [], `${other}|${kind}`));
  }
  return next;
}

const dropWeaker = (realm: Realm, [a, b]: readonly [KingdomId, KingdomId], week: number, kinds: readonly TreatyKind[]): Realm => ({
  ...realm,
  treaties: realm.treaties.map((treaty) => (treaty.status === "active" && kinds.includes(treaty.kind) && involves(treaty, a) && involves(treaty, b) ? { ...treaty, status: "expired", endedWeek: week } : treaty)),
});

/** Ouvre la route de caravanes d'un accord : le trésor la compte avec les autres routes. */
function openRoute(campaign: Campaign, treaty: Treaty): Campaign {
  const { realm, economy } = campaign;
  const partner = kingdomOf(realm, otherParty(treaty, realm.playerId));
  const seat = kingdomOf(realm, realm.playerId);
  return {
    ...campaign,
    economy: {
      ...economy,
      routes: [...economy.routes, {
        id: treaty.id, kind: partner.kind === "local" ? "independent" : "foreign", from: seat.seatId, to: partner.seatId, partner: partner.id,
        exports: {}, imports: {}, revenue: treaty.weekly, risk: Math.min(90, distanceToSeat(realm, realm.lands[partner.capitalId]!, realm.playerId) * 12), status: "active",
      }],
    },
  };
}

/** Accorde les routes du trésor avec les traités : une route sans accord disparaît, une route en guerre s'interrompt. */
export function settleRoutes(campaign: Campaign): Campaign {
  const { economy, realm } = campaign;
  const routes = economy.routes.flatMap((route) => {
    const treaty = realm.treaties.find(({ id }) => id === route.id);
    if (!treaty) return [route];
    if (treaty.status !== "active") return [];
    const status = areAtWar(realm, realm.playerId, route.partner) ? "interrupted" as const : "active" as const;
    return [status === route.status ? route : { ...route, status }];
  });
  return routes.length === economy.routes.length && routes.every((route, index) => route === economy.routes[index]) ? campaign : { ...campaign, economy: { ...economy, routes } };
}

export function endTreaty(realm: Realm, treaty: Treaty, week: number, status: "expired" | "broken", brokenBy: KingdomId | null = null): Realm {
  return editTreaty(realm, treaty.id, { status, brokenBy, endedWeek: week });
}

/** Reprend sa parole : le traité tombe, l'autre s'en souvient, et tout le monde l'apprend. */
export function breakTreaty(campaign: Campaign, treaty: Treaty, by: KingdomId): Campaign {
  if (treaty.status !== "active") return campaign;
  const week = thisWeek(campaign);
  const other = otherParty(treaty, by);
  const { playerId } = campaign.realm;
  let next = withRealm(campaign, endTreaty(campaign.realm, treaty, week, "broken", by));
  next = withRealm(next, shame(next, by, other, BREACH_WEIGHT[treaty.kind]));
  if (by === playerId || other === playerId) {
    const isOurs = by === playerId;
    const name = nameOfKingdom(next.realm, isOurs ? other : by);
    next = withDynasty(next, record(changeStanding(next.dynasty, isOurs ? { reputation: -4, legitimacy: -2 } : {}), week, "treatyBroken", 2, [], `${name}|${treaty.kind}|${isOurs ? "us" : "them"}`));
  }
  return settleRoutes(next);
}

/** Fin normale des traités datés, et de ceux qui n'ont plus de sens. */
export function expireTreaties(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let { realm } = campaign;
  const { playerId } = realm;
  for (const treaty of activeTreaties(realm)) {
    const [a, b] = treaty.parties;
    const isOrphan = treaty.parties.some((id) => kingdomOf(realm, id).fallenWeek !== null);
    if (!isOrphan && (treaty.end === null || week < treaty.end)) continue;
    realm = endTreaty(realm, treaty, week, "expired");
    if ((a === playerId || b === playerId) && !isOrphan) realm = report(realm, week, "treatyEnded", "diplomacy", { kingdoms: [a, b], detail: treaty.kind });
  }
  const ended = realm.treaties.filter(({ status }) => status !== "active");
  if (ended.length > ENDED_KEPT) {
    const forgotten = new Set(ended.slice(0, ended.length - ENDED_KEPT));
    realm = { ...realm, treaties: realm.treaties.filter((treaty) => !forgotten.has(treaty)) };
  }
  return settleRoutes(realm === campaign.realm ? campaign : editRealm(campaign, realm));
}

/** Traités qui interdisent à un royaume d'en attaquer un autre. */
export const bindingTreaties = (realm: Realm, a: KingdomId, b: KingdomId): readonly Treaty[] =>
  activeTreaties(realm, a).filter((treaty) => involves(treaty, b) && !LASTING.has(treaty.kind) && treaty.kind !== "reparations");

/** Un royaume est-il tenu de défendre un autre quand on l'attaque ? */
export const mustDefend = (realm: Realm, id: KingdomId, victim: KingdomId): boolean =>
  treatyBetween(realm, id, victim, "alliance", "defensivePact") !== undefined || overlordOf(realm, victim) === id || overlordOf(realm, id) === victim;

/** Une armée peut-elle entrer dans cette province sans provoquer de guerre ? */
export function mayEnter(realm: Realm, id: KingdomId, landId: ProvinceId): boolean {
  const { ownerId, occupierId } = realm.lands[landId]!;
  const holder = occupierId ?? ownerId;
  if (holder === null || holder === id || (ownerId !== null && ownerId === id)) return true;
  return areAtWar(realm, id, holder) || areComrades(realm, id, holder) || treatyBetween(realm, id, holder, "alliance", "militaryAccess", "vassalage") !== undefined;
}

export const isInWar = (realm: Realm, war: War, id: KingdomId): boolean => openWars(realm, id).includes(war);
