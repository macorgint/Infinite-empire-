"use client";

import { Meter } from "@/components/ui/Meter";
import { ResourceTag } from "@/components/ui/Tags";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { formatNumber, formatSigned, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

export function EconomyView() {
  const { select } = useGameUi();
  const { world } = useWorld();
  const { stocks } = useCampaign();
  return (
    <ViewSheet view="economy">
      <div className="table-scroll">
        <table className="records">
          <thead>
            <tr>
              <th scope="col">{t.economy.resource}</th>
              <th scope="col" className="wide">{t.economy.stored}</th>
              <th scope="col" className="number">{t.economy.income}</th>
              <th scope="col" className="number">{t.economy.expenses}</th>
              <th scope="col" className="number">{t.economy.balance}</th>
            </tr>
          </thead>
          <tbody>
            {stocks.map(({ id, quantity, capacity, income, expenses }) => (
              <tr key={id}>
                <th scope="row"><ResourceTag id={id} /></th>
                <td className="wide">
                  <Meter
                    label={formatNumber(quantity)}
                    value={quantity}
                    max={capacity}
                    display={`${t.resourceBar.of} ${formatNumber(capacity)}`}
                    tone="gold"
                  />
                </td>
                <td className="number">{formatSigned(income)}</td>
                <td className="number">{formatSigned(-expenses)}</td>
                <td className="number" data-trend={income < expenses ? "down" : "up"}>
                  <strong>{formatSigned(income - expenses)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section>
        <h3>{t.economy.sources}</h3>
        <ul className="ledger">
          {world.provinces.filter(({ ownership }) => ownership.status === "imperial").map((province) => (
            <li key={province.id}>
              <button
                type="button"
                className="row-button"
                onClick={() => select({ kind: "province", id: province.id })}
              >
                {province.name}
              </button>
              <ResourceTag id={province.mainResource} />
            </li>
          ))}
        </ul>
      </section>
    </ViewSheet>
  );
}
