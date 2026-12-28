"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ProvinceSheet } from "@/components/province/ProvinceSheet";
import { Development } from "@/components/ui/Development";
import { LandTag, ResourceTag } from "@/components/ui/Tags";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { developmentOf, populationOf } from "@/core/selectors";
import { landOf, statusOf } from "@/core/realm";
import type { LandStatus, ProvinceId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { regionName } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

const STATUSES: readonly LandStatus[] = ["imperial", "autonomous", "rebellious", "occupied", "contested", "neutral", "independent", "foreign"];

export function ProvincesView() {
  const { selection, openProvince, openProvinceId } = useGameUi();
  const { campaign } = useCampaign();
  const { world, index } = useWorld();
  const [filter, setFilter] = useState<LandStatus | null>(null);
  const selectedId = selection && index.provinceOf(selection)?.id;
  const { realm } = campaign;
  const having = (status: LandStatus) => world.provinces.filter(({ id }) => statusOf(realm, id) === status);
  const present = STATUSES.filter((status) => having(status).length > 0);
  // Un statut peut disparaître d'une semaine à l'autre : le filtre revient alors à toutes les provinces.
  const shown = filter !== null && present.includes(filter) ? filter : null;
  const isOwn = (id: ProvinceId) => landOf(realm, id).ownerId === realm.playerId;
  // L'empire d'abord, puis les autres terres par statut.
  const provinces = present.filter((status) => shown === null || status === shown).flatMap(having).toSorted((a, b) => Number(isOwn(b.id)) - Number(isOwn(a.id)));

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
        {[null, ...present].map((status) => (
          <button key={status ?? "all"} type="button" aria-pressed={status === shown} onClick={() => setFilter(status)}>
            {status ? t.realm.statuses[status] : t.provinces.all}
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
                    <small><Rich text={region && regionName(region)} plain /></small>
                  </th>
                  <td className="number">{formatNumber(populationOf(province.id, campaign))}</td>
                  <td className="number">{province.water.availability}</td>
                  <td><ResourceTag id={province.mainResource} /></td>
                  <td><Development level={developmentOf(province.id, campaign)} /></td>
                  <td><LandTag landId={province.id} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ViewSheet>
  );
}
