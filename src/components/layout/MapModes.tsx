"use client";

import type { CSSProperties, ReactNode } from "react";
import { useRealm } from "@/components/realm/useRealm";
import { DepositIcon } from "@/components/ui/DepositIcon";
import { Icon, type IconName } from "@/components/ui/Icon";
import { surveyShare } from "@/core/exploration";
import { foreignKingdoms } from "@/core/realm";
import type { BiomeId, DepositKind, Rarity, RelationStatus } from "@/core/types";
import { OWNERSHIP_COLORS } from "@/game/config/allegiance";
import { BIOME_COLORS } from "@/game/map/ground/palette";
import { ECONOMIC_LENSES, LENS_COLORS, MAP_MODES, MILITARY_COLORS, RELATION_COLORS, STABILITY_COLORS, type EconomicLens, type MapMode } from "@/game/map/mapPlan";
import { RARITY_COLORS } from "@/game/map/resourceIcons";
import { t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.atlas;
const { scale } = t.realm.modes;

const MODE_ICONS: Readonly<Record<MapMode, IconName>> = {
  political: "court", terrain: "terrain", resources: "crystals", economic: "economy", military: "military", diplomatic: "diplomacy", stability: "stability",
};
const DEPOSIT_KINDS: readonly DepositKind[] = ["gold", "grain", "sandstone", "water", "sanctum", "crystals", "obsidian", "salt"];
const LAND_BIOMES: readonly BiomeId[] = ["deepDesert", "dunes", "rocky", "highlands", "mountains", "volcanic", "fertile", "oasis", "steppe", "salt", "canyon", "basin", "coast", "crystal", "lake", "sea"];

interface Sample { color: string; label: string }

function Samples({ items, shape = "dot" }: { items: readonly Sample[]; shape?: "dot" | "tile" }) {
  return <ul data-shape={shape}>{items.map(({ color, label }) => <li key={label}><i style={{ background: color }} />{label}</li>)}</ul>;
}

function Lines({ items }: { items: readonly { kind: string; color?: string; label: string }[] }) {
  return <ul>{items.map(({ kind, color, label }) => <li key={label}><i data-line={kind} style={{ "--line": color } as CSSProperties} />{label}</li>)}</ul>;
}

/** Partie repliée d'une légende : l'essentiel d'abord, le détail pour qui le cherche. */
function Fold({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return <details className="legend-fold"><summary><Icon name={icon} size={16} />{title}</summary>{children}</details>;
}

function PoliticalLegend() {
  const { realm, colorOf } = useRealm();
  // Les empires ont chacun leur couleur ; les cités indépendantes la partagent.
  return (
    <>
      <Samples items={[
        { color: OWNERSHIP_COLORS.imperial, label: kingdomName(realm, realm.playerId) },
        ...foreignKingdoms(realm).filter(({ kind }) => kind !== "local").map(({ id }) => ({ color: colorOf(id), label: kingdomName(realm, id) })),
        { color: OWNERSHIP_COLORS.independent, label: t.realm.statuses.independent },
        { color: OWNERSHIP_COLORS.neutral, label: text.borders.unclaimed },
      ]} />
      <Fold icon="provinces" title={text.borders.title}><Lines items={[
        { kind: "kingdom", label: text.borders.kingdom },
        { kind: "province", label: text.borders.province },
        { kind: "occupied", label: text.borders.occupied },
        { kind: "contested", label: text.borders.contested },
      ]} /></Fold>
    </>
  );
}

function ResourceLegend() {
  const { campaign } = useRealm();
  return (
    <>
      <ul className="legend-icons">
        {DEPOSIT_KINDS.map((kind) => <li key={kind}><DepositIcon kind={kind} size={26} />{text.deposits[kind].name}</li>)}
        <li><DepositIcon kind="gold" state="active" size={26} />{text.active}</li>
        <li><DepositIcon kind="unknown" size={26} />{text.unsurveyed}</li>
      </ul>
      <Fold icon="crystals" title={text.symbols}>
        <Samples shape="tile" items={(Object.entries(RARITY_COLORS) as [Rarity, string][]).map(([id, color]) => ({ color, label: text.rarities[id] }))} />
        <p>{text.richnessHelp} {text.surveyed(Math.round(surveyShare(campaign) * 100))}.</p>
      </Fold>
    </>
  );
}

function EconomicLegend({ lens, onChoose }: { lens: EconomicLens; onChoose: (lens: EconomicLens) => void }) {
  return (
    <>
      <div className="lens-buttons" role="group" aria-label={text.lensLabel}>
        {ECONOMIC_LENSES.map((id) => <button key={id} type="button" aria-pressed={id === lens} onClick={() => onChoose(id)}>{text.lenses[id].name}</button>)}
      </div>
      <p>{text.lenses[lens].help}</p>
      <div className="lens-scale">
        <span>{text.poor}</span>
        {LENS_COLORS[lens].map((color) => <i key={color} style={{ background: color }} />)}
        <span>{text.rich}</span>
      </div>
    </>
  );
}

function legendOf(mode: MapMode, lens: EconomicLens, onChoose: (lens: EconomicLens) => void): ReactNode {
  switch (mode) {
    case "political":
      return <PoliticalLegend />;
    case "terrain":
      return <Samples shape="tile" items={LAND_BIOMES.map((id) => ({ color: `rgb(${BIOME_COLORS[id].join()})`, label: text.biomes[id].name }))} />;
    case "resources":
      return <ResourceLegend />;
    case "economic":
      return <EconomicLegend lens={lens} onChoose={onChoose} />;
    case "military":
      return (
        <>
          <Samples items={[
            { color: MILITARY_COLORS.own, label: scale.yours }, { color: MILITARY_COLORS.ally, label: t.realm.kingdom.allies }, { color: MILITARY_COLORS.enemy, label: scale.enemy },
            { color: MILITARY_COLORS.other, label: scale.others }, { color: "#34375c", label: text.military.hidden },
          ]} />
          <p>{text.military.pass}</p>
        </>
      );
    case "diplomatic":
      return <Samples items={[{ color: MILITARY_COLORS.own, label: scale.yours }, ...(Object.entries(RELATION_COLORS) as [RelationStatus, string][]).map(([id, color]) => ({ color, label: t.realm.relations[id] }))]} />;
    case "stability":
      return <Samples items={(["calm", "uneasy", "restless", "revolt"] as const).map((id) => ({ color: STABILITY_COLORS[id], label: scale[id] }))} />;
  }
}

/** Sur téléphone, la légende attend qu'on l'ouvre : elle cacherait la moitié de la carte. */
const foldOnPhone = (legend: HTMLDetailsElement | null) => {
  if (legend && window.matchMedia("(max-width: 640px)").matches) legend.open = false;
};

/** Plans de la carte, et la légende de celui qui est ouvert. */
export function MapModes() {
  const { mapMode, economicLens, setMapMode, setLens } = useGameUi();
  return (
    <div className="map-modes">
      <div className="mode-buttons" role="group" aria-label={text.modeLabel}>
        {MAP_MODES.map((mode) => (
          <button key={mode} type="button" aria-pressed={mode === mapMode} title={text.modes[mode].help} onClick={() => setMapMode(mode)}>
            <Icon name={MODE_ICONS[mode]} size={19} />
            {text.modes[mode].name}
          </button>
        ))}
      </div>
      <details className="map-legend" open ref={foldOnPhone}>
        <summary><Icon name={MODE_ICONS[mapMode]} size={16} />{text.modes[mapMode].help}</summary>
        {legendOf(mapMode, economicLens, setLens)}
        <Fold icon="tile" title={text.tiles.title}><p>{text.tiles.text}</p></Fold>
      </details>
    </div>
  );
}
