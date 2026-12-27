import type { ComponentType } from "react";
import type { ViewId } from "@/core/types";
import { AgesView } from "./AgesView";
import { CapitalView } from "./CapitalView";
import { ChronicleView } from "./ChronicleView";
import { DiplomacyView } from "./DiplomacyView";
import { DynastyView } from "./DynastyView";
import { EconomyView } from "./EconomyView";
import { ExplorationView } from "./ExplorationView";
import { GovernmentView } from "./GovernmentView";
import { MilitaryView } from "./MilitaryView";
import { ProvincesView } from "./ProvincesView";
import { TechnologyView } from "./TechnologyView";
import { TradeView } from "./TradeView";
import { WarView } from "./WarView";

/** Une vue par entrée du menu, sauf la carte qui reste toujours montée. */
export const DASHBOARD_VIEWS: Record<Exclude<ViewId, "map">, ComponentType> = {
  ages: AgesView,
  capital: CapitalView,
  provinces: ProvincesView,
  economy: EconomyView,
  dynasty: DynastyView,
  exploration: ExplorationView,
  technology: TechnologyView,
  trade: TradeView,
  military: MilitaryView,
  war: WarView,
  diplomacy: DiplomacyView,
  government: GovernmentView,
  chronicle: ChronicleView,
};
