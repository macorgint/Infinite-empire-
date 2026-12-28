"use client";

import { Rich } from "@/components/text/Rich";
import { LandContext } from "@/components/panels/LandContext";
import { PanelHeading } from "@/components/panels/PanelHeading";
import { KingdomLink, Reasons } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { attractionOf, moodFactors, ownerOfCity, peopleOf, reportCity, worksOf } from "@/core/cities";
import type { City } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { CityArt } from "./Art";
import { lookOf } from "./cityLook";
import { WorkSign } from "./workParts";
import { workDefinition } from "@/core/cities";

const text = t.living.cities;
const { city: words } = text;

/** Cinq jauges qui résument une ville, et ce qui les menace. */
export function CityVitals({ city }: { city: City }) {
  const { campaign } = useCampaign();
  const report = reportCity(campaign, city.id);
  const percent = (value: number) => `${Math.round(value)}${t.percent}`;
  return (
    <>
      <div className="ratings">
        <Meter label={words.prosperity} value={Math.round(city.prosperity)} max={100} tone="gold" />
        <Meter label={words.satisfaction} value={Math.round(city.satisfaction)} max={100} tone={city.satisfaction < 40 ? "carnelian" : "gold"} />
        <Meter label={words.employment} value={report.employment * 100} max={100} display={percent(report.employment * 100)} />
        <Meter label={words.housing} value={report.population} max={report.housing} display={words.homes(formatNumber(report.population), formatNumber(report.housing))} tone={report.population > report.housing * 0.95 ? "carnelian" : "turquoise"} />
        <Meter label={words.stability} value={Math.round(city.stability)} max={100} />
      </div>
      {report.warnings.map((id) => <p key={id} className="warning"><Icon name="alert" size={18} />{text.warnings[id]}</p>)}
    </>
  );
}

/** Une ville touchée sur la carte : l'essentiel, puis le chemin vers son bâtisseur. */
export function CityPanel({ city }: { city: City }) {
  const { campaign } = useCampaign();
  const { index } = useWorld();
  const { select, showOnMap, openCity } = useGameUi();
  const owner = ownerOfCity(campaign, city);
  const isOwn = owner === campaign.realm.playerId;
  const report = reportCity(campaign, city.id);
  const isRising = campaign.day < city.ready;
  const works = worksOf(campaign, city.id).filter(({ level }) => level > 0);
  const province = index.province(city.landId);
  return (
    <>
      <PanelHeading title={city.name} subtitle={isOwn ? text.stages[report.stage].name : owner ? words.foreign(kingdomName(campaign.realm, owner)) : words.eyebrow} />
      <CityArt look={lookOf(campaign, city)} />
      <p className="lead"><Rich text={isRising ? words.rising(city.ready - campaign.day) : text.stages[report.stage].text} /></p>
      {isRising && <Meter label={words.rising(city.ready - campaign.day)} value={campaign.day - city.founded} max={Math.max(1, city.ready - city.founded)} display={null} tone="gold" />}
      <Facts
        items={[
          { label: words.population, value: <>{formatNumber(peopleOf(city))}{city.moved !== 0 && <small>{words.moved(formatSigned(city.moved))}</small>}</> },
          { label: words.speciality, value: report.speciality ? <>{text.specialities[report.speciality].name}<small>{text.specialities[report.speciality].text}</small></> : words.nothing },
          ...(isOwn ? [] : [{ label: words.stage, value: text.stages[report.stage].name }, { label: t.info.ownership, value: owner ? <KingdomLink id={owner} /> : t.realm.none }]),
          { label: t.info.inProvince, value: province?.name ?? "" },
        ]}
      />
      {isOwn && !isRising && (
        <>
          <section className="panel-section"><CityVitals city={city} /></section>
          <button type="button" className="action" onClick={() => openCity(city.id)}><Icon name="capital" size={20} />{words.open}</button>
          <details className="disclosure"><summary>{words.whyMood}</summary><Reasons items={moodFactors(campaign, city, report).map(({ id, points }) => ({ id, label: text.moods[id] ?? id, points }))} /><p className="note"><Rich text={text.effects.attraction(`${Math.round(attractionOf(campaign, city, report) * 100)}${t.percent}`)} /></p></details>
        </>
      )}
      {works.length > 0 && (
        <section className="panel-section">
          <h3><Rich text={isOwn ? words.built : t.info.development} plain /></h3>
          <ul className="work-list">{works.slice(0, isOwn ? 40 : 8).map(({ id, type, level, tile }) => <li key={id}><WorkSign category={workDefinition(type).category} size={18} />{tile !== null ? <button type="button" className="text-button" onClick={() => select({ kind: "work", id })}>{text.works[type].name}</button> : <span>{text.works[type].name}</span>}<small><Rich text={words.level(level)} plain /></small></li>)}</ul>
        </section>
      )}
      <LandContext landId={city.landId} />
      <div className="actions">
        <button type="button" className="action" onClick={() => showOnMap({ kind: "settlement", id: city.id })}><Icon name="locate" size={20} />{t.info.showOnMap}</button>
        <button type="button" className="action" onClick={() => select({ kind: "province", id: city.landId })}><Icon name="provinces" size={20} />{t.info.viewProvince}</button>
      </div>
    </>
  );
}
