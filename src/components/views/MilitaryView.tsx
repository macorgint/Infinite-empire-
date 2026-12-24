"use client";

import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { formatNumber, t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

export function MilitaryView() {
  const { showOnMap } = useGameUi();
  const { index, realm } = useWorld();
  const totalStrength = realm.armies.reduce((total, army) => total + army.strength, 0);
  return (
    <ViewSheet view="military">
      <p className="headline">
        <strong>{formatNumber(totalStrength)}</strong> {t.military.total}
      </p>
      <ul className="hosts">
        {realm.armies.map((army) => (
          <li key={army.id}>
            <div className="host-title">
              <h3>{army.name}</h3>
              <button
                type="button"
                className="action"
                onClick={() => showOnMap({ kind: "settlement", id: army.stationedAt })}
              >
                <Icon name="locate" size={20} />
                {t.info.showOnMap}
              </button>
            </div>
            <Facts
              items={[
                { label: t.military.commander, value: army.commander },
                { label: t.military.stationed, value: index.settlement(army.stationedAt)?.name },
                { label: t.military.orders, value: army.orders },
              ]}
            />
            <div className="host-meters">
              <Meter
                label={t.military.strength}
                value={army.strength}
                max={army.maxStrength}
                display={`${formatNumber(army.strength)} ${t.resourceBar.of} ${formatNumber(army.maxStrength)}`}
                tone="gold"
              />
              <Meter label={t.military.morale} value={army.morale} max={100} display={`${army.morale}%`} />
            </div>
          </li>
        ))}
      </ul>
    </ViewSheet>
  );
}
