import {
  activeTreaties, alliesOf, allArmies, areAtWar, haveContact, holderOf, involves, kingdomOf, landOf, landsOf, marchBoost, menIn, reportsOn, standingKingdoms, techsOf, trustBetween, vassalsOf, weeksToArrive,
} from "@/core/realm";
import { isKnownTile, depositState, isKnownLandmark, landsInSight, rarityOf, shareKnown, surveyedLands } from "@/core/exploration";
import { technology } from "@/core/research";
import { ageRank, monumentLands } from "@/core/ages";
import { greatHouses } from "@/core/families/houses";
import { activeUnions } from "@/core/lineage/unions";
import { coverageIn } from "@/core/intelligence";
import { blocsOf, influenceMap, standingOf } from "@/core/statecraft";
import { lawOf } from "@/core/summat";
import { accessTo } from "@/core/trade";
import type { BlocKind, Campaign, HouseKind, DepositId, DepositKind, DepositState, KingdomId, Land, LandmarkId, MarketAccess, Point, ProvinceId, Rarity, Realm, ResourceId, StandingId, SummatLaw, TreatyKind } from "@/core/types";
import type { TileLens, WorldIndex } from "@/core/world";
import { describeMen, kingdomName } from "@/i18n/describeRealm";
import { tileAt } from "@/core/world/hex";
import { powerColor } from "../config/allegiance";

export const MAP_MODES = ["political", "provinces", "economic", "military", "trade", "diplomatic", "influence", "intelligence", "technology", "terrain", "exploration"] as const;
export type MapMode = (typeof MAP_MODES)[number];
/** Lectures d'un même plan. La première est celle qui s'ouvre. */
export const MAP_FILTERS = {
  political: ["powers", "claims", "houses"],
  provinces: ["owners", "integration"],
  diplomatic: ["relations", "blocs", "treaties", "trust", "dynastic"],
  influence: ["leading", "yours", "contested"],
  intelligence: ["coverage", "operations"],
  military: ["control", "walls"],
  trade: ["all", "own", "foreign", "summat"],
  economic: ["production", "fertility", "water", "development", "resources", "stability", "summ"],
  technology: ["level", "arms", "ages"],
  terrain: ["land", "deposits"],
  exploration: ["knowledge"],
} as const satisfies Readonly<Record<MapMode, readonly string[]>>;
export type MapFilter = { [Mode in MapMode]: (typeof MAP_FILTERS)[Mode][number] }[MapMode];

/** Sortes de noms posés sur la carte, en plus de ceux des villes que chaque plan garde. */
export type NameKind = "kingdoms" | "provinces" | "regions" | "landmarks";
const RULERS: ReadonlySet<NameKind> = new Set(["kingdoms"]);
const GROUND: ReadonlySet<NameKind> = new Set(["kingdoms", "provinces"]);
const WILDS: ReadonlySet<NameKind> = new Set(["regions", "provinces", "landmarks"]);
/** Le plan politique ne nomme que les royaumes et les villes ; les provinces ont leur propre plan. */
export const MAP_NAMES: Readonly<Record<MapMode, ReadonlySet<NameKind>>> = {
  political: RULERS, diplomatic: RULERS, influence: RULERS, trade: RULERS, intelligence: RULERS, technology: RULERS, provinces: GROUND, economic: GROUND, military: GROUND, terrain: WILDS, exploration: WILDS,
};

/** Lectures du plan économique : les trois premières par case, le développement par province. */
export const ECONOMIC_LENSES = ["production", "fertility", "water", "development"] as const satisfies readonly (TileLens | "development")[];
export type EconomicLens = (typeof ECONOMIC_LENSES)[number];

/** Cinq teintes par lecture, de la plus pauvre à la plus riche. */
export const LENS_COLORS: Readonly<Record<EconomicLens, readonly string[]>> = {
  production: ["#e9dcc4", "#ecc37c", "#e39a45", "#bf6428", "#7f3414"],
  fertility: ["#eadcc0", "#cfcf8c", "#98b45c", "#578c3e", "#25592c"],
  water: ["#ece3d0", "#abd3d2", "#62abc6", "#2f74ab", "#1a4278"],
  development: ["#e9e0d6", "#c9b8d6", "#a083bd", "#74539c", "#452a6c"],
};
/** Peu de cases dépassent 70 : l'échelle s'étire là où les écarts comptent. */
const LENS_STEPS = [15, 32, 50, 68];
export const lensColor = (lens: EconomicLens, value: number): string => LENS_COLORS[lens][LENS_STEPS.filter((step) => value >= step).length]!;

