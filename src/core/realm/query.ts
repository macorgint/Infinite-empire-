import { weekOf } from "@/core/calendar";
import { characterOf, governorOf } from "@/core/dynasty/query";
import type { Army, Campaign, Character, Kingdom, KingdomId, Land, LandStatus, ProvinceId, Realm, Treaty, TreatyKind, Troops, UnitId, War } from "@/core/types";
import { randomFor } from "@/core/world/seed";

/** Chaque tirage a sa propre suite : recharger la page ne change jamais le sort. */
export const realmRandom = (seed: string, topic: string) => randomFor(seed, `realm-${topic}`);

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value)) + 0;
export const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

export function landOf({ lands }: Realm, id: ProvinceId): Land {
  const land = lands[id];
  if (!land) throw new Error(`Province inconnue : ${id}`);
  return land;
}

export function kingdomOf({ kingdoms }: Realm, id: KingdomId): Kingdom {
  const kingdom = kingdoms[id];
  if (!kingdom) throw new Error(`Royaume inconnu : ${id}`);
  return kingdom;
}

export const allLands = ({ lands }: Realm): readonly Land[] => Object.values(lands);
export const landsOf = (realm: Realm, id: KingdomId): readonly Land[] => allLands(realm).filter(({ ownerId }) => ownerId === id);
export const isStanding = ({ fallenWeek }: Kingdom): boolean => fallenWeek === null;
/** Royaumes encore debout, joueur compris. */
export const standingKingdoms = ({ kingdoms }: Realm): readonly Kingdom[] => Object.values(kingdoms).filter(isStanding);
export const foreignKingdoms = (realm: Realm): readonly Kingdom[] => standingKingdoms(realm).filter(({ id }) => id !== realm.playerId);

/** Qui tient réellement une province : l'occupant pendant une guerre, son propriétaire sinon. */
export const holderOf = ({ ownerId, occupierId }: Land): KingdomId | null => occupierId ?? ownerId;

/** Souverain d'un royaume. Pour le joueur, c'est celui de la dynastie, ou son régent. */
export function rulerOfKingdom({ realm, dynasty }: Campaign, id: KingdomId): Character {
  if (id === realm.playerId) return governorOf(dynasty);
  const { ruler, heir } = kingdomOf(realm, id);
  return (ruler ?? heir)!;
}

/* ---------- Voisinage ---------- */

export const linkBetween = (from: Land, to: ProvinceId) => from.links.find(({ id }) => id === to);

/** Terres qui touchent un royaume sans lui appartenir. */
export function borderLands(realm: Realm, id: KingdomId): readonly Land[] {
  const ids = new Set(landsOf(realm, id).flatMap(({ links }) => links.map((link) => link.id)));
  return [...ids].map((landId) => landOf(realm, landId)).filter(({ ownerId }) => ownerId !== id);
}

export const areNeighbours = (realm: Realm, a: KingdomId, b: KingdomId): boolean => borderLands(realm, a).some(({ ownerId }) => ownerId === b);

/** Royaumes à portée : voisins directs, ou séparés par une seule terre libre. */
export function nearKingdoms(realm: Realm, id: KingdomId): readonly KingdomId[] {
  const near = borderLands(realm, id);
  const beyond = near.filter(({ ownerId }) => ownerId === null).flatMap(({ links }) => links.map((link) => landOf(realm, link.id).ownerId));
  return [...new Set([...near.map(({ ownerId }) => ownerId), ...beyond])].filter((other): other is KingdomId => other !== null && other !== id);
}

const hopsCache = new WeakMap<Land["links"], ReadonlyMap<ProvinceId, number>>();

/** Nombre de frontières entre une province et toutes les autres. La carte ne change pas : le calcul est gardé. */
export function hopsIn({ lands }: Realm, start: ProvinceId): ReadonlyMap<ProvinceId, number> {
  const { links } = lands[start]!;
  const found = hopsCache.get(links);
  if (found) return found;
  const hops = new Map([[start, 0]]);
  for (const [id, distance] of hops) for (const link of lands[id]!.links) if (!hops.has(link.id)) hops.set(link.id, distance + 1);
  hopsCache.set(links, hops);
  return hops;
}

export const distanceToSeat = (realm: Realm, land: Land, id: KingdomId): number => hopsIn(realm, kingdomOf(realm, id).capitalId).get(land.id) ?? 9;

/* ---------- Traités et guerres ---------- */

export const involves = ({ parties }: Treaty, id: KingdomId): boolean => parties.includes(id);
export const activeTreaties = ({ treaties }: Realm, id?: KingdomId): readonly Treaty[] =>
  treaties.filter((treaty) => treaty.status === "active" && (id === undefined || involves(treaty, id)));
export const treatyBetween = ({ treaties }: Realm, a: KingdomId, b: KingdomId, ...kinds: readonly TreatyKind[]): Treaty | undefined =>
  treaties.find((treaty) => treaty.status === "active" && kinds.includes(treaty.kind) && involves(treaty, a) && involves(treaty, b));
export const otherParty = ({ parties: [a, b] }: Treaty, id: KingdomId): KingdomId => (a === id ? b : a);

