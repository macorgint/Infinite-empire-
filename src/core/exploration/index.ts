import { editRealm, report } from "@/core/realm/edit";
import { armiesOf, holderOf, landOf, thisWeek } from "@/core/realm/query";
import type { Campaign, Deposit, DepositKind, DepositState, Exploration, Landmark, LandmarkKind, MineralId, ProvinceId, Rarity, ResourceId, Visibility } from "@/core/types";

/*
 * Ce que le joueur sait du monde. Le relief, l'eau et les frontières sont connus de tous ;
 * les richesses rares et les lieux cachés d'une province apparaissent quand elle est parcourue.
 */

export const UNEXPLORED: Exploration = { charted: null, surveyed: [], exhausted: [] };

/** Richesses que l'on ne voit pas depuis une route. */
const HIDDEN_DEPOSITS: ReadonlySet<DepositKind> = new Set(["crystals", "obsidian", "sanctum"]);
const HIDDEN_LANDMARKS: ReadonlySet<LandmarkKind> = new Set(["ruins", "monolith", "crystalField"]);

/** Ressource du royaume à laquelle chaque gisement se rattache : il n'y a pas d'autre réserve. */
export const RESOURCE_OF: Readonly<Record<DepositKind, ResourceId>> = {
  sandstone: "stone", obsidian: "stone", gold: "gold", salt: "gold", crystals: "crystals", grain: "food", water: "water", sanctum: "influence",
};

const ownLands = ({ realm }: Campaign) => Object.values(realm.lands).filter((land) => land.ownerId === realm.playerId || holderOf(land) === realm.playerId);

/** Provinces que les hommes du joueur parcourent en ce moment : les siennes, leurs voisines, celles de ses armées. */
export function landsInSight(campaign: Campaign): ReadonlySet<ProvinceId> {
  const { realm } = campaign;
  const seen = new Set<ProvinceId>();
  for (const { id, links } of ownLands(campaign)) {
    seen.add(id);
    for (const link of links) seen.add(link.id);
  }
  for (const { landId, troops } of armiesOf(realm, realm.playerId)) {
    seen.add(landId);
    // Des éclaireurs regardent aussi par-delà la frontière.
    if ((troops.scouts ?? 0) > 0) for (const link of landOf(realm, landId).links) seen.add(link.id);
  }
  return seen;
}

/** Tout ce qui a été parcouru un jour, armées du moment comprises. */
export const surveyedLands = (campaign: Campaign): ReadonlySet<ProvinceId> => new Set([...campaign.exploration.surveyed, ...landsInSight(campaign)]);

export function visibilityOf({ exploration }: Campaign, inSight: ReadonlySet<ProvinceId>, id: ProvinceId): Visibility {
  if (inSight.has(id)) return "visible";
  return exploration.charted === null || exploration.charted.includes(id) ? "discovered" : "unknown";
}

/** Note les provinces parcourues cette semaine. Une découverte ne se perd plus. */
export function advanceExploration(campaign: Campaign): Campaign {
  const { exploration, realm } = campaign;
  const known = new Set(exploration.surveyed);
  const found = [...landsInSight(campaign)].filter((id) => !known.has(id));
  if (found.length === 0) return campaign;
  const { charted } = exploration;
  const next: Campaign = {
    ...campaign,
    exploration: { ...exploration, surveyed: [...exploration.surveyed, ...found], charted: charted && [...new Set([...charted, ...found])] },
  };
  return editRealm(next, report(realm, thisWeek(campaign), "surveyed", "events", { tone: "good", landId: found[0]!, detail: String(found.length) }));
}

/** Première connaissance : Memses et ce que l'on voit de ses murs. */
export const beginExploration = (campaign: Campaign): Campaign => ({ ...campaign, exploration: { ...campaign.exploration, surveyed: [...landsInSight(campaign)] } });

/** Une partie d'avant l'exploration garde tout ce que la carte montrait déjà. */
export const fullExploration = (campaign: Campaign): Campaign => ({ ...campaign, exploration: { ...UNEXPLORED, surveyed: Object.keys(campaign.realm.lands) } });

export function isSoundExploration(exploration: Exploration | undefined, { realm }: Pick<Campaign, "realm">): boolean {
  if (!exploration || !Array.isArray(exploration.surveyed) || !Array.isArray(exploration.exhausted)) return false;
  const isLand = (id: ProvinceId) => id in realm.lands;
  return exploration.surveyed.every(isLand) && (exploration.charted === null || (Array.isArray(exploration.charted) && exploration.charted.every(isLand)));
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
