import {
  alliesOf, allArmies, areAtWar, holderOf, kingdomOf, landOf, landsOf, menIn, relationStatus, reportsOn, standingKingdoms, vassalsOf, weeksToArrive, yieldOf,
} from "@/core/realm";
import type { Campaign, KingdomId, Land, ProvinceId, Realm, RelationStatus, ResourceId, SettlementId } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { describeMen, kingdomName } from "@/i18n/describeRealm";
import { powerColor } from "../config/allegiance";

export const MAP_MODES = ["political", "economic", "military", "diplomatic", "stability"] as const;
export type MapMode = (typeof MAP_MODES)[number];

/** Couleurs des plans, reprises par la légende. */
export const RESOURCE_COLORS: Readonly<Record<ResourceId, string>> = {
  gold: "#f0a81c", food: "#5f9a34", water: "#2486c8", stone: "#7d6a5a", influence: "#9a5bc4", crystals: "#1fc7b6",
};
export const RELATION_COLORS: Readonly<Record<RelationStatus, string>> = {
  friendly: "#2f8f4e", cooperative: "#7cb342", neutral: "#b9ad94", suspicious: "#e08a2c", hostile: "#c0392b", atWar: "#6d1420",
};
export const STABILITY_COLORS = { calm: "#2f8f4e", uneasy: "#d9b13b", restless: "#dd7426", revolt: "#a3202c" } as const;
export const MILITARY_COLORS = { own: "#e0a93a", ally: "#1fa39b", enemy: "#b3392a", other: "#6f7690" } as const;

export interface RealmPlan {
  id: KingdomId;
  name: string;
  color: string;
  status: "imperial" | "independent" | "foreign";
  /** Province où se lit son nom. */
  seat: ProvinceId;
  lands: readonly ProvinceId[];
}

export interface ArmyPlan {
  id: string;
  landId: ProvinceId;
  color: string;
  isOwn: boolean;
  isEnemy: boolean;
  men: string;
  /** Étapes, province actuelle comprise. */
  path: readonly ProvinceId[];
  /** Semaines jusqu'à l'arrivée ; nul au repos. */
  weeks: number | null;
  /** Rang parmi les armées de la même province. */
  slot: number;
}

export interface MapSign {
  landId: ProvinceId;
  kind: "siege" | "occupied" | "revolt" | "fort";
  /** Niveau d'un rempart. */
  level: number;
}

/** Tout ce que la carte doit montrer du royaume vivant, prêt à dessiner. */
export interface MapPlan {
  mode: MapMode;
  realms: readonly RealmPlan[];
  /** Teinte d'une province, hors plan politique. */
  washes: Readonly<Record<ProvinceId, { color: string; alpha: number }>>;
  /** Province tenue par un autre : hachures à la couleur de l'occupant, ou de la révolte. */
  hatches: Readonly<Record<ProvinceId, string>>;
  /** Couleur de celui qui tient chaque province, pour les fanions des villes. */
  flags: Readonly<Record<ProvinceId, string>>;
  armies: readonly ArmyPlan[];
  signs: readonly MapSign[];
  /** Routes de commerce entre deux villes. */
  routes: readonly { from: SettlementId; to: SettlementId; isOpen: boolean }[];
}

export const stabilityColor = ({ stability, revoltSince, occupierId }: Land): string =>
  revoltSince !== null || occupierId !== null ? STABILITY_COLORS.revolt : stability >= 60 ? STABILITY_COLORS.calm : stability >= 40 ? STABILITY_COLORS.uneasy : STABILITY_COLORS.restless;

const statusFor = (realm: Realm, id: KingdomId) => (id === realm.playerId ? "imperial" : kingdomOf(realm, id).kind === "local" ? "independent" : "foreign");

/** Couleur d'un royaume, la même sur la carte et dans tous les écrans. Nul : terre libre. */
export const kingdomColor = (realm: Realm, index: WorldIndex, id: KingdomId | null): string => (id ? powerColor(index.power(id), statusFor(realm, id)) : powerColor(undefined, "neutral"));

/** Une armée étrangère ne se voit que près de chez soi, chez un ami ou un ennemi, ou grâce à ses informateurs. */
function isSeen(campaign: Campaign, { kingdomId, landId }: { kingdomId: KingdomId; landId: ProvinceId }): boolean {
  const { realm } = campaign;
  const { playerId } = realm;
  const land = landOf(realm, landId);
  return reportsOn(campaign, kingdomId) || holderOf(land) === playerId || land.ownerId === playerId || land.links.some(({ id }) => landOf(realm, id).ownerId === playerId);
}

