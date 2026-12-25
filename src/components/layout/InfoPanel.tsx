"use client";

import { useEffect, useRef } from "react";
import { LandmarkPanel } from "@/components/panels/LandmarkPanel";
import { ProvincePanel } from "@/components/panels/ProvincePanel";
import { SettlementPanel } from "@/components/panels/SettlementPanel";
import { TilePanel } from "@/components/panels/TilePanel";
import { ThronePanel } from "@/components/panels/ThronePanel";
import { Icon } from "@/components/ui/Icon";
import type { Selection } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

/** Même seuil que dans `responsive.css` : en dessous, le panneau recouvre la carte. */
const OVERLAY_QUERY = "(max-width: 960px)";

export function InfoPanel() {
  const { selection, infoOpen, closeInfo, openProvinceId } = useGameUi();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const overlay = window.matchMedia(OVERLAY_QUERY);
    const send = () => {
      const right = infoOpen && overlay.matches ? (panelRef.current?.offsetWidth ?? 0) : 0;
      gameEvents.emit("map:inset", { right });
    };
    send();
    overlay.addEventListener("change", send);
    return () => overlay.removeEventListener("change", send);
  }, [infoOpen]);

  return (
    <aside
      ref={panelRef}
      className="info"
      data-open={infoOpen}
      data-selected={selection !== null}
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

function PanelContent({ selection }: { selection: Selection | null }) {
  const { index } = useWorld();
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
