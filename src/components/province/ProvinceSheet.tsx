"use client";

import { useMemo } from "react";
import { Development } from "@/components/ui/Development";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { OwnershipFact, OwnershipTag, ResourceTag } from "@/components/ui/Tags";
import { developmentOf, populationOf } from "@/core/selectors";
import { hopsFrom, managementOf } from "@/core/territory";
import type { Province } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeProvince, regionName } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { ManagementNotice } from "./ManagementNotice";
import { ProvinceMap } from "./ProvinceMap";
import { ProvinceRatings } from "./ProvinceRatings";

/** Fiche complète d'une province : territoire, ressources, voisinage et gestion. */
export function ProvinceSheet({ province }: { province: Province }) {
  const { openProvince, showOnMap, navigate } = useGameUi();
  const { world, index } = useWorld();
  const { campaign } = useCampaign();
  const homeId = campaign.capital.provinceId;
  const distance = useMemo(() => hopsFrom(world, homeId).get(province.id) ?? 0, [world, homeId, province.id]);
  const region = index.region(province.regionId);
  const isCapital = managementOf(province, campaign) === "capital";

  return (
    <article className="province-sheet">
      <div className="province-actions">
        <button type="button" className="action" onClick={() => openProvince(null)}>
          <Icon name="back" size={20} />
          {t.provinces.back}
        </button>
        <button type="button" className="action" onClick={() => showOnMap({ kind: "province", id: province.id })}>
          <Icon name="locate" size={20} />
          {t.info.showOnMap}
        </button>
        {isCapital && (
          <button type="button" className="action" onClick={() => navigate("capital")}>
            <Icon name="capital" size={20} />
            {t.info.openCapital}
          </button>
        )}
      </div>
      <header>
        <h3>{province.name}</h3>
        <p>{region && regionName(region)}</p>
      </header>
      <ManagementNotice province={province} />
      <div className="split">
        <div>
          <ProvinceMap world={world} province={province} />
          {region && <p className="lead">{describeProvince(province, region)}</p>}
          <Facts
            items={[
              { label: t.info.ownership, value: <OwnershipFact ownership={province.ownership} /> },
              { label: t.provinces.distance, value: distance === 0 ? t.provinces.home : t.provinces.borders(distance) },
              { label: t.info.terrain, value: t.terrains[province.terrain] },
              { label: t.info.climate, value: t.info.degrees(province.temperature) },
              { label: t.info.population, value: formatNumber(populationOf(province, world.settlements, campaign)) },
              { label: t.info.populationCapacity, value: formatNumber(province.populationCapacity) },
              { label: t.info.mainResource, value: <ResourceTag id={province.mainResource} /> },
              { label: t.info.development, value: <Development level={developmentOf(province, campaign)} /> },
            ]}
          />
          <section className="panel-section">
            <h4>{t.provinces.neighbors}</h4>
            <ul className="link-list">
              {province.neighbors.map(({ id, barrier }) => {
                const neighbor = index.province(id);
                if (!neighbor) return null;
                const { status, powerId } = neighbor.ownership;
                return (
                  <li key={id}>
                    <button type="button" onClick={() => openProvince(id)}>
                      <strong>
                        {neighbor.name}
                        {barrier && <small>{t.barriers[barrier]}</small>}
                      </strong>
                      <OwnershipTag status={status} power={index.power(powerId)} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <div className="province-ratings">
          <ProvinceRatings province={province} />
          <section className="panel-section tablet-inset">
            <h3>{t.provinces.future}</h3>
            <p className="note">{t.provinces.futureText}</p>
          </section>
        </div>
      </div>
    </article>
  );
}
