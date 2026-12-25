"use client";

import { Development } from "@/components/ui/Development";
import { ManagementNotice } from "@/components/province/ManagementNotice";
import { ProvinceRatings } from "@/components/province/ProvinceRatings";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { LandHolder, ResourceTag } from "@/components/ui/Tags";
import { LandState } from "@/components/realm/LandAffairs";
import { MarchCard } from "@/components/realm/March";
import { landOf } from "@/core/realm";
import { isKnownLandmark, surveyedLands } from "@/core/exploration";
import { developmentOf, populationOf } from "@/core/selectors";
import type { Province } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { stageTexts } from "@/i18n/stageTexts";
import { describeProvince, landmarkName, regionName } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { CountryCard } from "./CountryCard";
import { LandActions } from "./LandActions";
import { PanelHeading } from "./PanelHeading";

export function ProvincePanel({ province }: { province: Province }) {
  const { select, navigate } = useGameUi();
  const { index } = useWorld();
  const { campaign } = useCampaign();
  const region = index.region(province.regionId);
  const settlements = index.settlementsOf(province.id);
  const surveyed = surveyedLands(campaign);
  const landmarks = index.landmarksOf(province.id).filter((landmark) => isKnownLandmark(surveyed, landmark));
  const { ownerId } = landOf(campaign.realm, province.id);
  const isForeign = ownerId !== null && ownerId !== campaign.realm.playerId;

  return (
    <>
      <PanelHeading title={province.name} subtitle={region && regionName(region)} />
      <MarchCard landId={province.id} />
      <ManagementNotice landId={province.id} />
      {isForeign && <CountryCard id={ownerId} />}
      {province.id === campaign.capital.provinceId && <button type="button" className="action" onClick={() => navigate("capital")}><Icon name="capital" size={20} />{t.info.openCapital}</button>}
      <LandActions key={province.id} landId={province.id} />
      <Facts
        items={[
          { label: t.info.ownership, value: <LandHolder landId={province.id} /> },
          { label: t.info.terrain, value: t.terrains[province.terrain] },
          {
            label: t.info.population,
            value: <>{formatNumber(populationOf(province.id, campaign))}<small>{t.info.capacity(formatNumber(province.populationCapacity))}</small></>,
          },
          { label: t.info.mainResource, value: <ResourceTag id={province.mainResource} /> },
          { label: t.info.development, value: <Development level={developmentOf(province.id, campaign)} /> },
        ]}
      />

      <LandState landId={province.id} />
      <details className="disclosure">
        <summary>{stageTexts.land.more}</summary>
        {region && <p className="lead">{describeProvince(province, region)}</p>}
        <Facts items={[{ label: t.atlas.size, value: t.atlas.tileCount(province.area) }, { label: t.info.climate, value: t.info.degrees(province.temperature) }]} />
        <ProvinceRatings province={province} />
      </details>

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
    </>
  );
}
