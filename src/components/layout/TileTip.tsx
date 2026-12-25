"use client";

import { useEffect, useState } from "react";
import { DepositIcon } from "@/components/ui/DepositIcon";
import { depositState, rarityOf, surveyedLands, tileVisibility } from "@/core/exploration";
import { holderOf, landOf } from "@/core/realm";
import type { TileId } from "@/core/types";
import { tileIndex } from "@/core/world/hex";
import { gameEvents } from "@/game/bridge/gameEvents";
import { t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useWorld } from "@/state/WorldProvider";

/** Laisse au joueur le temps de traverser la carte sans qu'une étiquette le suive. */
const DELAY = 260;

/** Résumé de la case survolée, près du pointeur. Il ne se montre qu'à la souris : le panneau dit tout le reste. */
export function TileTip() {
  const [spot, setSpot] = useState<{ tile: TileId; x: number; y: number } | null>(null);
  const { index } = useWorld();
  const { campaign } = useCampaign();

  useEffect(() => {
    let timer: number | undefined;
    const stop = gameEvents.on("map:hovered", (next) => {
      window.clearTimeout(timer);
      setSpot(null);
      if (next) timer = window.setTimeout(() => setSpot(next), DELAY);
    });
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, []);

  const tile = spot && index.tile(spot.tile);
  if (!spot || !tile) return null;
  const { realm } = campaign;
  if (tileVisibility(campaign, tileIndex(tile.id)) === "unknown") return <div className="tile-tip" role="tooltip" style={{ left: spot.x, top: spot.y }}><strong>{t.living.exploration.uncharted.tip}</strong></div>;
  const province = tile.provinceId === null ? undefined : index.province(tile.provinceId);
  const holder = province ? holderOf(landOf(realm, province.id)) : null;
  const deposit = index.depositAt(tile.id);
  const state = deposit ? depositState(campaign, surveyedLands(campaign), deposit) : "undiscovered";
  return (
    <div className="tile-tip" role="tooltip" style={{ left: spot.x, top: spot.y }}>
      <strong>{t.atlas.biomes[tile.biome].name}</strong>
      {province && <span>{province.name}, {holder ? kingdomName(realm, holder) : t.atlas.borders.unclaimed.toLowerCase()}</span>}
      {deposit && state !== "undiscovered" && (
        <span><DepositIcon kind={deposit.kind} rarity={rarityOf(deposit)} size={22} />{t.atlas.deposits[deposit.kind].name}</span>
      )}
    </div>
  );
}
