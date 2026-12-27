import type { DifficultyRules } from "@/core/types";
import { affinity } from "@/core/dynasty/traits";
import { reignOf } from "@/core/dynasty/query";
import { dependencyOf } from "@/core/statecraft/dependency";
import { opposes, sharedBlocs } from "@/core/statecraft/state";
import type { Campaign, GovernmentId, GrievanceCause, KingdomId, MemoryCause, Realm, Relation, RelationCause, RelationStatus } from "@/core/types";
import { addMark, fadeMarks, report } from "./edit";
import { TEMPERS } from "./governments";
import {
  activeTreaties, alliesOf, allLands, areAtWar, areNeighbours, clamp, enemiesOf, hopsIn, involves, kingdomOf, landsOf, rulerOfKingdom, standingKingdoms, sum, thisWeek, treatyBetween,
} from "./query";
import type { TreatyKind } from "@/core/types";

export const pairKey = (a: KingdomId, b: KingdomId): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Confiance entre deux cours qui ne se sont encore rien promis. */
export const PLAIN_TRUST = 50;
export const NO_RELATION: Relation = { marks: [], trust: PLAIN_TRUST, grievances: [] };
export const relationOf = ({ relations }: Realm, a: KingdomId, b: KingdomId): Relation => relations[pairKey(a, b)] ?? NO_RELATION;

/** Les politesses d'une même sorte finissent par ne plus rien ajouter. */
const COURTESY = 24;

/** Grave un souvenir entre deux royaumes. */
export function remember(realm: Realm, a: KingdomId, b: KingdomId, cause: MemoryCause, amount: number): Realm {
  if (a === b) return realm;
  return editRelation(realm, a, b, { marks: addMark(relationOf(realm, a, b).marks, cause, amount, amount > 0 ? COURTESY : undefined) });
}

export const editRelation = (realm: Realm, a: KingdomId, b: KingdomId, patch: Partial<Relation>): Realm => ({ ...realm, relations: { ...realm.relations, [pairKey(a, b)]: { ...relationOf(realm, a, b), ...patch } } });
export const trustBetween = (realm: Realm, a: KingdomId, b: KingdomId): number => relationOf(realm, a, b).trust;
export const shiftTrust = (realm: Realm, a: KingdomId, b: KingdomId, change: number): Realm =>
  a === b || change === 0 ? realm : editRelation(realm, a, b, { trust: clamp(Math.round((trustBetween(realm, a, b) + change) * 10) / 10, 0, 100) });

/** Torts gardés entre deux royaumes ; les plus anciens laissent leur place. */
const GRIEVANCES_KEPT = 6;
/** Semaines après lesquelles un tort n'est plus une raison d'agir. */
export const GRIEVANCE_WEEKS = 108;
/** Inscrit un tort précis : qui l'a causé, quand, et combien il pèse. */
export function aggrieve(realm: Realm, by: KingdomId, victim: KingdomId, cause: GrievanceCause, weight: number, week: number): Realm {
  if (by === victim) return realm;
  const { grievances } = relationOf(realm, by, victim);
  return shiftTrust(editRelation(realm, by, victim, { grievances: [...grievances, { cause, by, week, weight }].slice(-GRIEVANCES_KEPT) }), by, victim, -weight * 0.8);
}
/** Torts récents qu'un royaume peut reprocher à un autre. */
export const grievancesAgainst = (realm: Realm, victim: KingdomId, by: KingdomId) => relationOf(realm, victim, by).grievances.filter((grievance) => grievance.by === by && realm.week - grievance.week <= GRIEVANCE_WEEKS);
export const settleGrievances = (realm: Realm, victim: KingdomId, by: KingdomId): Realm => editRelation(realm, victim, by, { grievances: relationOf(realm, victim, by).grievances.filter((grievance) => grievance.by !== by) });
export const isRival = ({ rivalries }: Realm, a: KingdomId, b: KingdomId): boolean => rivalries.some(({ by, against }) => (by === a && against === b) || (by === b && against === a));
export const embassyFrom = ({ embassies }: Realm, from: KingdomId, to: KingdomId) => embassies.find((embassy) => embassy.from === from && embassy.to === to);
export const haveContact = ({ contacts }: Realm, a: KingdomId, b: KingdomId): boolean => contacts.includes(pairKey(a, b));

/** La confiance monte avec les promesses tenues, et revient lentement à la prudence sans elles. */
function settleTrust(realm: Realm, key: string, trust: number): number {
  const [a, b] = key.split("|") as [KingdomId, KingdomId];
  const target = PLAIN_TRUST + Math.min(24, activeTreaties(realm, a).filter((treaty) => involves(treaty, b)).length * 7) + (embassyFrom(realm, a, b) || embassyFrom(realm, b, a) ? 6 : 0) - (isRival(realm, a, b) ? 20 : 0);
  return Math.round((trust + clamp(target - trust, -0.2, 0.2)) * 10) / 10;
}

