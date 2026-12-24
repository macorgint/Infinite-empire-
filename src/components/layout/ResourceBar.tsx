"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import type { ResourceId, ResourceStock } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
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
        <span>{t.day(date.day)}</span>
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
  const tooltipId = `resource-${id}`;

  return (
    <li className="resource" data-resource={id} data-open={open}>
      <button type="button" aria-describedby={tooltipId} aria-expanded={open} onClick={onToggle}>
        <Icon name={id} size={28} />
        <span className="resource-text">
          <span className="resource-name">{name}</span>
          <span className="resource-value">
            {formatNumber(quantity)}
            <small data-trend={balance < 0 ? "down" : "up"}>{formatSigned(balance)}</small>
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
            {formatNumber(quantity)} {t.resourceBar.of} {formatNumber(capacity)}
          </dd>
          <dt>{t.resourceBar.income}</dt>
          <dd>{formatSigned(income)}</dd>
          <dt>{t.resourceBar.expenses}</dt>
          <dd>{formatSigned(-expenses)}</dd>
        </dl>
        <p className="tooltip-note">
          {formatSigned(balance)} {t.resourceBar.perSeason}
        </p>
      </div>
    </li>
  );
}
