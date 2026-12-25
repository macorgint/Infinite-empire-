"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { missingFor } from "@/core/economy";
import {
  HUNGER, POST_COST, armiesOf, commanderOf, halfOf, hopsIn, landOf, landsOf, marchBoost, menIn, payOf, siegeAt, speedOf, statusOf, supplyChange, supplyFactors, unitDefinition, unitsOf, weeksToArrive,
} from "@/core/realm";
import type { Army, ProvinceId, Realm } from "@/core/types";
import { formatNumber, formatTenth, formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { armyName, landName, weeksText } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";
import { Officers } from "./LandAffairs";
import { MarchOrders } from "./March";
import { Pick, Why } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.military;
/** Provinces proposées sans passer par la carte. */
const NEAR = 3;

/** Une armée du joueur : ce qu'elle est, ce qu'elle fait, et tous les ordres qu'elle peut recevoir. */
export function ArmyCard({ army }: { army: Army }) {
  const { campaign, realm, week, order } = useRealm();
  const { march, showOnMap } = useGameUi();
  const [open, setOpen] = useState<"march" | "commander" | null>(null);
  const { id, landId, troops, morale, supply, experience, route, rallyUntil } = army;
  const men = menIn(troops);
  const commander = commanderOf(campaign, army);
  const change = Math.round(supplyChange(campaign, army));
  const siege = siegeAt(realm, landId);
  const fellows = armiesOf(realm, army.kingdomId).filter((other) => other.id !== id && other.landId === landId);
  const missing = missingFor(campaign.stocks, POST_COST);
  const state =
    route.length > 0 ? text.marching(landName(realm, route.at(-1)!), weeksText(weeksToArrive(realm, army, marchBoost(campaign, army.kingdomId))))
    : siege && siege.attackerId === army.kingdomId ? text.besieging
    : rallyUntil > week ? text.rallying(weeksText(rallyUntil - week))
    : text.resting;
  const toggle = (panel: "march" | "commander") => setOpen(open === panel ? null : panel);

  return (
    <article className="army">
      <header className="host-title">
        <div>
          <h4>{armyName(realm, army)}</h4>
          <p>{landName(realm, landId)}. {state}</p>
        </div>
        <strong className="army-men">{t.realm.men(formatNumber(men))}</strong>
      </header>
      <ul className="tags">
        {unitsOf(troops).map(([unit, count]) => (
          <li key={unit} data-over={count > unitDefinition(unit).capacity} title={count > unitDefinition(unit).capacity ? text.overCapacity : undefined}>{formatNumber(count)} {t.realm.units[unit].name}</li>
        ))}
      </ul>
      <div className="host-meters">
        <Meter label={text.morale} value={Math.round(morale)} max={100} tone={morale < 35 ? "carnelian" : "turquoise"} />
        <Meter label={text.supply} value={Math.round(supply)} max={100} display={`${Math.round(supply)} (${text.supplyChange(formatSigned(change))})`} tone={supply < HUNGER + 10 ? "carnelian" : "turquoise"} />
        <Meter label={text.experience} value={Math.round(experience)} max={100} tone="gold" />
      </div>
      {supply < HUNGER ? <p className="warning"><Icon name="alert" size={18} />{text.hungry}</p> : supply < HUNGER + 15 && change < 0 && <p className="warning"><Icon name="alert" size={18} />{text.low}</p>}
      <p className="note">{text.mobility}: {formatTenth(speedOf(troops) * marchBoost(campaign, army.kingdomId))}. {text.upkeep}: {describeAmounts({ gold: Math.ceil(payOf(troops)) })}</p>
      <Why label={text.supplyWhy} items={supplyFactors(campaign, army).map((factor) => ({ id: factor.id, label: t.realm.supply[factor.id], points: factor.points }))} />
      {commander ? (
        <div className="army-commander">
          <PersonButton person={commander}><span>{text.commander}. {t.dynasty.attributes.military.name} {commander.attributes.military}</span></PersonButton>
          <button type="button" className="text-button" onClick={() => order({ kind: "commander", armyId: id, id: null })}>{text.dismiss}</button>
        </div>
      ) : <p className="note">{text.noCommander}</p>}
      <div className="army-orders">
        <button type="button" className="action" aria-expanded={open === "march"} onClick={() => toggle("march")}><Icon name="forward" size={20} />{text.march}</button>
        {route.length > 0 && <button type="button" className="action" onClick={() => order({ kind: "halt", armyId: id })}>{text.halt}</button>}
        {!commander && <button type="button" className="action" aria-expanded={open === "commander"} onClick={() => toggle("commander")}><Icon name="court" size={20} />{text.chooseCommander}</button>}
        <button type="button" className="action" onClick={() => showOnMap({ kind: "province", id: landId })}><Icon name="locate" size={20} />{t.realm.showOnMap}</button>
        {menIn(halfOf(troops)) >= 50 && <button type="button" className="text-button" onClick={() => order({ kind: "split", armyId: id })}>{text.split}</button>}
        {fellows.map((other) => <button key={other.id} type="button" className="text-button" onClick={() => order({ kind: "merge", intoId: id, fromId: other.id })}>{text.merge(armyName(realm, other))}</button>)}
        <ConfirmButton label={text.disband} warning={text.disbandText} confirm={text.disband} keep={text.keep} onConfirm={() => order({ kind: "disband", armyId: id })} />
      </div>
      {open === "march" && <Destination army={army} onDone={() => setOpen(null)} onMap={() => march(id)} />}
      {open === "commander" && !commander && (
        <Officers post="commander" refusal={missing && t.realm.missing(describeAmounts(missing))} onChoose={(person) => { setOpen(null); order({ kind: "commander", armyId: id, id: person }); }} />
      )}
    </article>
  );
}

function destinationsOf(realm: Realm, { landId, kingdomId }: Army): readonly ProvinceId[] {
  const hops = hopsIn(realm, landId);
  const own = new Set(landsOf(realm, kingdomId).map(({ id }) => id));
  return [...hops].filter(([id, distance]) => id !== landId && (distance <= NEAR || own.has(id))).map(([id]) => id);
}

/** Destination choisie dans une liste, ou directement sur la carte. */
function Destination({ army, onDone, onMap }: { army: Army; onDone: () => void; onMap: () => void }) {
  const { realm } = useRealm();
  const lands = destinationsOf(realm, army);
  const isFree = landOf(realm, army.landId).ownerId === null;
  // Une armée déjà sur une terre libre peut la prendre sans bouger.
  const options = isFree ? [army.landId, ...lands] : lands;
  const [chosen, setChosen] = useState<ProvinceId>(options[0]!);
  return (
    <div className="tablet-inset">
      <button type="button" className="action" onClick={onMap}><Icon name="map" size={20} />{text.choose}</button>
      <Pick label={text.marchTo} value={chosen} options={options.map((id) => [id, `${landName(realm, id)} (${t.realm.statuses[statusOf(realm, id)].toLowerCase()})`])} onPick={setChosen} />
      <MarchOrders army={army} landId={chosen} onDone={onDone} />
    </div>
  );
}
