"use client";

import { Rich } from "@/components/text/Rich";
import { VitalsPanel } from "@/components/city/PeopleTab";
import { DiagnosisList } from "@/components/help/DiagnosisCard";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { diagnosePopulation } from "@/core/advisor";
import { memsesId } from "@/core/cities";
import type { ResourceId } from "@/core/types";
import { formatNumber, formatRate, formatSigned, t } from "@/i18n";
import { peopleTexts } from "@/i18n/peopleTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

/** Habitants, besoins, et raisons de leur nombre comme de leur humeur. */
export function PopulationSection() {
  const { campaign, plan } = useCampaign();
  const { openEconomy, openCapital } = useGameUi();
  const { population: text, satisfaction: moods, council } = t.economy;
  const { population, lines } = plan;
  const { satisfaction } = population;
  const amountOf = (resource: ResourceId, source: string) =>
    Math.abs(lines.reduce((total, line) => total + (line.resource === resource && line.source === source ? line.amount : 0), 0));
  return (
    <>
      <dl className="city-figures">
        <div>
          <dt>{text.people}</dt>
          <dd><Rich text={formatNumber(population.before)} /></dd>
          <dd><Rich text={text.room(formatNumber(population.capacity))} /></dd>
        </div>
        <div>
          <dt>{text.rate}</dt>
          <dd><Rich text={text.percent(formatRate(population.rate))} /></dd>
          <dd><Rich text={text.newcomers(formatSigned(population.after - population.before))} /></dd>
        </div>
        <div>
          <dt>{text.eats}</dt>
          <dd><Rich text={formatNumber(amountOf("food", "people"))} /></dd>
          <dd><Rich text={text.perWeek} /></dd>
        </div>
        <div>
          <dt>{text.drinks}</dt>
          <dd><Rich text={formatNumber(amountOf("water", "people"))} /></dd>
          <dd><Rich text={text.perWeek} /></dd>
        </div>
      </dl>
      <Meter label={t.info.populationCapacity} value={population.before} max={population.capacity} display={`${formatNumber(population.before)} / ${formatNumber(population.capacity)}`} />
      <DiagnosisList items={[diagnosePopulation(campaign, plan, memsesId(campaign))]} openFirst />
      {population.vitals && <VitalsPanel vitals={population.vitals} rate={population.rate} causes={population.growth} before={population.before} />}
      <button type="button" className="text-button" onClick={() => openCapital("people")}><Icon name="home" size={18} />{peopleTexts.title}</button>
      <div className="stack">
        <section>
          <h3>{text.mood}</h3>
          <Meter label={text.satisfaction} value={satisfaction.before} max={100} tone="gold" display={`${satisfaction.before} / 100`} />
          <p className="note"><Rich text={text.heading(satisfaction.target)} /></p>
          <dl className="lines">
            {satisfaction.factors.map(({ id, points }) => (
              <div key={id}>
                <dt>{moods[id]}</dt>
                <dd data-trend={points < 0 ? "down" : "up"}>{formatSigned(points)}</dd>
              </div>
            ))}
          </dl>
          <p className="note"><Rich text={text.note} /></p>
          <button type="button" className="text-button" onClick={() => openEconomy("council")}>
            <Icon name="court" size={18} />
            {council.taxes}, {council.decrees.toLowerCase()}
          </button>
        </section>
      </div>
    </>
  );
}
