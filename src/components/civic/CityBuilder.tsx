"use client";

import { useState } from "react";
import { Order, Price, Reasons } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import {
  CITY_STAGES, DISTRICTS, PEOPLE, WORKS, administrativeCapacity, charterCost, charterable, checkCharter, citiesOf, cityById, isForMemses, isSettled, levelsOf, memsesId, moodFactors, peopleOf, reportCity, workDefinition, worksOf,
} from "@/core/cities";
import { landsOf } from "@/core/realm";
import type { City, CityId, DistrictId, ResourceId } from "@/core/types";
import { formatNumber, formatSigned, formatTenth, t } from "@/i18n";
import { describeFounding } from "@/i18n/describeCivic";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { CityArt } from "./Art";
import { CityVitals } from "./CityPanel";
import { lookOf } from "./cityLook";
import { WorkCard, WorkOffer } from "./workParts";

const text = t.living.cities;
const { city: words } = text;

/** Le bâtisseur, ville par ville. Memses y trouve ses ouvrages extérieurs ; les autres, tous leurs quartiers. */
export function CityBuilder() {
  const { campaign } = useCampaign();
  const { cityId, openCity, site } = useGameUi();
  const { index } = useWorld();
  const { playerId } = campaign.realm;
  const home = memsesId(campaign);
  const cities = citiesOf(campaign, playerId);
  const current = cityId !== null && (cityId === home || cities.some(({ id }) => id === cityId)) ? cityId : (cities[0]?.id ?? home);
  const lands = landsOf(campaign.realm, playerId);
  const [landId, setLand] = useState(lands[0]?.id ?? "");
  const chosen = cityById(campaign, current);
  return (
    <div className="stack">
      <div className="city-tabs" role="group" aria-label={words.choose}>
        {[{ id: home, name: campaign.atlas.sites[home]!.name, people: Math.round(campaign.capital.population) }, ...cities.map((city) => ({ id: city.id, name: city.name, people: peopleOf(city) }))].map(({ id, name, people }) => (
          <button key={id} type="button" aria-pressed={id === current} onClick={() => openCity(id)}><strong>{name}</strong><span>{formatNumber(people)}</span></button>
        ))}
      </div>
      {chosen ? <CityHead key={`head-${chosen.id}`} city={chosen} /> : <p className="note">{words.memsesNote}</p>}
      {(!chosen || isSettled(chosen, campaign.day)) && <Districts key={`districts-${current}`} cityId={current} isMemses={current === home} />}
      <section className="tablet-inset">
        <div className="inset-title"><h3>{text.found.action}</h3><span className="note">{text.found.administration(cities.length, administrativeCapacity(campaign))}</span></div>
        <p>{text.found.actionNote} {text.found.administrationNote}</p>
        <div className="army-orders">
          <label className="pick"><span>{t.info.inProvince}</span><select value={landId} onChange={(event) => setLand(event.target.value)}>{lands.map(({ id }) => <option key={id} value={id}>{index.province(id)?.name}</option>)}</select></label>
          <button type="button" className="action" onClick={() => site({ purpose: "city", landId, tile: null })}><Icon name="map" size={20} />{text.found.choose}</button>
        </div>
        <Charters />
      </section>
    </div>
  );
}

/** Vieilles villes des provinces de l'empire qui n'ont pas encore de gouverneur. */
export function Charters({ landId, only }: { landId?: string; only?: string }) {
  const { campaign, act } = useCampaign();
  const { playerId } = campaign.realm;
  const towns = landsOf(campaign.realm, playerId).filter(({ id }) => !landId || id === landId).flatMap(({ id }) => charterable(campaign, id)).filter(({ id }) => !only || id === only);
  if (towns.length === 0) return null;
  return (
    <ul className="ledger">
      {towns.map(({ id, name }) => { const refusal = checkCharter(campaign, playerId, id); return <li key={id}><div><strong>{name}</strong><span>{text.found.charterNote}</span></div><Price cost={charterCost(campaign, playerId)} /><Order label={text.found.charter(name)} refusal={refusal && describeFounding(refusal)} onOrder={() => act({ kind: "charterTown", id })} /></li>; })}
    </ul>
  );
}

