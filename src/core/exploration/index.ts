import { note } from "@/core/journal";
import { editRealm, report } from "@/core/realm/edit";
import { activeTreaties, kingdomOf, landOf, otherParty, thisWeek } from "@/core/realm/query";
import type { Campaign, Deposit, DepositId, DepositKind, DepositState, Exploration, Landmark, LandmarkKind, MineralId, ProvinceId, Rarity, ResourceId } from "@/core/types";
import { TILE_COUNT } from "@/core/world/hex";
import { BLANK_MAP, chart, landsInSight, shoreOf } from "./fog";
import { placeMysteries } from "./mysteries";

export * from "./expeditions";
export * from "./explorers";
export * from "./fog";
export * from "./mysteries";
export * from "./sites";
export * from "./spoils";
export * from "./targets";
export * from "./works";

/*
 * Ce que le joueur sait du monde. Le relief, l'eau et les frontières sont connus de tous ;
 * les richesses rares et les lieux cachés d'une province apparaissent quand elle est parcourue.
 */

/** Richesses que l'on ne voit pas depuis une route. */
const HIDDEN_DEPOSITS: ReadonlySet<DepositKind> = new Set(["crystals", "obsidian", "sanctum"]);
const HIDDEN_LANDMARKS: ReadonlySet<LandmarkKind> = new Set(["ruins", "monolith", "crystalField"]);

/** Ressource du royaume à laquelle chaque gisement se rattache : il n'y a pas d'autre réserve. */
export const RESOURCE_OF: Readonly<Record<DepositKind, ResourceId>> = {
  sandstone: "stone", obsidian: "stone", gold: "gold", salt: "gold", crystals: "crystals", grain: "food", water: "water", sanctum: "influence",
};

/** Tout ce qui a été parcouru un jour, armées du moment comprises. */
export const surveyedLands = (campaign: Campaign): ReadonlySet<ProvinceId> => new Set([...campaign.exploration.surveyed, ...landsInSight(campaign)]);

/** Une ambassade ou un accord ouvre la route d'une capitale étrangère. */
const visitedSeats = ({ realm }: Campaign): readonly ProvinceId[] =>
  activeTreaties(realm, realm.playerId).filter(({ kind }) => kind !== "truce" && kind !== "reparations").map((treaty) => kingdomOf(realm, otherParty(treaty, realm.playerId)).capitalId);

/** Note les provinces parcourues cette semaine. Une découverte ne se perd plus. */
export function advanceExploration(campaign: Campaign): Campaign {
  const { realm, day, atlas } = campaign;
  const inSight = landsInSight(campaign);
  const surveyed = new Set(campaign.exploration.surveyed);
  const found = [...inSight].filter((id) => !surveyed.has(id));
  const watched = chart(campaign.exploration, [...inSight].flatMap((id) => shoreOf(atlas, id)), day, null, "patrol");
  const visited = chart(watched.exploration, visitedSeats(campaign).flatMap((id) => shoreOf(atlas, id)), day, null, "envoy");
  const { exploration } = visited;
  let next = exploration === campaign.exploration ? campaign : { ...campaign, exploration };
  if (visited.charted > 0) next = note(next, "landsCharted", { params: { tiles: visited.charted }, tone: "good" });
  if (found.length === 0) return next;
  next = { ...next, exploration: { ...exploration, surveyed: [...exploration.surveyed, ...found] } };
  return editRealm(next, report(realm, thisWeek(campaign), "surveyed", "events", { tone: "good", landId: found[0]!, detail: String(found.length) }));
}

const blank = (campaign: Omit<Campaign, "realm">, surveyed: readonly ProvinceId[], exhausted: readonly DepositId[] = []): Exploration => ({
  nextId: 1, tiles: BLANK_MAP, records: [], surveyed, exhausted, expeditions: [], discoveries: [], mines: [], mysteries: placeMysteries(campaign.atlas, campaign.worldSeed), journeys: {},
});

/** Avant le premier regard : une carte blanche. */
export const unexplored = (campaign: Omit<Campaign, "realm" | "exploration">): Exploration => blank(campaign as Omit<Campaign, "realm">, []);

/** Première connaissance : Memphis et ce que l'on voit de ses murs. */
export function beginExploration(campaign: Campaign): Campaign {
  const lands = [...landsInSight(campaign)];
  const { exploration } = chart(campaign.exploration, lands.flatMap((id) => shoreOf(campaign.atlas, id)), campaign.day, null, "home");
  return { ...campaign, exploration: { ...exploration, surveyed: lands } };
}

