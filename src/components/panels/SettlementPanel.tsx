"use client";

import { Rich } from "@/components/text/Rich";
import { Charters } from "@/components/city/OverviewTab";
import { Development } from "@/components/ui/Development";
import { Facts } from "@/components/ui/Facts";
import { LandHolder, ResourceTag } from "@/components/ui/Tags";
import { landOf } from "@/core/realm";
import type { Province, Settlement } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeSettlement } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { Actions, type PanelAction } from "./Actions";
import { LandContext } from "./LandContext";
import { PanelHeading } from "./PanelHeading";

interface SettlementPanelProps {
  settlement: Settlement;
  province: Province;
}

export function SettlementPanel({ settlement, province }: SettlementPanelProps) {
  const { select, showOnMap, navigate, openCity } = useGameUi();
  const { campaign } = useCampaign();
  const { culture } = landOf(campaign.realm, province.id);
  const isCapital = settlement.type === "capital";
  const actions: PanelAction[] = [
    {
      label: t.info.showOnMap,
      icon: "locate",
      onSelect: () => showOnMap({ kind: "settlement", id: settlement.id }),
    },
    {
      label: t.info.viewProvince,
      icon: "provinces",
      onSelect: () => select({ kind: "province", id: province.id }),
    },
  ];
  if (isCapital) {
    actions.unshift({ label: t.living.cities.city.open, icon: "works", onSelect: () => openCity(settlement.id) });
    actions.unshift({
      label: t.info.openCapital,
      icon: "capital",
      onSelect: () => navigate("capital"),
    });
  }

  return (
    <>
      <PanelHeading title={settlement.name} subtitle={t.settlementTypes[settlement.type].name} />
      <p className="lead"><Rich text={describeSettlement(settlement)} /></p>
      <Facts
        items={[
          {
            label: t.info.inProvince,
            value: <>{province.name}<small>{t.terrains[province.terrain]}</small></>,
          },
          { label: t.info.population, value: formatNumber(isCapital ? campaign.capital.population : settlement.population) },
          { label: t.info.mainResource, value: <ResourceTag id={settlement.mainResource} /> },
          { label: t.info.development, value: <Development level={isCapital ? campaign.capital.level : settlement.development} /> },
          { label: t.info.ownership, value: <LandHolder landId={province.id} /> },
          ...(culture ? [{ label: t.info.culture, value: <>{t.cultures[culture].name}<small>{t.cultures[culture].description}</small></> }] : []),
        ]}
      />
      {landOf(campaign.realm, province.id).ownerId === campaign.realm.playerId && !isCapital && <Charters landId={province.id} only={settlement.id} />}
      <LandContext landId={province.id} />
      <Actions actions={actions} />
    </>
  );
}
