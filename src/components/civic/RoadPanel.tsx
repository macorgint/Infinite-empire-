"use client";

import { Rich } from "@/components/text/Rich";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PanelHeading } from "@/components/panels/PanelHeading";
import { KingdomLink, KingdomLinks, Order, Price } from "@/components/realm/parts";
import { routeName } from "@/components/trade/RouteName";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ROAD_UPGRADES, ROAD_UPGRADE_IDS, endNames, repairCostOf, roadEffect, roadKind, roadState, roadUpgradeCost, roadUpkeepOf, routesOn } from "@/core/roads";
import type { Campaign, Road, RoadUpgradeId } from "@/core/types";
import { formatSigned, formatTenth, t } from "@/i18n";
import { stageTexts } from "@/i18n/stageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useRefusal } from "./useRefusal";

const text = t.living.cities.roads;
export const roadTitle = (campaign: Campaign, road: Road) => text.title(...endNames(campaign, road));
const crossed = ({ atlas, realm }: Campaign, { tiles }: Road) => [...new Set(tiles.flatMap((tile) => { const land = atlas.provinces[tile]; return land ? (realm.lands[land]?.ownerId ?? []) : []; }))];
/** Ce que change un aménagement : seulement ce qui bouge. */
const gainsOf = (id: RoadUpgradeId) => { const { speed, safety, load } = ROAD_UPGRADES[id]; return [speed !== 0 && `${text.speed} ${formatSigned(speed)}${t.percent}`, safety !== 0 && `${text.safety} ${formatSigned(-safety)}`, load !== 0 && `${text.load} ${formatSigned(load)}${t.percent}`].filter(Boolean).join(", "); };

/** Une route de la carte. Elle existe sur ses cases, avec ou sans caravane. */
export function RoadPanel({ road }: { road: Road }) {
  const { campaign, act } = useCampaign();
  const { select, draftRoute } = useGameUi();
  const refusal = useRefusal();
  const { id, tiles, condition, upgrades, ownerId, ready, built } = road;
  const isOwn = ownerId === campaign.realm.playerId;
  const kind = roadKind(road);
  const state = roadState(campaign, road);
  const routes = routesOn(campaign, road);
  const lane = campaign.realm.lanes.find((other) => `road-${other.id}` === id);
  const effect = roadEffect(road);
  const ends = [tiles[0]!, tiles.at(-1)!].map((tile) => (campaign.atlas.sitesAt[tile] ?? []).find((site) => campaign.atlas.sites[site]!.kind === "settlement"));
  return (
    <>
      <PanelHeading title={roadTitle(campaign, road)} subtitle={text.kinds[kind].name} />
      <p className="road-state" data-state={state}><i /><strong>{text.states[state].name}</strong><span>{text.states[state].text}</span></p>
      <p className="note"><Rich text={text.kinds[kind].text} /></p>
      {state === "building" ? <Meter label={text.ready(ready - campaign.day)} value={campaign.day - built} max={Math.max(1, ready - built)} display={null} tone="gold" /> : <Meter label={text.condition} value={Math.round(condition)} max={100} tone={condition < 40 ? "carnelian" : "gold"} />}
      <Facts
        items={[
          { label: text.length, value: text.tiles(tiles.length) },
          { label: text.owner, value: <KingdomLink id={ownerId} /> },
          { label: stageTexts.route.countries, value: <KingdomLinks ids={crossed(campaign, road)} /> },
          ...(isOwn ? [{ label: text.upkeep, value: roadUpkeepOf(road) > 0 ? text.perWeek(formatTenth(roadUpkeepOf(road))) : text.free }, { label: text.speed, value: `${formatSigned(effect.speed)}${t.percent}` }, { label: text.safety, value: formatSigned(-effect.safety) }, { label: text.load, value: `${formatSigned(effect.load)}${t.percent}` }] : []),
        ]}
      />
      <section className="panel-section">
        <h3>{text.routes}</h3>
        {isOwn && routes.length === 0 && <p className="note"><Rich text={text.noRoutes} /></p>}
        {!isOwn && <p className="note"><Rich text={text.foreign} /></p>}
        <ul className="link-list">
          {routes.map((route) => <li key={route.id}><button type="button" onClick={() => select({ kind: "route", id: route.id })}><strong><Rich text={routeName(campaign, route)} plain /></strong></button></li>)}
          {lane && <li><button type="button" onClick={() => select({ kind: "lane", id: lane.id })}><strong>{t.living.cities.fleet.route}</strong></button></li>}
        </ul>
        {isOwn && routes.length === 0 && ends[0] && ends[1] && <button type="button" className="action" onClick={() => draftRoute({ originId: ends[0]!, siteId: ends[1]!, picking: null })}><Icon name="trade" size={20} />{t.living.cities.fleet.route}</button>}
      </section>
      {isOwn && (
        <>
          {condition < 100 && state !== "building" && <section className="tablet-inset"><h3>{text.repair}</h3><Price cost={repairCostOf(road)} /><Order label={text.repair} refusal={refusal({ kind: "repairRoad", id })} onOrder={() => act({ kind: "repairRoad", id })} /></section>}
          <section className="panel-section">
            <h3>{text.improve}</h3>
            <ul className="upgrade-list">
              {ROAD_UPGRADE_IDS.map((upgrade) => (
                <li key={upgrade} data-built={upgrades.includes(upgrade)}>
                  <strong>{text.upgrades[upgrade].name}</strong><span>{text.upgrades[upgrade].text}</span>{gainsOf(upgrade) && <small><Rich text={gainsOf(upgrade)} plain /></small>}
                  {upgrades.includes(upgrade) ? <em><Icon name="check" size={16} />{text.built}</em> : <><Price cost={roadUpgradeCost(road, upgrade)} /><Order label={text.upgrade} fullLabel={`${text.upgrade}${t.colon}${text.upgrades[upgrade].name}`} refusal={refusal({ kind: "upgradeRoad", id, upgrade })} onOrder={() => act({ kind: "upgradeRoad", id, upgrade })} /></>}
                </li>
              ))}
            </ul>
          </section>
          {routes.length === 0 && state !== "abandoned" && state !== "building" && <ConfirmButton label={text.abandon} warning={text.abandonWarning} confirm={text.confirmAbandon} keep={text.keep} onConfirm={() => act({ kind: "abandonRoad", id })} />}
        </>
      )}
    </>
  );
}
