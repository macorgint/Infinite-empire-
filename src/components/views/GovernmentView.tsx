"use client";

import { Rich } from "@/components/text/Rich";
import { Order, Price, Why } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { LandTag } from "@/components/ui/Tags";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import {
  COUNCIL_ACTS, FACTION_IDS, WARNING_BELOW, checkCouncil, councilAct, factionFactors, factionTarget, governorLoyalty, governorOfLand, isPlayerSeat, landsOf, reachCap, sum, yieldOf, type CouncilAct,
} from "@/core/realm";
import type { CouncilActId, FactionId } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { describeFactionChanges, weeksText } from "@/i18n/describeRealm";
import { GOVERNMENT_TABS, useGameUi } from "@/state/GameUiProvider";

const text = t.realm.government;

/** Factions, décisions du conseil et gouverneurs. */
export function GovernmentView() {
  const { governmentTab, openGovernment } = useGameUi();
  const Section = { factions: Factions, council: Council, provinces: Governors }[governmentTab];
  return (
    <ViewSheet view="government">
      <Tabs name="government" label={text.sections} tabs={GOVERNMENT_TABS} labels={text.tabs} current={governmentTab} onChange={openGovernment}>
        <Section key={governmentTab} />
      </Tabs>
    </ViewSheet>
  );
}

function Factions() {
  return (
    <>
      <p className="note"><Rich text={text.intro} /></p>
      <ul className="factions">{FACTION_IDS.map((id) => <li key={id}><FactionCard id={id} /></li>)}</ul>
    </>
  );
}

const describeRefusal = (refusal: ReturnType<typeof checkCouncil>): string | null =>
  refusal && (refusal.reason === "resources" ? t.realm.missing(describeAmounts(refusal.missing)) : t.realm.wait(weeksText(refusal.weeks)));

function FactionCard({ id }: { id: FactionId }) {
  const { campaign, realm, week, order } = useRealm();
  const { satisfaction, influence, demand, crisisSince, history } = realm.factions[id];
  const { name, interests, crisis } = t.realm.factions[id];
  const target = Math.round(factionTarget(campaign, id));
  const isWarned = crisisSince === null && satisfaction < WARNING_BELOW;
  return (
    <article className="faction" data-state={crisisSince !== null ? "crisis" : isWarned ? "warned" : "calm"}>
      <header><h3><Rich text={name} plain /></h3>{crisisSince !== null && <span className="stance">{text.crisis}</span>}</header>
      <p><Rich text={interests} /></p>
      <Meter label={text.satisfaction} value={Math.round(satisfaction)} max={100} display={`${Math.round(satisfaction)}, ${text.towards(String(target))}`} tone={satisfaction < WARNING_BELOW ? "carnelian" : satisfaction < 50 ? "gold" : "turquoise"} />
      <Meter label={text.influence} value={Math.round(influence)} max={100} tone="gold" />
      {(crisisSince !== null || isWarned) && <p className="warning"><Icon name="alert" size={18} />{crisisSince !== null ? crisis : text.warning}</p>}
      {demand && (
        <div className="demand">
          <p><strong>{text.demand}{t.colon}</strong>{name} {t.realm.demands[demand.id]}. {text.until(weeksText(demand.until - week))}.</p>
          <Price cost={councilAct(demand.id).cost} />
          <Order label={text.grant(t.realm.acts[demand.id].name)} refusal={describeRefusal(checkCouncil(campaign, demand.id))} onOrder={() => order({ kind: "council", id: demand.id })} />
        </div>
      )}
      <Why label={text.reasons} items={factionFactors(campaign, id).map((factor) => ({ id: factor.id, label: t.realm.factionCauses[factor.id], points: factor.points }))} />
      <details className="disclosure">
        <summary>{text.history}</summary>
        {history.length === 0 ? <p className="note"><Rich text={text.noHistory} /></p> : (
          <ul className="moments">
            {history.toReversed().map(({ week: when, kind }, position) => <li key={`${when}-${position}`}><small><Rich text={describeSeason(when)} plain /></small><strong><Rich text={kind in text.events ? text.events[kind as keyof typeof text.events] : t.realm.acts[kind as CouncilActId].name} plain /></strong></li>)}
          </ul>
        )}
      </details>
    </article>
  );
}

