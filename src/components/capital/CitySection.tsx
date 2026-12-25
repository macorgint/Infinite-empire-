"use client";

import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ResourceTag } from "@/components/ui/Tags";
import {
  CREWS, busyCrews, buildingDefinition, maxLevelOf, checkUpgrade, priceOfLevel, daysOfLevel, effectsAt, freeSlots, listSlots, stageOf, statusOf,
} from "@/core/capital";
import type { Building } from "@/core/types";
import { formatChange, formatNumber, t } from "@/i18n";
import { describeEffects } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { BuildingGlyph } from "./BuildingGlyph";
import { CostList } from "./CostList";
import { LevelPreview } from "./LevelPreview";
import { OrderButton } from "./OrderButton";
import { ProjectProgress } from "./ProjectProgress";

const RATINGS = ["security", "administration", "culture", "connectivity", "waterEfficiency", "readiness"] as const;

/** État de la capitale : chiffres, travaux, production et bâtiments. */
export function CitySection({ onBuild }: { onBuild: () => void }) {
  const { campaign, report, stocks } = useCampaign();
  const { capital } = campaign;
  const slots = listSlots(capital);
  const works = capital.buildings.filter(({ project }) => project !== null);

  return (
    <>
      <dl className="city-figures">
        <div>
          <dt>{t.capital.population}</dt>
          <dd>{formatNumber(capital.population)}</dd>
          <dd>{t.capital.housing(formatNumber(report.housing))}</dd>
        </div>
        <div>
          <dt>{t.capital.level}</dt>
          <dd>{capital.level}</dd>
          <dd>{t.capitalStages[capital.level].name}</dd>
        </div>
        <div>
          <dt>{t.capital.slots}</dt>
          <dd>{freeSlots(capital).length}</dd>
          <dd>{t.capital.freeSlots(freeSlots(capital).length, stageOf(capital.level).slots)}</dd>
        </div>
        <div>
          <dt>{t.capital.crews}</dt>
          <dd>{CREWS - busyCrews(capital)}</dd>
          <dd>{t.capital.freeCrews(CREWS - busyCrews(capital), CREWS)}</dd>
        </div>
      </dl>

      <section>
        <h3>{t.capital.works}</h3>
        {works.length === 0 && !capital.expansion && <p className="note">{t.capital.noWorks}</p>}
        <div className="works">
          {works.map(({ id, type, project }) => (
            <ProjectProgress key={id} label={t.requirements.building(t.buildings[type].name, project!.targetLevel)} project={project!} />
          ))}
          {capital.expansion && <ProjectProgress label={t.capital.growth} project={capital.expansion} />}
        </div>
      </section>

      <div className="split">
        <section>
          <h3>{t.capital.production}</h3>
          <div className="table-scroll">
            <table className="records">
              <thead>
                <tr>
                  <th scope="col">{t.economy.resource}</th>
                  <th scope="col" className="number">{t.economy.income}</th>
                  <th scope="col" className="number">{t.economy.expenses}</th>
                  <th scope="col" className="number">{t.economy.balance}</th>
                </tr>
              </thead>
              <tbody>
                {stocks.map(({ id, income, expenses }) => (
                  <tr key={id}>
                    <th scope="row"><ResourceTag id={id} /></th>
                    <td className="number">{formatChange(id, income)}</td>
                    <td className="number">{formatChange(id, -expenses)}</td>
                    <td className="number" data-trend={income < expenses ? "down" : "up"}>
                      <strong>{formatChange(id, income - expenses)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="ratings">
          <h3>{t.capital.condition}</h3>
          <Meter label={t.capital.satisfaction} value={campaign.economy.satisfaction} max={100} tone="gold" />
          <Meter label={t.capital.prosperity} value={report.prosperity} max={100} tone="gold" />
          <Meter label={t.capital.stability} value={report.stability} max={100} />
          {RATINGS.map((id) => (
            <Meter key={id} label={t.capital[id]} value={report[id]} max={100} />
          ))}
        </section>
      </div>

      <section>
        <h3>{t.capital.buildings}</h3>
        <ul className="slots">
          {slots.map(({ index, building, unlocksAt }) => (
            <li key={index} className="slot" data-state={building ? statusOf(building) : unlocksAt ? "locked" : "free"}>
              {building ? (
                <BuildingCard building={building} />
              ) : unlocksAt ? (
                <div className="slot-empty">
                  <Icon name="lock" size={26} />
                  <strong>{t.capital.lockedSlot}</strong>
                  <span>{t.capital.unlocksAt(unlocksAt)}</span>
                </div>
              ) : (
                <button type="button" className="slot-empty" onClick={onBuild}>
                  <Icon name="plus" size={28} />
                  <strong>{t.capital.emptySlot}</strong>
                  <span>{t.capital.chooseBuilding}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function BuildingCard({ building }: { building: Building }) {
  const { campaign, upgrade } = useCampaign();
  const { id, type, level, project } = building;
  const { name, epithet, description } = t.buildings[type];
  const { effects } = buildingDefinition(type);
  const maxLevel = maxLevelOf(campaign, type);
  const status = statusOf(building);
  const next = level + 1;
  return (
    <article className="building">
      <header>
        <BuildingGlyph type={type} />
        <div>
          <h4>{name}</h4>
          <p>{epithet}</p>
          <p className="building-status">
            <span data-status={status}>{t.constructionStatus[status]}</span>
            {level > 0 && t.capital.buildingLevel(level, maxLevel)}
          </p>
        </div>
      </header>
      <p>{description}</p>
      {level > 0 && (
        <ul className="effects">
          {describeEffects(effectsAt(effects, level)).map((effect) => (
            <li key={effect}>{effect}</li>
          ))}
        </ul>
      )}
      <footer>
        {project ? (
          <ProjectProgress label={t.capital.buildingLevel(project.targetLevel, maxLevel)} project={project} />
        ) : level >= maxLevel ? (
          <p className="note">{t.refusals.maxLevel}</p>
        ) : (
          <>
            <LevelPreview type={type} buildingId={id} />
            <CostList cost={priceOfLevel(campaign, type, next)} days={daysOfLevel(type, next)} />
            <OrderButton
              label={t.capital.upgrade(next)}
              fullLabel={t.capital.upgradeNamed(name, next)}
              refusal={checkUpgrade(campaign, building)}
              onOrder={() => upgrade(id, type)}
            />
          </>
        )}
      </footer>
    </article>
  );
}
