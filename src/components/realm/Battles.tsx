"use client";

import { Rich } from "@/components/text/Rich";
import { Dialog } from "@/components/dynasty/Dialog";
import { Icon } from "@/components/ui/Icon";
import { unitsOf } from "@/core/realm";
import type { Battle, BattleSide } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { describeDatedWeek } from "@/i18n/describeEconomy";
import { describeTroops, kingdomName, kingdomNames, landName } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";
import { Banner } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.battle;
const { army: words } = grandTexts;
const { reports: more } = stageTexts.battle;

const isIn = ({ kingdomId, allies }: BattleSide, id: string) => kingdomId === id || allies.includes(id);

/** Issue d'un combat du point de vue du joueur. */
function resultOf({ attacker, defender, winner }: Battle, playerId: string): "victory" | "defeat" | "abroad" {
  const side = isIn(attacker, playerId) ? "attacker" : isIn(defender, playerId) ? "defender" : null;
  return side === null ? "abroad" : side === winner ? "victory" : "defeat";
}

function useSideName(battle: Battle) {
  const { realm } = useRealm();
  return ({ kingdomId }: BattleSide) => (kingdomId ? kingdomName(realm, kingdomId) : battle.kind === "revolt" ? text.rebels : text.locals);
}

/** Combats récents, ceux du joueur d'abord. */
export function BattleList({ battles }: { battles: readonly Battle[] }) {
  if (battles.length === 0) return <p className="note"><Rich text={t.realm.military.noReports} /></p>;
  return <ul className="battles">{battles.map((battle) => <li key={battle.id}><BattleRow battle={battle} /></li>)}</ul>;
}

function BattleRow({ battle }: { battle: Battle }) {
  const { realm, playerId } = useRealm();
  const { openBattle } = useGameUi();
  const nameOf = useSideName(battle);
  const result = resultOf(battle, playerId);
  return (
    <button type="button" className="battle-row" data-result={result} onClick={() => openBattle(battle.id)}>
      <Icon name="war" size={22} />
      <span><strong><Rich text={text.title(landName(realm, battle.landId))} plain /></strong><span>{nameOf(battle.attacker)}, {nameOf(battle.defender)}</span></span>
      <span>{text[result]}<small><Rich text={describeDatedWeek(battle.week)} plain /></small></span>
    </button>
  );
}

/** Rapport de bataille : qui s'est battu, ce que cela a coûté et ce qui a décidé. */
export function BattleDialog() {
  const { realm } = useRealm();
  const { battleId } = useGameUi();
  const battle = realm.battles.find(({ id }) => id === battleId);
  return battle ? <BattleReport key={battle.id} battle={battle} /> : null;
}

function BattleReport({ battle }: { battle: Battle }) {
  const { realm, playerId } = useRealm();
  const { openBattle } = useGameUi();
  const nameOf = useSideName(battle);
  const { attacker, defender, factors, winner, kind, landId, week, phases, captured, consequences } = battle;
  const result = resultOf(battle, playerId);
  const close = () => openBattle(null);
  return (
    <Dialog className="battle-report" labelledBy="battle-title" onClose={close}>
      <div className="event-body">
        <header data-category="war">
          <span className="seal"><Icon name="war" size={22} /></span>
          <div><h2 id="battle-title"><Rich text={text.title(landName(realm, landId))} plain /></h2><p>{text.kinds[kind]}, {describeDatedWeek(week)}</p></div>
        </header>
        <p className="battle-result" data-result={result}><Rich text={text[result]} /></p>
        <div className="even-split">
          {([["attacker", attacker], ["defender", defender]] as const).map(([side, force]) => (
            <section key={side} className="battle-side" data-won={side === winner}>
              <h3><Banner id={force.kingdomId} />{nameOf(force)}</h3>
              {force.allies.length > 0 && <p className="note">{text.allies}{t.colon}{kingdomNames(realm, force.allies)}</p>}
              <dl className="lines">
                {[
                  [text.commander, force.commander ?? text.nobody], [text.before, formatNumber(force.before)], [text.losses, formatNumber(force.before - force.after)], [text.survivors, formatNumber(force.after)],
                  [text.morale, `${Math.round(force.moraleBefore)} → ${Math.round(force.moraleAfter)}`],
                ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
              <p><strong>{more.plan}{t.colon}</strong>{words.approaches[force.approach].name}</p>
              {force.commanderTraits.length > 0 && <p><strong>{more.traits}{t.colon}</strong>{force.commanderTraits.map((id) => words.traits[id].name).join(", ")}</p>}
              {unitsOf(force.lost).length > 0 && <p><strong>{more.lostUnits}{t.colon}</strong>{unitsOf(force.lost).map(([unit, men]) => `${formatNumber(men)} ${t.realm.units[unit].name}${men >= (force.troops[unit] ?? 0) ? ` (${more.destroyed})` : ""}`).join(", ")}</p>}
              <p className="note">{describeTroops(force.troops)}{force.garrison > 0 && `. ${text.garrison}${t.colon}${formatNumber(force.garrison)}`}</p>
            </section>
          ))}
        </div>
        {phases.length > 0 && (
          <section>
            <h3><Rich text={more.phases} plain /></h3>
            <ol className="battle-phases">
              {phases.map(({ id, lead, cause, losses }) => (
                <li key={id} data-side={lead}>
                  <strong>{words.phases[id]}</strong>
                  <span>{lead === "even" ? more.even : more.lead(nameOf(lead === "attacker" ? attacker : defender))}. {more.decided}{t.colon}{t.realm.battleFactors[cause].toLowerCase()}.</span>
                  <small>{text.losses}{t.colon}{nameOf(attacker)} {formatNumber(losses.attacker)}, {nameOf(defender)} {formatNumber(losses.defender)}</small>
                </li>
              ))}
            </ol>
          </section>
        )}
        {(consequences.length > 0 || captured.gold + captured.food > 0) && (
          <section>
            <h3><Rich text={more.consequences} plain /></h3>
            <ul className="plain-list">
              {consequences.map((id) => <li key={id}><Rich text={words.consequences[id]} /></li>)}
              {captured.gold + captured.food > 0 && <li>{more.captured}{t.colon}{describeAmounts(captured)}</li>}
            </ul>
          </section>
        )}
        <section>
          <h3>{text.key}</h3>
          <ul className="battle-factors">
            {factors.map(({ id, side, percent }) => (
              <li key={`${id}-${side}`} data-side={side}><strong>{t.realm.battleFactors[id]}</strong><span><Rich text={nameOf(side === "attacker" ? attacker : defender)} plain /></span><b>+{Math.round(percent)}{t.percent}</b></li>
            ))}
          </ul>
        </section>
        <button type="button" className="action centered" onClick={close}>{t.realm.close}</button>
      </div>
    </Dialog>
  );
}
