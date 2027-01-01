"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useState } from "react";
import { PanelHeading } from "@/components/panels/PanelHeading";
import { Order, Price, Reasons } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { SETTLERS, administrativeCapacity, bestSites, buildWork, checkFounding, checkWorkOrder, citiesOf, cityById, depositsNear, foundCity, foundingCost, foundingDays, isField, judgeSite, tilesFor, workCost, workDays } from "@/core/cities";
import { soilFor } from "@/core/summat";
import { tileId, tileIndex } from "@/core/world/hex";
import { gameEvents } from "@/game/bridge/gameEvents";
import { SITE_COLORS, SUMM_COLORS } from "@/game/map/civicPlan";
import { formatNumber, t } from "@/i18n";
import { list } from "@/i18n/capitalTexts";
import { describeFounding, describeWork } from "@/i18n/describeCivic";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi, type Siting } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { Charters } from "@/components/city/OverviewTab";

const text = t.living.cities;
const { found: words } = text;

/** Case choisie sur la carte : pour une ville nouvelle ou un ouvrage. Rien n'est payé avant la confirmation. */
export function SitingPanel({ siting }: { siting: Siting }) {
  const { site } = useGameUi();
  useEffect(() => gameEvents.on("map:selected", ({ selection }) => { if (selection?.kind === "tile") site({ ...siting, tile: tileIndex(selection.id) }); }), [site, siting]);
  // La carte montre d'abord la meilleure case, pour que le choix commence sous les yeux.
  const { campaign } = useCampaign();
  const place = siting.purpose === "city" ? siting.landId : siting.cityId;
  useEffect(() => {
    if (siting.tile !== null) return;
    const first = siting.purpose === "city" ? bestSites(campaign, siting.landId, 1)[0]?.tile : tilesFor(campaign, siting.cityId, siting.work)[0];
    if (first !== undefined) gameEvents.emit("map:focus", { selection: { kind: "tile", id: tileId(first) } });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement quand le but change, pas à chaque jour.
  }, [place]);
  return siting.purpose === "city" ? <CitySite siting={siting} /> : <WorkSite siting={siting} />;
}

function CitySite({ siting }: { siting: Extract<Siting, { purpose: "city" }> }) {
  const { campaign, act } = useCampaign();
  const { index } = useWorld();
  const { site, select } = useGameUi();
  const [name, setName] = useState("");
  const { landId, tile } = siting;
  const { playerId } = campaign.realm;
  const sites = bestSites(campaign, landId, 5);
  const report = tile === null ? null : judgeSite(campaign, tile);
  const refusal = tile === null ? null : checkFounding(campaign, playerId, tile);
  const deposits = tile === null ? [] : [...new Set(depositsNear(campaign.atlas, tile).map((deposit) => index.deposit(deposit.id)?.kind).filter((kind) => kind !== undefined))];
  return (
    <>
      <PanelHeading title={words.action} subtitle={words.province(index.province(landId)?.name ?? "")} />
      <p className="picking"><Icon name="map" size={20} />{words.guide}</p>
      <ul className="rating-key">{(Object.keys(SITE_COLORS) as (keyof typeof SITE_COLORS)[]).map((id) => <li key={id}><i style={{ background: SITE_COLORS[id] }} />{text.ratings[id]}</li>)}</ul>
      {sites.length > 0 && (
        <section className="panel-section">
          <h3>{words.best}</h3>
          <ol className="site-list">{sites.map((option) => <li key={option.tile}><button type="button" aria-pressed={option.tile === tile} onClick={() => { site({ ...siting, tile: option.tile }); gameEvents.emit("map:focus", { selection: { kind: "tile", id: tileId(option.tile) } }); }}><i style={{ background: SITE_COLORS[option.rating] }} /><strong>{text.ratings[option.rating]}</strong><span>{list.format(option.factors.filter(({ points }) => points > 0).toSorted((a, b) => b.points - a.points).slice(0, 2).map(({ id }) => text.siteFactors[id].toLowerCase()))}</span><b><Rich text={option.score} plain /></b></button></li>)}</ol>
        </section>
      )}
      {!report || tile === null ? <p className="note"><Rich text={words.pick} /></p> : (
        <>
          <section className="panel-section">
            <h3>{words.suitability}</h3>
            <p className="site-verdict"><i style={{ background: SITE_COLORS[report.rating] }} /><strong>{text.ratings[report.rating]}</strong><span>{report.score} / 100</span></p>
            <Reasons items={report.factors.map(({ id, points }) => ({ id, label: text.siteFactors[id], points }))} />
            {deposits.length > 0 && <p className="note">{words.resources}{t.colon}{list.format(deposits.map((kind) => t.atlas.deposits[kind].name))}.</p>}
          </section>
          <section className="tablet-inset">
            <h3>{t.realm.cost}</h3>
            <Price cost={foundingCost(campaign, playerId, report)} />
            <ul className="plain-list"><li><Rich text={words.settlers(formatNumber(SETTLERS))} /></li><li><Rich text={words.time(foundingDays(campaign, tile))} /></li><li><Rich text={words.administration(citiesOf(campaign, playerId).length, administrativeCapacity(campaign))} /></li></ul>
            <label className="pick"><span>{words.name}</span><input type="text" value={name} maxLength={24} placeholder={words.namePlaceholder} onChange={(event) => setName(event.target.value)} /></label>
            <Order
              label={words.confirm} refusal={refusal && describeFounding(refusal)}
              onOrder={() => {
                // Même calcul que l'ordre lui-même : il dit d'avance l'identifiant de la ville à montrer.
                const founded = foundCity(campaign, playerId, tile, name);
                act({ kind: "foundCity", tile, name });
                if (founded.ok) select({ kind: "settlement", id: founded.cityId });
              }}
            />
          </section>
        </>
      )}
      <Charters landId={landId} />
      <button type="button" className="text-button" onClick={() => site(null)}>{words.cancel}</button>
    </>
  );
}