/**
 * Partie d'avant le brouillard. Tout ce que l'empire tient, a parcouru, côtoie ou visite reste connu ;
 * si l'ancienne carte montrait le monde entier, seules les terres lointaines redeviennent à découvrir.
 */
export function shroudWorld(campaign: Campaign): Campaign {
  const { realm, atlas, day } = campaign;
  const old = campaign.exploration as Pick<Exploration, "surveyed" | "exhausted">;
  const total = Object.keys(realm.lands).length;
  const sight = [...landsInSight(campaign)];
  const near = [...new Set([...sight, ...sight.flatMap((id) => landOf(realm, id).links.map((link) => link.id)), ...visitedSeats(campaign)])];
  const surveyed = old.surveyed.length < total * 0.9 ? [...new Set([...old.surveyed, ...sight])] : near;
  const { exploration } = chart(blank(campaign, surveyed, old.exhausted), [...new Set([...near, ...surveyed])].flatMap((id) => shoreOf(atlas, id)), day, null, "archive");
  return { ...campaign, exploration };
}

export function isSoundExploration(exploration: Exploration | undefined, { realm }: Pick<Campaign, "realm">, format = 6): boolean {
  if (!exploration || !Array.isArray(exploration.surveyed) || !Array.isArray(exploration.exhausted)) return false;
  if (!exploration.surveyed.every((id) => id in realm.lands)) return false;
  if (format < 6) return true;
  const { tiles, records, expeditions, discoveries, mines, mysteries } = exploration;
  return (
    [records, expeditions, discoveries, mines, mysteries].every(Array.isArray) && Array.isArray(tiles) && tiles.length === TILE_COUNT && tiles.every((rank) => Number.isInteger(rank) && rank >= 0 && rank <= records.length) &&
    expeditions.every(({ path, arrivals, step }) => path.length > 0 && path.length === arrivals.length && step < path.length)
  );
}

/** Un gisement qui fait vivre toute une province est connu de tous. */
export const isKnownDeposit = (campaign: Campaign, surveyed: ReadonlySet<ProvinceId>, { kind, provinceId }: Pick<Deposit, "kind" | "provinceId">): boolean =>
  !HIDDEN_DEPOSITS.has(kind) || surveyed.has(provinceId) || landOf(campaign.realm, provinceId).mainResource === RESOURCE_OF[kind];

export function depositState(campaign: Campaign, surveyed: ReadonlySet<ProvinceId>, deposit: Deposit): DepositState {
  if (!isKnownDeposit(campaign, surveyed, deposit)) return "undiscovered";
  if (campaign.exploration.exhausted.includes(deposit.id)) return "exhausted";
  const { ownerId, development } = landOf(campaign.realm, deposit.provinceId);
  return ownerId !== null && development >= 1 ? "active" : "discovered";
}

export const isKnownLandmark = (surveyed: ReadonlySet<ProvinceId>, { kind, provinceId }: Pick<Landmark, "kind" | "provinceId">): boolean =>
  !HIDDEN_LANDMARKS.has(kind) || surveyed.has(provinceId);

/** Part du monde parcourue, de 0 à 1. */
export const surveyShare = (campaign: Campaign, surveyed = surveyedLands(campaign)): number => surveyed.size / Object.keys(campaign.realm.lands).length;

/* ---------- Valeur d'un gisement ---------- */

const RARITY: Readonly<Record<DepositKind, number>> = { sandstone: 0, grain: 0, water: 1, salt: 1, gold: 1, obsidian: 2, sanctum: 2, crystals: 2 };
const RARITIES: readonly Rarity[] = ["common", "uncommon", "rare", "legendary"];

/** Rareté du minerai, un cran plus haut pour une veine exceptionnelle. */
export const rarityOf = ({ kind, richness }: Pick<Deposit, "kind" | "richness">): Rarity => RARITIES[RARITY[kind] + (richness >= 80 ? 1 : 0)]!;

/** Facilité d'extraction de 0 à 100 : une veine riche dans une gorge vaut moins qu'une veine moyenne au bord d'une route. */
export function extractionPotential({ richness }: Pick<Deposit, "richness">, { landform, features, water }: { landform: string; features: { road: boolean }; water: number }): number {
  const access = landform === "mountains" ? 0.55 : landform === "canyon" ? 0.65 : landform === "hills" || landform === "plateau" ? 0.85 : 1;
  return Math.round(Math.min(100, richness * access + (features.road ? 12 : 0) + (water > 40 ? 6 : 0)));
}

export const isMineralDeposit = (kind: DepositKind): kind is MineralId => kind !== "grain" && kind !== "water" && kind !== "sanctum";
