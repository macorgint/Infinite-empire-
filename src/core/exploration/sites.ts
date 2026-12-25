import type { Boons, Campaign, DiscoveryKind, LandmarkKind, ResourceAmounts, Site } from "@/core/types";

export interface SiteValue {
  kind: DiscoveryKind;
  /** Ce que vaut la découverte elle-même. */
  found: { insight: number; prestige: number; gain: ResourceAmounts };
  /** Ce qu'une étude complète y ajoute, et son effet durable. */
  studied: { insight: number; prestige: number; gain: ResourceAmounts; boons: Boons } | null;
}

const value = (kind: DiscoveryKind, insight: number, prestige: number, gain: ResourceAmounts, studied: SiteValue["studied"] = null): SiteValue => ({ kind, found: { insight, prestige, gain }, studied });
const study = (insight: number, prestige: number, gain: ResourceAmounts, boons: Boons) => ({ insight, prestige, gain, boons });

/** Ce que chaque sorte de lieu apprend. Les étendues sans mystère ne valent que leur nom sur la carte. */
const LANDMARKS: Readonly<Partial<Record<LandmarkKind, SiteValue>>> = {
  ruins: value("historical", 18, 3, {}, study(45, 6, { influence: 10 }, { culture: 2 })),
  monolith: value("historical", 15, 3, { influence: 5 }, study(40, 6, { influence: 15 }, { expeditionSafety: 3 })),
  crystalField: value("scientific", 12, 2, { crystals: 8 }, study(35, 4, { crystals: 20 }, { refining: 2 })),
  volcano: value("scientific", 12, 2, {}, study(35, 4, { stone: 150 }, { refining: 1 })),
  crater: value("scientific", 14, 2, {}, study(40, 4, { crystals: 6 }, { research: 1 })),
  oasis: value("strategic", 5, 1, { food: 60 }, study(12, 2, {}, { expeditionSpeed: 2 })),
  spring: value("strategic", 5, 1, { water: 60 }, study(12, 2, {}, { waterEfficiency: 1 })),
  reservoir: value("strategic", 6, 1, {}, study(18, 2, {}, { waterEfficiency: 1 })),
  canyon: value("geographical", 5, 1, {}, study(15, 2, { stone: 80 }, { marchSpeed: 1 })),
  range: value("geographical", 5, 1, {}, study(15, 2, { stone: 80 }, { marchSpeed: 1 })),
  duneSea: value("geographical", 5, 1, {}, study(15, 2, {}, { caravanSafety: 2 })),
  mesa: value("geographical", 5, 1, {}, study(15, 2, { stone: 80 }, {})),
  basin: value("geographical", 5, 1, {}, study(15, 2, {}, {})),
  lake: value("geographical", 4, 1, {}),
  site: value("strategic", 3, 1, {}),
};

const RARE_DEPOSIT = value("scientific", 10, 1, { crystals: 2 });
const COMMON_DEPOSIT = value("scientific", 4, 0, {});
const TOWN = value("strategic", 5, 1, {});

export function siteValue({ kind, type }: Pick<Site, "kind" | "type">): SiteValue {
  if (kind === "settlement") return TOWN;
  if (kind === "deposit") return type === "crystals" || type === "obsidian" || type === "sanctum" ? RARE_DEPOSIT : COMMON_DEPOSIT;
  return LANDMARKS[type as LandmarkKind] ?? value("geographical", 3, 0, {});
}

export const discoveryKindOf = (site: Pick<Site, "kind" | "type">): DiscoveryKind => siteValue(site).kind;
export const canStudy = (site: Pick<Site, "kind" | "type">): boolean => siteValue(site).studied !== null;
export const discoveryOf = ({ exploration }: Campaign, siteId: string) => exploration.discoveries.find((discovery) => discovery.siteId === siteId);
export const discoveryKindOrder: readonly DiscoveryKind[] = ["historical", "scientific", "strategic", "geographical"];
