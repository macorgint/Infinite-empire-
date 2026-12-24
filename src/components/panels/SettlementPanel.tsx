"use client";

import { Development } from "@/components/ui/Development";
import { Facts } from "@/components/ui/Facts";
import { OwnershipFact, ResourceTag } from "@/components/ui/Tags";
import type { Province, Settlement } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeSettlement } from "@/i18n/worldNames";
import { useGameUi } from "@/state/GameUiProvider";
import { Actions, type PanelAction } from "./Actions";
import { PanelHeading } from "./PanelHeading";

interface SettlementPanelProps {
  settlement: Settlement;
  province: Province;
}

export function SettlementPanel({ settlement, province }: SettlementPanelProps) {
  const { select, showOnMap, navigate } = useGameUi();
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
  if (settlement.type === "capital") {
    actions.unshift({
      label: t.info.openCapital,
      icon: "capital",
      onSelect: () => navigate("capital"),
    });
  }

  return (
    <>
      <PanelHeading title={settlement.name} subtitle={t.settlementTypes[settlement.type].name} />
      <p className="lead">{describeSettlement(settlement)}</p>
      <Facts
        items={[
          {
            label: t.info.inProvince,
            value: <>{province.name}<small>{t.terrains[province.terrain]}</small></>,
          },
          { label: t.info.population, value: formatNumber(settlement.population) },
          { label: t.info.mainResource, value: <ResourceTag id={settlement.mainResource} /> },
          { label: t.info.development, value: <Development level={settlement.development} /> },
          { label: t.info.ownership, value: <OwnershipFact ownership={province.ownership} /> },
        ]}
      />
      <Actions actions={actions} status={province.ownership.status} />
    </>
  );
}
