"use client";

import { Development } from "@/components/ui/Development";
import { Facts } from "@/components/ui/Facts";
import { OwnershipTag, ResourceTag } from "@/components/ui/Tags";
import type { Province, Settlement } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { Actions, type PanelAction } from "./Actions";
import { PanelHeading } from "./PanelHeading";

interface SettlementPanelProps {
  settlement: Settlement;
  province: Province;
}

export function SettlementPanel({ settlement, province }: SettlementPanelProps) {
  const { select, showOnMap, navigate } = useGameUi();
  const { status, holder } = province.ownership;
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
      <PanelHeading title={settlement.name} subtitle={t.settlementTypes[settlement.type]} />
      <p className="lead">{settlement.description}</p>
      <Facts
        items={[
          {
            label: t.info.inProvince,
            value: <>{province.name}<small>{t.provinceTypes[province.type]}</small></>,
          },
          { label: t.info.population, value: formatNumber(settlement.population) },
          { label: t.info.mainResource, value: <ResourceTag id={settlement.mainResource} /> },
          { label: t.info.development, value: <Development level={settlement.development} /> },
          { label: t.info.ownership, value: <><OwnershipTag status={status} /><small>{holder}</small></> },
        ]}
      />
      <Actions actions={actions} status={status} />
    </>
  );
}
