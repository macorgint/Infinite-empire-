"use client";

import { useState } from "react";
import { ProvinceSheet } from "@/components/province/ProvinceSheet";
import { Development } from "@/components/ui/Development";
import { OwnershipTag, ResourceTag } from "@/components/ui/Tags";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { developmentOf, populationOf } from "@/core/selectors";
import type { OwnershipStatus } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { regionName } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

const STATUSES: readonly OwnershipStatus[] = ["imperial", "independent", "foreign", "neutral"];

export function ProvincesView() {
  const { selection, openProvince, openProvinceId } = useGameUi();
  const { campaign } = useCampaign();
  const { world, index } = useWorld();
  const [filter, setFilter] = useState<OwnershipStatus | null>(null);
  const selectedId = selection && index.provinceOf(selection)?.id;
  // L'empire d'abord, puis les autres terres par allégeance.
  const provinces = STATUSES.filter((status) => filter === null || status === filter).flatMap((status) =>
    world.provinces.filter(({ ownership }) => ownership.status === status),
  );

  const opened = openProvinceId === null ? undefined : index.province(openProvinceId);
  if (opened) {
    return (
      // La clé ramène le défilement en haut quand on passe d'une province à sa voisine.
      <ViewSheet key={opened.id} view="provinces">
        <ProvinceSheet province={opened} />
      </ViewSheet>
    );
  }

  return (
    <ViewSheet view="provinces">
      <div className="filters" role="group" aria-label={t.provinces.filter}>
        {[null, ...STATUSES].map((status) => (
          <button key={status ?? "all"} type="button" aria-pressed={status === filter} onClick={() => setFilter(status)}>
            {status ? t.ownership[status] : t.provinces.all}
          </button>
        ))}
      </div>
      <div className="table-scroll">
        <table className="records">
          <thead>
            <tr>
              <th scope="col">{t.provinces.name}</th>
              <th scope="col" className="number">{t.provinces.population}</th>
              <th scope="col" className="number">{t.provinces.water}</th>
              <th scope="col">{t.provinces.resource}</th>
              <th scope="col">{t.provinces.development}</th>
              <th scope="col">{t.provinces.allegiance}</th>
            </tr>
          </thead>
          <tbody>
            {provinces.map((province) => {
              const region = index.region(province.regionId);
              return (
                <tr
                  key={province.id}
                  data-selected={province.id === selectedId}
                  onClick={() => openProvince(province.id)}
                >
                  <th scope="row">
                    <button type="button" className="row-button" aria-pressed={province.id === selectedId}>
                      {province.name}
                    </button>
                    <small>{region && regionName(region)}</small>
                  </th>
                  <td className="number">{formatNumber(populationOf(province, world.settlements, campaign))}</td>
                  <td className="number">{province.water.availability}</td>
                  <td><ResourceTag id={province.mainResource} /></td>
                  <td><Development level={developmentOf(province, campaign)} /></td>
                  <td><OwnershipTag status={province.ownership.status} power={index.power(province.ownership.powerId)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ViewSheet>
  );
}
