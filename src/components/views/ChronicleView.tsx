"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ViewSheet } from "@/components/ui/ViewSheet";
import type { DispatchCategory } from "@/core/types";
import { CHRONICLE } from "@/data/mock/realm";
import { t } from "@/i18n";

const CATEGORIES = [...new Set(CHRONICLE.map((entry) => entry.category))];

export function ChronicleView() {
  const [filter, setFilter] = useState<DispatchCategory | null>(null);
  const entries = filter ? CHRONICLE.filter((entry) => entry.category === filter) : CHRONICLE;

  return (
    <ViewSheet view="chronicle">
      <div className="filters" role="group" aria-label={t.chronicle.filter}>
        {[null, ...CATEGORIES].map((category) => (
          <button
            key={category ?? "all"}
            type="button"
            aria-pressed={category === filter}
            onClick={() => setFilter(category)}
          >
            {category ? t.categories[category] : t.chronicle.all}
          </button>
        ))}
      </div>
      <ol className="chronicle">
        {entries.map((entry) => (
          <li key={entry.id} data-category={entry.category}>
            <span className="seal">
              <Icon name={entry.category} size={20} />
            </span>
            <div>
              <p className="chronicle-date">
                {t.date(entry.date.year)}, {entry.date.season}
              </p>
              <h3>{entry.title}</h3>
              <p>{entry.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </ViewSheet>
  );
}
