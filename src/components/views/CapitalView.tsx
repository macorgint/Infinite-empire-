"use client";

import { CapitalVista } from "@/components/ui/CapitalVista";
import { Development } from "@/components/ui/Development";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { DISTRICTS, MONUMENT } from "@/data/mock/realm";
import { SETTLEMENTS } from "@/data/mock/world";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";

const CAPITAL = SETTLEMENTS.find((settlement) => settlement.type === "capital");

export function CapitalView() {
  const { showOnMap } = useGameUi();
  return (
    <ViewSheet view="capital">
      <CapitalVista />
      {CAPITAL && (
        <button
          type="button"
          className="action action-inline"
          onClick={() => showOnMap({ kind: "settlement", id: CAPITAL.id })}
        >
          <Icon name="locate" size={20} />
          {t.info.showOnMap}
        </button>
      )}
      <div className="split">
        <section>
          <h3>{t.capital.districts}</h3>
          <ul className="ledger">
            {DISTRICTS.map(({ id, name, purpose, level }) => (
              <li key={id}>
                <div>
                  <strong>{name}</strong>
                  <span>{purpose}</span>
                </div>
                <Development level={level} />
              </li>
            ))}
          </ul>
        </section>
        <section className="tablet-inset">
          <h3>{t.capital.monument}</h3>
          <p className="inset-title">{MONUMENT.name}</p>
          <p>{MONUMENT.description}</p>
          <Meter label={t.capital.progress} value={MONUMENT.progress} max={100} display={`${MONUMENT.progress}%`} tone="gold" />
          <p className="note">{t.capital.seasonsLeft(MONUMENT.seasonsLeft)}</p>
        </section>
      </div>
    </ViewSheet>
  );
}
