"use client";

import { Fragment, useEffect } from "react";
import { AgeAnnouncement } from "@/components/ages/AgeAnnouncement";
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
import { AdvisorDialog } from "@/components/advisor/AdvisorDialog";
import { StoryDialog } from "@/components/story/StoryDialog";
import { SettingsDialog } from "@/components/mentor/SettingsDialog";
import { WelcomeDialog } from "@/components/mentor/WelcomeDialog";
import { WorldDialog } from "@/components/world/WorldDialog";
import { DASHBOARD_VIEWS } from "@/components/views";
import { t } from "@/i18n";
import { recallLanguage, type Language } from "@/i18n/language";
import { LexiconProvider } from "@/components/text/Rich";
import { GameUiProvider, useGameUi } from "@/state/GameUiProvider";
import { CampaignProvider } from "@/state/CampaignProvider";
import { recallSettings, useLanguage } from "@/state/settings";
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
  // Changer de langue relit les écrans ; la partie, elle, ne bouge pas.
  const language = useLanguage();
  return (
    // Une nouvelle partie repart d'une interface neuve : rien de l'ancienne n'y survit.
    <GameUiProvider key={session}>
      <CampaignProvider>
      <LexiconProvider>
      <div className="shell">
        <Preferences />
        <TopBar key={`top-${language}`} />
        <SideNav key={`nav-${language}`} />
        <Stage language={language} />
        <InfoPanel key={`info-${language}`} />
        <Fragment key={language}>
        <EventDialog />
        <SuccessionDialog />
        <DecisionDialog />
        <RealmEventDialog />
        <StoryDialog />
        <DeclareWarDialog />
        <BattlePlanDialog />
        <BattleDialog />
        <PersonDialog />
        <BriefingDialog />
        <AdvisorDialog />
        <AgeAnnouncement />
        </Fragment>
        <WelcomeDialog />
        <SettingsDialog />
        <WorldDialog />
      </div>
      </LexiconProvider>
      </CampaignProvider>
    </GameUiProvider>
  );
}

/** Relit la langue et les réglages de ce navigateur, puis accorde la page à la langue. */
function Preferences() {
  const language = useLanguage();
  useEffect(() => { recallLanguage(); recallSettings(); }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return null;
}

/** La carte reste montée sous les autres vues : elle garde sa position et son zoom. */
function Stage({ language }: { language: Language }) {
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
      {View && <View key={`${view}-${language}`} />}
      <div className="stage-messages" key={language}>
        <Notices />
        <StageQuestion />
        <GuideTip />
      </div>
    </main>
  );
}