export function createMapPlan(campaign: Campaign, index: WorldIndex, mode: MapMode): MapPlan {
  const { realm } = campaign;
  const { playerId } = realm;
  const colorOf = (id: KingdomId | null) => kingdomColor(realm, index, id);
  const lands = Object.values(realm.lands);
  const kingdoms = standingKingdoms(realm);
  const friends = new Set([...alliesOf(realm, playerId), ...vassalsOf(realm, playerId)]);
  const relations = new Map(kingdoms.filter(({ id }) => id !== playerId).map(({ id }) => [id, relationStatus(campaign, playerId, id)]));

  const washOf = (land: Land): { color: string; alpha: number } | null => {
    const { ownerId } = land;
    const holder = holderOf(land);
    switch (mode) {
      case "political":
        return null;
      case "economic": {
        const own = ownerId === playerId ? (yieldOf(campaign, land).gold ?? 0) : 0;
        return { color: RESOURCE_COLORS[land.mainResource], alpha: Math.min(0.62, 0.2 + land.development * 0.07 + own * 0.006) };
      }
      case "military": {
        if (!holder) return null;
        const kind = holder === playerId ? "own" : areAtWar(realm, playerId, holder) ? "enemy" : friends.has(holder) ? "ally" : "other";
        return { color: MILITARY_COLORS[kind], alpha: 0.24 + land.fort * 0.06 };
      }
      case "diplomatic":
        return ownerId === null ? null : ownerId === playerId ? { color: MILITARY_COLORS.own, alpha: 0.4 } : { color: RELATION_COLORS[relations.get(ownerId)!], alpha: 0.46 };
      case "stability":
        return ownerId === null ? null : { color: stabilityColor(land), alpha: ownerId === playerId ? 0.5 : 0.3 };
    }
  };

  const slots = new Map<ProvinceId, number>();
  const armies = allArmies(realm)
    .filter((army) => isSeen(campaign, army))
    // Celles du joueur passent devant.
    .toSorted((a, b) => Number(b.kingdomId === playerId) - Number(a.kingdomId === playerId))
    .map((army): ArmyPlan => {
      const slot = slots.get(army.landId) ?? 0;
      slots.set(army.landId, slot + 1);
      const isOwn = army.kingdomId === playerId;
      return {
        id: army.id, landId: army.landId, color: colorOf(army.kingdomId), isOwn, isEnemy: areAtWar(realm, playerId, army.kingdomId), men: describeMen(campaign, army.kingdomId, menIn(army.troops)),
        path: army.route.length > 0 ? [army.landId, ...army.route] : [], weeks: army.route.length > 0 && isOwn ? weeksToArrive(realm, army) : null, slot,
      };
    });

  const besieged = new Set(realm.sieges.map(({ landId }) => landId));
  const signs = lands.flatMap((land): MapSign[] => [
    ...(besieged.has(land.id) ? [{ landId: land.id, kind: "siege" as const, level: 0 }] : []),
    ...(land.occupierId ? [{ landId: land.id, kind: "occupied" as const, level: 0 }] : []),
    ...(land.revoltSince !== null && (land.ownerId === playerId || mode === "stability") ? [{ landId: land.id, kind: "revolt" as const, level: 0 }] : []),
    ...(mode === "military" && land.fort > 0 && !besieged.has(land.id) ? [{ landId: land.id, kind: "fort" as const, level: land.fort }] : []),
  ]);

  return {
    mode,
    realms: kingdoms.map(({ id, capitalId }) => ({ id, name: kingdomName(realm, id), color: colorOf(id), status: statusFor(realm, id), seat: capitalId, lands: landsOf(realm, id).map((land) => land.id) })),
    washes: Object.fromEntries(lands.flatMap((land) => {
      const wash = washOf(land);
      return wash ? [[land.id, wash]] : [];
    })),
    hatches: Object.fromEntries(lands.flatMap((land) => (land.occupierId ? [[land.id, colorOf(land.occupierId)]] : land.revoltSince !== null ? [[land.id, STABILITY_COLORS.revolt]] : []))),
    flags: Object.fromEntries(lands.map((land) => [land.id, colorOf(holderOf(land))])),
    armies,
    signs,
    routes: mode === "economic" ? campaign.economy.routes.map(({ from, to, status }) => ({ from, to, isOpen: status === "active" })) : [],
  };
}
