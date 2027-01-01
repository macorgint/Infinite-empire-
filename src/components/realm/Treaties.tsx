"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { kingdomOf, otherParty } from "@/core/realm";
import type { Offer, Treaty } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeOffer, describeTreaty, weeksText } from "@/i18n/describeRealm";
import { KingdomLink } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.diplomacy;

/** Proposition reçue : ce qu'elle dit, et ce que coûte un refus. */
export function OfferCard({ offer }: { offer: Offer }) {
  const { campaign, week, order } = useRealm();
  const { title, lines } = describeOffer(campaign, offer);
  return (
    <article className="offer">
      <h4><Icon name="diplomacy" size={20} /><Rich text={title} plain /></h4>
      {lines.map((line) => <p key={line}><Rich text={line} /></p>)}
      <p className="note"><Rich text={text.expires(weeksText(offer.until - week))} /></p>
      <div className="offer-answers">
        <button type="button" className="action" onClick={() => order({ kind: "offer", id: offer.id, accept: true })}>{text.accept}</button>
        <button type="button" className="text-button" onClick={() => order({ kind: "offer", id: offer.id, accept: false })}>{text.decline}</button>
        <KingdomLink id={offer.from} />
      </div>
    </article>
  );
}

/** Traités du joueur, avec ce qu'ils obligent et ce que coûterait une rupture. */
export function TreatyList({ treaties }: { treaties: readonly Treaty[] }) {
  const { realm, playerId, week } = useRealm();
  if (treaties.length === 0) return <p className="note"><Rich text={text.noTreaties} /></p>;
  return (
    <ul className="treaty-list">
      {treaties.map((treaty) => {
        const { name, text: about } = describeTreaty(realm, treaty, playerId);
        const other = otherParty(treaty, playerId);
        return (
          <li key={treaty.id}>
            <h4><Rich text={name} plain /></h4>
            {kingdomOf(realm, other).fallenWeek === null && <KingdomLink id={other} />}
            <p><Rich text={about} /></p>
            <p className="note">{treaty.end === null ? text.permanent : text.ends(weeksText(treaty.end - week))}{treaty.weekly > 0 && `. ${text.weekly(formatNumber(treaty.weekly))}`}. {text.breaking}{t.colon}{t.realm.treaties[treaty.kind].breaking}</p>
          </li>
        );
      })}
    </ul>
  );
}
