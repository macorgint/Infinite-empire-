"use client";

import { Rich } from "@/components/text/Rich";
import { ResourceTag } from "@/components/ui/Tags";
import { stageOf } from "@/core/capital";
import { RESOURCE_IDS, bookBalance } from "@/core/economy";
import type { CompletionEvent } from "@/core/types";
import { formatAmount, formatChange, formatNumber, formatSigned, t } from "@/i18n";
import { describeWeek } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";
import { AlertList } from "./AlertList";

const { report: text } = t.economy;

const describeCompletion = (event: CompletionEvent) =>
  event.kind === "expanded"
    ? t.notices.expanded(event.level, stageOf(event.level).slots)
    : event.kind === "built"
      ? t.notices.built(t.buildings[event.type].name)
      : t.notices.upgraded(t.buildings[event.type].name, event.level);

/** Bilan de la dernière semaine close, puis ce qui mérite d'être regardé maintenant. */
export function ReportSection() {
  const { campaign, alerts } = useCampaign();
  const { report } = campaign.economy;
  if (!report) return <p className="note"><Rich text={text.none} /></p>;
  const { week, flows, population, completed, book } = report;
  const { satisfaction } = population;
  return (
    <>
      <section>
        <h3><Rich text={describeWeek(week)} plain /></h3>
        <div className="table-scroll">
          <table className="records">
            <thead>
              <tr>
                <th scope="col">{t.economy.resource}</th>
                <th scope="col" className="number">{text.opening}</th>
                <th scope="col" className="number">{t.economy.overview.produced}</th>
                <th scope="col" className="number">{t.economy.overview.used}</th>
                <th scope="col" className="number">{text.closing}</th>
              </tr>
            </thead>
            <tbody>
              {RESOURCE_IDS.map((id) => {
                const { before, income, expenses, after, unmet, overflow } = flows[id];
                return (
                  <tr key={id}>
                    <th scope="row">
                      <ResourceTag id={id} />
                      {unmet > 0 && <small data-trend="down">{text.missing(formatAmount(id, unmet))}</small>}
                      {overflow > 0 && <small>{text.lost(formatAmount(id, overflow))}</small>}
                    </th>
                    <td className="number">{formatAmount(id, before)}</td>
                    <td className="number">{formatChange(id, income)}</td>
                    <td className="number">{formatChange(id, -expenses)}</td>
                    <td className="number" data-trend={after < before ? "down" : "up"}>
                      <strong>{formatAmount(id, after)}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <dl className="lines">
        <div>
          <dt>{text.decisions}</dt>
          <dd>{formatChange("gold", bookBalance(book))} {t.resources.gold.name.toLowerCase()}</dd>
        </div>
        <div>
          <dt>{text.people}</dt>
          <dd>
            {text.peopleChange(formatNumber(population.before), formatNumber(population.after))} ({formatSigned(population.after - population.before)})
          </dd>
        </div>
        <div>
          <dt>{text.mood}</dt>
          <dd><Rich text={text.peopleChange(String(satisfaction.before), String(satisfaction.after))} /></dd>
        </div>
      </dl>
      <section>
        <h3>{text.completed}</h3>
        {completed.length === 0 ? (
          <p className="note"><Rich text={text.noCompleted} /></p>
        ) : (
          <ul className="achieved">
            {completed.map((event, index) => (
              <li key={index}><Rich text={describeCompletion(event)} /></li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>{text.next}</h3>
        {alerts.length > 0 ? <AlertList alerts={alerts} /> : <p><Rich text={t.economy.overview.calm} /></p>}
      </section>
    </>
  );
}