/** Tout ce que change une décision, dit avant de la prendre. */
function describeAct({ gain, factions, legitimacy, reputation, satisfaction, morale, provinces }: CouncilAct): readonly string[] {
  const { effects } = text;
  const line = (value: number | undefined, say: (value: string) => string) => (value ? [say(formatSigned(value))] : []);
  return [
    ...(gain ? [text.gains(describeAmounts(gain))] : []), ...describeFactionChanges(factions),
    ...line(legitimacy, effects.legitimacy), ...line(reputation, effects.reputation), ...line(satisfaction, effects.satisfaction), ...line(morale, effects.morale),
    ...line(provinces?.stability, effects.allStability), ...line(provinces?.integration, effects.integration), ...line(provinces?.infrastructure, effects.infrastructure),
  ];
}

function Council() {
  const { campaign, order } = useRealm();
  return (
    <>
      <p className="note"><Rich text={text.councilNote} /></p>
      <ul className="dealings">
        {COUNCIL_ACTS.map((act) => {
          const { name, text: about } = t.realm.acts[act.id];
          return (
            <li key={act.id}>
              <article className="dealing">
                <h4><Rich text={name} plain /></h4>
                <p><Rich text={about} /></p>
                <ul className="effects">{describeAct(act).map((effect) => <li key={effect} data-trend={/^[-−]/.test(effect) ? "down" : "up"}><Rich text={effect} /></li>)}</ul>
                <Price cost={act.cost} />
                <Order label={text.decide} fullLabel={`${text.decide}${t.colon}${name}`} refusal={describeRefusal(checkCouncil(campaign, act.id))} onOrder={() => order({ kind: "council", id: act.id })} />
              </article>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Governors() {
  const { campaign, realm, playerId } = useRealm();
  const { openProvince } = useGameUi();
  const held = landsOf(realm, playerId);
  const lands = held.filter(({ id }) => !isPlayerSeat(campaign, id));
  const land = t.realm.land;
  if (lands.length === 0) return <p className="note"><Rich text={text.noProvinces} /></p>;
  return (
    <>
      <p className="headline"><Rich text={land.ratio(held.length, reachCap(campaign, playerId))} /></p>
      <Meter label={text.stabilityOfRealm} value={Math.round(sum(lands.map(({ stability }) => stability)) / lands.length)} max={100} />
      <p className="note"><Rich text={text.provincesNote} /></p>
      <ul className="governed">
        {lands.toSorted((a, b) => a.stability - b.stability).map((province) => {
          const governor = governorOfLand(campaign, province);
          const { gold = 0 } = yieldOf(campaign, province);
          return (
            <li key={province.id}>
              <div>
                <h4><button type="button" className="row-button" onClick={() => openProvince(province.id)}>{province.name}</button></h4>
                <LandTag landId={province.id} />
                <p className="note">{t.realm.policies[province.policy].name}. {land.income}{t.colon}{formatNumber(gold)} {t.resources.gold.name}</p>
              </div>
              <div className="land-meters">
                <Meter label={land.stability} value={Math.round(province.stability)} max={100} tone={province.stability < 30 ? "carnelian" : "turquoise"} />
                {province.integration < 100 && <Meter label={land.integration} value={Math.round(province.integration)} max={100} tone="gold" />}
              </div>
              {governor ? <PersonButton person={governor}><span>{land.loyalty} {governorLoyalty(campaign, province)}</span></PersonButton> : (
                <button type="button" className="action" onClick={() => openProvince(province.id)}>{land.chooseGovernor}</button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
