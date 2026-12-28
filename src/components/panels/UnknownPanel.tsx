"use client";

import { Rich } from "@/components/text/Rich";
import { Facts } from "@/components/ui/Facts";
import { directionTo } from "@/core/exploration";
import { hexDistance } from "@/core/world/hex";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { Actions } from "./Actions";
import { PanelHeading } from "./PanelHeading";

const text = t.living.exploration;

/** Une terre que personne n'a encore vue : sa place, et le moyen d'y aller. */
export function UnknownPanel({ tile }: { tile: number }) {
  const { campaign } = useCampaign();
  const { planExpedition } = useGameUi();
  const { title, lead, send, distance } = text.uncharted;
  return (
    <>
      <PanelHeading title={title} subtitle={text.unknownLand(text.compass[directionTo(campaign, tile)])} />
      <p className="lead"><Rich text={lead} /></p>
      <Facts items={[{ label: distance, value: text.away(hexDistance(campaign.atlas.capitalTile, tile), text.compass[directionTo(campaign, tile)]) }, { label: text.state, value: text.visibility.unknown }]} />
      <Actions actions={[{ label: send, icon: "exploration", onSelect: () => planExpedition(tile) }]} />
    </>
  );
}
