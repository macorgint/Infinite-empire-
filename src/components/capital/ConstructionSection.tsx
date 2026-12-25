"use client";

import { useEffect, useRef, useState } from "react";
import {
  BUILDING_CATEGORIES, BUILDING_TYPES, buildingDefinition, maxLevelOf, checkConstruction, priceOfLevel, daysOfLevel, freeSlots, stageOf,
} from "@/core/capital";
import type { BuildingCategory, BuildingType } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeEffects, describeRequirement } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { BuildingGlyph } from "./BuildingGlyph";
import { CostList } from "./CostList";
import { LevelPreview } from "./LevelPreview";
import { OrderButton } from "./OrderButton";

/** Catalogue des bâtiments, par catégorie. */
export function ConstructionSection() {
  const { capital } = useCampaign().campaign;
  const [filter, setFilter] = useState<BuildingCategory | null>(null);
  return (
    <>
      <div className="catalogue-bar">
        <div className="filters" role="group" aria-label={t.capital.category}>
          {[null, ...BUILDING_CATEGORIES].map((category) => (
            <button key={category ?? "all"} type="button" aria-pressed={category === filter} onClick={() => setFilter(category)}>
              {category ? t.buildingCategories[category] : t.capital.allCategories}
            </button>
          ))}
        </div>
        <p>
          {t.capital.slots}: <strong>{t.capital.freeSlots(freeSlots(capital).length, stageOf(capital.level).slots)}</strong>
        </p>
      </div>
      {BUILDING_CATEGORIES.filter((category) => filter === null || category === filter).map((category) => (
        <section key={category}>
          <h3>{t.buildingCategories[category]}</h3>
          <ul className="catalogue">
            {BUILDING_TYPES.filter((type) => buildingDefinition(type).category === category).map((type) => (
              <li key={type}>
                <CatalogueEntry type={type} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function CatalogueEntry({ type }: { type: BuildingType }) {
  const { campaign, construct } = useCampaign();
  const { name, epithet, description } = t.buildings[type];
  const { effects, unique, upkeep, waterUse, requires } = buildingDefinition(type);
  const { provinceId, buildings } = campaign.capital;
  const isWanted = useGameUi().wantedBuilding === type;
  const entryRef = useRef<HTMLElement>(null);
  // Un conseil a mené ici : le bâtiment dont il parlait vient au centre de l'écran.
  useEffect(() => {
    if (isWanted) entryRef.current?.scrollIntoView({ block: "center" });
  }, [isWanted]);
  const owned = buildings.filter((building) => building.type === type).length;
  return (
    <article ref={entryRef} className="building" data-type={type} data-wanted={isWanted}>
      <header>
        <BuildingGlyph type={type} />
        <div>
          <h4>{name}</h4>
          <p>{epithet}</p>
          <p className="building-status">
            {unique && <span>{t.capital.unique}</span>}
            {owned > 0 && t.capital.owned(owned)}
          </p>
        </div>
      </header>
      <p>{description}</p>
      <div>
        <p className="effects-title">
          {t.capital.perLevel(maxLevelOf(campaign, type))}
        </p>
        <ul className="effects">
          {describeEffects(effects).map((effect) => (
            <li key={effect}>{effect}</li>
          ))}
          {waterUse > 0 && <li data-kind="upkeep">{t.capital.waterUse(formatNumber(waterUse))}</li>}
          {upkeep > 0 && <li data-kind="upkeep">{t.capital.upkeep(formatNumber(upkeep))}</li>}
        </ul>
      </div>
      {requires.length > 0 && (
        <p className="note">
          {t.capital.requires} {requires.map(describeRequirement).join(", ")}
        </p>
      )}
      <footer>
        <LevelPreview type={type} buildingId={null} />
        <CostList cost={priceOfLevel(campaign, type, 1)} days={daysOfLevel(type, 1)} />
        <OrderButton
          label={t.capital.build}
          fullLabel={t.capital.buildNamed(name)}
          refusal={checkConstruction(campaign, provinceId, type)}
          onOrder={() => construct(type)}
        />
      </footer>
    </article>
  );
}
