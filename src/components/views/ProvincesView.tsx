"use client";

import { Development } from "@/components/ui/Development";
import { OwnershipTag, ResourceTag } from "@/components/ui/Tags";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { PROVINCES, findSettlement } from "@/data/mock/world";
import { formatNumber, t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";

export function ProvincesView() {
  const { selection, select } = useGameUi();
  const selectedId =
    selection?.kind === "settlement" ? findSettlement(selection.id)?.provinceId : selection?.id;

  return (
    <ViewSheet view="provinces">
      <div className="table-scroll">
        <table className="records">
          <thead>
            <tr>
              <th scope="col">{t.provinces.name}</th>
              <th scope="col" className="number">{t.provinces.population}</th>
              <th scope="col">{t.provinces.resource}</th>
              <th scope="col">{t.provinces.development}</th>
              <th scope="col">{t.provinces.allegiance}</th>
            </tr>
          </thead>
          <tbody>
            {PROVINCES.map((province) => (
              <tr
                key={province.id}
                data-selected={province.id === selectedId}
                onClick={() => select({ kind: "province", id: province.id })}
              >
                <th scope="row">
                  <button type="button" className="row-button" aria-pressed={province.id === selectedId}>
                    {province.name}
                  </button>
                  <small>{t.provinceTypes[province.type]}</small>
                </th>
                <td className="number">{formatNumber(province.population)}</td>
                <td><ResourceTag id={province.mainResource} /></td>
                <td><Development level={province.development} /></td>
                <td><OwnershipTag status={province.ownership.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ViewSheet>
  );
}