function CityHead({ city }: { city: City }) {
  const { campaign, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const [name, setName] = useState(city.name);
  const report = reportCity(campaign, city.id);
  const next = CITY_STAGES.find(({ stage }) => stage === report.stage + 1);
  const isRising = campaign.day < city.ready;
  const yields = (Object.entries(report.yields) as [ResourceId, number][]).filter(([, amount]) => amount >= 0.05);
  return (
    <section className="city-head">
      <div className="city-portrait">
        <CityArt look={lookOf(campaign, city)} />
        <button type="button" className="action" onClick={() => showOnMap({ kind: "settlement", id: city.id })}><Icon name="locate" size={18} />{t.info.showOnMap}</button>
      </div>
      <div className="stack">
        <header><h3>{city.name}</h3><p>{text.stages[report.stage].name}. {isRising ? words.rising(city.ready - campaign.day) : report.speciality ? text.specialities[report.speciality].name : words.noSpeciality}</p></header>
        {isRising ? <Meter label={words.rising(city.ready - campaign.day)} value={campaign.day - city.founded} max={Math.max(1, city.ready - city.founded)} display={null} tone="gold" /> : (
          <>
            <CityVitals city={city} />
            {next ? <Meter label={words.next(formatNumber(next.people), next.works)} value={Math.min(1, peopleOf(city) / next.people) * 50 + Math.min(1, worksOf(campaign, city.id).reduce((sum, { level }) => sum + level, 0) / next.works) * 50} max={100} display={text.stages[next.stage].name} tone="gold" /> : <p className="note">{words.top}</p>}
          </>
        )}
      </div>
      {!isRising && (
        <div className="stack">
          <Facts
            items={[
              { label: words.population, value: <>{formatNumber(report.population)}{city.moved !== 0 && <small>{words.moved(formatSigned(city.moved))}</small>}</> },
              { label: words.taxes, value: <b data-trend="up">{formatSigned(Math.round(report.tax))}</b> },
              { label: words.costs, value: <b data-trend={report.upkeep > 0 ? "down" : undefined}>{formatNumber(-Math.round(report.upkeep))}</b> },
              { label: words.output, value: yields.length === 0 ? words.nothing : <span className="yields">{yields.map(([id, amount]) => <span key={id}><Icon name={id} size={17} />{formatTenth(amount)}</span>)}</span> },
              { label: words.services, value: `${Math.round(report.services.given)} / ${report.services.needed}` },
              { label: words.water, value: <span data-trend={report.water.demand > report.water.supply ? "down" : undefined}>{report.water.demand} / {report.water.supply}</span> },
              ...(report.soil !== null ? [{ label: words.soil, value: `${report.soil} / 100` }] : []),
            ]}
          />
          <details className="disclosure"><summary>{words.inhabitants}</summary><dl className="lines">{PEOPLE.filter((id) => city.people[id] > 0).map((id) => <div key={id}><dt>{text.people[id]}</dt><dd>{formatNumber(city.people[id])}</dd></div>)}</dl></details>
          <details className="disclosure"><summary>{words.whyMood}</summary><Reasons items={moodFactors(campaign, city, report).map(({ id, points }) => ({ id, label: text.moods[id] ?? id, points }))} /></details>
          {city.origin === "founded" && <details className="disclosure"><summary>{words.rename}</summary><form className="name-form" onSubmit={(event) => { event.preventDefault(); act({ kind: "renameCity", id: city.id, name }); }}><label className="pick"><span>{text.found.name}</span><input type="text" value={name} maxLength={24} onChange={(event) => setName(event.target.value)} /></label><button type="submit" className="action">{words.rename}</button></form></details>}
        </div>
      )}
    </section>
  );
}

/** Huit quartiers : ce qui est bâti d'abord, ce qui peut l'être ensuite. */
function Districts({ cityId, isMemses }: { cityId: CityId; isMemses: boolean }) {
  const { campaign } = useCampaign();
  const works = worksOf(campaign, cityId);
  const report = reportCity(campaign, cityId);
  const catalogue = WORKS.filter(({ id }) => !isMemses || isForMemses(id));
  const districts = DISTRICTS.filter((id) => catalogue.some(({ district }) => district === id));
  const [district, setDistrict] = useState<DistrictId>(districts[0]!);
  const built = works.filter(({ type }) => workDefinition(type).district === district);
  // Ce qui se bâtit une seule fois quitte le catalogue ; l'âge requis range le reste.
  const offers = catalogue.filter(({ id, district: place, unique }) => place === district && !(unique && levelsOf(works, id) > 0)).toSorted((a, b) => a.stage - b.stage);
  return (
    <section>
      <p className="note">{words.slots(report.slots.used, report.slots.total)}. {words.lands(report.lands.used, report.lands.total)}. {words.crews}</p>
      <div className="lens-buttons districts" role="group" aria-label={words.all}>
        {districts.map((id) => { const count = works.filter(({ type }) => workDefinition(type).district === id).length; return <button key={id} type="button" aria-pressed={id === district} onClick={() => setDistrict(id)}>{text.districts[id]}{count > 0 && <b>{count}</b>}</button>; })}
      </div>
      <h3>{words.built}</h3>
      {built.length === 0 ? <p className="note">{words.empty}</p> : <div className="work-grid">{built.map((work) => <WorkCard key={work.id} work={work} />)}</div>}
      <h3>{words.available}</h3>
      <div className="work-grid">{offers.map(({ id }) => <WorkOffer key={id} cityId={cityId} type={id} />)}</div>
    </section>
  );
}
