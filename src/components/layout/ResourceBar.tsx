"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { shortageOf } from "@/components/economy/stockState";
import type { ResourceId, ResourceStock } from "@/core/types";
import { formatAmount, formatChange, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

export function ResourceBar() {
  const { stocks, date } = useCampaign();
  const [openId, setOpenId] = useState<ResourceId | null>(null);

  // Au doigt, l'info-bulle s'ouvre d'un appui et se ferme au suivant.
  useEffect(() => {
    if (!openId) return;
    const close = () => setOpenId(null);
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("click", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openId]);

  return (
    <header className="topbar">
      <h1 className="brand">{t.brand}</h1>
      <ul className="resources" aria-label={t.resourceBar.label}>
        {stocks.map((stock) => (
          <ResourceItem
            key={stock.id}
            stock={stock}
            open={openId === stock.id}
            onToggle={() => setOpenId(openId === stock.id ? null : stock.id)}
          />
        ))}
      </ul>
      <p className="date">
        <strong>{t.date(date.year)}</strong>
        <span>{t.seasons[date.season]}</span>
        <span>{t.week(date.week)}</span>
      </p>
    </header>
  );
}

interface ResourceItemProps {
  stock: ResourceStock;
  open: boolean;
  onToggle: () => void;
}

function ResourceItem({ stock, open, onToggle }: ResourceItemProps) {
  const { id, quantity, capacity, income, expenses } = stock;
  const { name, description } = t.resources[id];
  const balance = income - expenses;
  const state = shortageOf(stock);
  const tooltipId = `resource-${id}`;

  return (
    <li className="resource" data-resource={id} data-open={open} data-state={state ?? undefined}>
      <button type="button" aria-describedby={tooltipId} aria-expanded={open} onClick={onToggle}>
        <Icon name={id} size={28} />
        <span className="resource-text">
          <span className="resource-name">
            {name}
            {state && <Icon name="alert" size={15} />}
          </span>
          <span className="resource-value">
            {formatAmount(id, quantity)}
            <small data-trend={balance < 0 ? "down" : "up"}>{formatChange(id, balance)}</small>
          </span>
        </span>
        <Meter label={`${name}, ${t.resourceBar.stored}`} value={quantity} max={capacity} display={null} />
      </button>
      <div className="tooltip" id={tooltipId} role="tooltip">
        <strong>{name}</strong>
        <p>{description}</p>
        <dl>
          <dt>{t.resourceBar.stored}</dt>
          <dd>
            {formatAmount(id, quantity)} {t.resourceBar.of} {formatAmount(id, capacity)}
          </dd>
          <dt>{t.resourceBar.income}</dt>
          <dd>{formatChange(id, income)}</dd>
          <dt>{t.resourceBar.expenses}</dt>
          <dd>{formatChange(id, -expenses)}</dd>
        </dl>
        {state && (
          <p className="tooltip-state">
            <Icon name="alert" size={16} />
            {t.economy.overview.states[state]}
          </p>
        )}
        <p className="tooltip-note">
          {formatChange(id, balance)} {t.resourceBar.perWeek}
        </p>
      </div>
    </li>
  );
}
