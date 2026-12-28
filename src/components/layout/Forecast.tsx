"use client";

import { Rich } from "@/components/text/Rich";
import { AlertList } from "@/components/economy/AlertList";
import { Icon } from "@/components/ui/Icon";
import { DAYS_PER_WEEK } from "@/core/calendar";
import { RESOURCE_IDS } from "@/core/economy";
import { formatAmount, formatChange, formatNumber, formatSigned, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

/** Ce que la fin de la semaine va changer : le même calcul que celui qui sera appliqué. */
export function Forecast() {
  const { campaign, plan, alerts } = useCampaign();
  const { showForecast, openEconomy } = useGameUi();
  const { week: text } = t.economy;
  const { capital, day } = campaign;
  const { population } = plan;
  const { satisfaction } = population;
  const isDone = (endDay: number) => endDay <= day + DAYS_PER_WEEK;
  const finishing = capital.buildings.flatMap(({ id, type, project }) =>
    project && isDone(project.endDay) ? [{ id, name: t.requirements.building(t.buildings[type].name, project.targetLevel) }] : [],
  );
  if (capital.expansion && isDone(capital.expansion.endDay)) finishing.push({ id: "expansion", name: t.requirements.capitalLevel(capital.expansion.targetLevel as 1) });
  const urgent = alerts.filter(({ severity }) => severity !== "notice").slice(0, 3);

  return (
    <div className="forecast" role="dialog" aria-label={text.forecastTitle}>
      <header>
        <h2>{text.forecastTitle}</h2>
        <button type="button" className="round-button" aria-label={text.closeForecast} onClick={() => showForecast(false)}>
          <Icon name="close" size={18} />
        </button>
      </header>
      <ul className="forecast-flows">
        {RESOURCE_IDS.map((id) => {
          const { before, after } = plan.flows[id];
          const change = after - before;
          return (
            <li key={id} data-resource={id}>
              <Icon name={id} size={20} />
              <span>{t.resources[id].name}</span>
              <strong data-trend={change < 0 ? "down" : "up"}>{formatChange(id, change)}</strong>
              <small>{formatAmount(id, after)}</small>
            </li>
          );
        })}
      </ul>
      <dl className="forecast-people">
        <div>
          <dt>{text.people}</dt>
          <dd>
            {formatNumber(population.after)} <small>({formatSigned(population.after - population.before)})</small>
          </dd>
        </div>
        <div>
          <dt>{text.satisfaction}</dt>
          <dd>
            {satisfaction.after} <small>({formatSigned(satisfaction.after - satisfaction.before)})</small>
          </dd>
        </div>
        <div>
          <dt>{text.finishing}</dt>
          <dd><Rich text={finishing.length > 0 ? finishing.map(({ name }) => name).join("; ") : text.noFinishing} /></dd>
        </div>
      </dl>
      {urgent.length > 0 && <AlertList alerts={urgent} withRemedies={false} />}
      <button type="button" className="action" onClick={() => openEconomy("overview")}>
        {text.more}
      </button>
    </div>
  );
}