/** Les torts s'oublient moins vite que les politesses. */
export function fadeRelations(realm: Realm, { forgive, forget }: Pick<DifficultyRules["diplomacy"], "forgive" | "forget"> = { forgive: 1, forget: 1 }): Realm {
  const relations = Object.fromEntries(
    Object.entries(realm.relations).map(([key, { marks, trust, grievances }]) => [key, { trust: settleTrust(realm, key, trust), grievances: grievances.filter(({ week }) => realm.week - week <= GRIEVANCE_WEEKS), marks: [...fadeMarks(marks.filter(({ amount }) => amount > 0), 0.3 * forget), ...fadeMarks(marks.filter(({ amount }) => amount < 0), 0.25 * forgive)] }] as const)
      .filter(([, { marks, trust, grievances }]) => marks.length > 0 || trust !== PLAIN_TRUST || grievances.length > 0),
  );
  return { ...realm, relations };
}

const BOND: Readonly<Partial<Record<TreatyKind, readonly [RelationCause, number]>>> = {
  trade: ["trade", 9], nonAggression: ["friendship", 8], defensivePact: ["friendship", 11], militaryAccess: ["friendship", 5], alliance: ["alliance", 20], marriage: ["kinship", 14], vassalage: ["vassalage", 14], science: ["friendship", 6], passage: ["friendship", 4],
};

const CONTESTED: ReadonlySet<string> = new Set(["controlTrade", "secureWater", "expandBorders"]);
/** Façons de régner qui se comprennent, ou qui se méfient l'une de l'autre. */
const KINDRED: readonly (readonly [GovernmentId, GovernmentId, number])[] = [
  ["absoluteMonarchy", "nobleMonarchy", 3], ["absoluteMonarchy", "tribalConfederation", -4], ["theocracy", "merchantRepublic", -6], ["militaryKingdom", "merchantRepublic", -4], ["nobleMonarchy", "merchantRepublic", 2], ["militaryKingdom", "tribalConfederation", 2],
];
export const ideologyBetween = (a: GovernmentId, b: GovernmentId): number => (a === b ? 4 : KINDRED.find(([one, two]) => (one === a && two === b) || (one === b && two === a))?.[2] ?? 0);

/** Taille qui inquiète les voisins : provinces prises au-delà d'un petit royaume. */
export const reachOf = (realm: Realm, id: KingdomId): number => landsOf(realm, id).length;

export interface RelationFactor {
  id: RelationCause;
  points: number;
}

