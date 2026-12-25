"use client";

import { AID, HELP_COST, checkHelp, foreignKingdoms, relationStatus, scoreBetween, sideOf } from "@/core/realm";
import { missingFor } from "@/core/economy";
import type { War } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { kingdomName } from "@/i18n/describeRealm";
import { describeStateRefusal } from "@/i18n/describeStateActs";
import { stageTexts } from "@/i18n/stageTexts";
import { RelationTag } from "./LandAffairs";
import { KingdomLink, Order } from "./parts";
import { useRealm } from "./useRealm";

const text = stageTexts.help;
/** Relation à partir de laquelle on ose demander des soldats. */
const CLOSE = 20;

/** Pendant une guerre : qui appeler à l'aide, et quels compagnons soutenir. */
export function WarFriends({ war }: { war: War }) {
  const { campaign, realm, playerId, order } = useRealm();
  const side = sideOf(war, playerId);
  const others = foreignKingdoms(realm).filter(({ id }) => sideOf(war, id) === null && scoreBetween(campaign, playerId, id) >= CLOSE).toSorted((a, b) => scoreBetween(campaign, playerId, b.id) - scoreBetween(campaign, playerId, a.id)).slice(0, 5);
  const companions = (side === "attacker" ? war.attackers : war.defenders).filter((id) => id !== playerId);
  const missing = missingFor(campaign.stocks, AID);
  if (others.length + companions.length === 0) return <p className="note">{text.nobody}</p>;
  return (
    <details className="disclosure">
      <summary>{text.title}</summary>
      <p className="note">{text.text} {text.price(describeAmounts(HELP_COST), describeAmounts(AID))}</p>
      <ul className="ledger">
        {companions.map((id) => (
          <li key={id}>
            <KingdomLink id={id} />
            <Order label={text.aid} fullLabel={`${text.aid}: ${kingdomName(realm, id)}`} refusal={missing && t.realm.missing(describeAmounts(missing))} onOrder={() => order({ kind: "sendAid", to: id })} />
          </li>
        ))}
        {others.map(({ id }) => {
          const refusal = checkHelp(campaign, war.id, playerId, id);
          return (
            <li key={id}>
              <span><KingdomLink id={id} /> <RelationTag status={relationStatus(campaign, playerId, id)} score={scoreBetween(campaign, playerId, id)} /></span>
              <Order label={text.ask} fullLabel={`${text.ask}: ${kingdomName(realm, id)}`} refusal={refusal && describeStateRefusal(campaign, { about: "help", refusal })} onOrder={() => order({ kind: "askHelp", warId: war.id, friend: id })} />
            </li>
          );
        })}
      </ul>
    </details>
  );
}
