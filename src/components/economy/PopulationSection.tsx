"use client";

import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import type { ResourceId } from "@/core/types";
import { formatNumber, formatRate, formatSigned, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

/** Habitants, besoins, et raisons de leur nombre comme de leur humeur. */
export function PopulationSection() {
  const { plan } = useCampaign();
  const { openEconomy } = useGameUi();
  const { population: text, growth, satisfaction: moods, council } = t.economy;
  const { population, lines } = plan;
  const { satisfaction } = population;
  const amountOf = (resource: ResourceId, source: string) =>
    Math.abs(lines.reduce((total, line) => total + (line.resource === resource && line.source === source ? line.amount : 0), 0));
  return (
    <>
      <dl className="city-figures">
        <div>
          <dt>{text.people}</dt>
          <dd>{formatNumber(population.before)}</dd>
          <dd>{text.room(formatNumber(population.capacity))}</dd>
        </div>
        <div>
          <dt>{text.rate}</dt>
          <dd>{text.percent(formatRate(population.rate))}</dd>
          <dd>{text.newcomers(formatSigned(population.after - population.before))}</dd>
        </div>
        <div>
          <dt>{text.eats}</dt>
          <dd>{formatNumber(amountOf("food", "people"))}</dd>
          <dd>{text.perWeek}</dd>
        </div>
        <div>
          <dt>{text.drinks}</dt>
          <dd>{formatNumber(amountOf("water", "people"))}</dd>
          <dd>{text.perWeek}</dd>
        </div>
      </dl>
      <Meter label={t.info.populationCapacity} value={population.before} max={population.capacity} display={`${formatNumber(population.before)} / ${formatNumber(population.capacity)}`} />
      <div className="even-split">
        <section>
          <h3>{text.growth}</h3>
          <dl className="lines">
            {population.growth.map(({ id, points }) => (
              <div key={id}>
                <dt>{growth[id]}</dt>
                <dd data-trend={points < 0 ? "down" : "up"}>{text.percent(formatRate(points))}</dd>
              </div>
            ))}
            <div className="lines-total">
              <dt>{text.rate}</dt>
              <dd>{text.percent(formatRate(population.rate))}</dd>
            </div>
          </dl>
        </section>
        <section>
          <h3>{text.mood}</h3>
          <Meter label={text.satisfaction} value={satisfaction.before} max={100} tone="gold" display={`${satisfaction.before} / 100`} />
          <p className="note">{text.heading(satisfaction.target)}</p>
          <dl className="lines">
            {satisfaction.factors.map(({ id, points }) => (
              <div key={id}>
                <dt>{moods[id]}</dt>
                <dd data-trend={points < 0 ? "down" : "up"}>{formatSigned(points)}</dd>
              </div>
            ))}
          </dl>
          <p className="note">{text.note}</p>
          <button type="button" className="text-button" onClick={() => openEconomy("council")}>
            <Icon name="court" size={18} />
            {council.taxes}, {council.decrees.toLowerCase()}
          </button>
        </section>
      </div>
    </>
  );
}
