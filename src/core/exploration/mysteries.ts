import { hexDistance } from "@/core/world/hex";
import type { Atlas, Boons, Campaign, LandmarkKind, Mystery, MysteryChoice, MysteryId, MysteryStage, ResourceAmounts } from "@/core/types";
import { randomFor } from "@/core/world/seed";

export interface MysteryOutcome {
  gain: ResourceAmounts;
  boons: Boons;
  insight: number;
  prestige: number;
}
export interface MysteryDefinition {
  id: MysteryId;
  /** Lieux du monde qui peuvent l'abriter, du plus juste au moins juste. */
  homes: readonly LandmarkKind[];
  choices: Readonly<Record<MysteryChoice, MysteryOutcome>>;
}

const outcome = (boons: Boons, insight: number, prestige: number, gain: ResourceAmounts = {}): MysteryOutcome => ({ boons, insight, prestige, gain });

/** Six mystères, chacun posé sur un vrai lieu de la carte. L'exploiter, le garder ou l'étudier ne donnent pas la même chose. */
export const MYSTERIES: readonly MysteryDefinition[] = [
  {
    id: "buriedComplex", homes: ["ruins", "basin", "monolith"],
    choices: { exploit: outcome({ stone: 14, refining: 5 }, 20, 6, { stone: 600 }), preserve: outcome({ influence: 1.5, culture: 8 }, 40, 25), study: outcome({ research: 8 }, 150, 12) },
  },
  {
    id: "ancientEngine", homes: ["crystalField", "volcano", "crater"],
    choices: { exploit: outcome({ refining: 12, crystals: 1.5 }, 30, 8), preserve: outcome({ influence: 1, prosperity: 6 }, 50, 18), study: outcome({ research: 10 }, 180, 12) },
  },
  {
    id: "sunkenCity", homes: ["canyon", "crater", "mesa", "basin"],
    choices: { exploit: outcome({ housing: 1_500, gold: 12 }, 20, 10, { gold: 700 }), preserve: outcome({ culture: 12, stability: 5 }, 40, 28), study: outcome({ waterEfficiency: 6, water: 15, research: 4 }, 110, 14) },
  },
  {
    id: "silentMonument", homes: ["monolith", "ruins", "mesa"],
    choices: { exploit: outcome({ stone: 10, crystals: 1 }, 20, 4, { crystals: 40 }), preserve: outcome({ influence: 2, stability: 4 }, 40, 32), study: outcome({ expeditionSafety: 10, expeditionSpeed: 8, research: 4 }, 120, 12) },
  },
  {
    id: "sealedArchive", homes: ["ruins", "monolith", "spring", "oasis"],
    choices: { exploit: outcome({ gold: 16 }, 60, 5, { gold: 900 }), preserve: outcome({ culture: 10, schooling: 10 }, 90, 24), study: outcome({ research: 12 }, 240, 14) },
  },
  {
    id: "lostRoads", homes: ["duneSea", "canyon", "basin", "range"],
    choices: { exploit: outcome({ caravanSpeed: 15, tradeIncome: 8 }, 20, 8), preserve: outcome({ influence: 1, culture: 6 }, 40, 20), study: outcome({ expeditionSpeed: 12, marchSpeed: 8, research: 3 }, 120, 12) },
  },
];
const byId = new Map(MYSTERIES.map((mystery) => [mystery.id, mystery]));
export const mysteryDefinition = (id: MysteryId): MysteryDefinition => byId.get(id)!;

export const MYSTERY_STAGES: readonly MysteryStage[] = ["hidden", "rumoured", "located", "investigated", "recovered", "settled"];
export const hasReached = ({ stage }: Mystery, wanted: MysteryStage): boolean => MYSTERY_STAGES.indexOf(stage) >= MYSTERY_STAGES.indexOf(wanted);

/** Pose chaque mystère sur un lieu différent. Le premier se cache assez près de Memphis pour ouvrir l'aventure. */
export function placeMysteries(atlas: Atlas, seed: string): readonly Mystery[] {
  const random = randomFor(seed, "mysteries");
  const landmarks = Object.values(atlas.sites).filter(({ kind, type }) => kind === "landmark" && type !== "site");
  const distance = (tile: number) => hexDistance(atlas.capitalTile, tile);
  const taken = new Set<string>();
  return random.shuffle(MYSTERIES).flatMap(({ id, homes }, rank): Mystery[] => {
    // Chaque mystère vise une couronne plus lointaine que le précédent.
    const wanted = 9 + rank * 6;
    const cost = ({ type, tile }: (typeof landmarks)[number]) => {
      const taste = homes.indexOf(type as LandmarkKind);
      return (taste === -1 ? 40 : taste * 3) + Math.abs(distance(tile) - wanted) + (distance(tile) < 6 ? 60 : 0);
    };
    const [site] = landmarks.filter((landmark) => !taken.has(landmark.id)).toSorted((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id));
    if (!site) return [];
    taken.add(site.id);
    return [{ id, siteId: site.id, stage: rank === 0 ? "rumoured" : "hidden", day: 0, choice: null }];
  });
}

export const mysteryAt = ({ mysteries }: Campaign["exploration"], siteId: string): Mystery | undefined => mysteries.find((mystery) => mystery.siteId === siteId);

/** Fait avancer un mystère, sans jamais reculer. */
export function advanceMystery(campaign: Campaign, id: MysteryId, stage: MysteryStage, choice: MysteryChoice | null = null): Campaign {
  const { exploration, day } = campaign;
  const mystery = exploration.mysteries.find((other) => other.id === id);
  if (!mystery || hasReached(mystery, stage)) return campaign;
  return { ...campaign, exploration: { ...exploration, mysteries: exploration.mysteries.map((other) => (other.id === id ? { ...other, stage, day, choice } : other)) } };
}

/** Prochaine rumeur : le mystère caché le plus proche de Memphis. */
export function nextRumour({ atlas, exploration }: Campaign): Mystery | undefined {
  const away = ({ siteId }: Mystery) => hexDistance(atlas.capitalTile, atlas.sites[siteId]!.tile);
  return exploration.mysteries.filter(({ stage }) => stage === "hidden").toSorted((a, b) => away(a) - away(b))[0];
}
