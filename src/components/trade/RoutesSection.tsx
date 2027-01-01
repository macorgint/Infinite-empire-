"use client";

import { Rich } from "@/components/text/Rich";
import { KingdomLink } from "@/components/realm/parts";
import { Icon } from "@/components/ui/Icon";
import { listTradeProspects } from "@/core/economy";
import { freeRoutes, maxRoutes, riskOf, routeStatus } from "@/core/trade";
import type { CaravanRoute } from "@/core/types";
import { knownLanes } from "@/game/map/routePlan";
import { formatSigned, t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { goodName } from "@/i18n/goodNames";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { newDraft } from "@/components/trade/newDraft";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { LoadText, RiskBadge } from "./routeParts";
import { routeName, StatusBadge } from "./RouteName";

const text = t.living.trade;
const { route: words } = stageTexts;

/** Le registre des routes. Elles se dessinent, se règlent et se ferment sur la carte. */
export function RoutesSection() {
  const { campaign } = useCampaign();
  const { draftRoute, showOnMap } = useGameUi();
  const { routes, proposals, closed } = campaign.trade;
  const treaties = listTradeProspects(campaign, 12).filter(({ isOpen, weekly }) => isOpen && weekly > 0);
  const lanes = knownLanes(campaign);
  return (
    <div className="stack">
      <section className="tablet-inset">
        <div className="inset-title"><h3>{words.create}</h3><span className="note"><Rich text={text.routes.slots(maxRoutes(campaign) - freeRoutes(campaign), maxRoutes(campaign))} plain /></span></div>
        <p><Rich text={words.createText} /></p>
        <button type="button" className="action" onClick={() => draftRoute(newDraft(campaign))}><Icon name="map" size={20} />{words.create}</button>
      </section>
      {proposals.length > 0 && (
        <section className="tablet-inset">
          <h3>{words.proposals}</h3>
          <ul className="ledger">
            {proposals.map(({ id, kingdomId, siteId, reason }) => (
              <li key={id}>
                <div><strong><Rich text={campaign.atlas.sites[siteId]!.name} plain /></strong><span>{kingdomName(campaign.realm, kingdomId)}. {grandTexts.proposals.reasons[reason]}</span></div>
                <button type="button" className="action" onClick={() => showOnMap({ kind: "route", id })}>{words.study}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>{text.routes.active}</h3>
        {routes.length === 0 ? <p className="note"><Rich text={words.none} /></p> : <ul className="ledger routes-ledger">{routes.map((route) => <li key={route.id}><RouteRow route={route} /></li>)}</ul>}
      </section>
      <section>
        <h3>{words.foreignRoutes}</h3>
        <p className="note"><Rich text={words.foreignRoutesText} /></p>
        {lanes.length === 0 ? <p className="note"><Rich text={words.noForeign} /></p> : (
          <ul className="ledger">
            {lanes.map((lane) => (
              <li key={lane.id}>
                <div><strong><Rich text={words.between(kingdomName(campaign.realm, lane.from), kingdomName(campaign.realm, lane.to))} plain /></strong><span>{goodName(lane.good)}. {grandTexts.routes.laneStatuses[lane.status]}. {grandTexts.routes.laneReasons[lane.reason]}.</span></div>
                <button type="button" className="action" onClick={() => showOnMap({ kind: "lane", id: lane.id })}><Icon name="locate" size={20} />{t.info.showOnMap}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {treaties.length > 0 && (
        <section className="tablet-inset">
          <h3>{text.routes.treaties}</h3>
          <p className="note"><Rich text={text.routes.treatiesNote} /></p>
          <dl className="lines">{treaties.map(({ kingdomId, weekly }) => <div key={kingdomId}><dt><KingdomLink id={kingdomId} /></dt><dd><Rich text={t.realm.diplomacy.weekly(formatSigned(weekly))} /></dd></div>)}</dl>
        </section>
      )}
      {closed.length > 0 && (
        <section>
          <h3>{words.closedRoutes}</h3>
          <dl className="lines">{closed.toReversed().map(({ id, name, siteId, trips, earned, spent }) => <div key={id}><dt>{name ?? campaign.atlas.sites[siteId]?.name}, {text.routes.trips(trips)}</dt><dd data-trend={earned < spent ? "down" : "up"}>{formatSigned(earned - spent)}</dd></div>)}</dl>
        </section>
      )}
    </div>
  );
}

function RouteRow({ route }: { route: CaravanRoute }) {
  const { campaign } = useCampaign();
  const { showOnMap } = useGameUi();
  return (
    <>
      <div><strong><Rich text={routeName(campaign, route)} plain /></strong><StatusBadge status={routeStatus(campaign, route)} /></div>
      <span className="route-goods"><LoadText load={route.exports} /> <LoadText load={route.imports} /></span>
      <span className="route-balance"><b data-trend={route.earned < route.spent ? "down" : "up"}>{formatSigned(route.earned - route.spent)}</b><RiskBadge risk={riskOf(campaign, route).risk} /></span>
      <button type="button" className="action" onClick={() => showOnMap({ kind: "route", id: route.id })}><Icon name="locate" size={20} />{words.manage}</button>
    </>
  );
}