function WorkSite({ siting }: { siting: Extract<Siting, { purpose: "work" }> }) {
  const { campaign, act } = useCampaign();
  const { site, select } = useGameUi();
  const { cityId, work, tile } = siting;
  const { playerId } = campaign.realm;
  const isSumm = isField(work);
  const tiles = tilesFor(campaign, cityId, work);
  const ground = tile !== null && isSumm ? soilFor(campaign, tile) : null;
  const refusal = tile === null ? null : checkWorkOrder(campaign, cityId, work, tile);
  const nameOf = (id: string) => cityById(campaign, id)?.name ?? campaign.atlas.sites[id]!.name;
  return (
    <>
      <PanelHeading title={text.works[work].name} subtitle={nameOf(cityId)} />
      <p className="lead"><Rich text={text.works[work].text} /></p>
      <p className="picking"><Icon name="map" size={20} />{text.city.tilesLeft(tiles.length)}. {text.city.refusals.tileNeeded}</p>
      {tiles.length > 0 && (
        <section className="panel-section">
          <h3>{words.best}</h3>
          <ol className="site-list">{tiles.slice(0, 5).map((option, rank) => { const soil = isSumm ? soilFor(campaign, option) : null; return <li key={option}><button type="button" aria-pressed={option === tile} onClick={() => { site({ ...siting, tile: option }); gameEvents.emit("map:focus", { selection: { kind: "tile", id: tileId(option) } }); }}><i style={{ background: soil ? SUMM_COLORS[soil.rating] : SITE_COLORS.good }} /><strong><Rich text={soil ? t.living.summat.ratings[soil.rating] : `${text.city.bestTile} ${rank + 1}`} plain /></strong><span>{t.atlas.tile.coordinates} {tileId(option).replace(",", ", ")}</span>{soil && <b><Rich text={soil.score} plain /></b>}</button></li>; })}</ol>
        </section>
      )}
      {tile !== null && (
        <>
          {ground && (
            <section className="panel-section">
              <h3>{t.living.summat.suit.title}</h3>
              <p className="site-verdict"><i style={{ background: SUMM_COLORS[ground.rating] }} /><strong>{t.living.summat.ratings[ground.rating]}</strong><span>{ground.score} / 100</span></p>
              <Reasons items={ground.factors.map(({ id, points }) => ({ id, label: t.living.summat.factors[id], points }))} />
            </section>
          )}
          <section className="tablet-inset">
            <h3>{t.realm.cost}</h3>
            <Price cost={workCost(campaign, playerId, playerId, work, 1)} />
            <Facts items={[{ label: text.roads.built, value: text.roads.ready(workDays(work, 1)) }]} />
            <Order label={text.city.build} refusal={refusal && describeWork(refusal)} onOrder={() => { const built = buildWork(campaign, cityId, work, tile); act({ kind: "buildWork", cityId, type: work, tile }); if (built.ok) select({ kind: "work", id: built.campaign.cities.works.at(-1)!.id }); }} />
          </section>
        </>
      )}
      <button type="button" className="text-button" onClick={() => site(null)}>{words.cancel}</button>
    </>
  );
}
