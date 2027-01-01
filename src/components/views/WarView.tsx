"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { BattleList } from "@/components/realm/Battles";
import { WarFriends } from "@/components/realm/WarFriends";
import { Balance, Choices, KingdomLinks, Order, Price, Why } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ViewSheet } from "@/components/ui/ViewSheet";
import {
  TERMS_COST, acceptsTerms, armiesIn, reliefNear, assaultRatio, judgePeace, kingdomOf, openWars, possibleTerms, scoreFor, siegeWeeks, sideOf, termPrice, warScore, wearinessOf,
} from "@/core/realm";
import { missingFor } from "@/core/economy";
import type { PeaceTerm, Siege, SiegeDefence, SiegeTactic, War, WearinessCause } from "@/core/types";
import { formatNumber, formatTenth, formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { armyName, describeTerm, describeTermFor, kingdomName, landName, weeksText } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.realm.war;
const TACTICS: readonly SiegeTactic[] = ["blockade", "engines"];
const DEFENCES: readonly SiegeDefence[] = ["hold", "ration", "harass", "evacuate"];

/** Guerres en cours, sièges et négociations. */
export function WarView() {
  const { realm, playerId } = useRealm();
  const { navigate } = useGameUi();
  const wars = openWars(realm, playerId);
  const abroad = openWars(realm).filter((war) => sideOf(war, playerId) === null);
  const past = realm.wars.filter(({ end }) => end !== null).toReversed().toSorted((a, b) => Number(sideOf(b, playerId) !== null) - Number(sideOf(a, playerId) !== null));
  const weariness = kingdomOf(realm, playerId).weariness;
  return (
    <ViewSheet view="war">
      <section className="weariness">
        <Meter label={text.weariness} value={wearinessOf(realm, playerId)} max={100} tone="carnelian" />
        <p className="note"><Rich text={text.wearinessHelp} /></p>
        {wearinessOf(realm, playerId) > 0 && <Why items={(Object.entries(weariness) as [WearinessCause, number][]).map(([id, points]) => ({ id, label: t.realm.weariness[id], points }))} />}
      </section>
      {wars.length === 0 ? (
        <section className="tablet-inset">
          <h3>{text.peaceful}</h3>
          <p><Rich text={text.peacefulText} /></p>
          <button type="button" className="action" onClick={() => navigate("diplomacy")}><Icon name="diplomacy" size={20} />{t.info.openDiplomacy}</button>
        </section>
      ) : wars.map((war) => <WarCard key={war.id} war={war} />)}
      <section>
        <h3>{text.others}</h3>
        {abroad.length === 0 ? <p className="note"><Rich text={t.realm.none} /></p> : (
          <ul className="ledger">
            {abroad.map((war) => (
              <li key={war.id}>
                <div><strong>{kingdomName(realm, war.attackerId)}, {kingdomName(realm, war.defenderId)}</strong><span><Rich text={goalOf(war)} plain /></span></div>
                <span>{formatSigned(warScore(realm, war).total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>{text.past}</h3>
        {past.length === 0 ? <p className="note"><Rich text={text.noPast} /></p> : <ul className="ledger">{past.slice(0, 12).map((war) => <li key={war.id}><PastWar war={war} /></li>)}</ul>}
      </section>
    </ViewSheet>
  );

  function goalOf({ objective, landId }: War): string {
    return landId ? `${t.realm.objectives[objective].name}${t.colon}${landName(realm, landId)}` : t.realm.objectives[objective].name;
  }
}

function PastWar({ war }: { war: War }) {
  const { realm, playerId } = useRealm();
  const side = sideOf(war, playerId);
  const result = side === null ? "abroad" : war.victor === null ? "white" : war.victor === side ? "won" : "lost";
  const terms = (war.outcome ?? []).map((term) => (side ? describeTermFor(realm, term, playerId) : describeTerm(realm, term)));
  return (
    <>
      <div><strong>{kingdomName(realm, war.attackerId)}, {kingdomName(realm, war.defenderId)}</strong><span><Rich text={terms.join(". ") || text.white} plain /></span></div>
      <span className="war-result" data-result={result}>{text.ends[result]}</span>
    </>
  );
}

function WarCard({ war }: { war: War }) {
  const { campaign, realm, playerId, week } = useRealm();
  const side = sideOf(war, playerId)!;
  const [ours, theirs] = side === "attacker" ? [war.attackers, war.defenders] : [war.defenders, war.attackers];
  const [ownLead, foeLead] = side === "attacker" ? [war.attackerId, war.defenderId] : [war.defenderId, war.attackerId];
  const score = warScore(realm, war);
  const sign = side === "attacker" ? 1 : -1;
  const lossesOf = (ids: readonly string[]) => ids.reduce((total, id) => total + (war.tolls[id]?.losses ?? 0), 0);
  const { name, text: about } = t.realm.objectives[war.objective];
  const battles = realm.battles.filter(({ warId }) => warId === war.id).toReversed();
  const sieges = realm.sieges.filter(({ warId }) => warId === war.id);
  return (
    <section className="war-card">
      <h3><Rich text={kingdomName(realm, foeLead)} plain /></h3>
      <p><Rich text={text.since(weeksText(week - war.start))} /></p>
      <div className="split">
        <div className="stack">
          <Balance label={text.score} value={scoreFor(realm, war, playerId)} />
          <p className="note"><Rich text={text.scoreHelp} /></p>
          <Why items={[{ id: "battles", label: text.battles, points: score.battles * sign }, { id: "occupation", label: text.occupation, points: score.occupation * sign }, { id: "goal", label: text.goal, points: score.objective * sign }]} />
          <Facts
            items={[
              { label: text.objective, value: <>{war.landId ? `${name}${t.colon}${landName(realm, war.landId)}` : name}<small><Rich text={about} plain /></small></> },
              { label: text.sides.ours, value: <KingdomLinks ids={ours} /> },
              { label: text.sides.theirs, value: <KingdomLinks ids={theirs} /> },
              { label: text.losses, value: <>{formatNumber(lossesOf(ours))}<small>{text.sides.theirs}{t.colon}{formatNumber(lossesOf(theirs))}</small></> },
              { label: text.theirs, value: `${wearinessOf(realm, foeLead)} ${t.resourceBar.of} 100` },
            ]}
          />
        </div>
        {ownLead === playerId ? <Negotiation war={war} foeId={foeLead} campaign={campaign} /> : <p className="note"><Rich text={text.ally(kingdomName(realm, ownLead))} /></p>}
      </div>
      <WarFriends war={war} />
      <h4>{text.sieges}</h4>
      {sieges.length === 0 ? <p className="note"><Rich text={text.noSieges} /></p> : sieges.map((siege) => <SiegeCard key={siege.id} siege={siege} war={war} />)}
      {battles.length > 0 && <><h4>{text.battles}</h4><BattleList battles={battles.slice(0, 5)} /></>}
    </section>
  );
}

const keyOf = (term: PeaceTerm) => JSON.stringify(term);

/** Le joueur compose une paix et voit aussitôt si elle serait acceptée, et pourquoi. */
function Negotiation({ war, foeId, campaign }: { war: War; foeId: string; campaign: ReturnType<typeof useRealm>["campaign"] }) {
  const { realm, playerId, order } = useRealm();
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const available = possibleTerms(campaign, war, playerId);
  const terms = available.filter((term) => chosen.includes(keyOf(term)));
  const offer: readonly PeaceTerm[] = terms.length > 0 ? terms : [{ kind: "white" }];
  const { accepts, total, factors } = judgePeace(campaign, war, foeId, offer);
  const isDemand = (term: PeaceTerm) => termPrice(realm, term, foeId) > 0;
  const toggle = (key: string) => setChosen(chosen.includes(key) ? chosen.filter((other) => other !== key) : [...chosen, key]);
  return (
    <div className="tablet-inset">
      <h4>{text.negotiate}</h4>
      {terms.length === 0 && <p><strong>{text.white}.</strong> {text.whiteText}</p>}
      {([[text.demand, available.filter(isDemand)], [text.concede, available.filter((term) => !isDemand(term))]] as const).map(([label, group]) => group.length > 0 && (
        <fieldset key={label} className="terms">
          <legend>{label}</legend>
          {group.map((term) => (
            <label key={keyOf(term)}><input type="checkbox" checked={chosen.includes(keyOf(term))} onChange={() => toggle(keyOf(term))} />{describeTerm(realm, term)}</label>
          ))}
        </fieldset>
      ))}
      <p className="verdict" data-tone={accepts ? "good" : "bad"}><Icon name={accepts ? "check" : "alert"} size={20} />{accepts ? text.accepted : text.refused} ({formatSigned(total)})</p>
      <Why items={factors.map(({ id, points }) => ({ id, label: t.realm.peaceFactors[id], points }))} />
      <Order label={text.send} refusal={accepts ? null : text.refused} onOrder={() => order({ kind: "peace", warId: war.id, terms: offer })} />
    </div>
  );
}

function SiegeCard({ siege, war }: { siege: Siege; war: War }) {
  const { campaign, realm, playerId, order } = useRealm();
  const { id, landId, breach, stores, tactic, defence, attackerId, defenderId } = siege;
  const isOurs = attackerId === playerId;
  const camp = armiesIn(realm, landId).filter(({ kingdomId }) => kingdomId === playerId);
  const isStorming = camp.some(({ order: given }) => given === "assault");
  const missing = missingFor(campaign.stocks, TERMS_COST);
  const wouldAccept = acceptsTerms(campaign, siege);
  const relief = reliefNear(realm, siege);
  return (
    <article className="siege">
      <h5><Rich text={landName(realm, landId)} plain /></h5>
      <p className="note">{kingdomName(realm, attackerId)}, {kingdomName(realm, defenderId)}. {text.siegeEta(weeksText(siegeWeeks(campaign, siege)))}</p>
      <div className="host-meters">
        <Meter label={text.breach} value={Math.round(breach)} max={100} tone="carnelian" />
        <Meter label={text.stores} value={Math.round(stores)} max={100} tone="gold" />
      </div>
      {relief.length > 0 && <p className={isOurs ? "warning" : "note"}><Rich text={stageTexts.siege.relief(relief.map((army) => armyName(realm, army)).join(", "))} /></p>}
      {isOurs && (
        <>
          <Choices label={text.tactic} options={TACTICS.map((option) => ({ id: option, ...t.realm.siegeTactics[option] }))} current={tactic} onChoose={(next) => order({ kind: "siegeTactic", siegeId: id, tactic: next })} />
          <p>{text.assaultOdds(formatTenth(assaultRatio(campaign, siege)))} {text.assaultRisk}</p>
          <div className="siege-orders">
            <Order label={isStorming ? text.assaultCancel : text.assault} refusal={null} onOrder={() => camp.forEach(({ id: armyId }, position) => (isStorming || position === 0) && order({ kind: "assault", siegeId: id, armyId, start: !isStorming }))} />
            <div>
              <Order label={text.offer} refusal={!wouldAccept ? text.offerNo : missing && t.realm.missing(describeAmounts(missing))} onOrder={() => order({ kind: "surrender", siegeId: id, landId })} />
              {wouldAccept && <p className="note"><Rich text={text.offerYes} /></p>}
              <Price cost={TERMS_COST} />
            </div>
          </div>
        </>
      )}
      {defenderId === playerId && war.end === null && (
        <Choices label={text.defence} options={DEFENCES.map((option) => ({ id: option, ...t.realm.siegeDefences[option] }))} current={defence} onChoose={(next) => order({ kind: "siegeDefence", siegeId: id, defence: next })} />
      )}
    </article>
  );
}
