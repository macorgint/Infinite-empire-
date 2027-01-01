"use client";

import { Rich } from "@/components/text/Rich";
import { SummGround } from "@/components/civic/SummGround";
import { ManagementNotice } from "@/components/province/ManagementNotice";
import { MarchCard } from "@/components/realm/March";
import { DepositIcon } from "@/components/ui/DepositIcon";
import { Facts, type Fact } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { LandHolder } from "@/components/ui/Tags";
import { depositState, extractionPotential, isKnownLandmark, rarityOf, recordOf, surveyedLands, tileVisibility } from "@/core/exploration";
import { landOf } from "@/core/realm";
import type { Selection, Tile } from "@/core/types";
import { traitsOf } from "@/core/world";
import { tileIndex } from "@/core/world/hex";
import { formatNumber, t } from "@/i18n";
import { landmarkName } from "@/i18n/worldNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { Actions, type PanelAction } from "./Actions";
import { LandContext } from "./LandContext";
import { PanelHeading } from "./PanelHeading";

const text = t.atlas.tile;
/** Altitude du plus haut sommet, en mètres. */
const HIGHEST = 4200;
const elevationText = (elevation: number) => text.metres(formatNumber(Math.round((elevation * HIGHEST) / 1000) * 10));
const rainText = (rainfall: number) => text.rainfall[rainfall < 15 ? 0 : rainfall < 35 ? 1 : rainfall < 60 ? 2 : 3]!;

/** Une case : son sol, son gisement et ses atouts, puis la province à laquelle elle appartient. */
export function TilePanel({ tile }: { tile: Tile }) {
  const { world, index } = useWorld();
  const { campaign } = useCampaign();
  const { select, showOnMap } = useGameUi();
  const surveyed = surveyedLands(campaign);
  const biome = t.atlas.biomes[tile.biome];
  const province = tile.provinceId === null ? undefined : index.province(tile.provinceId);
  const isWater = tile.biome === "sea" || tile.biome === "lake";
  const traits = traitsOf(world, index, tile, (id) => landOf(campaign.realm, id).ownerId)
    // Une veine ou des ruines encore cachées ne se trahissent pas ici.
    .filter((trait) => (trait !== "richVein" && trait !== "ruins") || (province !== undefined && surveyed.has(province.id)));
  const settlement = index.settlementAt(tile.id);
  const landmark = index.landmarkAt(tile.id);
  const places: { selection: Selection; name: string; type: string }[] = [
    ...(settlement ? [{ selection: { kind: "settlement", id: settlement.id } as const, name: settlement.name, type: t.settlementTypes[settlement.type].name }] : []),
    ...(landmark && isKnownLandmark(surveyed, landmark) ? [{ selection: { kind: "landmark", id: landmark.id } as const, name: landmarkName(landmark), type: t.landmarks[landmark.kind].type }] : []),
  ];
  const paths = (["riverbed", "road", "conduit"] as const).filter((feature) => tile.features[feature]).map((feature) => text[feature]);
  const explored = t.living.exploration;
  const record = recordOf(campaign.exploration, tileIndex(tile.id));
  const facts: Fact[] = [
    { label: explored.knowledge, value: <>{explored.visibility[tileVisibility(campaign, tileIndex(tile.id))]}{record && <small>{explored.charted[record.how]}{record.by && campaign.dynasty.characters[record.by] ? `, ${campaign.dynasty.characters[record.by]!.name}` : ""}, {explored.since(record.day + 1)}</small>}</> },
    { label: text.coordinates, value: tile.id.replace(",", ", ") },
    { label: text.terrain, value: biome.name },
    ...(isWater ? [] : [
      { label: text.landform, value: t.atlas.landforms[tile.landform] },
      { label: text.elevation, value: elevationText(tile.elevation) },
      { label: text.climate, value: text.rain(tile.temperature, rainText(tile.rainfall)) },
    ]),
  ];
  const actions: PanelAction[] = [{ label: t.info.showOnMap, icon: "locate", onSelect: () => showOnMap({ kind: "tile", id: tile.id }) }];
  if (province) actions.unshift({ label: t.info.viewProvince, icon: "provinces", onSelect: () => select({ kind: "province", id: province.id }) });

  return (
    <>
      <PanelHeading title={biome.name} subtitle={province ? `${text.label}, ${province.name}` : text.label} />
      <p className="lead"><Rich text={[biome.description, ...paths].join(" ")} /></p>
      {province && <MarchCard landId={province.id} />}
      {province && <LandContext landId={province.id} />}
      <section className="panel-section"><h3>{text.label}</h3><Facts items={facts} /></section>

      {!isWater && (
        <section className="panel-section ratings">
          <h3>{text.ground}</h3>
          <Meter label={t.info.fertility} value={tile.fertility} max={100} tone="gold" />
          <Meter label={t.info.water} value={tile.water} max={100} />
        </section>
      )}

      {province && !isWater && (
        <>
          <TileDeposit tile={tile} surveyed={surveyed} />
          <SummGround tile={tileIndex(tile.id)} landId={province.id} />
          <section className="panel-section">
            <h3>{text.strategy}</h3>
            {traits.length === 0 && <p className="note"><Rich text={text.noTraits} /></p>}
            <dl className="tile-traits">
              {traits.map((trait) => (
                <div key={trait}>
                  <dt>{t.atlas.traits[trait].name}</dt>
                  <dd><Rich text={t.atlas.traits[trait].why} /></dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}

      {places.length > 0 && (
        <section className="panel-section">
          <h3>{text.onTile}</h3>
          <ul className="link-list">
            {places.map(({ selection, name, type }) => (
              <li key={selection.id}>
                <button type="button" onClick={() => select(selection)}>
                  <strong><Rich text={name} plain /></strong>
                  <span><Rich text={type} plain /></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel-section">
        <h3>{text.province}</h3>
        {province ? (
          <>
            <Facts items={[{ label: t.info.inProvince, value: province.name }, { label: t.info.ownership, value: <LandHolder landId={province.id} /> }]} />
            <ManagementNotice landId={province.id} />
            <p className="note"><Rich text={text.provinceNote(province.area)} /></p>
          </>
        ) : <p className="note"><Rich text={text.outside} /></p>}
      </section>
      <Actions actions={actions} />
    </>
  );
}

function TileDeposit({ tile, surveyed }: { tile: Tile; surveyed: ReadonlySet<string> }) {
  const { index } = useWorld();
  const { campaign } = useCampaign();
  const deposit = index.depositAt(tile.id);
  const state = deposit && depositState(campaign, surveyed, deposit);
  if (!deposit || !state || state === "undiscovered") {
    const isSurveyed = tile.provinceId !== null && surveyed.has(tile.provinceId);
    return (
      <section className="panel-section">
        <h3>{text.deposit}</h3>
        <p className="note"><Rich text={isSurveyed ? text.noDeposit : text.unsurveyed} /></p>
      </section>
    );
  }
  const { kind, richness } = deposit;
  const rarity = rarityOf(deposit);
  const { name, use } = t.atlas.deposits[kind];
  return (
    <section className="panel-section ratings">
      <h3>{text.deposit}</h3>
      <div className="deposit-card">
        <DepositIcon kind={kind} rarity={rarity} richness={richness} state={state} size={52} />
        <p><strong><Rich text={name} plain /></strong><span>{t.atlas.rarities[rarity]}. {t.atlas.depositStates[state]}.</span><span><Rich text={use} plain /></span></p>
      </div>
      <Meter label={text.richness} value={richness} max={100} tone="gold" />
      <Meter label={text.potential} value={extractionPotential(deposit, tile)} max={100} />
    </section>
  );
}
