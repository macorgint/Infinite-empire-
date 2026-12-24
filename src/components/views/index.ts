import type { ComponentType } from "react";
import type { ViewId } from "@/core/types";
import { CapitalView } from "./CapitalView";
import { ChronicleView } from "./ChronicleView";
import { DiplomacyView } from "./DiplomacyView";
import { DynastyView } from "./DynastyView";
import { EconomyView } from "./EconomyView";
import { MilitaryView } from "./MilitaryView";
import { ProvincesView } from "./ProvincesView";

/** Une vue par entrée du menu, sauf la carte qui reste toujours montée. */
export const DASHBOARD_VIEWS: Record<Exclude<ViewId, "map">, ComponentType> = {
  capital: CapitalView,
  provinces: ProvincesView,
  economy: EconomyView,
  dynasty: DynastyView,
  military: MilitaryView,
  diplomacy: DiplomacyView,
  chronicle: ChronicleView,
};
