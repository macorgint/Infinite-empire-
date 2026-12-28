"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { GrowthSection } from "@/components/capital/GrowthSection";
import { DiagnosisList } from "@/components/help/DiagnosisCard";
import { diagnoseCity } from "@/core/advisor";
import { Order, Price, Reasons } from "@/components/realm/parts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ResourceTag } from "@/components/ui/Tags";
import { administrativeCapacity, charterCost, charterable, checkCharter, citiesOf, cityById, developmentOf, isSettled, moodFactors, reportCity, type CityWarning } from "@/core/cities";
import { landsOf } from "@/core/realm";
import type { City, CityId, ResourceId, WorkId } from "@/core/types";
import { formatChange, formatNumber, formatSigned, formatTenth, t } from "@/i18n";
import { cityTexts } from "@/i18n/cityTexts";
import { cityViewTexts } from "@/i18n/cityViewTexts";
import { describeFounding } from "@/i18n/describeCivic";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { CityModel } from "./CityModel";
import type { OptionType } from "./options";

const text = cityViewTexts.overview;
/** Premier remède à chaque souci, à Memses puis ailleurs. */
const REMEDY: Readonly<Record<CityWarning, readonly [OptionType, WorkId]>> = {
  food: ["estate", "agriculturalEstate"], water: ["reservoir", "waterReservoir"], housing: ["workerHousing", "workerHousing"], jobs: ["resourceWorkshop", "resourceWorkshop"], services: ["temple", "templeOfNephar"], soil: ["restorationStation", "restorationStation"], unrest: ["temple", "templeOfNephar"],
};
const CROWN_RATINGS = ["prosperity", "security", "administration", "culture", "connectivity", "waterEfficiency", "readiness"] as const;

