"use client";

import { Rich } from "@/components/text/Rich";
import { ResourceTag } from "@/components/ui/Tags";
import { buildingDefinition, BUILDING_TYPES } from "@/core/capital";
import { RESOURCE_IDS } from "@/core/economy";
import type { LedgerLine } from "@/core/types";
import { formatChange, formatNumber, t } from "@/i18n";
import { sourceName } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";

/** Chaque ressource, ligne par ligne, puis chaque type de bâtiment. */
export function ProductionSection() {
  const { campaign, plan } = useCampaign();
  const { production } = t.economy;
  const rows = BUILDING_TYPES.flatMap((type) => {
    const owned = campaign.capital.buildings.filter((building) => building.type === type && building.level > 0);
    if (owned.length === 0) return [];
    const levels = owned.reduce((total, { level }) => total + level, 0);
    const output = plan.lines.filter(({ source, amount }) => source === type && amount > 0);
    const { upkeep, waterUse } = buildingDefinition(type);
    return [{ type, count: owned.length, levels, output, upkeep: upkeep * levels, water: waterUse * levels }];
  });
  return (
    <>
      <section>
        <h3><Rich text={production.byResource} plain /></h3>
        <p className="note"><Rich text={production.note} /></p>
        <ul className="ledgers">
          {RESOURCE_IDS.map((id) => (
            <li key={id}>
              <header>
                <ResourceTag id={id} />
                <strong data-trend={plan.flows[id].net < 0 ? "down" : "up"}>{formatChange(id, plan.flows[id].net)}</strong>
              </header>
              <Lines lines={plan.lines.filter(({ resource }) => resource === id)} />
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3><Rich text={production.byBuilding} plain /></h3>
        {rows.length === 0 ? (
          <p className="note"><Rich text={production.noBuildings} /></p>
        ) : (
          <div className="table-scroll">
            <table className="records">
              <thead>
                <tr>
                  <th scope="col">{production.building}</th>
                  <th scope="col" className="number">{production.levels}</th>
                  <th scope="col">{production.output}</th>
                  <th scope="col" className="number">{production.water}</th>
                  <th scope="col" className="number">{production.upkeep}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ type, count, levels, output, upkeep, water }) => (
                  <tr key={type}>
                    <th scope="row">{t.buildings[type].name}{count > 1 && ` (${count})`}</th>
                    <td className="number">{levels}</td>
                    <td>
                      {output.length === 0
                        ? <span className="note"><Rich text={production.supports} plain /></span>
                        : output.map(({ resource, amount }) => `${formatChange(resource, amount)} ${t.resources[resource].name.toLowerCase()}`).join(", ")}
                    </td>
                    <td className="number">{water > 0 ? formatNumber(water) : t.capital.free}</td>
                    <td className="number">{formatNumber(upkeep)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/** Lignes de compte, dans l'ordre du calcul. */
export function Lines({ lines }: { lines: readonly LedgerLine[] }) {
  return (
    <dl className="lines">
      {lines.map(({ resource, source, group, amount }) => (
        <div key={`${source}-${group}`}>
          <dt>{sourceName(source)}</dt>
          <dd data-trend={amount < 0 ? "down" : "up"}>{formatChange(resource, amount)}</dd>
        </div>
      ))}
    </dl>
  );
}
