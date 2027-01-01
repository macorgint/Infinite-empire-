"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Dialog } from "@/components/dynasty/Dialog";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { checkWar, landOf, previewWar, strengthOf, sum, warObjectives } from "@/core/realm";
import type { KingdomId, ProvinceId, WarObjective } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { compareStrength, describeTreaty, kingdomName } from "@/i18n/describeRealm";
import { describeWarRefusal } from "@/i18n/describeStateActs";
import { useGameUi } from "@/state/GameUiProvider";
import { KingdomLinks, Order, Price } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.war;
const keyOf = ({ objective, landId }: { objective: WarObjective; landId: ProvinceId | null }) => `${objective}|${landId ?? ""}`;

/** Avant une guerre : choisir un but, puis lire tout ce qu'elle entraînerait. */
export function DeclareWarDialog() {
  const { realm } = useRealm();
  const { warTargetId } = useGameUi();
  return warTargetId && realm.kingdoms[warTargetId]?.fallenWeek === null ? <Declaration key={warTargetId} targetId={warTargetId} /> : null;
}

function Declaration({ targetId }: { targetId: KingdomId }) {
  const { campaign, realm, playerId, order } = useRealm();
  const { prepareWar, navigate } = useGameUi();
  const goals = warObjectives(realm, playerId, targetId);
  const [chosen, setChosen] = useState<string | null>(null);
  const goal = goals.find((candidate) => keyOf(candidate) === chosen) ?? goals[0];
  const close = () => prepareWar(null);
  const preview = goal && previewWar(campaign, playerId, targetId, goal.objective, goal.landId);
  const refusal = goal && checkWar(campaign, playerId, targetId, goal.objective, goal.landId);
  // Les défenseurs probables comptent : une cible faible peut avoir des amis puissants.
  const forces = (ids: readonly KingdomId[]) => sum(ids.map((id) => strengthOf(campaign, id)));
  return (
    <Dialog className="declaration" labelledBy="declaration-title" onClose={close}>
      <div className="event-body">
        <header data-category="war">
          <span className="seal"><Icon name="war" size={22} /></span>
          <h2 id="declaration-title"><Rich text={text.declareTitle(kingdomName(realm, targetId))} plain /></h2>
        </header>
        {!goal || !preview ? <p><Rich text={text.nothing} /></p> : (
          <>
            <section>
              <h3>{text.choose}</h3>
              <div className="choices" role="group" aria-label={text.choose}>
                {goals.map((candidate) => {
                  const { name, text: about } = t.realm.objectives[candidate.objective];
                  return (
                    <button key={keyOf(candidate)} type="button" aria-pressed={candidate === goal} onClick={() => setChosen(keyOf(candidate))}>
                      <strong><Rich text={candidate.landId ? `${name}${t.colon}${landOf(realm, candidate.landId).name}` : name} plain /></strong>
                      <span><Rich text={about} plain /></span>
                    </button>
                  );
                })}
              </div>
            </section>
            <section>
              <h3>{t.realm.consequences}</h3>
              <p data-tone={preview.justification === "none" ? "bad" : "good"} className="justification"><Rich text={t.realm.justifications[preview.justification]} /></p>
              <Facts
                items={[
                  { label: text.balance, value: compareStrength(forces([playerId, ...preview.friends]), forces([targetId, ...preview.foes])) },
                  { label: text.friends, value: <KingdomLinks ids={preview.friends} /> },
                  { label: text.foes, value: <KingdomLinks ids={preview.foes} /> },
                  ...(preview.broken.length > 0 ? [{ label: text.broken, value: preview.broken.map((treaty) => describeTreaty(realm, treaty, playerId).name).join(", ") }] : []),
                  ...(preview.legitimacy !== 0 ? [{ label: text.legitimacy, value: formatSigned(preview.legitimacy) }] : []),
                  { label: text.reputation, value: formatSigned(preview.reputation) },
                ]}
              />
              <ul className="plain-list"><li><Rich text={text.alarm} /></li><li><Rich text={text.upkeep} /></li><li><Rich text={text.exit} /></li></ul>
            </section>
            <Price cost={preview.cost} />
            <div className="declaration-answers">
              <button type="button" className="action" onClick={close}>{text.back}</button>
              <Order
                label={text.confirm} tone="danger" refusal={refusal ? describeWarRefusal(refusal) : null}
                onOrder={() => {
                  order({ kind: "war", on: targetId, objective: goal.objective, landId: goal.landId });
                  if (!refusal) navigate("war");
                }}
              />
            </div>
          </>
        )}
        {!goal && <button type="button" className="action centered" onClick={close}>{t.realm.close}</button>}
      </div>
    </Dialog>
  );
}
