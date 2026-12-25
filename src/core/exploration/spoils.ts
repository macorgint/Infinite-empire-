import { discoveryKindOf } from "./sites";
import { randomFor } from "@/core/world/seed";
import type { Campaign, DepositKind, Expedition } from "@/core/types";

/*
 * Ce que le terrain rapporte aux entrepôts : des reliques à vendre ou à étudier,
 * et les minéraux rares que certains gisements donnent en plus de leur ressource.
 */

const RECOVERED_RELICS = 3;
const RUIN_CHANCE = 0.5;

/** Reliques rapportées : une ruine étudiée sur deux en livre une, un mystère ouvert en livre trois. */
export function relicsOf({ atlas, worldSeed }: Pick<Campaign, "atlas" | "worldSeed">, { reports }: Pick<Expedition, "reports">): number {
  return reports.reduce((sum, { kind, detail }) => {
    if (kind === "mystery" && detail?.endsWith("/recovered")) return sum + RECOVERED_RELICS;
    const site = kind === "studied" && detail ? atlas.sites[detail] : undefined;
    return sum + (site && discoveryKindOf(site) === "historical" && randomFor(worldSeed, `relic-${site.id}`).chance(RUIN_CHANCE) ? 1 : 0);
  }, 0);
}

const MINERALS: Readonly<Partial<Record<DepositKind, number>>> = { obsidian: 0.022, crystals: 0.014, gold: 0.01, salt: 0.006 };
/** Minéraux rares triés chaque semaine dans un gisement ouvert. */
export const mineralYield = (kind: DepositKind, richness: number): number => Math.round((MINERALS[kind] ?? 0) * richness * 10) / 10;
