"use client";

import { Development } from "@/components/ui/Development";
import { ManagementNotice } from "@/components/province/ManagementNotice";
import { ProvinceRatings } from "@/components/province/ProvinceRatings";
import { Facts } from "@/components/ui/Facts";
import { OwnershipFact, ResourceTag } from "@/components/ui/Tags";
import { developmentOf, populationOf } from "@/core/selectors";
import type { Province } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeProvince, landmarkName, regionName } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { Actions, type PanelAction } from "./Actions";
import { PanelHeading } from "./PanelHeading";

export function ProvincePanel({ province }: { province: Province }) {
  const { select, showOnMap, navigate, openProvince } = useGameUi();
  const { index, world } = useWorld();
  const { campaign } = useCampaign();
  const { status } = province.ownership;
  const region = index.region(province.regionId);
  const settlements = index.settlementsOf(province.id);
  const landmarks = index.landmarksOf(province.id);
  const actions: PanelAction[] = [
    { label: t.info.openProvince, icon: "provinces", onSelect: () => openProvince(province.id) },
    {
      label: t.info.showOnMap,
      icon: "locate",
      onSelect: () => showOnMap({ kind: "province", id: province.id }),
    },
  ];
  if (province.id === campaign.capital.provinceId) {
    actions.unshift({ label: t.info.openCapital, icon: "capital", onSelect: () => navigate("capital") });
  }
  if (status === "independent" || status === "foreign") {
    actions.push({
      label: t.info.openDiplomacy,
      icon: "diplomacy",
      onSelect: () => navigate("diplomacy"),
    });
  }

  return (
    <>
      <PanelHeading title={province.name} subtitle={region && regionName(region)} />
      {region && <p className="lead">{describeProvince(province, region)}</p>}
      <ManagementNotice province={province} />
      <Facts
        items={[
          { label: t.info.ownership, value: <OwnershipFact ownership={province.ownership} /> },
          { label: t.info.terrain, value: t.terrains[province.terrain] },
          { label: t.info.climate, value: t.info.degrees(province.temperature) },
          {
            label: t.info.population,
            value: <>{formatNumber(populationOf(province, world.settlements, campaign))}<small>{t.info.capacity(formatNumber(province.populationCapacity))}</small></>,
          },
          { label: t.info.mainResource, value: <ResourceTag id={province.mainResource} /> },
          { label: t.info.development, value: <Development level={developmentOf(province, campaign)} /> },
        ]}
      />

      <ProvinceRatings province={province} />

      <section className="panel-section">
        <h3>{t.info.settlements}</h3>
        {settlements.length === 0 && <p className="note">{t.info.noSettlement}</p>}
        <ul className="link-list">
          {settlements.map(({ id, name, type }) => (
            <li key={id}>
              <button type="button" onClick={() => select({ kind: "settlement", id })}>
                <strong>{name}</strong>
                <span>{t.settlementTypes[type].name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {landmarks.length > 0 && (
        <section className="panel-section">
          <h3>{t.info.landmarks}</h3>
          <ul className="link-list">
            {landmarks.map((landmark) => (
              <li key={landmark.id}>
                <button type="button" onClick={() => select({ kind: "landmark", id: landmark.id })}>
                  <strong>{landmarkName(landmark)}</strong>
                  <span>{t.landmarks[landmark.kind].type}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Actions actions={actions} status={status} />
    </>
  );
}
