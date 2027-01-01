"use client";

import { Rich } from "@/components/text/Rich";
import { STATUS_TONE } from "./statusTone";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { weekOf } from "@/core/calendar";
import type { ResourceStock } from "@/core/types";
import { formatAmount, formatChange, t } from "@/i18n";
import { describeModifier } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";
import { AlertList } from "./AlertList";
import { ObjectiveList } from "./ObjectiveList";
import { shortageOf } from "./stockState";

/** État de l'empire d'un coup d'œil : diagnostic, réserves et objectifs. */
export function OverviewSection() {
  const { campaign, stocks, alerts, status } = useCampaign();
  const { overview, statuses, modifiers } = t.economy;
  const tone = STATUS_TONE[status];
  const active = campaign.economy.modifiers;
  return (
    <>
      <section className="diagnosis" data-tone={tone}>
        <header>
          <Icon name={tone === "good" ? "check" : "alert"} size={30} />
          <div>
            <h3><Rich text={statuses[status].label} plain /></h3>
            <p><Rich text={statuses[status].text} /></p>
          </div>
        </header>
        {alerts.length > 0 ? <AlertList alerts={alerts} /> : <p><Rich text={overview.calm} /></p>}
      </section>

      <section>
        <h3><Rich text={overview.resources} plain /></h3>
        <ul className="resource-cards">
          {stocks.map((stock) => (
            <li key={stock.id}>
              <ResourceCard stock={stock} />
            </li>
          ))}
        </ul>
      </section>

      {active.length > 0 && (
        <section>
          <h3><Rich text={overview.active} plain /></h3>
          <ul className="ledger">
            {active.map(({ id, until }) => (
              <li key={id}>
                <div>
                  <strong><Rich text={modifiers[id]} plain /></strong>
                  <span><Rich text={describeModifier(id)} plain /></span>
                </div>
                <span><Rich text={until === null ? overview.lasting : overview.until(until - weekOf(campaign.day))} plain /></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3><Rich text={overview.objectives} plain /></h3>
        <ObjectiveList />
      </section>
    </>
  );
}

function ResourceCard({ stock }: { stock: ResourceStock }) {
  const { id, quantity, capacity, income, expenses } = stock;
  const { overview } = t.economy;
  const net = income - expenses;
  const state = shortageOf(stock);
  const pace =
    quantity >= capacity && net >= 0
      ? overview.full
      : Math.abs(net) < 0.05
        ? overview.steady
        : net < 0
          ? overview.lasts(Math.floor(quantity / -net))
          : overview.fills(Math.max(1, Math.ceil((capacity - quantity) / net)));
  return (
    <article className="resource-card" data-resource={id} data-state={state ?? undefined}>
      <header>
        <Icon name={id} size={30} />
        <h4>{t.resources[id].name}</h4>
        <strong data-trend={net < 0 ? "down" : "up"}>
          <span aria-hidden="true"><Rich text={net < 0 ? "▼" : net > 0 ? "▲" : "="} plain /></span> {formatChange(id, net)}
        </strong>
      </header>
      <Meter label={formatAmount(id, quantity)} value={quantity} max={capacity} display={overview.capacity(formatAmount(id, capacity))} tone="gold" />
      <dl>
        <div>
          <dt>{overview.produced}</dt>
          <dd><Rich text={formatChange(id, income)} /></dd>
        </div>
        <div>
          <dt>{overview.used}</dt>
          <dd><Rich text={formatChange(id, -expenses)} /></dd>
        </div>
      </dl>
      <p className="resource-pace">
        {state && <Icon name="alert" size={16} />}
        {pace}
      </p>
    </article>
  );
}
