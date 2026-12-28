"use client";

import { Rich } from "@/components/text/Rich";
import { newDraft } from "@/components/trade/newDraft";
import type { CSSProperties, ReactNode } from "react";
import { useRealm } from "@/components/realm/useRealm";
import { DepositIcon } from "@/components/ui/DepositIcon";
import { Icon, type IconName } from "@/components/ui/Icon";
import { AGE_IDS, heldMonuments } from "@/core/ages";
import type { DynastyTab } from "@/core/dynasty";
import { greatHouses } from "@/core/families";
import { surveyShare } from "@/core/exploration";
import { foreignKingdoms, landsOf } from "@/core/realm";
import { reachAbroad } from "@/core/statecraft";
import type { BiomeId, DepositKind, Rarity } from "@/core/types";
import { OWNERSHIP_COLORS } from "@/game/config/allegiance";
import { BIOME_COLORS } from "@/game/map/ground/palette";
import {
  ACCESS_COLORS, AGE_COLORS, CLAIM_COLORS, DYNASTIC_COLORS, HOUSE_COLORS, HIDDEN_COLOR, KNOWLEDGE_COLORS, LAW_COLORS, LENS_COLORS, MAP_FILTERS, MAP_MODES, MILITARY_COLORS, BLOC_COLORS, CONTEST_COLORS, SPY_COLORS, STANDING_COLORS, SCALE_COLORS, STABILITY_COLORS, TREATY_COLORS, type EconomicLens, type MapFilter, type MapMode,
} from "@/game/map/mapPlan";
import { SUMM_COLORS } from "@/game/map/civicPlan";
import { RARITY_COLORS } from "@/game/map/resourceIcons";
import { ROUTE_COLORS, knownLanes } from "@/game/map/routePlan";
import { t } from "@/i18n";
import { ageTexts } from "@/i18n/ageTexts";
import { lineageTexts } from "@/i18n/lineageTexts";
import { kingdomName } from "@/i18n/describeRealm";
import { intelligenceTexts } from "@/i18n/intelligenceTexts";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.atlas;
const { summat, cities } = t.living;
const { legend } = stageTexts;
const { scale } = t.realm.modes;

export const MODE_ICONS: Readonly<Record<MapMode, IconName>> = {
  political: "court", provinces: "provinces", diplomatic: "diplomacy", influence: "influence", trade: "trade", military: "military", intelligence: "covert", economic: "economy", technology: "technology", terrain: "terrain", exploration: "exploration",
};
const DEPOSIT_KINDS: readonly DepositKind[] = ["gold", "grain", "sandstone", "water", "sanctum", "crystals", "obsidian", "salt"];
const LAND_BIOMES: readonly BiomeId[] = ["deepDesert", "dunes", "rocky", "highlands", "mountains", "volcanic", "fertile", "oasis", "steppe", "salt", "canyon", "basin", "coast", "crystal", "lake", "sea"];

interface Sample { color: string; label: string }

function Samples({ items, shape = "dot" }: { items: readonly Sample[]; shape?: "dot" | "tile" }) {
  return <ul data-shape={shape}>{items.map(({ color, label }) => <li key={label}><i style={{ background: color }} /><Rich text={label} plain /></li>)}</ul>;
}
/** Une couleur et un nom par clé, dans l'ordre de la table des couleurs. */
const samplesOf = <Id extends string>(colors: Readonly<Record<Id, string>>, names: Readonly<Record<Id, string>>): readonly Sample[] => (Object.keys(colors) as Id[]).map((id) => ({ color: colors[id], label: names[id] }));

function Lines({ items }: { items: readonly { kind: string; color?: string; label: string }[] }) {
  return <ul>{items.map(({ kind, color, label }) => <li key={label}><i data-line={kind} style={{ "--line": color } as CSSProperties} />{label}</li>)}</ul>;
}

