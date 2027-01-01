"use client";

import { Rich } from "@/components/text/Rich";
import { DiagnosisList } from "@/components/help/DiagnosisCard";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { diagnosePopulation, homeToBuild } from "@/core/advisor";
import { COMFORT, citiesOf, cityById, cityVitals, ennoblement, lodgingOf, peopleIn, reportCity } from "@/core/cities";
import type { CityId, Factor, GrowthFactorId, HomeClass, PeopleId, Vitals, WorkId } from "@/core/types";
import { formatNumber, formatRate, formatSigned, t } from "@/i18n";
import { peopleTexts as text } from "@/i18n/peopleTexts";
import { workforceTexts } from "@/i18n/workforceTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const FLOWS = ["births", "deaths", "arrivals", "departures"] as const;
/** Premier ouvrage à bâtir pour loger chaque classe. */
const HOME_WORK: Readonly<Partial<Record<HomeClass, WorkId>>> = { basic: "workerHousing", artisan: "artisanQuarter", advanced: "residentialComplex", scholarly: "scholarsQuarter", noble: "nobleResidence" };

/** Naissances, décès, arrivées et départs, puis ce qui les explique. */
export function VitalsPanel({ vitals, rate, causes, before }: { vitals: Vitals; rate: number; causes: readonly Factor<GrowthFactorId>[]; before: number }) {
  const change = vitals.births - vitals.deaths + vitals.arrivals - vitals.departures;
  const { growth, population } = t.economy;
  return (
    <div className="even-split">
      <section>
        <h3>{text.movement}</h3>
        <dl className="flows">
          {FLOWS.map((id) => <div key={id} data-flow={id}><dt>{text[id]}<small><Rich text={text[`${id}Note`]} plain /></small></dt><dd><Rich text={formatSigned(id === "deaths" || id === "departures" ? -vitals[id] : vitals[id])} /></dd></div>)}
          <div className="flows-total"><dt>{text.total}<small>{formatNumber(before)} → {formatNumber(before + change)}</small></dt><dd data-trend={change < 0 ? "down" : "up"}>{formatSigned(change)}</dd></div>
        </dl>
      </section>
      <section>
        <h3>{text.why}</h3>
        <dl className="lines">
          {causes.toSorted((a, b) => Math.abs(b.points) - Math.abs(a.points)).map(({ id, points }) => <div key={id}><dt>{growth[id]}</dt><dd data-trend={points < 0 ? "down" : "up"}>{population.percent(formatRate(points))}</dd></div>)}
          <div className="lines-total"><dt>{text.rate}</dt><dd><Rich text={population.percent(formatRate(rate))} /></dd></div>
        </dl>
      </section>
    </div>
  );
}

