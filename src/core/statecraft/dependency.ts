import { clamp, foreignKingdoms, landsOf } from "@/core/realm/query";
import { dependenceOf } from "@/core/trade/markets";
import type { Campaign, KingdomId } from "@/core/types";

export type DependencyFactorId = "commerce" | "summat" | "accord" | "partnership";
export interface Dependency { score: number; factors: readonly { id: DependencyFactorId; points: number }[] }

/** Summat qu'un royaume absorberait chaque semaine s'il en avait à volonté. */
const appetiteOf = ({ realm }: Pick<Campaign, "realm">, id: KingdomId): number => Math.max(0.6, landsOf(realm, id).reduce((sum, { population }) => sum + population, 0) / 22_000);

/** Ce qu'un royaume perdrait si Nephar fermait ses entrepôts, de 0 à 100. */
export function dependencyOf(campaign: Campaign, id: KingdomId): Dependency {
  const { accords, supplied } = campaign.statecraft;
  const accord = accords.find(({ kingdomId, until }) => kingdomId === id && until > campaign.day);
  const factors = ([
    { id: "commerce", points: dependenceOf(campaign, id) * 0.6 },
    { id: "summat", points: Math.min(55, ((supplied[id] ?? 0) / appetiteOf(campaign, id)) * 55) },
    { id: "accord", points: accord ? (accord.kind === "exclusive" ? 18 : 8) : 0 },
    { id: "partnership", points: accord?.kind === "partnership" ? 6 : 0 },
  ] satisfies { id: DependencyFactorId; points: number }[]).map(({ id: factor, points }) => ({ id: factor, points: Math.round(points) })).filter(({ points }) => points > 0);
  return { score: Math.round(clamp(factors.reduce((sum, { points }) => sum + points, 0), 0, 100)), factors };
}
/** À partir d'ici, un royaume plie plus vite qu'il ne rompt. */
export const DEPENDENT_FROM = 45;
export const dependants = (campaign: Campaign): readonly { id: KingdomId; dependency: Dependency }[] =>
  foreignKingdoms(campaign.realm).map(({ id }) => ({ id, dependency: dependencyOf(campaign, id) })).filter(({ dependency }) => dependency.score > 0).toSorted((a, b) => b.dependency.score - a.dependency.score || a.id.localeCompare(b.id));
