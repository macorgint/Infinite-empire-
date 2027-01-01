"use client";

import { Rich } from "@/components/text/Rich";
import { CourtScene } from "@/components/dynasty/CourtScene";
import { Dialog } from "@/components/dynasty/Dialog";
import { Icon } from "@/components/ui/Icon";
import { missingFor } from "@/core/economy";
import { governorOf } from "@/core/dynasty";
import { realmEventRule, rulerOfKingdom } from "@/core/realm";
import type { Character, RealmEvent } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeRealmChoice, describeRealmEvent } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";
import { useRealm } from "./useRealm";

const text = t.realm.government;

/** Affaire d'État qui attend une réponse, après l'économie et la maison royale. */
export function RealmEventDialog() {
  const { campaign: { economy, dynasty, realm }, week } = useRealm();
  const { postponedEvent, personId, briefingOpen } = useGameUi();
  const { event } = realm;
  if (!event || economy.event || dynasty.succession || dynasty.decision || postponedEvent === week || personId || briefingOpen) return null;
  return <EventCard key={`${event.id}-${event.week}`} event={event} />;
}

function EventCard({ event }: { event: RealmEvent }) {
  const { campaign, week, order } = useRealm();
  const { postponeEvent } = useGameUi();
  const { dynasty, stocks } = campaign;
  const { topic, choices } = realmEventRule(event.id);
  const { title, text: story, labelOf, values } = describeRealmEvent(campaign, event);
  const servant = event.characterId ? dynasty.characters[event.characterId] : undefined;
  const people: readonly Character[] = [governorOf(dynasty), ...(servant ? [servant] : []), ...(event.kingdomId ? [rulerOfKingdom(campaign, event.kingdomId)] : [])];
  return (
    <Dialog className="decision" labelledBy="realm-event-title" onClose={() => postponeEvent(week)}>
      <CourtScene people={people} />
      <div className="event-body">
        <header data-category={topic}>
          <span className="seal"><Icon name={topic} size={22} /></span>
          <h2 id="realm-event-title"><Rich text={title} plain /></h2>
        </header>
        <p><Rich text={story} /></p>
        <ul className="event-choices" aria-label={text.choices}>
          {choices.map((choice) => {
            const missing = missingFor(stocks, choice.cost ?? {});
            return (
              <li key={choice.id}>
                <button type="button" aria-disabled={missing !== null} onClick={() => order({ kind: "event", id: event.id, choice: choice.id })}>
                  <strong><Rich text={labelOf(choice.id)} plain /></strong>
                  <span><Rich text={describeRealmChoice(choice, values).join(". ")} plain /></span>
                  {missing && <em><Rich text={t.realm.missing(describeAmounts(missing))} plain /></em>}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" className="event-later" onClick={() => postponeEvent(week)}>{text.later}</button>
      </div>
    </Dialog>
  );
}
