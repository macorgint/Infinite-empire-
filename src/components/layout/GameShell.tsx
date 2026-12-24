"use client";

import { GameLoader } from "@/components/game/GameLoader";
import { DASHBOARD_VIEWS } from "@/components/views";
import { t } from "@/i18n";
import { GameUiProvider, useGameUi } from "@/state/GameUiProvider";
import { DispatchBar } from "./DispatchBar";
import { InfoPanel } from "./InfoPanel";
import { MapOverlay } from "./MapOverlay";
import { ResourceBar } from "./ResourceBar";
import { SideNav } from "./SideNav";

/** Interface HTML disposée autour de la zone de jeu Phaser. */
export function GameShell() {
  return (
    <GameUiProvider>
      <div className="shell">
        <ResourceBar />
        <SideNav />
        <Stage />
        <InfoPanel />
        <DispatchBar />
      </div>
    </GameUiProvider>
  );
}

/** La carte reste montée sous les autres vues : elle garde sa position et son zoom. */
function Stage() {
  const { view } = useGameUi();
  const onMap = view === "map";
  const View = onMap ? null : DASHBOARD_VIEWS[view];
  return (
    <main className="stage" aria-label={t.views[view].label}>
      <div className="map-layer" data-hidden={!onMap}>
        <GameLoader active={onMap} />
        <MapOverlay />
      </div>
      {View && <View key={view} />}
    </main>
  );
}
