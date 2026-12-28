"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Order, Pick, Price } from "@/components/realm/parts";
import { LoadText } from "@/components/trade/routeParts";
import { routeName } from "@/components/trade/RouteName";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ownRoads, roadKind, roadState } from "@/core/roads";
import { CARAVAN_PRICE, TRANSPORT_IDS, fleetRoom, siteAtCapital } from "@/core/trade";
import type { TransportId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { stageTexts } from "@/i18n/stageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { CaravanArt } from "./Art";
import { CaravanOrders, depotsOf } from "./CaravanPanel";
import { roadTitle } from "./RoadPanel";
import { viewFleet, type CaravanView } from "./caravans";
import { useRefusal } from "./useRefusal";

const text = t.living.cities.fleet;
const { roads } = t.living.cities;
const DAMAGED = 60;

/** Le registre des caravanes : combien, où, avec quoi, et ce qu'on peut en faire. */
export function CaravansSection() {
  const { campaign, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const refusal = useRefusal();
  const [transport, setTransport] = useState<TransportId>("caravan");
  const [depot, setDepot] = useState("");
  const fleet = viewFleet(campaign);
  const count = (test: (view: CaravanView) => boolean) => fleet.filter(test).length;
  const depots = depotsOf(campaign);
  const depotId = depots.some(([id]) => id === depot) ? depot : siteAtCapital(campaign);
  const tallies: readonly (readonly [string, string])[] = [
    [text.total, text.room(fleet.length, fleetRoom(campaign))], [text.available, String(count(({ status }) => status === "available" || (status === "completed")))], [text.travelling, String(count(({ status }) => ["departing", "travelling", "unloading", "loading"].includes(status)))], [text.returning, String(count(({ status }) => status === "returning"))],
    [text.statuses.disrupted, String(count(({ status }) => status === "disrupted"))], [text.damaged, String(count(({ caravan, status }) => caravan.condition < DAMAGED || status === "repairing"))], [text.capacity, formatNumber(fleet.reduce((sum, { capacity }) => sum + capacity, 0))],
  ];
  const network = ownRoads(campaign);
  const order = { kind: "commissionCaravan", transport, depotId } as const;
  return (
    <div className="stack">
      <p><Rich text={text.intro} /></p>
      <dl className="tallies">{tallies.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {fleet.length === 0 ? <p className="note"><Rich text={text.none} /></p> : <ul className="fleet">{fleet.map((view) => <li key={view.caravan.id}><CaravanRow view={view} /></li>)}</ul>}
      <section className="tablet-inset">
        <div className="inset-title"><h3>{text.commission}</h3><span className="note"><Rich text={text.room(fleet.length, fleetRoom(campaign))} plain /></span></div>
        <div className="carrier">
          <Pick label={t.living.trade.plan.transport} value={transport} options={TRANSPORT_IDS.map((id) => [id, text.convoys[id].name] as const)} onPick={(id) => setTransport(id as TransportId)} />
          <Pick label={text.depot} value={depotId} options={depots} onPick={setDepot} />
        </div>
        <p className="note">{text.convoys[transport].text} {text.roomNote}</p>
        <Price cost={CARAVAN_PRICE[transport]} />
        <Order label={text.commission} refusal={refusal(order)} onOrder={() => act(order)} />
      </section>
      <section>
        <h3><Rich text={roads.list} plain /></h3>
        {network.length === 0 ? <p className="note"><Rich text={roads.none} /></p> : (
          <ul className="ledger">
            {network.map((road) => { const state = roadState(campaign, road); return <li key={road.id}><div><strong><Rich text={roadTitle(campaign, road)} plain /></strong><span>{roads.kinds[roadKind(road)].name}. {roads.tiles(road.tiles.length)}. {roads.condition} {Math.round(road.condition)}{t.percent}.</span></div><span className="road-badge" data-state={state}><Rich text={roads.states[state].name} plain /></span><button type="button" className="action" onClick={() => showOnMap({ kind: "road", id: road.id })}><Icon name="locate" size={20} />{roads.show}</button></li>; })}
          </ul>
        )}
      </section>
    </div>
  );
}

function CaravanRow({ view }: { view: CaravanView }) {
  const { campaign } = useCampaign();
  const { showOnMap } = useGameUi();
  const { caravan, status, route, capacity, cargo, from, to, arrives, back } = view;
  const isMoving = arrives !== null;
  return (
    <article className="caravan-row">
      <CaravanArt transport={caravan.transport} />
      <div className="caravan-name"><strong><Rich text={text.name(caravan.ordinal)} plain /></strong><span>{text.convoys[caravan.transport].name}</span><span className="caravan-status" data-status={status}><i />{text.statuses[status]}</span></div>
      <dl className="caravan-facts">
        <div><dt>{text.assignment}</dt><dd><Rich text={route ? routeName(campaign, route) : text.unassigned} /></dd></div>
        <div><dt>{text.cargo}</dt><dd>{cargo ? <LoadText load={cargo} /> : text.empty}</dd></div>
        <div><dt>{text.capacity}</dt><dd><Rich text={formatNumber(capacity)} /></dd></div>
        <div><dt>{isMoving ? text.arrival : text.depot}</dt><dd><Rich text={isMoving ? `${to} ${text.inDays(arrives)}` : campaign.atlas.sites[caravan.depotId]!.name} /></dd></div>
        {back !== null && <div><dt>{text.returning}</dt><dd><Rich text={text.inDays(back)} /></dd></div>}
      </dl>
      <Meter label={text.condition} value={Math.round(caravan.condition)} max={100} tone={caravan.condition < 40 ? "carnelian" : "gold"} />
      <div className="army-orders">
        {isMoving && <button type="button" className="action" onClick={() => showOnMap({ kind: "caravan", id: caravan.id })} aria-label={`${text.onMap}${t.colon}${text.name(caravan.ordinal)}, ${from}`}><Icon name="locate" size={20} />{text.onMap}</button>}
        <details className="disclosure"><summary>{stageTexts.route.manage}</summary><CaravanOrders caravan={caravan} /></details>
      </div>
    </article>
  );
}
