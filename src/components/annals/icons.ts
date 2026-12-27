import type { IconName } from "@/components/ui/Icon";
import type { AnnalCategory } from "@/core/types";

export const ANNAL_ICONS: Readonly<Record<AnnalCategory, IconName>> = { dynastic: "dynasty", ages: "ages", marriages: "heart", succession: "crown", characters: "people", military: "war", diplomacy: "diplomacy", economy: "economy", construction: "works", technology: "technology", political: "government" };
