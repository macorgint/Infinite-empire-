"use client";

import { BriefingDialog } from "@/components/dynasty/BriefingDialog";
import { DecisionDialog } from "@/components/dynasty/DecisionDialog";
import { PersonDialog } from "@/components/dynasty/PersonDialog";
import { SuccessionDialog } from "@/components/dynasty/SuccessionDialog";
import { GameLoader } from "@/components/game/GameLoader";
import { MapPlanBridge } from "@/components/game/MapPlanBridge";
import { BattlePlanDialog } from "@/components/realm/BattlePlan";
import { BattleDialog } from "@/components/realm/Battles";
import { DeclareWarDialog } from "@/components/realm/DeclareWarDialog";
import { RealmEventDialog } from "@/components/realm/RealmEventDialog";
import { DASHBOARD_VIEWS } from "@/components/views";
import { t } from "@/i18n";
import { GameUiProvider, useGameUi } from "@/state/GameUiProvider";
import { CampaignProvider } from "@/state/CampaignProvider";
import { WorldProvider, useWorld } from "@/state/WorldProvider";
import { EventDialog } from "./EventDialog";
import { GuideTip } from "./GuideTip";
import { InfoPanel } from "./InfoPanel";
import { MapOverlay } from "./MapOverlay";
import { Notices } from "./Notices";
import { SideNav } from "./SideNav";
import { StageQuestion } from "./StageQuestion";
import { TopBar } from "./TopBar";

/** Interface HTML disposée autour de la zone de jeu Phaser. */
export function GameShell() {
  return (
    <WorldProvider>
      <Shell />
    </WorldProvider>
  );
}

function Shell() {
  const { session } = useWorld();
  return (
    // Une nouvelle partie repart d'une interface neuve : rien de l'ancienne n'y survit.
    <GameUiProvider key={session}>
      <CampaignProvider>
      <div className="shell">
        <TopBar />
        <SideNav />
        <Stage />
        <InfoPanel />
        <EventDialog />
        <SuccessionDialog />
        <DecisionDialog />
        <RealmEventDialog />
        <DeclareWarDialog />
        <BattlePlanDialog />
        <BattleDialog />
        <PersonDialog />
        <BriefingDialog />
      </div>
      </CampaignProvider>
    </GameUiProvider>
  );
}

/** La carte reste montée sous les autres vues : elle garde sa position et son zoom. */
function Stage() {
  const { view, infoOpen } = useGameUi();
  const onMap = view === "map";
  const View = onMap ? null : DASHBOARD_VIEWS[view];
  return (
    <main className="stage" data-info={infoOpen} aria-label={t.views[view].label}>
      <div className="map-layer" data-hidden={!onMap}>
        <GameLoader active={onMap} />
        <MapPlanBridge />
        <MapOverlay />
      </div>
      {View && <View key={view} />}
      <div className="stage-messages">
        <Notices />
        <StageQuestion />
        <GuideTip />
      </div>
    </main>
  );
}
