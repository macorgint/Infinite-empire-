"use client";

import { Development } from "@/components/ui/Development";
import { Facts, type Fact } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { OwnershipFact, ResourceTag } from "@/components/ui/Tags";
import type { NaturalBarrier, Province } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { formatNumber, t } from "@/i18n";
import { describeProvince, landmarkName, regionName } from "@/i18n/worldNames";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { Actions, type PanelAction } from "./Actions";
import { PanelHeading } from "./PanelHeading";

export function ProvincePanel({ province }: { province: Province }) {
  const { select, showOnMap, navigate } = useGameUi();
  const { index } = useWorld();
  const { status } = province.ownership;
  const region = index.region(province.regionId);
  const settlements = index.settlementsOf(province.id);
  const landmarks = index.landmarksOf(province.id);
  const actions: PanelAction[] = [
    {
      label: t.info.showOnMap,
      icon: "locate",
      onSelect: () => showOnMap({ kind: "province", id: province.id }),
    },
  ];
  if (status !== "imperial" && status !== "unclaimed") {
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
      <Facts
        items={[
          { label: t.info.ownership, value: <OwnershipFact ownership={province.ownership} /> },
          { label: t.info.terrain, value: t.terrains[province.terrain] },
          { label: t.info.climate, value: t.info.degrees(province.temperature) },
          {
            label: t.info.population,
            value: <>{formatNumber(province.population)}<small>{t.info.capacity(formatNumber(province.populationCapacity))}</small></>,
          },
          { label: t.info.mainResource, value: <ResourceTag id={province.mainResource} /> },
          { label: t.info.development, value: <Development level={province.development} /> },
        ]}
      />

      <section className="panel-section ratings">
        <h3>{t.info.land}</h3>
        <Meter label={t.info.fertility} value={province.fertility} max={100} tone="gold" />
        <Meter label={t.info.water} value={province.water.availability} max={100} />
        <Facts items={[{ label: t.info.waterSource, value: t.waterSources[province.water.source].name }]} />
      </section>

      <section className="panel-section ratings">
        <h3>{t.info.minerals}</h3>
        {province.minerals.length === 0 && <p className="note">{t.info.noMinerals}</p>}
        {province.minerals.map(({ id, richness }) => (
          <Meter key={id} label={t.minerals[id]} value={richness} max={100} tone="gold" />
        ))}
      </section>

      <section className="panel-section ratings">
        <h3>{t.info.strategy}</h3>
        {province.strategicTraits.length > 0 && (
          <ul className="tags">
            {province.strategicTraits.map((trait) => (
              <li key={trait}>{t.strategicTraits[trait]}</li>
            ))}
          </ul>
        )}
        <Meter label={t.info.strategicValue} value={province.strategicValue} max={100} tone="carnelian" />
        <Meter label={t.info.potential} value={province.developmentPotential} max={100} />
        <Facts items={barrierFacts(province, index)} />
      </section>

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

function barrierFacts(province: Province, index: WorldIndex): Fact[] {
  const kinds: readonly NaturalBarrier[] = ["mountains", "canyon"];
  const lines = kinds.flatMap((kind) => {
    const names = province.neighbors
      .filter(({ barrier }) => barrier === kind)
      .flatMap(({ id }) => index.province(id)?.name ?? []);
    return names.length > 0 ? [t.info.towards(t.barriers[kind], names.join(", "))] : [];
  });
  return [{ label: t.info.barriers, value: lines.length > 0 ? lines.join(". ") : t.info.noBarriers }];
}