export const overlordOf = ({ treaties }: Realm, id: KingdomId): KingdomId | null =>
  treaties.find(({ kind, status, parties }) => kind === "vassalage" && status === "active" && parties[1] === id)?.parties[0] ?? null;
export const vassalsOf = ({ treaties }: Realm, id: KingdomId): readonly KingdomId[] =>
  treaties.filter(({ kind, status, parties }) => kind === "vassalage" && status === "active" && parties[0] === id).map(({ parties }) => parties[1]);
export const alliesOf = (realm: Realm, id: KingdomId): readonly KingdomId[] =>
  activeTreaties(realm, id).filter(({ kind }) => kind === "alliance").map((treaty) => otherParty(treaty, id));

export const openWars = ({ wars }: Realm, id?: KingdomId): readonly War[] =>
  wars.filter((war) => war.end === null && (id === undefined || sideOf(war, id) !== null));
export function sideOf({ attackers, defenders }: War, id: KingdomId): "attacker" | "defender" | null {
  return attackers.includes(id) ? "attacker" : defenders.includes(id) ? "defender" : null;
}
export const warBetween = ({ wars }: Realm, a: KingdomId, b: KingdomId): War | undefined =>
  wars.find((war) => war.end === null && ((war.attackers.includes(a) && war.defenders.includes(b)) || (war.attackers.includes(b) && war.defenders.includes(a))));
export const areAtWar = (realm: Realm, a: KingdomId | null, b: KingdomId | null): boolean => a !== null && b !== null && a !== b && warBetween(realm, a, b) !== undefined;
export const enemiesOf = (realm: Realm, id: KingdomId): readonly KingdomId[] => [
  ...new Set(openWars(realm, id).flatMap((war) => (sideOf(war, id) === "attacker" ? war.defenders : war.attackers))),
];
/** Combattants du même côté d'une guerre en cours, ou même royaume. */
export const areComrades = (realm: Realm, a: KingdomId, b: KingdomId): boolean =>
  a === b || openWars(realm, a).some((war) => sideOf(war, a) === sideOf(war, b));

/* ---------- Armées ---------- */

export const allArmies = ({ armies }: Realm): readonly Army[] => Object.values(armies);
export const armiesOf = (realm: Realm, id: KingdomId): readonly Army[] => allArmies(realm).filter(({ kingdomId }) => kingdomId === id);
export const armiesIn = (realm: Realm, landId: ProvinceId): readonly Army[] => allArmies(realm).filter((army) => army.landId === landId);
export const unitsOf = (troops: Troops): readonly (readonly [UnitId, number])[] => (Object.entries(troops) as [UnitId, number][]).filter(([, men]) => men > 0);
export const menIn = (troops: Troops): number => sum(unitsOf(troops).map(([, men]) => men));
export const menOf = (realm: Realm, id: KingdomId): number => sum(armiesOf(realm, id).map(({ troops }) => menIn(troops)));
export const siegeAt = ({ sieges }: Realm, landId: ProvinceId) => sieges.find((siege) => siege.landId === landId);

/** Chef d'une armée : une personne de la cour de Nephar, ou un officier étranger. */
export function commanderOf({ realm, dynasty }: Campaign, { kingdomId, commanderId }: Pick<Army, "kingdomId" | "commanderId">): Character | null {
  if (!commanderId) return null;
  if (kingdomId === realm.playerId) return dynasty.characters[commanderId] ?? null;
  const { officers, ruler } = kingdomOf(realm, kingdomId);
  return officers.find(({ id }) => id === commanderId) ?? (ruler?.id === commanderId ? ruler : null);
}

export const governorOfLand = ({ dynasty }: Campaign, { governorId }: Land): Character | null => (governorId ? characterOf(dynasty, governorId) : null);

/* ---------- Statut ---------- */

export function statusOf(realm: Realm, id: ProvinceId): LandStatus {
  const { ownerId, occupierId, approach, integration, revoltSince } = landOf(realm, id);
  if (occupierId) return "occupied";
  if (revoltSince !== null) return "rebellious";
  if (siegeAt(realm, id)) return "contested";
  if (ownerId === null) return "neutral";
  if (approach === "autonomy" && integration < 100) return "autonomous";
  if (ownerId === realm.playerId) return "imperial";
  return kingdomOf(realm, ownerId).kind === "local" ? "independent" : "foreign";
}

export const isPlayerSeat = ({ capital }: Campaign, id: ProvinceId): boolean => capital.provinceId === id;
export const populationOfLand = (campaign: Campaign, land: Land): number => land.population + (isPlayerSeat(campaign, land.id) ? campaign.capital.population : 0);
export const thisWeek = ({ day }: Campaign): number => weekOf(day);
export const nameOfKingdom = (realm: Realm, id: KingdomId): string => kingdomOf(realm, id).name;

/** Le joueur connaît les forces exactes de ses proches, de ses ennemis et de ceux qu'il a fait observer. */
export function reportsOn({ realm, day }: Campaign, id: KingdomId): boolean {
  const { playerId } = realm;
  return id === playerId || kingdomOf(realm, id).knownUntil > weekOf(day) || realm.embassies.some(({ from, to, kind }) => from === playerId && to === id && kind === "embassy") || treatyBetween(realm, playerId, id, "alliance", "vassalage", "defensivePact") !== undefined || areAtWar(realm, playerId, id);
}
