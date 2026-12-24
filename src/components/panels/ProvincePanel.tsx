"use client";

import { Development } from "@/components/ui/Development";
import { Facts } from "@/components/ui/Facts";
import { OwnershipTag, ResourceTag } from "@/components/ui/Tags";
import type { Province } from "@/core/types";
import { settlementsOf } from "@/data/mock/world";
import { formatNumber, t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { Actions, type PanelAction } from "./Actions";
import { PanelHeading } from "./PanelHeading";

export function ProvincePanel({ province }: { province: Province }) {
  const { select, showOnMap, navigate } = useGameUi();
  const { status, holder } = province.ownership;
  const actions: PanelAction[] = [
    {
      label: t.info.showOnMap,
      icon: "locate",
      onSelect: () => showOnMap({ kind: "province", id: province.id }),
    },
  ];
  if (status !== "imperial") {
    actions.push({
      label: t.info.openDiplomacy,
      icon: "diplomacy",
      onSelect: () => navigate("diplomacy"),
    });
  }

  return (
    <>
      <PanelHeading title={province.name} subtitle={t.info.province} />
      <p className="lead">{province.description}</p>
      <Facts
        items={[
          { label: t.info.type, value: t.provinceTypes[province.type] },
          { label: t.info.population, value: formatNumber(province.population) },
          { label: t.info.mainResource, value: <ResourceTag id={province.mainResource} /> },
          { label: t.info.development, value: <Development level={province.development} /> },
          { label: t.info.ownership, value: <><OwnershipTag status={status} /><small>{holder}</small></> },
        ]}
      />
      <section className="panel-section">
        <h3>{t.info.settlements}</h3>
        <ul className="link-list">
          {settlementsOf(province.id).map(({ id, name, type }) => (
            <li key={id}>
              <button type="button" onClick={() => select({ kind: "settlement", id })}>
                <strong>{name}</strong>
                <span>{t.settlementTypes[type]}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Actions actions={actions} status={status} />
    </>
  );
}