/** L'essentiel d'une ville sur un écran : ce qu'elle est, ce qui lui manque, ce qui la fait grandir. */
export function OverviewTab({ cityId }: { cityId: CityId }) {
  const { campaign, plan, report: capital, stocks } = useCampaign();
  const { openCity } = useGameUi();
  const city = cityById(campaign, cityId);
  const report = reportCity(campaign, cityId);
  const development = developmentOf(campaign, cityId);
  const isRising = city !== undefined && !isSettled(city, campaign.day);
  const happiness = Math.round(city ? city.satisfaction : campaign.economy.satisfaction);
  const stability = Math.round(city ? city.stability : capital.stability);
  const prosperity = Math.round(city ? city.prosperity : capital.prosperity);
  const room = Math.max(0, report.lodging.open - report.population);
  const problems = isRising ? [] : diagnoseCity(campaign, plan, cityId);
  // Un diagnostic dit déjà tout du logement plein, de la nourriture et de l'eau de l'empire.
  const warnings = report.warnings.filter((id) => !(id === "housing" && problems.some((one) => one.id === "full" || one.id === "falling")) && !(id === "food" && problems.some((one) => one.id === "foodLow")));
  const yields = (Object.entries(report.yields) as [ResourceId, number][]).filter(([, amount]) => amount >= 0.05);
  const food = stocks.find(({ id }) => id === "food")!;
  const next = development.next === null ? null : { points: development.next - development.score, name: cityViewTexts.stages[Math.min(6, development.stage + 1) as 1].name };
  return (
    <div className="stack">
      {isRising && <Meter label={cityTexts.city.rising(city.ready - campaign.day)} value={campaign.day - city.founded} max={Math.max(1, city.ready - city.founded)} display="" tone="gold" />}
      <div className="overview-head">
        <button type="button" className="overview-model" aria-label={cityViewTexts.view.tabs.model} onClick={() => openCity(cityId, "model")}><CityModel cityId={cityId} variant="portrait" /></button>
        <dl className="vitals">
          <div><dt>{text.population}</dt><dd><Rich text={formatNumber(report.population)} /></dd><small>{city ? text.perWeek(formatSigned(city.moved)) : cityViewTexts.stages[development.stage].text}</small></div>
          <div><dt>{text.happiness}</dt><dd data-low={happiness < 40}>{happiness}</dd><Meter label={text.happiness} value={happiness} max={100} display={null} tone={happiness < 40 ? "carnelian" : "gold"} /></div>
          <div><dt>{text.stability}</dt><dd data-low={stability < 35}>{stability}</dd><Meter label={text.stability} value={stability} max={100} display={null} tone={stability < 35 ? "carnelian" : "turquoise"} /></div>
          <div><dt>{text.housing}</dt><dd><Rich text={formatNumber(report.housing)} /></dd><button type="button" className="text-button" onClick={() => openCity(cityId, "people")}>{room > 0 ? text.room(formatNumber(room)) : text.full}</button></div>
          <div><dt>{text.workforce}</dt><dd><Rich text={formatNumber(report.staff.totals.labour)} /></dd><small>{text.workforceNote(formatNumber(report.staff.totals.unemployed))}</small></div>
          <div><dt>{text.economy}</dt><dd><Rich text={prosperity} /></dd><Meter label={text.economy} value={prosperity} max={100} display={null} tone="gold" /></div>
          <div><dt>{text.food}</dt><dd><Rich text={formatSigned(Math.round(city ? report.yields.food - report.needs.food : food.income - food.expenses))} /></dd><small>{city ? text.empireFood(formatSigned(Math.round(food.income - food.expenses))) : text.perWeek(formatSigned(Math.round(food.income - food.expenses)))}</small></div>
          <div><dt>{text.water}</dt><dd data-low={report.water.demand > report.water.supply}>{report.water.supply}</dd><small><Rich text={text.waterUse(report.water.demand)} plain /></small></div>
        </dl>
      </div>

      <section>
        <h3>{text.attention}</h3>
        {report.warnings.length === 0 && problems.length === 0 ? <p className="note"><Icon name="check" size={17} /> {text.calm}</p> : (
          <>
          <DiagnosisList items={problems} />
          {warnings.length > 0 && <ul className="attention">
            {warnings.map((id) => <li key={id} className="warning"><Icon name="alert" size={18} /><span>{cityTexts.warnings[id]}</span><button type="button" className="text-button" onClick={() => openCity(cityId, "build", REMEDY[id][city ? 1 : 0])}>{text.warningHelp[id]}</button></li>)}
          </ul>}
          </>
        )}
      </section>

      <section>
        <h3>{text.development}{t.colon}{cityViewTexts.stages[development.stage].name}</h3>
        <ol className="stage-track" aria-label={text.stageOf(development.stage)}>{([1, 2, 3, 4, 5, 6] as const).map((stage) => <li key={stage} data-state={stage < development.stage ? "past" : stage === development.stage ? "now" : "next"} title={cityViewTexts.stages[stage].name}><span><Rich text={stage} plain /></span></li>)}</ol>
        <p><Rich text={next ? text.next(next.name, next.points) : text.top} /></p>
        <details className="disclosure">
          <summary>{text.why}</summary>
          <p className="note"><Rich text={text.whyNote} /></p>
          <div className="ratings">{development.factors.map(({ id, points, max }) => <Meter key={id} label={cityViewTexts.factors[id]} value={points} max={max} display={`${formatTenth(points)} / ${max}`} tone="gold" />)}</div>
        </details>
      </section>

      <div className="split">
        <section>
          <h3>{text.economy}</h3>
          <dl className="lines">
            {city && <div><dt>{text.taxes}</dt><dd data-trend="up"><Rich text={formatSigned(Math.round(report.tax))} /></dd></div>}
            <div><dt>{text.upkeep}</dt><dd><Rich text={formatNumber(-Math.round(report.upkeep))} /></dd></div>
            <div><dt>{text.output}</dt><dd>{yields.length === 0 ? cityTexts.city.nothing : <span className="yields">{yields.map(([id, amount]) => <span key={id}><Icon name={id} size={17} />{formatTenth(amount)}</span>)}</span>}</dd></div>
            {city && <div><dt>{text.services}</dt><dd><Rich text={text.served(Math.round(report.services.given), report.services.needed)} /></dd></div>}
            {report.soil !== null && <div><dt>{cityTexts.city.soil}</dt><dd>{report.soil} / 100</dd></div>}
            {report.speciality && <div><dt>{cityTexts.city.speciality}</dt><dd><Rich text={cityTexts.specialities[report.speciality].name} /></dd></div>}
          </dl>
          {city && !isRising && <details className="disclosure"><summary>{cityTexts.city.whyMood}</summary><Reasons items={moodFactors(campaign, city, report).map(({ id, points }) => ({ id, label: cityTexts.moods[id] ?? id, points }))} /></details>}
          {city?.origin === "founded" && <Rename city={city} />}
        </section>
        {!city && (
          <section>
            <h3>{text.crownFigures}</h3>
            <p className="note"><Rich text={text.capitalNote} /></p>
            <div className="ratings">{CROWN_RATINGS.map((id) => <Meter key={id} label={t.capital[id]} value={capital[id]} max={100} />)}</div>
          </section>
        )}
      </div>

      {!city && (
        <>
          <details className="disclosure" open={campaign.capital.expansion !== null}><summary>{text.expansion}</summary><p className="note"><Rich text={text.expansionNote} /></p><GrowthSection /></details>
          <details className="disclosure">
            <summary>{text.production}</summary>
            <div className="table-scroll">
              <table className="records">
                <thead><tr><th scope="col">{t.economy.resource}</th><th scope="col" className="number">{t.economy.income}</th><th scope="col" className="number">{t.economy.expenses}</th><th scope="col" className="number">{t.economy.balance}</th></tr></thead>
                <tbody>{stocks.map(({ id, income, expenses }) => <tr key={id}><th scope="row"><ResourceTag id={id} /></th><td className="number">{formatChange(id, income)}</td><td className="number">{formatChange(id, -expenses)}</td><td className="number" data-trend={income < expenses ? "down" : "up"}><strong>{formatChange(id, income - expenses)}</strong></td></tr>)}</tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <FoundCity />
    </div>
  );
}

function Rename({ city }: { city: City }) {
  const { act } = useCampaign();
  const [name, setName] = useState(city.name);
  return (
    <details className="disclosure"><summary>{cityTexts.city.rename}</summary>
      <form className="name-form" onSubmit={(event) => { event.preventDefault(); act({ kind: "renameCity", id: city.id, name }); }}><label className="pick"><span>{text.rename}</span><input type="text" value={name} maxLength={24} onChange={(event) => setName(event.target.value)} /></label><button type="submit" className="action">{cityTexts.city.rename}</button></form>
    </details>
  );
}

/** Une ville de plus : la fonder sur une case, ou donner un gouverneur à un vieux bourg. */
function FoundCity() {
  const { campaign } = useCampaign();
  const { site } = useGameUi();
  const { index } = useWorld();
  const { playerId } = campaign.realm;
  const lands = landsOf(campaign.realm, playerId);
  const [landId, setLand] = useState(lands[0]?.id ?? "");
  const { found } = cityTexts;
  return (
    <details className="disclosure">
      <summary>{text.found}</summary>
      <p>{found.actionNote} {found.administrationNote}</p>
      <p className="note"><Rich text={found.administration(citiesOf(campaign, playerId).length, administrativeCapacity(campaign))} /></p>
      <div className="army-orders">
        <label className="pick"><span>{t.info.inProvince}</span><select value={landId} onChange={(event) => setLand(event.target.value)}>{lands.map(({ id }) => <option key={id} value={id}>{index.province(id)?.name}</option>)}</select></label>
        <button type="button" className="action" onClick={() => site({ purpose: "city", landId, tile: null })}><Icon name="map" size={20} />{found.choose}</button>
      </div>
      <Charters />
    </details>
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
      {towns.map(({ id, name }) => { const refusal = checkCharter(campaign, playerId, id); return <li key={id}><div><strong><Rich text={name} plain /></strong><span>{cityTexts.found.charterNote}</span></div><Price cost={charterCost(campaign, playerId)} /><Order label={cityTexts.found.charter(name)} refusal={refusal && describeFounding(refusal)} onOrder={() => act({ kind: "charterTown", id })} /></li>; })}
    </ul>
  );
}