/** Partie repliée d'une légende : l'essentiel d'abord, le détail pour qui le cherche. */
function Fold({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return <details className="legend-fold"><summary><Icon name={icon} size={16} />{title}</summary>{children}</details>;
}

/** Cinq teintes entre deux extrêmes. */
function Scale({ colors, low, high }: { colors: readonly string[]; low: string; high: string }) {
  return <div className="lens-scale"><span>{low}</span>{colors.map((color) => <i key={color} style={{ background: color }} />)}<span>{high}</span></div>;
}

function PowersLegend() {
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

/** Vos provinces, à un appui de leur fiche : c'est ici que leurs noms vivent. */
function ProvincesLegend() {
  const { realm, playerId } = useRealm();
  const { openProvince } = useGameUi();
  const lands = landsOf(realm, playerId);
  return (
    <>
      <PowersLegend />
      <Fold icon="crown" title={text.yourProvinces(lands.length)}>
        <ul className="legend-links">{lands.map(({ id, name }) => <li key={id}><button type="button" className="text-button" onClick={() => openProvince(id)}>{name}</button></li>)}</ul>
      </Fold>
    </>
  );
}

function DepositLegend() {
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

function TradeLegend() {
  const { campaign } = useRealm();
  const { draftRoute, routeDraft } = useGameUi();
  return (
    <>
      <p><Rich text={legend.routeCount(campaign.trade.routes.length, knownLanes(campaign).length)} /></p>
      {!routeDraft && <button type="button" className="legend-action" onClick={() => draftRoute(newDraft(campaign))}><Icon name="plus" size={16} />{legend.newRoute}</button>}
      <Fold icon="trade" title={legend.routesTitle}><Lines items={(Object.keys(ROUTE_COLORS) as (keyof typeof ROUTE_COLORS)[]).map((id) => ({ kind: `route-${id}`, color: ROUTE_COLORS[id], label: legend.routes[id] }))} /></Fold>
      <Fold icon="economy" title={legend.marketsTitle}><Samples items={samplesOf(ACCESS_COLORS, legend.access)} /></Fold>
    </>
  );
}

const nameOf = <Id extends string>(table: Readonly<Record<Id, { name: string }>>): Readonly<Record<Id, string>> => Object.fromEntries(Object.entries(table).map(([id, value]) => [id, (value as { name: string }).name])) as Readonly<Record<Id, string>>;

/** Où pousse le Summ, puis où le Summat peut aller : deux lectures d'une même industrie. */
function SummLegend() {
  return <><Samples shape="tile" items={samplesOf(SUMM_COLORS, summat.ratings)} /><Fold icon="crystals" title={text.symbols}><p><Rich text={summat.lore} /></p></Fold></>;
}
function SummatLegend() {
  const { openTrade } = useGameUi();
  return <><Samples items={samplesOf(LAW_COLORS, nameOf(summat.laws))} /><Lines items={[{ kind: "exposed", label: summat.exposed }]} /><button type="button" className="legend-action" onClick={() => openTrade("summat")}><Icon name="works" size={16} />{summat.title}</button></>;
}

function BlocsLegend() {
  const { campaign } = useRealm();
  const { openDiplomacy } = useGameUi();
  const { blocs } = campaign.statecraft;
  const kinds = [...new Set(blocs.map(({ kind }) => kind))];
  return <>{kinds.length === 0 ? <p><Rich text={statecraftTexts.blocs.none} /></p> : <Samples items={kinds.map((kind) => ({ color: BLOC_COLORS[kind], label: `${statecraftTexts.blocs.kinds[kind].name}: ${blocs.filter((bloc) => bloc.kind === kind).map(({ name }) => name).join(", ")}` }))} />}<button type="button" className="legend-action" onClick={() => openDiplomacy("blocs")}><Icon name="diplomacy" size={16} />{statecraftTexts.blocs.title}</button></>;
}
/** Maisons qui tiennent des provinces, et monuments de l'empire. */
function HousesLegend() {
  const { campaign } = useRealm();
  const holders = greatHouses(campaign.families).filter(({ holdings }) => (holdings?.length ?? 0) > 0);
  return (
    <>
      {holders.length === 0 ? <p><Rich text={legend.noHolders} /></p> : <Samples items={holders.map(({ kind, name }) => ({ color: HOUSE_COLORS[kind as keyof typeof HOUSE_COLORS], label: t.living.family.house(name) }))} />}
      <p><Rich text={legend.monuments(heldMonuments(campaign).length)} /></p>
      <DynastyLink tab="houses" label={t.dynasty.tabs.houses} />
    </>
  );
}
function DynastyLink({ tab, label }: { tab: DynastyTab; label: string }) {
  const { openDynasty } = useGameUi();
  return <button type="button" className="legend-action" onClick={() => openDynasty(tab)}><Icon name="dynasty" size={16} />{label}</button>;
}
function InfluenceNote() {
  const { campaign, playerId } = useRealm();
  const { lands, leading, contested } = reachAbroad(campaign, playerId);
  const words = statecraftTexts.influence;
  return <p>{words.reach}{t.colon}{words.lands(lands)}. {words.leadingCount(leading)}. {words.contestedCount(contested)}.</p>;
}
function SpiesLegend() {
  const { campaign } = useRealm();
  const { openDiplomacy } = useGameUi();
  return <><p><Rich text={campaign.intelligence.plots.some(({ known }) => known) ? text.spyingKnown(campaign.intelligence.plots.filter(({ known }) => known).length) : intelligenceTexts.noPlots} /></p><button type="button" className="legend-action" onClick={() => openDiplomacy("spies")}><Icon name="covert" size={16} />{intelligenceTexts.title}</button></>;
}

function Details({ filter }: { filter: MapFilter }): ReactNode {
  switch (filter) {
    case "powers": return <PowersLegend />;
    case "owners": return <ProvincesLegend />;
    case "integration": return <Scale colors={SCALE_COLORS.trust} low={legend.low} high={legend.high} />;
    case "claims": return <Samples items={samplesOf(CLAIM_COLORS, legend.claims)} />;
    case "houses": return <HousesLegend />;
    case "dynastic": return <><Samples items={[{ color: MILITARY_COLORS.own, label: scale.yours }, ...samplesOf(DYNASTIC_COLORS, legend.dynastic)]} /><DynastyLink tab="unions" label={lineageTexts.unions.title} /></>;
    case "ages": return <><Samples items={AGE_IDS.map((id, index) => ({ color: AGE_COLORS[index]!, label: ageTexts.ages[id].name }))} /><Samples items={[{ color: HIDDEN_COLOR, label: legend.noScience }]} /></>;
    case "relations": return <Samples items={[{ color: MILITARY_COLORS.own, label: scale.yours }, ...samplesOf(STANDING_COLORS, nameOf(statecraftTexts.standings))]} />;
    case "blocs": return <BlocsLegend />;
    case "leading": return <PowersLegend />;
    case "yours": return <><Scale colors={SCALE_COLORS.influence} low={text.poor} high={text.rich} /><InfluenceNote /></>;
    case "contested": return <><Samples items={[{ color: CONTEST_COLORS.contested, label: statecraftTexts.influence.contested }, { color: CONTEST_COLORS.vulnerable, label: statecraftTexts.influence.vulnerable }]} /><InfluenceNote /></>;
    case "coverage": return <><Scale colors={SCALE_COLORS.coverage} low={text.poor} high={text.rich} /><SpiesLegend /></>;
    case "operations": return <><Samples items={samplesOf(SPY_COLORS, text.spying)} /><SpiesLegend /></>;
    case "treaties": return <Samples items={samplesOf(TREATY_COLORS, legend.treaties)} />;
    case "trust": return <Scale colors={SCALE_COLORS.trust} low={legend.low} high={legend.high} />;
    case "control":
      return (
        <>
          <Samples items={[
            { color: MILITARY_COLORS.own, label: scale.yours }, { color: MILITARY_COLORS.ally, label: t.realm.kingdom.allies }, { color: MILITARY_COLORS.enemy, label: scale.enemy }, { color: MILITARY_COLORS.other, label: scale.others }, { color: HIDDEN_COLOR, label: text.military.hidden },
          ]} />
          <Fold icon="military" title={legend.signs}><p>{text.military.pass} {legend.fortSign}</p></Fold>
        </>
      );
    case "walls": return <Scale colors={SCALE_COLORS.walls} low={legend.walls} high={legend.fortress} />;
    case "all": case "own": case "foreign": return <><TradeLegend /><Fold icon="map" title={cities.roads.list}><ul className="road-kinds">{(Object.keys(cities.roads.kinds) as (keyof typeof cities.roads.kinds)[]).map((id) => <li key={id}><i data-kind={id} />{cities.roads.kinds[id].name}</li>)}</ul></Fold></>;
    case "summat": return <SummatLegend />;
    case "summ": return <SummLegend />;
    case "resources": case "deposits": return <DepositLegend />;
    case "stability": return <Samples items={samplesOf<keyof typeof STABILITY_COLORS>(STABILITY_COLORS, scale)} />;
    case "level": case "arms": return <><Scale colors={SCALE_COLORS[filter === "arms" ? "arms" : "science"]} low={legend.low} high={legend.high} /><Samples items={[{ color: HIDDEN_COLOR, label: legend.noScience }]} /></>;
    case "land": return <Samples shape="tile" items={LAND_BIOMES.map((id) => ({ color: `rgb(${BIOME_COLORS[id].join()})`, label: text.biomes[id].name }))} />;
    case "knowledge": return <Samples items={samplesOf(KNOWLEDGE_COLORS, legend.knowledge)} />;
    case "production": case "fertility": case "water": case "development": return <Scale colors={LENS_COLORS[filter satisfies EconomicLens]} low={text.poor} high={text.rich} />;
  }
}

/** Une légende longue attend qu'on l'ouvre sur un petit écran : elle cacherait la moitié de la carte. */
const foldWhenSmall = (element: HTMLDetailsElement | null) => {
  if (element && window.matchMedia("(max-width: 640px), (max-height: 640px)").matches) element.open = false;
};

/** Plans de la carte, leurs filtres, et la légende de celui qui est ouvert. */
export function MapModes() {
  const { mapMode, filters, setMapMode, setFilter } = useGameUi();
  const filter = filters[mapMode];
  const choices: readonly MapFilter[] = MAP_FILTERS[mapMode];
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
      <details className="map-legend" open ref={foldWhenSmall}>
        <summary><Icon name={MODE_ICONS[mapMode]} size={16} />{text.modes[mapMode].help}</summary>
        {choices.length > 1 && (
          <div className="lens-buttons" role="group" aria-label={text.filterLabel}>
            {choices.map((id) => <button key={id} type="button" aria-pressed={id === filter} onClick={() => setFilter(mapMode, id)}>{text.filters[id].name}</button>)}
          </div>
        )}
        {filter !== "powers" && <p><Rich text={text.filters[filter].help} /></p>}
        <Details filter={filter} />
        <Fold icon="tile" title={text.tiles.title}><p><Rich text={text.tiles.text} /></p></Fold>
      </details>
    </div>
  );
}
