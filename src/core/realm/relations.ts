import { affinity } from "@/core/dynasty/traits";
import { reignOf } from "@/core/dynasty/query";
import type { Campaign, KingdomId, MemoryCause, Realm, Relation, RelationCause, RelationStatus } from "@/core/types";
import { addMark, fadeMarks, report } from "./edit";
import { TEMPERS } from "./governments";
import {
  activeTreaties, alliesOf, allLands, areAtWar, areNeighbours, clamp, enemiesOf, hopsIn, involves, kingdomOf, landsOf, rulerOfKingdom, standingKingdoms, sum, thisWeek, treatyBetween,
} from "./query";
import type { TreatyKind } from "@/core/types";

export const pairKey = (a: KingdomId, b: KingdomId): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
const NO_RELATION: Relation = { marks: [] };
export const relationOf = ({ relations }: Realm, a: KingdomId, b: KingdomId): Relation => relations[pairKey(a, b)] ?? NO_RELATION;

/** Les politesses d'une même sorte finissent par ne plus rien ajouter. */
const COURTESY = 24;

/** Grave un souvenir entre deux royaumes. */
export function remember(realm: Realm, a: KingdomId, b: KingdomId, cause: MemoryCause, amount: number): Realm {
  if (a === b) return realm;
  return { ...realm, relations: { ...realm.relations, [pairKey(a, b)]: { marks: addMark(relationOf(realm, a, b).marks, cause, amount, amount > 0 ? COURTESY : undefined) } } };
}

/** Les torts s'oublient moins vite que les politesses. */
export function fadeRelations(realm: Realm): Realm {
  const relations = Object.fromEntries(
    Object.entries(realm.relations).map(([key, { marks }]) => [key, { marks: [...fadeMarks(marks.filter(({ amount }) => amount > 0), 0.3), ...fadeMarks(marks.filter(({ amount }) => amount < 0), 0.25)] }] as const)
      .filter(([, { marks }]) => marks.length > 0),
  );
  return { ...realm, relations };
}

const BOND: Readonly<Partial<Record<TreatyKind, readonly [RelationCause, number]>>> = {
  trade: ["trade", 9], nonAggression: ["friendship", 8], defensivePact: ["friendship", 11], militaryAccess: ["friendship", 5], alliance: ["alliance", 20], marriage: ["kinship", 14], vassalage: ["vassalage", 14],
};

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
  add("rivalry", foreign.some(({ kind }) => kind === "hostile") ? -12 : 0);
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
  for (const { cause, amount } of relationOf(realm, a, b).marks) add(cause, amount);
  return [...points].map(([id, amount]) => ({ id, points: Math.round(amount) })).filter((factor) => factor.points !== 0).sort((x, y) => Math.abs(y.points) - Math.abs(x.points));
}

export const scoreBetween = (campaign: Campaign, a: KingdomId, b: KingdomId): number =>
  a === b ? 100 : clamp(sum(relationFactors(campaign, a, b).map(({ points }) => points)), -100, 100);

const SCALE: readonly (readonly [number, RelationStatus])[] = [[40, "friendly"], [15, "cooperative"], [-12, "neutral"], [-38, "suspicious"]];
export const statusFor = (score: number): RelationStatus => SCALE.find(([floor]) => score >= floor)?.[1] ?? "hostile";
export const relationStatus = (campaign: Campaign, a: KingdomId, b: KingdomId): RelationStatus =>
  areAtWar(campaign.realm, a, b) ? "atWar" : statusFor(scoreBetween(campaign, a, b));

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
  let realm = remember(campaign.realm, id, victim, "brokenTreaty", -weight);
  for (const other of standingKingdoms(realm)) if (other.id !== id && other.id !== victim) realm = remember(realm, id, other.id, "brokenTreaty", -weight / 4);
  return report(realm, thisWeek(campaign), "treatyBroken", "diplomacy", { weight: 2, tone: victim === realm.playerId ? "bad" : "plain", kingdoms: [id, victim] });
}