/** Qui vit ici, dans quels logements, et ce qui fait grandir ou reculer la ville. Le même écran pour toutes les villes. */
export function PeopleTab({ cityId }: { cityId: CityId }) {
  const { campaign, plan } = useCampaign();
  const { openCity } = useGameUi();
  const city = cityById(campaign, cityId);
  const report = reportCity(campaign, cityId);
  const lodging = lodgingOf(campaign, cityId);
  const own = city ? cityVitals(campaign, city) : null;
  const vitals = own ?? plan.population.vitals!;
  const { unemployed, labour } = report.staff.totals;
  const free = Math.max(0, lodging.open - report.population);
  const nobles = peopleIn(campaign, cityId).nobles;
  const { rooms, pace, factors } = ennoblement(campaign, cityId);
  const cramped = (Object.entries(lodging.cramped) as [PeopleId, number][]).filter(([, count]) => count >= 5);
  return (
    <div className="stack">
      <dl className="tallies">
        <div><dt>{t.economy.population.people}</dt><dd><Rich text={formatNumber(report.population)} /></dd></div>
        <div><dt>{text.capacity}</dt><dd><Rich text={formatNumber(lodging.capacity)} /></dd><small>{free > 0 ? text.free(formatNumber(free)) : text.none}</small></div>
        <div><dt>{text.rate}</dt><dd><Rich text={t.economy.population.percent(formatRate(own?.rate ?? plan.population.rate))} /></dd><small>{text.ofPeople}</small></div>
        <div><dt>{text.unemployed}</dt><dd><Rich text={formatNumber(unemployed)} /></dd><small><Rich text={text.unemployedNote(Math.round((unemployed * 100) / Math.max(1, labour)))} plain /></small></div>
        <div><dt>{text.standard}</dt><dd><Rich text={lodging.standard} /></dd><small>{text.standardNote}</small></div>
      </dl>
      <DiagnosisList items={[diagnosePopulation(campaign, plan, cityId)]} openFirst />
      <VitalsPanel vitals={vitals} rate={own?.rate ?? plan.population.rate} causes={own?.causes ?? plan.population.growth} before={report.population} />

      <section>
        <h3>{text.housing}</h3>
        <p className="note"><Rich text={text.housingNote} /></p>
        <div className="homes">
          {lodging.homes.filter(({ id, capacity }) => capacity > 0 || HOME_WORK[id]).map(({ id, capacity, used, free: left }) => (
            <article key={id} data-class={id} data-empty={capacity === 0}>
              <header><h4>{text.homes[id].name}</h4><span title={text.comfort}><Icon name="home" size={15} />{text.comfort} {COMFORT[id]}</span></header>
              <p><Rich text={text.homes[id].text} /></p>
              <p className="note">{text.meant}{t.colon}{text.homes[id].eligible}</p>
              {capacity > 0 && <Meter label={text.homes[id].name} value={used} max={capacity} display={`${formatNumber(used)} / ${formatNumber(capacity)}`} tone={left === 0 ? "carnelian" : "turquoise"} />}
              <footer><small>{capacity === 0 ? "" : left > 0 ? text.free(formatNumber(left)) : text.none}</small>{HOME_WORK[id] && <button type="button" className="text-button" onClick={() => openCity(cityId, "build", HOME_WORK[id])}>{text.build}</button>}</footer>
            </article>
          ))}
        </div>
        {(cramped.length > 0 || lodging.homeless > 0) && (
          <div className="attention">
            {cramped.map(([id, count]) => <p key={id} className="warning"><Icon name="alert" size={18} /><span>{text.cramped(formatNumber(count), workforceTexts.groups[id].many.toLowerCase())}</span><button type="button" className="text-button" onClick={() => openCity(cityId, "build", id === "nobles" ? "nobleResidence" : homeToBuild(campaign, cityId))}>{text.build}</button></p>)}
            {lodging.homeless > 0 && <p className="warning"><Icon name="alert" size={18} /><span>{text.homeless(formatNumber(lodging.homeless))}</span><button type="button" className="text-button" onClick={() => openCity(cityId, "build", "workerHousing")}>{text.build}</button></p>}
          </div>
        )}
      </section>

      <div className="split">
        <section>
          <h3>{text.nobility}</h3>
          <p><Rich text={text.nobilityNote} /></p>
          <dl className="lines">
            <div><dt>{text.nobles}</dt><dd><Rich text={formatNumber(nobles)} /></dd></div>
            {rooms > 0 && factors.map(({ id, points }) => <div key={id}><dt>{text.nobleFactors[id]}</dt><dd data-trend="up"><Rich text={formatSigned(points)} /></dd></div>)}
          </dl>
          <p className="note"><Rich text={rooms > 0 ? `${text.ennobled(pace)}. ${text.rooms(formatNumber(rooms))}.` : text.noRooms} /></p>
          {rooms === 0 && <button type="button" className="text-button" onClick={() => openCity(cityId, "build", "nobleResidence")}>{text.build}{t.colon}{text.homes.noble.name}</button>}
        </section>
        {citiesOf(campaign, campaign.realm.playerId).length > 0 && <section><h3>{text.movesTitle}</h3><p><Rich text={text.moves} /></p></section>}
      </div>
    </div>
  );
}
