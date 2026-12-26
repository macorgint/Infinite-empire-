"use client";

import { useEffect, useRef } from "react";
import { CaravanPanel } from "@/components/civic/CaravanPanel";
import { CityPanel } from "@/components/civic/CityPanel";
import { RoadPanel } from "@/components/civic/RoadPanel";
import { SitingPanel } from "@/components/civic/SitingPanel";
import { WorkPanel } from "@/components/civic/WorkPanel";
import { ArmyPanel } from "@/components/panels/ArmyPanel";
import { LandmarkPanel } from "@/components/panels/LandmarkPanel";
import { ProvincePanel } from "@/components/panels/ProvincePanel";
import { RouteDraftPanel } from "@/components/panels/RouteDraftPanel";
import { RoutePanel } from "@/components/panels/RoutePanel";
import { SettlementPanel } from "@/components/panels/SettlementPanel";
import { TilePanel } from "@/components/panels/TilePanel";
import { UnknownPanel } from "@/components/panels/UnknownPanel";
import { ThronePanel } from "@/components/panels/ThronePanel";
import { Icon } from "@/components/ui/Icon";
import { cityById, workById } from "@/core/cities";
import { roadById } from "@/core/roads";
import { caravanById } from "@/core/trade";
import { isKnownTile, landsInSight, shareKnown, tilesInSight, tilesOfProvinces } from "@/core/exploration";
import type { Selection } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { tileIndex } from "@/core/world/hex";
import { gameEvents } from "@/game/bridge/gameEvents";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

export function InfoPanel() {
  const { selection, infoOpen, closeInfo, openProvinceId } = useGameUi();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // Le panneau recouvre la carte : elle recentre ce qu'elle montre dans la place qui reste.
    const send = () => gameEvents.emit("map:inset", { right: infoOpen ? (panelRef.current?.offsetWidth ?? 0) : 0 });
    send();
    window.addEventListener("resize", send);
    return () => window.removeEventListener("resize", send);
  }, [infoOpen]);

  return (
    <aside
      ref={panelRef}
      className="info"
      data-open={infoOpen}
      aria-label={t.info.label}
    >
      <button type="button" className="info-close" aria-label={t.info.close} onClick={closeInfo}>
        <Icon name="close" size={20} />
      </button>
      {/* La clé ramène le défilement en haut à chaque nouvelle sélection. */}
      <div className="info-scroll" key={selection ? `${selection.kind}-${selection.id}` : "throne"}>
        {/* La fiche complète d'une province n'est pas répétée à côté d'elle. */}
        <PanelContent selection={openProvinceId === null ? selection : null} />
      </div>
    </aside>
  );
}

/** Case que désigne une sélection, si elle est encore sous le brouillard. */
function useHiddenTile(selection: Selection | null): number | null {
  const { campaign } = useCampaign();
  const { atlas, exploration } = campaign;
  if (!selection || selection.kind === "army" || selection.kind === "route" || selection.kind === "lane" || selection.kind === "caravan" || selection.kind === "road") return null;
  if (selection.kind === "province") {
    if (landsInSight(campaign).has(selection.id) || shareKnown(campaign, selection.id) > 0) return null;
    return tilesOfProvinces(atlas).get(selection.id)?.[0] ?? null;
  }
  const tile = selection.kind === "tile" ? tileIndex(selection.id) : selection.kind === "work" ? (workById(campaign, selection.id)?.tile ?? -1) : (atlas.sites[selection.id]?.tile ?? -1);
  return tile < 0 || isKnownTile(exploration, tile) || tilesInSight(campaign).has(tile) ? null : tile;
}

function PanelContent({ selection }: { selection: Selection | null }) {
  const { index } = useWorld();
  const { campaign } = useCampaign();
  const { marchingId, routeDraft, siting } = useGameUi();
  const army = selection?.kind === "army" ? campaign.realm.armies[selection.id] : undefined;
  if (routeDraft) return <RouteDraftPanel draft={routeDraft} />;
  if (siting) return <SitingPanel siting={siting} />;
  if (selection?.kind === "road") { const road = roadById(campaign, selection.id); return road ? <RoadPanel road={road} /> : <ThronePanel />; }
  if (selection?.kind === "caravan") { const caravan = caravanById(campaign, selection.id); return caravan ? <CaravanPanel caravan={caravan} /> : <ThronePanel />; }
  if (selection?.kind === "route" || selection?.kind === "lane") return <RoutePanel id={selection.id} />;
  // Une armée en attente d'ordre vise la province où se tient l'autre.
  if (army && marchingId === null) return <ArmyPanel army={army} />;
  return <PlacePanel index={index} selection={army ? { kind: "province", id: army.landId } : selection?.kind === "army" ? null : selection} />;
}

function PlacePanel({ index, selection }: { index: WorldIndex; selection: Selection | null }) {
  const { campaign } = useCampaign();
  const hidden = useHiddenTile(selection);
  if (hidden !== null) return <UnknownPanel tile={hidden} />;
  // Les villes et les ouvrages vivent dans la partie, pas dans le monde d'origine.
  const city = selection?.kind === "settlement" ? cityById(campaign, selection.id) : undefined;
  if (city) return <CityPanel city={city} />;
  const work = selection?.kind === "work" ? workById(campaign, selection.id) : undefined;
  if (work) return <WorkPanel work={work} />;
  // Une case de mer ou d'îlot n'a pas de province, mais elle se lit quand même.
  if (selection?.kind === "tile") {
    const tile = index.tile(selection.id);
    return tile ? <TilePanel tile={tile} /> : <ThronePanel />;
  }
  const province = selection && index.provinceOf(selection);
  if (!selection || !province) return <ThronePanel />;
  if (selection.kind === "province") return <ProvincePanel province={province} />;
  if (selection.kind === "settlement") {
    const settlement = index.settlement(selection.id);
    return settlement ? <SettlementPanel settlement={settlement} province={province} /> : <ThronePanel />;
  }
  const landmark = index.landmark(selection.id);
  return landmark ? <LandmarkPanel landmark={landmark} province={province} /> : <ThronePanel />;
}