/** Couleurs des plans, reprises par la légende. */
export const RESOURCE_COLORS: Readonly<Record<ResourceId, string>> = {
  gold: "#f0a81c", food: "#5f9a34", water: "#2486c8", stone: "#7d6a5a", influence: "#9a5bc4", crystals: "#1fc7b6",
};
/** Position de chaque cour envers Nephar, comme dans l'écran de diplomatie. */
export const STANDING_COLORS: Readonly<Record<StandingId, string>> = {
  allied: "#1f7a8c", partner: "#25a08d", dependent: "#8a5cc2", friendly: "#4f9a3f", neutral: "#b9ad94", tense: "#e0902c", rival: "#c0452b", hostile: "#6d1420",
};
export const BLOC_COLORS: Readonly<Record<BlocKind, string>> = { defensive: "#3f77c0", military: "#a83a2c", economic: "#d59a26", scientific: "#7a57c0", regional: "#2f8f74" };
export const CONTEST_COLORS = { contested: "#e07a2c", vulnerable: "#2fb0a2", settled: "#6f7690" } as const;
export const SPY_COLORS = { mission: "#2fb0a2", crisis: "#e07a2c", plot: "#b3392a" } as const;
export const STABILITY_COLORS = { calm: "#2f8f4e", uneasy: "#d9b13b", restless: "#dd7426", revolt: "#a3202c" } as const;
/** Une teinte par engagement, du plus fort au plus léger. */
export const TREATY_COLORS = { alliance: "#1f7a8c", vassalage: "#e0a93a", nonAggression: "#2f8f4e", trade: "#4b77c9", science: "#8a5cc2", truce: "#e08a2c", none: "#a59b86" } as const;
export type TreatyTone = keyof typeof TREATY_COLORS;
export const ACCESS_COLORS: Readonly<Record<MarketAccess, string>> = { home: "#e0a93a", open: "#2f9b8f", limited: "#dd8a2c", closed: "#a3202c" };
export const LAW_COLORS: Readonly<Record<SummatLaw, string>> = { legal: "#2f9b6f", restricted: "#a5b84a", controlled: "#e0a93a", illegal: "#cf5a35", prohibited: "#8a1f2c" };
export const CLAIM_COLORS = { yours: "#e0a93a", against: "#b3392a", others: "#8a7fb8" } as const;
/** Une teinte par sorte de maison, la même que sur son blason. */
export const HOUSE_COLORS: Readonly<Record<Exclude<HouseKind, "royal">, string>> = { noble: "#6d3a7c", merchant: "#b0741c", military: "#8d2430", religious: "#1f7b78", political: "#35507e", provincial: "#5d7a2c", scholarly: "#3c5a9a", rising: "#c0612f" };
export const DYNASTIC_COLORS = { union: "#c8512f", royal: "#8a3f86", claim: "#4b77c9", noble: "#2b9690", none: "#a59b86" } as const;
export type DynasticTone = keyof typeof DYNASTIC_COLORS;
export const AGE_COLORS = ["#cdbd9b", "#d8a860", "#c98436", "#a85a34", "#8a4a7a", "#4d5fa8", "#2fb0a2"] as const;
export const KNOWLEDGE_COLORS = { surveyed: "#2f8f74", glimpsed: "#d9a03b", unknown: "#24264a" } as const;
export const SCALE_COLORS = { walls: ["#cdbd9b", "#d7a35a", "#b9713a", "#8c4327", "#5a2018"], trust: ["#8f2a22", "#cf7a3a", "#cbbd97", "#79a77a", "#23775f"], influence: ["#d9cfb8", "#e8cf8a", "#e0a93a", "#c17a1f", "#7d4a12"], coverage: ["#34375c", "#3f5f86", "#3f8ba0", "#4fb8a8", "#a5ead0"], science: ["#ded4ee", "#b7a4dd", "#8a71c4", "#5d47a3", "#35237a"], arms: ["#ecd3c6", "#dda183", "#c46a4a", "#96392a", "#5f1a1a"] } as const;
export const HIDDEN_COLOR = "#34375c";
const SCIENCE_STEPS = [5, 11, 19, 30];
const ARMS_STEPS = [2, 4, 7, 12];
const INFLUENCE_STEPS = [5, 15, 30, 50];
const COVERAGE_STEPS = [1, 15, 35, 60];
const INTEGRATION_STEPS = [20, 45, 70, 95];
const TRUST_STEPS = [25, 42, 58, 75];
const stepOf = (steps: readonly number[], value: number) => steps.filter((step) => value >= step).length;
const TONE_OF: Readonly<Partial<Record<TreatyKind, TreatyTone>>> = { alliance: "alliance", defensivePact: "alliance", vassalage: "vassalage", nonAggression: "nonAggression", marriage: "nonAggression", militaryAccess: "nonAggression", passage: "nonAggression", trade: "trade", science: "science", truce: "truce" };
/** Engagement le plus fort entre deux royaumes. */
export function treatyTone({ realm }: Pick<Campaign, "realm">, id: KingdomId): TreatyTone {
  const held = new Set(activeTreaties(realm, realm.playerId).filter((treaty) => involves(treaty, id)).map(({ kind }) => TONE_OF[kind]));
  return (Object.keys(TREATY_COLORS) as TreatyTone[]).find((tone) => held.has(tone)) ?? "none";
}
/** Lien de famille le plus fort avec une cour étrangère : couronnes unies, mariage royal, droit du sang, mariage noble. */
export function dynasticTone(campaign: Campaign, id: KingdomId): DynasticTone {
  const { lineage, dynasty } = campaign;
  if (activeUnions(campaign).some(({ kingdomId }) => kingdomId === id)) return "union";
  const marriages = lineage.marriages.filter(({ kingdomId, personId, partnerId }) => kingdomId === id && [personId, partnerId].every((who) => dynasty.characters[who]?.deathWeek === null));
  if (marriages.some(({ isRoyal }) => isRoyal)) return "royal";
  if (Object.values(dynasty.characters).some(({ royal, deathWeek, life }) => royal && deathWeek === null && life?.blood?.kingdomId === id && !life.blood.renounced)) return "claim";
  return marriages.length > 0 ? "noble" : "none";
}
const ARMS_BRANCHES = new Set(["military", "arms", "armoured"]);
/** Ce que l'on sait du savoir d'un royaume ; nul sans relations ni informateurs. */
export function knownScience(campaign: Campaign, id: KingdomId): { total: number; arms: number } | null {
  const { realm } = campaign;
  if (id !== realm.playerId && !reportsOn(campaign, id) && !haveContact(realm, realm.playerId, id)) return null;
  const techs = techsOf(campaign, id);
  return { total: techs.length, arms: techs.filter((tech) => ARMS_BRANCHES.has(technology(tech).branch)).length };
}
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

