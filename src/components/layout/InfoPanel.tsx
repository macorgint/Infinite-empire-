"use client";

import { useEffect, useRef } from "react";
import { ProvincePanel } from "@/components/panels/ProvincePanel";
import { SettlementPanel } from "@/components/panels/SettlementPanel";
import { ThronePanel } from "@/components/panels/ThronePanel";
import { Icon } from "@/components/ui/Icon";
import type { Selection } from "@/core/types";
import { findProvince, findSettlement } from "@/data/mock/world";
import { gameEvents } from "@/game/bridge/gameEvents";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";

/** Même seuil que dans `responsive.css` : en dessous, le panneau recouvre la carte. */
const OVERLAY_QUERY = "(max-width: 960px)";

export function InfoPanel() {
  const { selection, infoOpen, closeInfo } = useGameUi();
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
        <PanelContent selection={selection} />
      </div>
    </aside>
  );
}

function PanelContent({ selection }: { selection: Selection | null }) {
  if (selection?.kind === "settlement") {
    const settlement = findSettlement(selection.id);
    const province = settlement && findProvince(settlement.provinceId);
    if (settlement && province) return <SettlementPanel settlement={settlement} province={province} />;
  }
  if (selection?.kind === "province") {
    const province = findProvince(selection.id);
    if (province) return <ProvincePanel province={province} />;
  }
  return <ThronePanel />;
}
