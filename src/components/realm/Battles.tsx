"use client";

import { Dialog } from "@/components/dynasty/Dialog";
import { Icon } from "@/components/ui/Icon";
import { WEEKS_PER_SEASON } from "@/core/calendar";
import type { Battle, BattleSide } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeWeek } from "@/i18n/describeEconomy";
import { describeTroops, kingdomName, kingdomNames, landName } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";
import { Banner } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.battle;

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
  if (battles.length === 0) return <p className="note">{t.realm.military.noReports}</p>;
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
      <span><strong>{text.title(landName(realm, battle.landId))}</strong><span>{nameOf(battle.attacker)}, {nameOf(battle.defender)}</span></span>
      <span>{text[result]}<small>{describeWeek(battle.week)}, {t.date(Math.floor(battle.week / (WEEKS_PER_SEASON * 4)) + 1).toLowerCase()}</small></span>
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
  const { attacker, defender, factors, winner, kind, landId, week } = battle;
  const result = resultOf(battle, playerId);
  const close = () => openBattle(null);
  return (
    <Dialog className="battle-report" labelledBy="battle-title" onClose={close}>
      <div className="event-body">
        <header data-category="war">
          <span className="seal"><Icon name="war" size={22} /></span>
          <div><h2 id="battle-title">{text.title(landName(realm, landId))}</h2><p>{text.kinds[kind]}, {describeWeek(week)}</p></div>
        </header>
        <p className="battle-result" data-result={result}>{text[result]}</p>
        <div className="even-split">
          {([["attacker", attacker], ["defender", defender]] as const).map(([side, force]) => (
            <section key={side} className="battle-side" data-won={side === winner}>
              <h3><Banner id={force.kingdomId} />{nameOf(force)}</h3>
              {force.allies.length > 0 && <p className="note">{text.allies}: {kingdomNames(realm, force.allies)}</p>}
              <dl className="lines">
                {[
                  [text.commander, force.commander ?? text.nobody], [text.before, formatNumber(force.before)], [text.losses, formatNumber(force.before - force.after)], [text.survivors, formatNumber(force.after)],
                  [text.morale, `${Math.round(force.moraleBefore)} → ${Math.round(force.moraleAfter)}`],
                ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
              <p className="note">{describeTroops(force.troops)}{force.garrison > 0 && ` ${text.garrison}: ${formatNumber(force.garrison)}`}</p>
            </section>
          ))}
        </div>
        <section>
          <h3>{text.key}</h3>
          <ul className="battle-factors">
            {factors.map(({ id, side, percent }) => (
              <li key={`${id}-${side}`} data-side={side}><strong>{t.realm.battleFactors[id]}</strong><span>{nameOf(side === "attacker" ? attacker : defender)}</span><b>+{Math.round(percent)}%</b></li>
            ))}
          </ul>
        </section>
        <button type="button" className="action centered" onClick={close}>{t.realm.close}</button>
      </div>
    </Dialog>
  );
}
