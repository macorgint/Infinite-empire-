"use client";

import { Rich } from "@/components/text/Rich";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Dialog } from "@/components/dynasty/Dialog";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { areAtWar, defencesOf, holderOf, landOf, menIn, orderMarch, previewBattle, reportsOn, siegeAt, unitsOf, wallBonus, type Estimate } from "@/core/realm";
import type { Army, ProvinceId } from "@/core/types";
import { formatNumber, formatTenth, t } from "@/i18n";
import { armyName, describeMen, describeTroops, holderName, landName } from "@/i18n/describeRealm";
import { describeMarchRefusal } from "@/i18n/describeStateActs";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { Banner, Order, Reasons } from "./parts";
import { useRealm } from "./useRealm";

const text = stageTexts.battle;
const words = grandTexts.army;
const TONE: Readonly<Record<Estimate, "good" | "even" | "bad">> = { strongAdvantage: "good", slightAdvantage: "good", balanced: "even", slightDisadvantage: "bad", severeDisadvantage: "bad" };

/** Avant une bataille : les forces, le terrain, ce qu'en pensent les officiers et la façon de combattre. */
export function BattlePlanDialog() {
  const { realm, playerId } = useRealm();
  const { battlePlan } = useGameUi();
  const army = battlePlan && realm.armies[battlePlan.armyId];
  return army && army.kingdomId === playerId && realm.lands[battlePlan.landId] ? <Study key={`${army.id}-${battlePlan.landId}`} army={army} landId={battlePlan.landId} /> : null;
}

function Study({ army, landId }: { army: Army; landId: ProvinceId }) {
  const { campaign, realm, playerId, order } = useRealm();
  const { planBattle, march } = useGameUi();
  const land = landOf(realm, landId);
  const holder = holderOf(land);
  const { fort, garrison } = defencesOf(campaign, land);
  const siege = siegeAt(realm, landId);
  const preview = previewBattle(campaign, army, landId, { garrison, bonus: wallBonus(fort, siege?.breach ?? 0) });
  const here = army.landId === landId;
  const route = here ? null : orderMarch(campaign, army.id, landId);
  const isWar = areAtWar(realm, playerId, holder);
  const close = () => planBattle(null);
  const foe = preview?.enemy.kingdomId ?? holder;
  const isKnown = foe === null || reportsOn(campaign, foe);
  const enemies = preview ? menIn(preview.enemy.troops) + preview.enemy.garrison : 0;
  return (
    <Dialog className="battle-plan" labelledBy="plan-title" onClose={close}>
      <div className="event-body">
        <header data-category="war">
          <span className="seal"><Icon name="war" size={22} /></span>
          <div><h2 id="plan-title"><Rich text={text.title(landName(realm, landId))} plain /></h2><p>{t.terrains[land.terrain]}. {text.walls(fort)}.</p></div>
        </header>
        {!preview ? <p><Rich text={isWar || holder === playerId ? text.empty : text.noWar} /></p> : (
          <>
            <div className="plan-estimate" data-tone={TONE[preview.estimate]}>
              <span>{text.estimate}</span>
              <strong>{words.estimates[preview.estimate]}</strong>
              <small>{text.power}{t.colon}{text.ratio(formatTenth(preview.ratio))}. {text.caution}</small>
            </div>
            {preview.isAssault && <p className="warning"><Icon name="alert" size={18} />{text.assault}</p>}
            <div className="even-split">
              <section className="battle-side" data-won>
                <h3><Banner id={playerId} />{armyName(realm, army)}</h3>
                <Facts items={[
                  { label: text.soldiers, value: <>{formatNumber(menIn(preview.own.troops))}<small><Rich text={describeTroops(preview.own.troops)} plain /></small></> },
                  { label: text.morale, value: Math.round(preview.own.morale) }, { label: text.supply, value: Math.round(preview.own.supply) },
                ]} />
                {preview.own.commander ? <PersonButton person={preview.own.commander} /> : <p className="note"><Rich text={text.nobody} /></p>}
              </section>
              <section className="battle-side">
                <h3><Banner id={foe} />{holderName(realm, foe)}</h3>
                <Facts items={[
                  { label: text.soldiers, value: <>{describeMen(campaign, foe ?? playerId, enemies)}<small><Rich text={!isKnown ? text.unknown : unitsOf(preview.enemy.troops).length > 0 ? describeTroops(preview.enemy.troops) : t.realm.battle.garrison} plain /></small></> },
                  ...(isKnown && !preview.isAssault ? [{ label: text.morale, value: Math.round(preview.enemy.morale) }, { label: text.supply, value: Math.round(preview.enemy.supply) }] : []),
                ]} />
                {isKnown && preview.enemy.commander && <PersonButton person={preview.enemy.commander} />}
              </section>
            </div>
            <div className="even-split">
              {([[text.advantages, 1], [text.drawbacks, -1]] as const).map(([label, sign]) => {
                const items = preview.factors.filter(({ points }) => Math.sign(points) === sign);
                return <section key={label}><h3>{label}</h3>{items.length === 0 ? <p className="note"><Rich text={text.none} /></p> : <Reasons unit={t.percent} items={items.map(({ id, points }) => ({ id, label: sign > 0 ? t.realm.battleFactors[id] : text.against[id], points }))} />}</section>;
              })}
            </div>
            <section>
              <h3>{text.chooseApproach}</h3>
              <div className="choices" role="group" aria-label={text.chooseApproach}>
                {preview.approaches.map(({ id, estimate }) => (
                  <button key={id} type="button" aria-pressed={id === army.approach} onClick={() => order({ kind: "battleApproach", armyId: army.id, approach: id })}>
                    <strong>{words.approaches[id].name}</strong>
                    <small data-tone={TONE[estimate]}><Rich text={id === "withdraw" ? text.retreat : words.estimates[estimate]} plain /></small>
                    <span>{words.approaches[id].text}</span>
                  </button>
                ))}
              </div>
            </section>
            <p><strong>{text.losses}{t.colon}</strong>{preview.losses ? text.lossRange(formatNumber(preview.losses.low), formatNumber(preview.losses.high)) : text.lossLocked}</p>
          </>
        )}
        {fort > 0 && isWar && !preview?.isAssault && <p className="note"><Rich text={text.siegeNote} /></p>}
        <div className="declaration-answers">
          <button type="button" className="action" onClick={close}>{text.wait}</button>
          {route && (
            <div>
              <Order
                label={text.advance} tone="danger" refusal={route.ok ? null : describeMarchRefusal(campaign, route.refusal)}
                onOrder={() => {
                  order({ kind: "march", armyId: army.id, landId, order: null });
                  if (!route.ok) return;
                  close();
                  march(null);
                }}
              />
              {route.ok && <p className="note"><Rich text={text.advanceText} /></p>}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
