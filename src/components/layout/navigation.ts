import type { ViewId } from "@/core/types";
import type { stageTexts } from "@/i18n/stageTexts";

export type NavGroupId = keyof typeof stageTexts.nav.groups;

/** Les huit sections de l'empire et la carte. La première vue de chaque section s'ouvre d'abord. */
export const NAV_GROUPS: readonly { id: NavGroupId; views: readonly [ViewId, ...ViewId[]] }[] = [
  { id: "map", views: ["map"] },
  { id: "empire", views: ["capital", "provinces", "economy", "government"] },
  { id: "dynasty", views: ["dynasty", "ages"] },
  { id: "diplomacy", views: ["diplomacy"] },
  { id: "military", views: ["military", "war"] },
  { id: "technology", views: ["technology"] },
  { id: "trade", views: ["trade"] },
  { id: "exploration", views: ["exploration"] },
  { id: "chronicle", views: ["chronicle"] },
];