/** Toutes les raisons d'une relation : les situations du moment, puis les souvenirs. */
export function relationFactors(campaign: Campaign, a: KingdomId, b: KingdomId): readonly RelationFactor[] {
  const { realm } = campaign;
  const [first, second] = [kingdomOf(realm, a), kingdomOf(realm, b)];
  const [one, other] = [rulerOfKingdom(campaign, a), rulerOfKingdom(campaign, b)];
  const foreign = [first, second].filter(({ id }) => id !== realm.playerId);
  const near = areNeighbours(realm, a, b);
  const points = new Map<RelationCause, number>();
  const add = (id: RelationCause, amount: number) => amount !== 0 && points.set(id, (points.get(id) ?? 0) + amount);
  add("temper", affinity(one.traits, other.traits) * 0.6 + sum(foreign.map(({ behaviour }) => (TEMPERS[behaviour].trust - 1) * 16)) / foreign.length + (one.attributes.diplomacy + other.attributes.diplomacy - 10) * 1.2);
  add("culture", first.culture === second.culture ? 10 : 0);
  add("oldRivalry", foreign.some(({ kind }) => kind === "hostile") ? -12 : 0);
  add("rivalry", isRival(realm, a, b) ? -18 : 0);
  add("trust", (trustBetween(realm, a, b) - PLAIN_TRUST) * 0.2);
  for (const { kind } of activeTreaties(realm, a).filter((treaty) => involves(treaty, b))) {
    const bond = BOND[kind];
    if (bond) add(...bond);
  }
  const foes = new Set(enemiesOf(realm, a));
  add("sharedEnemy", enemiesOf(realm, b).some((id) => foes.has(id)) ? 15 : 0);
  // Une terre réclamée empoisonne les rapports tant que la question reste ouverte.
  const disputed = allLands(realm).filter(({ ownerId, claims }) => (ownerId === a && claims.includes(b)) || (ownerId === b && claims.includes(a))).length;
  add("claims", Math.max(-24, disputed * -10));
  add("border", near ? -5 : 0);
  // On craint un voisin qui grandit vite, surtout de près.
  const gap = Math.max(reachOf(realm, a), reachOf(realm, b)) - 4;
  const isFar = (hopsIn(realm, first.capitalId).get(second.capitalId) ?? 9) > 4 && !near;
  add("fear", gap > 0 && !treatyBetween(realm, a, b, "alliance", "vassalage") ? Math.max(-26, gap * (isFar ? -1.2 : -2.2)) : 0);
  if (a === realm.playerId || b === realm.playerId) add("reputation", (reignOf(campaign.dynasty).reputation - 50) / 5);
  if (a === realm.playerId || b === realm.playerId) add("science", (campaign.capital.boons.diplomacy ?? 0) * 0.5);
  add("bloc", Math.min(16, sharedBlocs(campaign, a, b).length * 9) - (opposes(campaign, a, b) ? 12 : 0));
  add("ideology", ideologyBetween(first.government, second.government));
  // Deux cours qui veulent la même chose finissent par se gêner.
  const isContest = near && first.id !== realm.playerId && second.id !== realm.playerId && first.ambition === second.ambition && CONTESTED.has(first.ambition);
  add("competition", isContest ? -7 : 0);
  if (a === realm.playerId || b === realm.playerId) {
    const other = a === realm.playerId ? b : a;
    const accord = campaign.statecraft.accords.find(({ kingdomId }) => kingdomId === other);
    add("accord", accord ? ({ preferential: 6, partnership: 10, exclusive: 8 } as const)[accord.kind] : 0);
    // Dépendre d'un autre rapproche, puis pèse.
    const { score } = dependencyOf(campaign, other);
    add("dependence", score < 20 ? 0 : score < 60 ? Math.min(6, (score - 20) * 0.2) : 6 - (score - 60) * 0.3);
  }
  for (const { cause, amount } of relationOf(realm, a, b).marks) add(cause, amount);
  return [...points].map(([id, amount]) => ({ id, points: Math.round(amount) })).filter((factor) => factor.points !== 0).sort((x, y) => Math.abs(y.points) - Math.abs(x.points));
}

export const scoreBetween = (campaign: Campaign, a: KingdomId, b: KingdomId): number =>
  a === b ? 100 : clamp(sum(relationFactors(campaign, a, b).map(({ points }) => points)), -100, 100);

const SCALE: readonly (readonly [number, RelationStatus])[] = [[40, "friendly"], [15, "cordial"], [-12, "neutral"], [-38, "wary"]];
export const statusFor = (score: number): RelationStatus => SCALE.find(([floor]) => score >= floor)?.[1] ?? "hostile";
export const relationStatus = (campaign: Campaign, a: KingdomId, b: KingdomId): RelationStatus =>
  areAtWar(campaign.realm, a, b) ? "atWar" : treatyBetween(campaign.realm, a, b, "alliance", "vassalage") ? "allied" : statusFor(scoreBetween(campaign, a, b));

/** Une conquête inquiète tous ceux qui la voient, surtout les voisins et les amis de la victime. */
export function alarmNeighbours(campaign: Campaign, conqueror: KingdomId, landId: string, weight: number): Realm {
  let { realm } = campaign;
  const hops = hopsIn(realm, landId);
  const victims = realm.lands[landId]!.formerOwnerId;
  for (const { id, capitalId } of standingKingdoms(realm)) {
    if (id === conqueror) continue;
    const isFriend = victims !== null && alliesOf(realm, id).includes(victims);
    const distance = hops.get(capitalId) ?? 9;
    if (distance <= 3 || isFriend) realm = remember(realm, conqueror, id, "expansion", -weight * (isFriend ? 1.5 : distance <= 2 ? 1 : 0.5));
  }
  return realm;
}

/** Une parole reprise se sait partout. */
export function shame(campaign: Campaign, id: KingdomId, victim: KingdomId, weight: number): Realm {
  let realm = aggrieve(remember(campaign.realm, id, victim, "brokenTreaty", -weight), id, victim, "brokenTreaty", weight, thisWeek(campaign));
  for (const other of standingKingdoms(realm)) if (other.id !== id && other.id !== victim) realm = shiftTrust(remember(realm, id, other.id, "brokenTreaty", -weight / 4), id, other.id, -weight / 5);
  return report(realm, thisWeek(campaign), "treatyBroken", "diplomacy", { weight: 2, tone: victim === realm.playerId ? "bad" : "plain", kingdoms: [id, victim] });
}
