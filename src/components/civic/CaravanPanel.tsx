"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { PanelHeading } from "@/components/panels/PanelHeading";
import { Choices, Order, Pick, Price } from "@/components/realm/parts";
import { LoadText } from "@/components/trade/routeParts";
import { routeName } from "@/components/trade/RouteName";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { citiesOf, isSettled, memsesId } from "@/core/cities";
import { roadUnder } from "@/core/roads";
import { MAX_CARAVAN_LEVEL, caravanUpgradePrice, homeTowns, isOnRoad, repairPrice, siteAtCapital } from "@/core/trade";
import type { Campaign, Caravan, CaravanMode } from "@/core/types";
import { tileId } from "@/core/world/hex";
import { formatNumber, formatTenth, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { CaravanArt } from "./Art";
import { viewCaravan } from "./caravans";
import { useRefusal } from "./useRefusal";

const text = t.living.cities.fleet;
const MODES: readonly CaravanMode[] = ["dedicated", "flexible"];
/** Villes où une caravane peut loger. */
export const depotsOf = (campaign: Campaign): readonly (readonly [string, string])[] => {
  const ids = [...new Set([siteAtCapital(campaign), memsesId(campaign), ...citiesOf(campaign, campaign.realm.playerId).filter((city) => isSettled(city, campaign.day)).map(({ id }) => id), ...homeTowns(campaign).map(({ id }) => id)])];
  return ids.map((id) => [id, campaign.atlas.sites[id]!.name] as const);
};

/** Ordres donnés à une caravane : les mêmes sur la carte et dans l'écran du commerce. */
export function CaravanOrders({ caravan }: { caravan: Caravan }) {
  const { campaign, act } = useCampaign();
  const refusal = useRefusal();
  const { id, routeId, mode, transport, level, condition, depotId } = caravan;
  const options = campaign.trade.routes.filter((route) => route.transport === transport && route.id !== routeId);
  const [wanted, setWanted] = useState("");
  const target = options.some((route) => route.id === wanted) ? wanted : (options[0]?.id ?? "");
  const isAway = isOnRoad(campaign, caravan);
  return (
    <div className="stack">
      <div className="pick-order">
        {options.length === 0 ? <p className="note"><Rich text={campaign.trade.routes.length === 0 ? text.noRoute : text.refusals.wrongTransport} /></p> : (
          <>
            <Pick label={text.chooseRoute} value={target} options={options.map((route) => [route.id, routeName(campaign, route)] as const)} onPick={setWanted} />
            <Order label={routeId ? text.reassign : text.assign} refusal={refusal({ kind: "assignCaravan", id, routeId: target })} onOrder={() => act({ kind: "assignCaravan", id, routeId: target })} />
          </>
        )}
      </div>
      <div className="army-orders">
        {routeId && isAway && <Order label={text.recall} refusal={refusal({ kind: "recallConvoy", routeId })} onOrder={() => act({ kind: "recallConvoy", routeId })} />}
        {routeId && !isAway && <Order label={text.release} refusal={refusal({ kind: "assignCaravan", id, routeId: null })} onOrder={() => act({ kind: "assignCaravan", id, routeId: null })} />}
      </div>
      {isAway && <p className="note"><Rich text={text.recallNote} /></p>}
      <h4>{text.mode}</h4>
      <Choices label={text.mode} current={mode} options={MODES.map((option) => ({ id: option, ...text.modes[option] }))} onChoose={(option) => act({ kind: "caravanMode", id, mode: option })} />
      {!routeId && <Pick label={text.depot} value={depotId} options={depotsOf(campaign)} onPick={(depot) => act({ kind: "moveDepot", id, depotId: depot })} />}
      <div className="split even">
        {condition < 100 && <div className="stack"><Price cost={repairPrice(caravan)} /><Order label={text.repair} refusal={refusal({ kind: "repairCaravan", id })} onOrder={() => act({ kind: "repairCaravan", id })} /></div>}
        {level < MAX_CARAVAN_LEVEL && <div className="stack"><Price cost={caravanUpgradePrice(caravan)} /><Order label={text.upgrade} refusal={refusal({ kind: "upgradeCaravan", id })} onOrder={() => act({ kind: "upgradeCaravan", id })} /></div>}
      </div>
    </div>
  );
}

/** Une caravane de l'empire, touchée sur la carte. */
export function CaravanPanel({ caravan }: { caravan: Caravan }) {
  const { campaign } = useCampaign();
  const { select, showOnMap, openTrade } = useGameUi();
  const view = viewCaravan(campaign, caravan);
  const { route, status, capacity, cargo, tile, from, to, arrives, back, speed } = view;
  const road = route && roadUnder(campaign, route.path);
  return (
    <>
      <PanelHeading title={text.name(caravan.ordinal)} subtitle={text.convoys[caravan.transport].name} />
      <CaravanArt transport={caravan.transport} />
      <p className="caravan-status" data-status={status}><i /><strong>{text.statuses[status]}</strong></p>
      {route && arrives !== null && <Meter label={`${text.arrival} ${text.inDays(arrives)}`} value={campaign.day - route.start} max={Math.max(1, route.arrives - route.start)} display={null} tone="gold" />}
      <Facts
        items={[
          { label: text.origin, value: from },
          ...(to ? [{ label: text.destination, value: to }] : []),
          ...(arrives !== null ? [{ label: text.arrival, value: text.inDays(arrives) }] : []),
          { label: text.cargo, value: cargo ? <LoadText load={cargo} /> : text.empty },
          { label: text.capacity, value: formatNumber(capacity) },
          { label: text.route, value: route ? <button type="button" className="text-button" onClick={() => select({ kind: "route", id: route.id })}>{routeName(campaign, route)}</button> : text.unassigned },
          { label: text.position, value: tileId(tile).replace(",", ", ") },
          ...(speed !== null ? [{ label: text.speed, value: text.perDay(formatTenth(speed)) }] : []),
          ...(back !== null ? [{ label: text.returning, value: text.inDays(back) }] : []),
          { label: text.depot, value: campaign.atlas.sites[caravan.depotId]!.name },
          { label: text.level, value: `${caravan.level} / ${MAX_CARAVAN_LEVEL}` },
          { label: text.trips, value: formatNumber(caravan.trips) },
        ]}
      />
      <Meter label={text.condition} value={Math.round(caravan.condition)} max={100} tone={caravan.condition < 40 ? "carnelian" : "gold"} />
      {caravan.lost === null && <section className="panel-section"><CaravanOrders key={caravan.id} caravan={caravan} /></section>}
      <div className="actions">
        {road && <button type="button" className="action" onClick={() => showOnMap({ kind: "road", id: road.id })}><Icon name="trade" size={20} />{t.living.cities.roads.eyebrow}</button>}
        <button type="button" className="action" onClick={() => openTrade("caravans")}><Icon name="scroll" size={20} />{text.title}</button>
      </div>
    </>
  );
}