/** Un gisement connu du joueur, prêt à dessiner. */
export interface DepositPlan {
  id: DepositId;
  kind: DepositKind;
  landId: ProvinceId;
  position: Point;
  rarity: Rarity;
  richness: number;
  state: Exclude<DepositState, "undiscovered">;
}

/** Une province prise porte les couleurs de l'occupant ; assiégée, celles de l'assaillant ; révoltée, le rouge des révoltes. */
export interface HatchPlan {
  color: string;
  kind: "occupied" | "contested" | "revolt";
}

export interface MapSign {
  landId: ProvinceId;
  kind: "siege" | "occupied" | "revolt" | "fort" | "monument";
  /** Niveau d'un rempart, ou nombre de monuments. */
  level: number;
}

/** Tout ce que la carte doit montrer du royaume vivant, prêt à dessiner. */
export interface MapPlan {
  mode: MapMode;
  filter: MapFilter;
  /** Les gisements tiennent la vedette : symboles entiers et noms écartés. */
  showsDeposits: boolean;
  /** Lecture économique posée case par case, s'il y en a une. */
  lens: TileLens | null;
  realms: readonly RealmPlan[];
  /** Teinte d'une province, hors plan politique. */
  washes: Readonly<Record<ProvinceId, { color: string; alpha: number }>>;
  hatches: Readonly<Record<ProvinceId, HatchPlan>>;
  /** Couleur de celui qui tient chaque province, pour les fanions des villes. */
  flags: Readonly<Record<ProvinceId, string>>;
  armies: readonly ArmyPlan[];
  signs: readonly MapSign[];
  deposits: readonly DepositPlan[];
  /** Provinces jamais parcourues : des richesses rares peuvent s'y cacher. */
  unsurveyed: readonly ProvinceId[];
  hiddenLandmarks: ReadonlySet<LandmarkId>;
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

export function createMapPlan(campaign: Campaign, index: WorldIndex, mode: MapMode, filter: MapFilter = MAP_FILTERS[mode][0]): MapPlan {
  const { realm } = campaign;
  const { playerId } = realm;
  const colorOf = (id: KingdomId | null) => kingdomColor(realm, index, id);
  const lands = Object.values(realm.lands);
  const kingdoms = standingKingdoms(realm);
  const friends = new Set([...alliesOf(realm, playerId), ...vassalsOf(realm, playerId)]);
  const inSight = landsInSight(campaign);
  const surveyed = surveyedLands(campaign);
  const science = new Map(mode === "technology" ? kingdoms.map(({ id }) => [id, knownScience(campaign, id)] as const) : []);
  const standings = new Map(mode === "diplomatic" ? kingdoms.filter(({ id }) => id !== playerId).map(({ id }) => [id, standingOf(campaign, playerId, id).id]) : []);
  const influence = mode === "influence" ? influenceMap(campaign) : null;
  const spied = new Set(campaign.intelligence.missions.map(({ targetId }) => targetId));
  const angry = new Set(campaign.intelligence.crises.map(({ kingdomId }) => kingdomId));
  const seats = new Map(filter === "houses" ? greatHouses(campaign.families).flatMap(({ kind, holdings }) => (holdings ?? []).map(({ landId }) => [landId, kind as Exclude<HouseKind, "royal">] as const)) : []);
  const ties = new Map(filter === "dynastic" ? kingdoms.filter(({ id }) => id !== playerId).map(({ id }) => [id, dynasticTone(campaign, id)] as const) : []);
  const monuments = mode === "political" ? monumentLands(campaign) : new Map<ProvinceId, number>();
  const plotted = new Set(campaign.intelligence.plots.filter(({ known }) => known).map(({ landId }) => landId));

  const washOf = (land: Land): { color: string; alpha: number } | null => {
    const { ownerId } = land;
    const holder = holderOf(land);
    switch (mode) {
      case "political": {
        if (filter === "houses") { const kind = seats.get(land.id); return kind ? { color: HOUSE_COLORS[kind], alpha: 0.62 } : null; }
        if (filter !== "claims" || land.claims.length === 0) return null;
        const isMine = ownerId === playerId;
        return { color: CLAIM_COLORS[isMine ? "against" : land.claims.includes(playerId) ? "yours" : "others"], alpha: 0.5 };
      }
      case "provinces":
        if (filter === "integration") return ownerId === null ? null : { color: SCALE_COLORS.trust[stepOf(INTEGRATION_STEPS, land.integration)]!, alpha: 0.58 };
        // Deux provinces voisines d'un même royaume se distinguent par leur trait ; la teinte dit à qui elles sont.
        return { color: colorOf(ownerId), alpha: ownerId === null ? 0.16 : 0.4 };
      case "terrain":
        return null;
      case "trade":
        // Le plan du Summat dit d'abord où la loi le laisse entrer.
        if (filter === "summat") return ownerId === null ? null : ownerId === playerId ? { color: ACCESS_COLORS.home, alpha: 0.24 } : { color: LAW_COLORS[lawOf(campaign, ownerId)], alpha: 0.46 };
        return ownerId === null ? null : { color: ACCESS_COLORS[accessTo(campaign, ownerId)], alpha: ownerId === playerId ? 0.3 : 0.22 };
      case "exploration":
        return surveyed.has(land.id) ? { color: KNOWLEDGE_COLORS.surveyed, alpha: 0.32 } : { color: KNOWLEDGE_COLORS[shareKnown(campaign, land.id) > 0 ? "glimpsed" : "unknown"], alpha: 0.36 };
      case "technology": {
        if (ownerId === null) return null;
        const known = science.get(ownerId);
        if (!known) return { color: HIDDEN_COLOR, alpha: 0.42 };
        if (filter === "ages") return { color: AGE_COLORS[ageRank(campaign, ownerId) - 1]!, alpha: 0.62 };
        return filter === "arms" ? { color: SCALE_COLORS.arms[stepOf(ARMS_STEPS, known.arms)]!, alpha: 0.6 } : { color: SCALE_COLORS.science[stepOf(SCIENCE_STEPS, known.total)]!, alpha: 0.6 };
      }
      case "economic":
        if (filter === "resources") return { color: RESOURCE_COLORS[land.mainResource], alpha: 0.2 };
        if (filter === "stability") return ownerId === null ? null : { color: stabilityColor(land), alpha: ownerId === playerId ? 0.5 : 0.3 };
        return filter === "development" ? { color: lensColor("development", land.development * 20), alpha: 0.7 } : null;
      case "military": {
        // Hors de vue, on ne sait que ce que disent les cartes.
        if (!inSight.has(land.id) && holder !== playerId) return { color: "#1d1f3d", alpha: 0.36 };
        if (filter === "walls") return holder === null && land.fort === 0 ? null : { color: SCALE_COLORS.walls[Math.min(4, land.fort)]!, alpha: 0.55 };
        if (!holder) return null;
        const kind = holder === playerId ? "own" : areAtWar(realm, playerId, holder) ? "enemy" : friends.has(holder) ? "ally" : "other";
        return { color: MILITARY_COLORS[kind], alpha: 0.24 + land.fort * 0.06 };
      }
      case "influence": {
        const view = influence!.get(land.id);
        const [first] = view?.shares ?? [];
        if (!view || !first) return null;
        if (filter === "yours") return { color: SCALE_COLORS.influence[stepOf(INFLUENCE_STEPS, view.shares.find(({ id }) => id === playerId)?.share ?? 0)]!, alpha: 0.6 };
        if (filter === "contested") return { color: CONTEST_COLORS[view.contested ? "contested" : view.vulnerable ? "vulnerable" : "settled"], alpha: view.contested || view.vulnerable ? 0.58 : 0.16 };
        return { color: colorOf(first.id), alpha: 0.12 + Math.min(0.5, first.share / 150) };
      }
      case "intelligence":
        if (filter === "operations") {
          if (plotted.has(land.id)) return { color: SPY_COLORS.plot, alpha: 0.6 };
          return ownerId !== null && ownerId !== playerId && (angry.has(ownerId) || spied.has(ownerId)) ? { color: SPY_COLORS[angry.has(ownerId) ? "crisis" : "mission"], alpha: 0.5 } : null;
        }
        if (ownerId === null) return null;
        return ownerId === playerId ? { color: MILITARY_COLORS.own, alpha: 0.3 } : { color: SCALE_COLORS.coverage[stepOf(COVERAGE_STEPS, coverageIn(campaign, ownerId))]!, alpha: 0.55 };
      case "diplomatic":
        if (ownerId === null) return null;
        if (filter === "blocs") { const [bloc] = blocsOf(campaign, ownerId); return bloc ? { color: BLOC_COLORS[bloc.kind], alpha: 0.55 } : null; }
        if (ownerId === playerId) return { color: MILITARY_COLORS.own, alpha: 0.4 };
        if (filter === "dynastic") return { color: DYNASTIC_COLORS[ties.get(ownerId) ?? "none"], alpha: ties.get(ownerId) === "none" ? 0.3 : 0.56 };
        if (filter === "treaties") return { color: TREATY_COLORS[treatyTone(campaign, ownerId)], alpha: 0.48 };
        return filter === "trust" ? { color: SCALE_COLORS.trust[stepOf(TRUST_STEPS, trustBetween(realm, playerId, ownerId))]!, alpha: 0.55 } : { color: STANDING_COLORS[standings.get(ownerId)!], alpha: 0.5 };
    }
  };

  const slots = new Map<ProvinceId, number>();
  const armies = allArmies(realm)
    // Le plan politique ne garde que ce qui touche le joueur : ses armées et celles de ses ennemis.
    .filter((army) => isSeen(campaign, army) && (mode !== "political" || army.kingdomId === playerId || areAtWar(realm, playerId, army.kingdomId)))
    // Celles du joueur passent devant.
    .toSorted((a, b) => Number(b.kingdomId === playerId) - Number(a.kingdomId === playerId))
    .map((army): ArmyPlan => {
      const slot = slots.get(army.landId) ?? 0;
      slots.set(army.landId, slot + 1);
      const isOwn = army.kingdomId === playerId;
      return {
        id: army.id, landId: army.landId, color: colorOf(army.kingdomId), isOwn, isEnemy: areAtWar(realm, playerId, army.kingdomId), men: describeMen(campaign, army.kingdomId, menIn(army.troops)),
        path: army.route.length > 0 ? [army.landId, ...army.route] : [], weeks: army.route.length > 0 && isOwn ? weeksToArrive(realm, army, marchBoost(campaign, army)) : null, slot,
      };
    });

  const besiegers = new Map(realm.sieges.map((siege) => [siege.landId, siege.attackerId]));
  const besieged = new Set(besiegers.keys());
  const signs = lands.flatMap((land): MapSign[] => [
    ...(besieged.has(land.id) ? [{ landId: land.id, kind: "siege" as const, level: 0 }] : []),
    ...(land.occupierId ? [{ landId: land.id, kind: "occupied" as const, level: 0 }] : []),
    ...(land.revoltSince !== null && (land.ownerId === playerId || filter === "stability") ? [{ landId: land.id, kind: "revolt" as const, level: 0 }] : []),
    ...(mode === "military" && land.fort > 0 && !besieged.has(land.id) ? [{ landId: land.id, kind: "fort" as const, level: land.fort }] : []),
    ...(monuments.has(land.id) ? [{ landId: land.id, kind: "monument" as const, level: monuments.get(land.id)! }] : []),
  ]);

  return {
    mode,
    filter,
    showsDeposits: filter === "resources" || filter === "deposits" || filter === "summ",
    lens: mode === "economic" && (filter === "production" || filter === "fertility" || filter === "water") ? filter : null,
    realms: kingdoms.map(({ id, capitalId }) => ({ id, name: kingdomName(realm, id), color: colorOf(id), status: statusFor(realm, id), seat: capitalId, lands: landsOf(realm, id).map((land) => land.id) })),
    washes: Object.fromEntries(lands.flatMap((land) => {
      const wash = washOf(land);
      return wash ? [[land.id, wash]] : [];
    })),
    hatches: Object.fromEntries(lands.flatMap((land): [ProvinceId, HatchPlan][] => {
      const besieger = besiegers.get(land.id);
      if (land.occupierId) return [[land.id, { color: colorOf(land.occupierId), kind: "occupied" }]];
      if (besieger) return [[land.id, { color: colorOf(besieger), kind: "contested" }]];
      return land.revoltSince !== null ? [[land.id, { color: STABILITY_COLORS.revolt, kind: "revolt" }]] : [];
    })),
    flags: Object.fromEntries(lands.map((land) => [land.id, colorOf(holderOf(land))])),
    armies,
    signs,
    deposits: lands.flatMap(({ id: landId }) => index.depositsOf(landId).flatMap((deposit): DepositPlan[] => {
      const { id, kind, position, richness } = deposit;
      const state = depositState(campaign, surveyed, deposit);
      return state === "undiscovered" || (filter === "summ" && kind !== "crystals") || !isKnownTile(campaign.exploration, tileAt(position.x, position.y)) ? [] : [{ id, kind, landId, position, richness, rarity: rarityOf(deposit), state }];
    })),
    unsurveyed: filter === "summ" ? [] : lands.filter(({ id }) => !surveyed.has(id)).map(({ id }) => id),
    hiddenLandmarks: new Set(lands.flatMap(({ id }) => index.landmarksOf(id).filter((landmark) => !isKnownLandmark(surveyed, landmark)).map((landmark) => landmark.id))),
  };
}
