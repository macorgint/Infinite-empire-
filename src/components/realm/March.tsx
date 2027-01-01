"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { areAtWar, armiesIn, findRoute, marchBoost, holderOf, landOf, orderMarch, siegeAt } from "@/core/realm";
import type { Army, ProvinceId } from "@/core/types";
import { t } from "@/i18n";
import { list } from "@/i18n/capitalTexts";
import { armyName, landName, weeksText } from "@/i18n/describeRealm";
import { describeMarchRefusal } from "@/i18n/describeStateActs";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { Order } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.military;
const { army: words } = stageTexts;

/** Trajet d'une armée vers une province, avec sa durée et les ordres possibles à l'arrivée. */
export function MarchOrders({ army, landId, onDone }: { army: Army; landId: ProvinceId; onDone: () => void }) {
  const { campaign, realm, playerId, order } = useRealm();
  const { planBattle } = useGameUi();
  const land = landOf(realm, landId);
  const holder = holderOf(land);
  const route = army.landId === landId ? null : findRoute(realm, army, landId, marchBoost(campaign, army));
  const isFree = holder === null;
  const isWar = areAtWar(realm, playerId, holder);
  const isHostile = isWar || armiesIn(realm, landId).some(({ kingdomId }) => areAtWar(realm, playerId, kingdomId));
  const canAssault = siegeAt(realm, landId) !== undefined && isWar;
  const orders: readonly { act: Army["order"]; label: string }[] = [
    { act: null, label: text.go },
    ...(isFree ? [{ act: "seize" as const, label: text.seize }] : []),
    ...(canAssault ? [{ act: "assault" as const, label: text.assaultOnArrival }] : []),
  ];
  return (
    <div className="march-orders">
      {route && (
        <>
          <p><Rich text={route.path.length > 1 ? text.route(weeksText(Math.ceil(route.weeks)), list.format(route.path.slice(0, -1).map((id) => landName(realm, id)))) : text.eta(weeksText(Math.ceil(route.weeks)))} /></p>
          <p className="note">{words.terrain}{t.colon}{t.terrains[land.terrain]}. {words.supplies[isWar ? "poor" : holder === playerId ? "good" : "fair"]}.</p>
        </>
      )}
      {isWar && <p className="warning"><Icon name="alert" size={18} />{text.danger}</p>}
      {isHostile && <button type="button" className="action" onClick={() => planBattle({ armyId: army.id, landId })}><Icon name="war" size={20} />{words.battle}</button>}
      {orders.map(({ act, label }) => {
        const result = orderMarch(campaign, army.id, landId, act);
        // Rester sur place n'est pas un ordre quand une autre action est possible ici.
        if (!result.ok && result.refusal.reason === "here" && orders.length > 1) return null;
        return (
          <Order
            key={act ?? "move"} label={label} refusal={result.ok ? null : describeMarchRefusal(campaign, result.refusal)}
            onOrder={() => {
              order({ kind: "march", armyId: army.id, landId, order: act });
              if (result.ok) onDone();
            }}
          />
        );
      })}
    </div>
  );
}

/** Dans le panneau d'une province, quand une armée attend sa destination. */
export function MarchCard({ landId }: { landId: ProvinceId }) {
  const { realm } = useRealm();
  const { marchingId, march } = useGameUi();
  const army = marchingId ? realm.armies[marchingId] : undefined;
  if (!army) return null;
  return (
    <section className="tablet-inset">
      <h3><Rich text={armyName(realm, army)} plain /></h3>
      <MarchOrders army={army} landId={landId} onDone={() => march(null)} />
    </section>
  );
}

/** Bandeau posé sur la carte tant qu'une armée attend sa destination. */
export function MarchBanner() {
  const { realm } = useRealm();
  const { marchingId, march } = useGameUi();
  const army = marchingId ? realm.armies[marchingId] : undefined;
  if (!army) return null;
  return (
    <div className="march-banner" role="status">
      <Icon name="military" size={22} />
      <p><strong><Rich text={armyName(realm, army)} plain /></strong> {text.choose}</p>
      <button type="button" className="text-button" onClick={() => march(null)}>{t.realm.cancel}</button>
    </div>
  );
}
